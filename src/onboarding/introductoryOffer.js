import { OnboardingApiError } from './onboardingApi.js';
import { uuidPattern } from './onboardingContract.js';

const hash = /^[a-f0-9]{64}$/;
const version = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/;
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
function requireValue(ok) { if (!ok) throw new OnboardingApiError('malformed_response'); }

export function parseIntroductoryOffer(value) {
  requireValue(value?.ok === true && Object.hasOwn(value, 'introductoryOffer'));
  const offer = value.introductoryOffer;
  if (offer === null) return null;
  requireValue(offer && uuidPattern.test(offer.id) && ['pending', 'awaiting_acceptance', 'accepted', 'expired'].includes(offer.status)
    && offer.currency === 'gbp' && offer.cadence === 'annual' && offer.baseAmount === 27500
    && [2500, 5000, 7500].includes(offer.discountAmount) && offer.initialAmount === offer.baseAmount - offer.discountAmount
    && offer.renewalAmount === offer.baseAmount && offer.stripeConfirmed === false && date(offer.expiresAt)
    && (offer.acceptedAt === null || date(offer.acceptedAt))
    && version.test(offer.terms?.version) && hash.test(offer.terms?.documentSha256)
    && typeof offer.terms?.body === 'string' && offer.terms.body.trim().length > 0 && offer.terms.body.length <= 20000);
  requireValue(offer.status !== 'accepted' || date(offer.acceptedAt));
  requireValue(!['pending', 'awaiting_acceptance'].includes(offer.status) || offer.acceptedAt === null);
  return offer;
}

export function introductoryAcceptance(offer, accepted) {
  parseIntroductoryOffer({ ok: true, introductoryOffer: offer });
  requireValue(accepted === true && offer?.status === 'awaiting_acceptance' && Date.parse(offer.expiresAt) > Date.now());
  return { offerId: offer.id, termsVersion: offer.terms.version, termsDocumentSha256: offer.terms.documentSha256, accepted: true };
}

export async function parseVerifiedIntroductoryOffer(value) {
  const offer = parseIntroductoryOffer(value);
  if (!offer) return null;
  requireValue(globalThis.crypto?.subtle);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(offer.terms.body));
  const actual = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  requireValue(actual === offer.terms.documentSha256);
  return offer;
}

// These are display checks on an authenticated backend DTO. Only the backend's
// validated immutable Stripe receipt authorises payment or provisioning.
export function parseFinancialEvidence(value) {
  if (value === null || value === undefined) return null;
  requireValue(value.financialContractVersion === 2 && value.initial === true && value.currency === 'gbp'
    && value.baseAmount === 27500 && [2500, 5000, 7500].includes(value.discountAmount)
    && value.paidAmount === value.baseAmount - value.discountAmount);
  return value;
}

export function formatIntroAmount(amount) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount / 100);
}

export function offerAllowsCheckout(offer, now = Date.now()) {
  return offer === null || (offer?.status === 'accepted' && Date.parse(offer.expiresAt) > now);
}
