import { prepareRequest } from "./commercialApi.js";

export const commercialMessages = {
  market_unavailable: "Purchasing is not available for this market yet. Your setup is saved. Tax and agreement details must be confirmed before payment.",
  agreement_unavailable: "The Merchant Agreement is not available yet. Your setup is saved; please try again later.",
  agreement_not_accepted: "Read and accept the Merchant Agreement to continue.",
  agreement_stale: "The Merchant Agreement has changed. Read the current version and accept it again.",
  purchase_stale: "Your setup or offer has changed. Review the current details and accept again.",
  draft_incomplete: "Complete and save your business, reward and billing choice first.",
  experience_incomplete: "Complete and save your design first.",
  logo_unverified: "Your logo could not be confirmed. Check it in Your experience.",
  billing_invalid: "Choose and save your billing preference first.",
  merchant_conflict: "This account is already associated with a merchant. Use merchant sign in or contact support.",
  billing_in_progress: "A purchase is already in progress. Your existing purchase must be resumed before making changes.",
  unauthorized: "Your session has expired. Sign out and sign in again to continue.",
  verified_identity_required: "Verify your account email, then sign in again.",
  identity_conflict: "We could not confirm this account. Sign out and sign in again.",
  rate_limited: "Please wait a moment before trying again. Your setup is safe.",
  uncertain: "We could not confirm the result. Check your saved purchase before trying again.",
  unavailable: "We couldn’t load your commercial details. Your setup is safe. Please try again.",
};
export function commercialMessage(code) { return commercialMessages[code] || commercialMessages.unavailable; }
export function createCommercialStore({ api, write = fn => fn(), now = Date.now }) {
  let state = { status: "loading", data: null, accepted: false, error: null, reference: null, retryAt: 0 };
  let generation = 0, active = true, context = null, submitting = false;
  const listeners = new Set();
  function emit(patch) { state = { ...state, ...patch }; listeners.forEach(fn => fn()); }
  function fail(error) { return { status: "error", accepted: false, error: error.code || "unavailable", reference: error.reference || null, retryAt: error.retryAfter ? now() + error.retryAfter * 1000 : 0 }; }
  async function load(next = context) {
    context = next;
    if (!active || !context || submitting || now() < state.retryAt) return;
    const current = ++generation;
    emit({ status: "loading", accepted: false, error: null, reference: null });
    try {
      const data = await api.read(context.id);
      if (active && current === generation) emit({ data, status: "ready", retryAt: 0 });
    } catch (e) { if (active && current === generation) emit(fail(e)); }
  }
  function eligible() {
    const data = state.data;
    return active && !submitting && context?.ready && state.status === "ready" && state.accepted
      && data?.agreement.available && data.experienceReady && !data.checkout.ready
      && ["agreement_not_accepted", "agreement_stale", "purchase_stale"].includes(data.checkout.blockReason)
      && data.revisions?.draft === context.draftRevision && data.revisions?.experience === context.experienceRevision;
  }
  async function prepare() {
    if (!eligible()) return;
    const selected = context, body = prepareRequest(state.data, selected.cadence), current = ++generation;
    submitting = true;
    emit({ status: "preparing", accepted: false, error: null });
    try {
      const data = await write(() => api.prepare(selected.id, body));
      if (active && current === generation) emit({ data, status: "ready" });
    } catch (e) {
      if (e.code === "rate_limited") {
        if (active && current === generation) emit(fail(e));
        return;
      }
      // Never automatically repeat a mutation: read the server's committed result first.
      if (active && current === generation) {
        emit({ status: "checking", error: null });
        try {
          const data = await api.read(selected.id);
          if (active && current === generation) emit(data.checkout.ready ? { data, status: "ready" }
            : { ...fail(e), data });
        } catch (readError) {
          if (active && current === generation) emit({ ...fail(readError), error: "uncertain", data: null });
        }
      }
    } finally {
      submitting = false;
      if (active && current !== generation) void load();
    }
  }
  return {
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    getSnapshot: () => state,
    start(next) { active = true; return load(next); },
    stop() { active = false; generation++; },
    update(next) { context = next; if (!next.ready) emit({ accepted: false }); },
    accept(value) { if (state.status === "ready") emit({ accepted: value === true }); },
    load, prepare, eligible,
  };
}
