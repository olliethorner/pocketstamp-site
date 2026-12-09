import { Check, LoaderCircle, LockKeyhole } from "lucide-react";
import ProvisioningStatus from "./ProvisioningStatus.jsx";
import { useEffect, useRef, useState } from "react";
import { paymentConfirmed } from "./billingApi.js";
import { CommercialRetry } from "./CommercialReview.jsx";
import { IntroductoryOfferReview, InitialPaymentReceipt } from "./IntroductoryOffer.jsx";
import { offerAllowsCheckout } from "./introductoryOffer.js";

function errorMessage(code, phase = "status") {
  if (code?.startsWith("introductory_offer") || code?.startsWith("intro_")) return "Your introductory offer needs a fresh check before payment. Review the current offer or contact PocketStamp with your purchase reference.";
  if (["unauthorized", "verified_identity_required"].includes(code)) return "Please sign in again to continue with your saved purchase.";
  if (["tax_policy_unresolved","tax_location_changed","tax_calculation_unavailable"].includes(code)) return "We need to recheck your billing address or tax details before payment. Your purchase is saved; no new payment is needed. Review your details or contact PocketStamp.";
  if (code === "not_found") return "We couldn’t find this purchase for your account.";
  if (["agreement_unavailable", "agreement_stale", "purchase_stale"].includes(code)) return "Your saved purchase needs a fresh review before payment can continue.";
  if (["execution_disabled", "billing_not_ready"].includes(code)) return "Secure checkout is temporarily unavailable. Your setup is saved. Please check again in a moment.";
  if (["customer_conflict", "idempotency_recovery_required"].includes(code)) return "We need to check your saved payment before continuing. Please contact PocketStamp with your purchase reference.";
  if (["worker_unavailable", "schema_unavailable", "credential_unavailable", "webhook_unconfigured", "webhook_not_tested"].includes(code)) return "Secure checkout is temporarily unavailable. Your setup is saved. Please check again in a moment.";
  if (phase === "checkout") return "We couldn’t open secure checkout. Your purchase is saved. Check again to resume your payment.";
  if (phase === "offer") return "We couldn’t confirm your offer acceptance. Your purchase is saved. Check again before continuing.";
  return "We couldn’t confirm the latest payment status. Your purchase is saved. Check again before continuing.";
}
export default function PaymentStatus({ api, purchaseId, ready = true, plan, agreementVersion, returnKind = null, onStatus }) {
  const [status, setStatus] = useState(null), [error, setError] = useState(null), [busy, setBusy] = useState(false), [delayed, setDelayed] = useState(false);
  const [offer, setOffer] = useState(undefined), [offerChecked, setOfferChecked] = useState(false);
  const [offerNow, setOfferNow] = useState(() => Date.now());
  const mounted = useRef(false), locked = useRef(false), timer = useRef(null), generation = useRef(0);
  const report = useRef(onStatus); report.current = onStatus;
  useEffect(() => {
    if (!offer || Date.parse(offer.expiresAt) <= offerNow) return;
    const expiry = setTimeout(() => setOfferNow(Date.now()), Math.min(2147483647, Math.max(0, Date.parse(offer.expiresAt) - Date.now()) + 20));
    return () => clearTimeout(expiry);
  }, [offer, offerNow]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(timer.current); };
  }, []);
  async function check(round = 0, expected = generation.current, failures = 0) {
    clearTimeout(timer.current);
    try {
      const value = await api.status(purchaseId);
      if (!mounted.current || expected !== generation.current) return;
      setStatus(value); setError(null); report.current?.(value);
      if (!paymentConfirmed(value)) {
        const currentOffer = await api.introductoryOffer(purchaseId);
        if (!mounted.current || expected !== generation.current) return;
        if (currentOffer && (plan?.cadence !== "annual" || plan.currency !== currentOffer.currency || plan.amount !== currentOffer.baseAmount)) throw { code: "introductory_offer_invalid" };
        setOffer(currentOffer); setOfferChecked(false); setOfferNow(Date.now());
      } else setOffer(null);
      const pending = !paymentConfirmed(value) && value.state === "waiting" && ["opening", "open", "processing", "closing"].includes(value.checkoutState);
      setDelayed(pending && round >= 12);
      if (pending && round < 12) timer.current = setTimeout(() => { void check(round + 1, expected); }, 5000);
      return value;
    } catch (e) {
      if (mounted.current && expected === generation.current) {
        const retrying = failures < 3 && (e.code === "network" || e.code === "rate_limited" || e.status >= 500);
        const delay = Math.max(3000, (e.retryAfter || 0) * 1000);
        setOffer(undefined); setOfferChecked(false);
        setError({ code: e.code, phase: "status", reference: e.reference, retryAt: Date.now() + delay, retrying });
        // Retry only reads. Checkout and offer acceptance always need an explicit click.
        if (retrying) timer.current = setTimeout(() => { void check(round, expected, failures + 1); }, delay);
      }
      return null;
    }
  }
  useEffect(() => { void check(); return () => { clearTimeout(timer.current); generation.current++; }; }, [api, purchaseId]); // eslint-disable-line react-hooks/exhaustive-deps
  async function openCheckout() {
    if (locked.current || !offerAllowsCheckout(offer)) return;
    locked.current = true; setBusy(true); setError(null); generation.current++; clearTimeout(timer.current);
    const expected = generation.current;
    try {
      const result = await api.checkout(purchaseId);
      if (!mounted.current || expected !== generation.current) return;
      if (result.url) { window.location.assign(result.url); return; }
      setStatus(result.payment); report.current?.(result.payment); await check();
    } catch (e) {
      // Never repeat a mutation after an uncertain response. Read durable status;
      // the next explicit click reuses the backend's reservation/idempotency key.
      const recovered = await check(0, expected);
      if (mounted.current && expected === generation.current && !paymentConfirmed(recovered)) {
        const retrying = !!recovered && (e.code === "network" || e.code === "rate_limited" || e.status >= 500);
        const delay = Math.max(3000, (e.retryAfter || 0) * 1000);
        setError(previous => recovered ? { code: e.code, phase: "checkout", reference: e.reference, retryAt: Date.now() + delay, retrying } : { ...previous, reference: previous?.reference || e.reference });
        // A rejected or uncertain Checkout request gets a read-only recovery check.
        // The user must still choose Continue/Resume payment to send another POST.
        if (retrying) { clearTimeout(timer.current); timer.current = setTimeout(() => { void check(0, expected); }, delay); }
      }
    } finally { locked.current = false; if (mounted.current) setBusy(false); }
  }
  async function acceptOffer() {
    if (locked.current || !offerChecked) return;
    locked.current = true; setBusy(true); setError(null); generation.current++; clearTimeout(timer.current);
    const expected = generation.current;
    try {
      const accepted = await api.acceptIntroductoryOffer(purchaseId, offer, offerChecked);
      if (!mounted.current || expected !== generation.current) return;
      setOffer(accepted); setOfferChecked(false);
      await check(0, expected);
    } catch (e) {
      // Acceptance may already have committed. Read its durable result; never
      // retry the mutation automatically or fall back to full-price Checkout.
      const recovered = await check(0, expected);
      if (mounted.current && expected === generation.current && !paymentConfirmed(recovered)) {
        setError(previous => recovered ? { code: e.code, phase: "offer", reference: e.reference, retryAt: Date.now() + (e.retryAfter || 3) * 1000 } : { ...previous, reference: previous?.reference || e.reference });
      }
    } finally { locked.current = false; if (mounted.current) setBusy(false); }
  }
  const confirmed = paymentConfirmed(status);
  const attention = status && (status.state === "needs_attention" || status.entitlement === "ended" || status.checkoutState === "needs_attention");
  const canPay = status && !confirmed && !attention && offerAllowsCheckout(offer, offerNow) && ["not_started", "open", "closed", "opening"].includes(status.checkoutState) && (ready || status.checkoutState !== "not_started");
  const awaitingReconciliation = status?.state === "waiting" && ["processing", "closing"].includes(status?.checkoutState);
  const confirming = !confirmed && !attention && (returnKind === "success" || awaitingReconciliation);
  return <section className="ob-payment-status" aria-label="Payment status" aria-busy={busy}>
    {!confirmed && <div className="ob-payment-intro">
      <span className="ob-journey-icon" aria-hidden="true">{confirming ? <LoaderCircle className="ob-journey-spinner" size={28} /> : <LockKeyhole size={26} />}</span>
      <h2>{attention ? "Your payment needs a check." : confirming ? "Confirming your payment…" : "One step closer to your PocketStamp"}</h2>
      {confirming && !delayed && !error && <p>This normally only takes a moment.</p>}
      {!confirming && !attention && <><p>Your business setup is saved. Complete secure checkout through Stripe to get started.</p>
        <ul className="ob-checkout-assurances" aria-label="Plan terms">
          {plan?.setupFeeAmount === 0 && <li><Check size={16} aria-hidden="true" />No setup fee</li>}
          {["1.0", "1.1"].includes(agreementVersion) && <li><Check size={16} aria-hidden="true" />Cancel anytime · takes effect at the end of your paid billing period</li>}
        </ul></>}
    </div>}
    {status?.financialEvidence && <InitialPaymentReceipt evidence={status.financialEvidence} />}
    {!confirmed && <IntroductoryOfferReview offer={offer} checked={offerChecked} onCheck={setOfferChecked} onAccept={acceptOffer} busy={busy} expired={offer?.status === "expired" || Date.parse(offer?.expiresAt) <= offerNow} />}
    {confirmed ? <ProvisioningStatus api={api} purchaseId={purchaseId} />
      : attention ? <p>Please contact PocketStamp with your purchase reference before trying another payment.</p>
      : <>
        {!status && !error && <p role="status">Checking your saved payment…</p>}
        {returnKind === "cancel" && <p>Your purchase and business setup are saved. Returning from Checkout does not confirm a payment.</p>}
        {status?.state === "failed" && <p>Payment has not been confirmed. You can safely try Checkout again.</p>}
        {status?.state === "waiting" && <p role="status">{delayed ? "Confirmation is taking longer than expected. You can check again or return later; your purchase is saved." : status.checkoutState === "not_started" ? "Your selected plan is ready for checkout." : "We’re waiting for payment confirmation. If you haven’t completed Checkout, you can resume your saved payment."}</p>}
      </>}
    {error && <div className="ob-purchase-error" role="alert"><p>{errorMessage(error.code, error.phase)}</p>{error.retrying && <p role="status">Reconnecting automatically…</p>}{error.reference && <p>Support reference: {error.reference}</p>}</div>}
    {(error || attention) && <p className="ob-support-reference">Purchase reference: {purchaseId}</p>}
    {(error || delayed || attention) && <CommercialRetry retryAt={error?.retryAt || 0} busy={busy || error?.retrying} onRetry={() => { generation.current++; setError(null); setDelayed(false); void check(); }} />}
    {!confirmed && !attention && !awaitingReconciliation && <button type="button" className="ob-button" disabled={!canPay || busy || !!error} onClick={openCheckout}>{busy ? "Opening secure Checkout…" : status?.checkoutState === "open" ? "Resume payment" : "Continue to payment"}</button>}
  </section>;
}
