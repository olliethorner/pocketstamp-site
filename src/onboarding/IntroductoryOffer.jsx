import { formatIntroAmount } from './introductoryOffer.js';

export function IntroductoryOfferReview({ offer, checked, onCheck, onAccept, busy, expired = false }) {
  if (!offer) return null;
  return <section className="ob-introductory-offer ob-notice" aria-label="Introductory annual offer">
    <h3>Your introductory annual offer</h3>
    <p role="status">{expired ? 'This introductory offer has expired. Contact PocketStamp before continuing.'
      : offer.status === 'pending' ? 'Your introductory offer is being prepared. Payment is not available yet.'
      : 'Offer pending Stripe payment confirmation. The discount has not yet been confirmed as applied.'}</p>
    <dl className="ob-offer-amounts">
      <div><dt>Standard annual subscription</dt><dd>{formatIntroAmount(offer.baseAmount)}/year</dd></div>
      <div><dt>Offered introductory discount</dt><dd>−{formatIntroAmount(offer.discountAmount)}</dd></div>
      <div><dt>Expected first payment, subject to Stripe confirmation</dt><dd>{formatIntroAmount(offer.initialAmount)}</dd></div>
      <div><dt>Future annual renewals</dt><dd>{formatIntroAmount(offer.renewalAmount)}/year</dd></div>
    </dl>
    <p>The offer applies to the first invoice only. Stripe Checkout will confirm the discount and amount due before you pay.</p>
    <p>The first renewal is approximately 12 calendar months after subscription commencement, subject to Stripe’s billing anchor and calendar rules. Cancel before renewal to prevent the next annual payment.</p>
    <p>Offer expires {new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(offer.expiresAt))} (UK time).</p>
    <details><summary>Read introductory offer terms (version {offer.terms.version})</summary>
      {offer.terms.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
    </details>
    {offer.status === 'accepted' && <p>Offer terms accepted. Stripe still needs to confirm the discount before payment.</p>}
    {offer.status === 'awaiting_acceptance' && !expired && <>
      <label className="ob-agreement-choice"><input type="checkbox" checked={checked} disabled={busy} onChange={event => onCheck(event.target.checked)} />
        <span>I have read and accept the introductory annual offer shown above and its terms, version {offer.terms.version}. I understand that the discount applies to the first invoice only and that the subscription renews annually at {formatIntroAmount(offer.renewalAmount)} unless cancelled before renewal.</span></label>
      <button type="button" className="ob-button" disabled={busy || !checked} onClick={onAccept}>{busy ? 'Saving offer acceptance…' : 'Accept introductory offer'}</button>
      <p>Accepting saves your offer terms. It does not open Checkout or take payment.</p>
    </>}
  </section>;
}

export function InitialPaymentReceipt({ evidence }) {
  if (!evidence) return null;
  return <section className="ob-introductory-receipt ob-notice" aria-label="Confirmed first annual payment">
    <h3>First annual payment confirmed</h3>
    <dl className="ob-offer-amounts">
      <div><dt>Standard annual subscription</dt><dd>{formatIntroAmount(evidence.baseAmount)}/year</dd></div>
      <div><dt>Introductory discount</dt><dd>−{formatIntroAmount(evidence.discountAmount)}</dd></div>
      <div><dt>First payment received</dt><dd>{formatIntroAmount(evidence.paidAmount)}</dd></div>
      <div><dt>Standard annual renewal price</dt><dd>{formatIntroAmount(evidence.baseAmount)}/year</dd></div>
    </dl>
    <p>The introductory discount applied to the first invoice only. Your recurring annual price remains {formatIntroAmount(evidence.baseAmount)}. Unless cancelled before renewal, your subscription renews annually.</p>
  </section>;
}
