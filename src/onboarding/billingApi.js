import { parseProvisioning, setupView } from "./provisioningApi.js";
import { OnboardingApiError } from "./onboardingApi.js";
import { uuidPattern } from "./onboardingContract.js";
import { parseVerifiedIntroductoryOffer, introductoryAcceptance, parseFinancialEvidence } from "./introductoryOffer.js";
const errors = ["intro_disabled", "intro_unavailable", "intro_pending", "intro_expired", "intro_acceptance_required", "intro_terms_unapproved", "intro_conflict", "intro_invalid", "introductory_offer_unavailable", "introductory_offer_expired", "introductory_offer_not_accepted", "introductory_offer_stale", "introductory_offer_invalid", "introductory_offers_disabled", "tax_policy_unresolved", "tax_location_changed", "tax_calculation_unavailable", "unauthorized", "verified_identity_required", "not_found", "rate_limited", "agreement_unavailable", "agreement_stale", "purchase_stale", "billing_in_progress", "execution_disabled", "billing_not_ready", "worker_unavailable", "schema_unavailable", "credential_unavailable", "webhook_unconfigured", "webhook_not_tested", "checkout_in_progress", "provider_outcome_unknown", "provider_unavailable", "customer_conflict", "idempotency_recovery_required", "payment_completed"];
function requireValue(ok) { if (!ok) throw new OnboardingApiError("malformed_response"); }
export function parsePayment(value) {
  requireValue(value?.ok === true && ["waiting", "paid", "failed", "needs_attention"].includes(value.state)
    && ["unconfirmed", "confirmed", "needs_attention", "ended"].includes(value.entitlement)
    && ["not_started", "opening", "open", "processing", "closing", "closed", "needs_attention"].includes(value.checkoutState)
    && (value.paidAt === null || (typeof value.paidAt === "string" && Number.isFinite(Date.parse(value.paidAt)))));
  const evidence = parseFinancialEvidence(value.financialEvidence);
  requireValue(!evidence || (value.state === "paid" && value.paidAt !== null));
  return { state: value.state, entitlement: value.entitlement, checkoutState: value.checkoutState, paidAt: value.paidAt,
    ...(evidence ? { financialEvidence: evidence } : {}) };
}
export function paymentConfirmed(value) { return value?.state === "paid" && value.entitlement === "confirmed" && !!value.paidAt; }
export function parseCheckout(value, purchaseId, mode = import.meta.env?.VITE_STRIPE_MODE === "live" ? "live" : "test") {
  if (!value?.checkout) return { payment: parsePayment(value) };
  let url;
  try { url = new URL(value.checkout.url); } catch { throw new OnboardingApiError("malformed_response"); }
  requireValue(value.ok === true && value.purchaseId === purchaseId && value.checkout.state === "open"
    && url.origin === "https://checkout.stripe.com" && !url.username && !url.password
    && ["test", "live"].includes(mode) && (mode !== "live" || value.checkout.mode === "live")
    && new RegExp(`^/[cfg]/pay/cs_${mode}_[a-zA-Z0-9]+$`).test(url.pathname)
    && typeof value.checkout.expiresAt === "string" && Date.parse(value.checkout.expiresAt) > Date.now());
  return { url: url.href };
}
export function createBillingApi({ accessToken, fetchImpl = globalThis.fetch }) {
  async function request(purchaseId, checkout = false, refreshed = false, suffix = null, parser = null, body = null) {
    requireValue(uuidPattern.test(purchaseId || ""));
    let token;
    try { token = await accessToken(refreshed); } catch { throw new OnboardingApiError("unauthorized", 401); }
    if (!token) throw new OnboardingApiError("unauthorized", 401);
    let response;
    try {
      response = await fetchImpl(`/api/onboarding/purchases/${purchaseId}/${suffix || (checkout ? "checkout" : "payment")}`, {
        method: checkout || body !== null ? "POST" : "GET", credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000),
        headers: { Authorization: `Bearer ${token}`, ...(checkout || body !== null ? { "Content-Type": "application/json" } : {}) }, ...(checkout || body !== null ? { body: JSON.stringify(body || {}) } : {}),
      });
    } catch { throw new OnboardingApiError("network"); }
    if (response.status === 401 && !refreshed) return request(purchaseId, checkout, true, suffix, parser, body);
    let value;
    try { value = await response.json(); } catch { throw new OnboardingApiError("malformed_response", response.status); }
    if (!response.ok || value?.ok !== true) {
      const reference = response.headers.get("X-Request-Id");
      throw new OnboardingApiError(errors.includes(value?.result) ? value.result : "unavailable", response.status,
        Math.max(0, Math.min(60, Number(response.headers.get("Retry-After")) || (response.status === 429 ? 60 : 3))), uuidPattern.test(reference || "") ? reference : null);
    }
    return parser ? parser(value) : checkout ? parseCheckout(value, purchaseId) : parsePayment(value);
  }
  return { status: id => request(id), checkout: id => request(id, true),
    introductoryOffer: id => request(id, false, false, "introductory-offer", parseVerifiedIntroductoryOffer),
    acceptIntroductoryOffer: (id, offer, accepted) => request(id, false, false, "introductory-offer/accept", parseVerifiedIntroductoryOffer, introductoryAcceptance(offer, accepted)),
    async provisioning(id) {
      const [provisioning, assets, activation] = await Promise.all(["provisioning", "assets", "activation"].map(kind =>
        request(id, false, false, `provisioning${kind === "provisioning" ? "" : `/${kind}`}`, value => parseProvisioning(value, id, kind))));
      return setupView({ provisioning, assets, activation });
    },
  };
}
