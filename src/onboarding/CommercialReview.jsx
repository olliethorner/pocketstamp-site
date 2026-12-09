import { PUBLIC_LAUNCH_PREVIEW } from "../publicLaunchPreview.js";
import PaymentStatus from "./PaymentStatus.jsx";
import { LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { formatOffer } from "./commercialApi.js";
import { commercialMessage } from "./commercialState.js";

export function CommercialRetry({ retryAt = 0, onRetry, busy = false, className = "ob-text-button" }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setElapsed(retryAt), Math.max(0, retryAt - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [retryAt]);
  return <button type="button" className={className} disabled={busy || elapsed < retryAt} onClick={onRetry}>Check again</button>;
}
export function CommercialBilling({ state, draft, saved, edit, errors }) {
  const locked = ["preparing", "checking"].includes(state.status);
  return <fieldset className="ob-billing" disabled={locked}>
    <legend>Choose your billing</legend><p>One product. Every software feature included.</p>
    {!state.data?.pricing.length && <p role="status">Your current offer will appear here when it’s available.</p>}
    <div className="ob-billing-options">
      {state.data?.pricing.map(offer => <label key={offer.cadence} className={draft.billingCadence === offer.cadence ? "is-selected" : ""}>
        <input type="radio" name="billingCadence" value={offer.cadence} checked={draft.billingCadence === offer.cadence}
          aria-invalid={!!errors.billingCadence} aria-describedby={errors.billingCadence ? "ob-billing-error" : undefined}
          onChange={() => edit("billingCadence", offer.cadence)} />
        <span><strong>{offer.cadence === "annual" ? "Annual" : "Monthly"}</strong>
          {offer.cadence === "annual" && state.data.pricing.find(p => p.cadence === "monthly")?.amount * 11 === offer.amount && <small className="ob-saving-badge">1 month free</small>}
          <span className="ob-billing-price">{formatOffer(offer).split("/")[0]}<small>/{offer.interval}</small></span>
          <small>per location{offer.vatQualifier ? ` · ${offer.vatQualifier}` : ""}</small></span>
      </label>)}
    </div>
    {errors.billingCadence && <p className="ob-field-error" id="ob-billing-error">{errors.billingCadence}</p>}
    <p className="ob-field-hint">This saves your preference. You won’t be charged.</p>
    {state.data?.pricing.length === 2 && state.data.pricing.every(p => p.taxTreatment === "not_vat_registered" && p.setupFeeAmount === 0 && p.trialDays === 0) && <p className="ob-field-hint">No setup fee. No free trial. PocketStamp is not currently VAT registered and does not charge VAT.</p>}
    {state.data?.pricing.some(p => p.taxTreatment === "stripe_tax") && <p className="ob-field-hint">Prices exclude applicable sales tax. No setup fee or trial. Your tax and total will be shown in Stripe before payment.</p>}
    {state.data?.pricing.some(p => p.taxTreatment === "undecided") && <p className="ob-field-hint">Tax treatment is not yet confirmed. No payment will be taken.</p>}
    {state.data?.pricing.filter(p => p.cadence === saved.billingCadence).map(p => <p key={p.cadence} className="ob-saved-billing">Saved selection: {formatOffer(p)} per location.</p>)}
  </fieldset>;
}
export function PreparedPurchase({ data, billingApi, returnKind, onStatus }) {
  const [payment, setPayment] = useState(null);
  const purchase = data.purchase;
  if (!purchase) return null;
  return <section className="ob-purchase" aria-label="Saved purchase">
    <header className="ob-purchase-summary">
      <div><span className="ob-eyebrow">Made for your business</span><h2>Your PocketStamp</h2></div>
      <div className="ob-purchase-plan"><span>{purchase.plan.cadence === "annual" ? "Annual" : "Monthly"} plan</span>
        <strong>{formatOffer(purchase.plan)}</strong><small>per location</small></div>
    </header>
    {!payment?.paidAt && !data.checkout.ready && <p>{commercialMessage(data.checkout.blockReason)}</p>}
    <PaymentStatus key={purchase.id} api={billingApi} purchaseId={purchase.id} ready={data.checkout.ready} plan={purchase.plan} agreementVersion={purchase.agreement.version} returnKind={returnKind} onStatus={value => { setPayment(value); onStatus?.(value); }} />
    <details className="ob-purchase-details"><summary>Purchase details &amp; support</summary>
      <p>Purchase reference: <span className="ob-purchase-reference">{purchase.id}</span></p>
      <p>Agreement version: {purchase.agreement.version}</p>
      <a href="mailto:support@getpocketstamp.com">Contact PocketStamp</a>
    </details>
  </section>;
}
export function CommercialDecision({ state, store, ready, billingApi }) {
  const busy = ["loading", "preparing", "checking"].includes(state.status), data = state.data;
  return <section className="ob-commercial" aria-label="Commercial review" aria-busy={busy}>
    {busy && <p className="ob-notice" role="status">{state.status === "preparing" ? "Preparing your purchase…" : state.status === "checking" ? "Checking your saved purchase…" : "Loading your current offer…"}</p>}
    {state.error && <div className="ob-error-banner" role="alert"><p>{commercialMessage(state.error)}</p>
      {state.reference && <p>Support reference: {state.reference}</p>}
      <CommercialRetry retryAt={state.retryAt} onRetry={() => store.load()} busy={busy} />
    </div>}
    {data?.purchase && <PreparedPurchase data={data} billingApi={billingApi} />}
    {!data?.checkout.ready && <>
      <div className="ob-notice"><h2>Merchant Agreement</h2>
        {data?.agreement.available ? <>
          <p><a href={data.agreement.url} target="_blank" rel="noopener noreferrer">Read the Merchant Agreement (opens in a new tab)</a></p>
          <p>Version {data.agreement.version}</p>
          <label className="ob-agreement-choice"><input type="checkbox" checked={state.accepted}
            disabled={busy || state.status !== "ready" || !ready}
            onChange={event => store.accept(event.target.checked)} />
            <span>{PUBLIC_LAUNCH_PREVIEW ? "For this test only, I have read and accept the development-candidate Merchant Agreement, version " : "I have read and accept the Merchant Agreement, version "}{data.agreement.version}.</span></label>
        </> : <p>{commercialMessage("agreement_unavailable")}</p>}
        {data?.pricing.some(plan => plan.market === "US") && <p><a href="/legal/us/privacy" target="_blank" rel="noopener noreferrer">US Privacy Notice</a> · <a href="/legal/us/loyalty-terms" target="_blank" rel="noopener noreferrer">US customer Loyalty Terms</a></p>}
        {data?.pricing.some(plan => plan.market === "US") && <p>{data.pricing.some(plan => plan.taxTreatment === "test_no_collection") ? "TEST offer only. Tax is simulated; this is not an approved US tax treatment." : data.pricing.some(plan => plan.taxTreatment === "stripe_tax" && plan.stripeMode === "test") ? "Stripe Tax TEST offer only. The tax policy and agreement used here are synthetic test configuration, not production approval." : "Prices exclude applicable sales tax. The total and any tax are shown before you pay in Stripe Checkout."}</p>}
        {!state.error && !busy && data?.checkout.blockReason && data.checkout.blockReason !== "agreement_not_accepted" && data.checkout.blockReason !== "agreement_unavailable" && <p role="status">{commercialMessage(data.checkout.blockReason)}</p>}
        {!state.error && !busy && !data?.agreement.available && <CommercialRetry onRetry={() => store.load()} />}
      </div>
      <section className="ob-payment-boundary" aria-label="Payment boundary">
        <span className="ob-boundary-icon"><LockKeyhole size={22} aria-hidden="true" /></span>
        <div><h2>{ready ? "Your setup is saved. Your next chapter is close." : "A few details, then you’re ready."}</h2>
          <p>{ready ? "Accept the agreement to prepare your purchase. This will not open Checkout or take a payment." : "Complete your business, reward and billing choice, add your logo, and save your changes to finish your setup."}</p></div>
        <button type="button" className="ob-button" disabled={!ready || !store.eligible()} onClick={() => store.prepare()}>Continue</button>
      </section>
    </>}
  </section>;
}
