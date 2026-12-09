import { OnboardingApiError } from "./onboardingApi.js";
import { uuidPattern } from "./onboardingContract.js";
const ensure = ok => { if (!ok) throw new OnboardingApiError("malformed_response"); };
export function parseProvisioning(value, id, kind) {
  ensure(value?.ok === true && value.schemaVersion === 1 && value.purchaseId === id);
  const item = value[kind];
  if (kind === "provisioning") {
    ensure(item && typeof item.claimed === "boolean" && typeof item.jobExists === "boolean" && ["waiting", "provisioning", "needs_attention"].includes(item.state));
    return { state: item.state, claimed: item.claimed };
  }
  if (kind === "assets") {
    if (item === null) return null;
    ensure(item && ["waiting", "preparing", "waiting_generated", "prepared", "needs_attention"].includes(item.state)
      && [null, "logo", "experience", "poster"].includes(item.stage) && uuidPattern.test(item.supportReference));
    return { state: item.state, stage: item.stage, supportReference: item.supportReference };
  }
  ensure(item && ["waiting", "checking", "activated", "needs_attention"].includes(item.state)
    && typeof item.accessReady === "boolean" && uuidPattern.test(item.supportReference));
  ensure(!item.accessReady || (item.state === "activated" && typeof item.activatedAt === "string" && Number.isFinite(Date.parse(item.activatedAt))
    && /^ps-[a-f0-9-]{36}$/.test(item.merchantId) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.merchantSlug)));
  ensure(value.softwareReady === undefined || typeof value.softwareReady === "boolean");
  return { state: item.state, accessReady: item.accessReady, supportReference: item.supportReference,
    ...(item.accessReady ? { merchantId: item.merchantId } : {}), ...(value.softwareReady === undefined ? {} : {softwareReady:value.softwareReady}) };
}
export function setupView({ provisioning, assets, activation }) {
  if (activation.state === "activated" && activation.accessReady) return { state: "ready", stage: 4, reference: activation.supportReference,
    merchantId: activation.merchantId,
    ...(activation.softwareReady === false ? { googlePending: true } : {}) };
  if ([provisioning.state, assets?.state, activation.state].includes("needs_attention") || activation.state === "activated")
    return { state: "attention", stage: null, reference: assets?.state === "needs_attention" ? assets.supportReference : activation.supportReference };
  return { state: "working", stage: activation.state === "checking" || assets?.state === "prepared" ? 3
    : assets?.state === "waiting_generated" || assets?.stage === "poster" ? 2 : provisioning.claimed ? 1 : 0, reference: activation.supportReference };
}
