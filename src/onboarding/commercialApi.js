import { marketFor } from "../markets/market.js";
import { OnboardingApiError } from "./onboardingApi.js";
import { uuidPattern } from "./onboardingContract.js";

const version = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const agreementVersion = /^(?=.{1,80}$)[a-zA-Z0-9][a-zA-Z0-9_-]*(?:[.][a-zA-Z0-9][a-zA-Z0-9_-]*)*$/;
const hash = /^[a-f0-9]{64}$/;
const documentPath = /^\/legal\/merchant-agreements\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}\.(pdf|html|txt)$/;
export const commercialReasons = ["market_unavailable", "agreement_unavailable", "agreement_not_accepted", "agreement_stale", "draft_incomplete", "experience_incomplete", "logo_unverified", "billing_invalid", "purchase_stale", "merchant_conflict", "billing_in_progress"];
const errors = [...commercialReasons, "unauthorized", "verified_identity_required", "identity_conflict", "auth_unavailable", "not_found", "validation_error", "rate_limited", "unavailable"];
const validRevision = (n) => Number.isInteger(n) && n > 0 && n <= 2147483647;
function requireValue(ok) { if (!ok) throw new OnboardingApiError("malformed_response"); }
function plan(value) {
  const marketPlan = ["software_v3", "software_v4", "software_v5"].includes(value?.version);
  requireValue(value && ["monthly", "annual"].includes(value.cadence) && version.test(value.version) && version.test(value.key)
    && Number.isSafeInteger(value.amount) && value.amount > 0 && (marketPlan ? value.currency === marketFor(value.market)?.currency : value.currency === "gbp")
    && value.interval === (value.cadence === "monthly" ? "month" : "year") && value.intervalCount === 1
    && value.quantity === 1 && value.scope === "cafe" && typeof value.vatQualifier === "string" && value.vatQualifier.length <= 120
    && typeof value.taxTreatment === "string" && value.taxTreatment.length <= 80);
  if (marketPlan) requireValue(value.setupFeeAmount === 0 && value.trialDays === 0 && ["pending", "not_vat_registered", "test_no_collection", "stripe_tax"].includes(value.taxTreatment));
  if (value.version === "software_v4") requireValue(value.market === "GB");
  if (value.version === "software_v5") requireValue(value.market === "US");
  if (value.version === "software_v2") requireValue(value.taxTreatment === "not_vat_registered" && value.setupFeeAmount === 0 && value.trialDays === 0);
}
export function parseCommercial(value) {
  requireValue(value?.ok === true && typeof value.experienceReady === "boolean" && Array.isArray(value.pricing));
  value.pricing.forEach(plan);
  requireValue(value.pricing.length === 0 || (value.pricing.length === 2 && new Set(value.pricing.map(p => p.cadence)).size === 2));
  const a = value.agreement, c = value.checkout, p = value.purchase;
  requireValue(a && typeof a.available === "boolean" && typeof a.accepted === "boolean");
  requireValue(a.available ? agreementVersion.test(a.version) && hash.test(a.documentSha256) && documentPath.test(a.url)
    : a.version === null && a.documentSha256 === null && a.url === null);
  requireValue(c && typeof c.ready === "boolean" && ["ready_for_checkout", "stale", "not_ready"].includes(c.state)
    && (c.blockReason === null || commercialReasons.includes(c.blockReason)));
  requireValue(value.revisions === null || (validRevision(value.revisions?.draft) && (value.revisions.experience === null || validRevision(value.revisions.experience))));
  if (p !== null) {
    requireValue(p && uuidPattern.test(p.id) && uuidPattern.test(p.draftId) && p.schemaVersion === 1
      && ["prepared", "superseded"].includes(p.lifecycle) && hash.test(p.snapshotHash)
      && validRevision(p.draftRevision) && validRevision(p.experienceRevision)
      && Number.isFinite(Date.parse(p.createdAt)) && uuidPattern.test(p.agreement?.acceptanceId)
      && agreementVersion.test(p.agreement.version) && hash.test(p.agreement.documentSha256) && Number.isFinite(Date.parse(p.agreement.acceptedAt)));
    plan(p.plan);
  }
  requireValue(!c.ready || (c.state === "ready_for_checkout" && c.blockReason === null && a.available && a.accepted
    && p?.lifecycle === "prepared" && p.agreement.version === a.version && p.agreement.documentSha256 === a.documentSha256));
  return value;
}
export function parseCurrentPurchase(value) {
  requireValue(value?.ok === true && value.schemaVersion === 1 && (value.purchaseId === null || uuidPattern.test(value.purchaseId)));
  requireValue(value.purchaseId === null ? value.provisioning === null : value.provisioning && typeof value.provisioning.claimed === "boolean");
  return value;
}
export function prepareRequest(review, cadence) {
  const offer = review.pricing.find(p => p.cadence === cadence);
  requireValue(offer && review.agreement.available && validRevision(review.revisions?.draft) && validRevision(review.revisions?.experience));
  return {
    expectedDraftRevision: review.revisions.draft,
    expectedExperienceRevision: review.revisions.experience,
    billingCadence: cadence,
    expectedPriceVersion: offer.version,
    agreement: { accepted: true, version: review.agreement.version, documentSha256: review.agreement.documentSha256 },
  };
}
export function formatOffer(offer) {
  return `${new Intl.NumberFormat(marketFor(offer.market)?.locale || "en-GB", { style: "currency", currency: offer.currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(offer.amount / 100)}/${offer.interval}`;
}
export function createCommercialApi({ accessToken, fetchImpl = globalThis.fetch }) {
  async function request(path, parser, body, refreshed = false) {
    let token;
    try { token = await accessToken(refreshed); } catch { throw new OnboardingApiError("unauthorized", 401); }
    if (!token) throw new OnboardingApiError("unauthorized", 401);
    let response;
    try {
      response = await fetchImpl(path, { method: body ? "POST" : "GET", credentials: "omit", cache: "no-store", redirect: "error",
        signal: AbortSignal.timeout(15000), headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}) });
    } catch { throw new OnboardingApiError("network"); }
    if (response.status === 401 && !refreshed) return request(path, parser, body, true);
    let value;
    try { value = await response.json(); } catch { throw new OnboardingApiError("malformed_response", response.status); }
    if (!response.ok) {
      const reference = response.headers.get("X-Request-Id");
      throw new OnboardingApiError(errors.includes(value?.result) ? value.result : "unavailable", response.status,
        response.status === 429 ? Math.max(1, Math.min(60, Number(response.headers.get("Retry-After")) || 60)) : 0,
        uuidPattern.test(reference || "") ? reference : null);
    }
    return parser(value);
  }
  function id(value) { if (!uuidPattern.test(value || "")) throw new OnboardingApiError("not_found", 404); return value; }
  return {
    read: (draftId) => request(`/api/onboarding/drafts/${id(draftId)}/commercial`, parseCommercial),
    prepare: (draftId, body) => request(`/api/onboarding/drafts/${id(draftId)}/purchase`, parseCommercial, body),
    current: () => request("/api/onboarding/purchases/current", parseCurrentPurchase),
    purchase: (purchaseId) => request(`/api/onboarding/purchases/${id(purchaseId)}`, parseCommercial),
  };
}
