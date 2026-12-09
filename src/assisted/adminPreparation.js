import {validCafeLocation, sameField} from '../onboarding/cafeLocation.js';
import MARKETS from '../markets/catalog.json' with {type: 'json'};
import { industries, returnIntervals } from '../onboarding/industryReminders.js';

export const textFields = {
  cafeName: ['Café name', 72], contactName: ['Contact name', 80],
  contactPhone: ['Contact phone', 32], address: ['Street address', 300],
  addressCity: ['Town / city', 100], addressRegion: ['County / state', 100],
  addressPostalCode: ['Postcode / ZIP', 20], rewardText: ['Reward wording', 300],
  joinHeading: ['Join heading', 72], joinSupportingText: ['Join supporting text', 160],
};
export const draftFields = [
  'industryCategory', 'expectedReturnDays',
  'cafeName', 'contactName', 'contactPhone', 'address', 'addressCity', 'addressRegion',
  'addressPostalCode', 'rewardThreshold', 'rewardText', 'operatingCountry', 'locationTimezone',
  'birthdayRewardsEnabled', 'brandingThemeMode', 'brandingAccentColor', 'brandingBackgroundColor',
  'brandingForegroundColor', 'brandingLabelColor', 'brandingLogoTileEnabled', 'brandingLogoFit',
  'brandingStampEmptyColor', 'brandingStampFilledColor', 'brandingLogoTileColor', 'cafeLocation',
];
export const experienceFields = ['joinHeading', 'joinSupportingText', 'joinBackgroundColor',
  'joinAccentColor', 'joinLogoPresentation', 'posterBackgroundColor', 'posterAccentColor', 'posterHeadlineId'];
const colors = new Set([...draftFields, ...experienceFields].filter(k => k.endsWith('Color')));
const enums = {
  operatingCountry: Object.keys(MARKETS), locationTimezone: Object.values(MARKETS).flatMap(m => m.timezones),
  brandingThemeMode: ['premium_dark', 'light_clean', 'brand_bold', 'custom'],
  brandingLogoFit: ['contain', 'cover'], joinLogoPresentation: ['plain', 'tile'],
  posterHeadlineId: ['collect_rewards', 'loyal_customers'],
};
const reservedSlugs = new Set(['admin', 'api', 'join', 'merchant', 'get-started', 'onboarding', 'assisted', 'kitchen-at-the-wharf']);
// Explicitly reject the same control characters as the server's text validator.
// eslint-disable-next-line no-control-regex
const unsafeText = /[\u0000-\u001f\u007f-\u009f<>]/u;
function wellFormed(text) {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (code >= 0xdc00 && code <= 0xdfff) return false;
  }
  return true;
}

// Normalize browser blanks into the existing API's explicit nullable values.
// This is form validation only; the server remains the persistence authority.
export function preparationForm(preparation) {
  const errors = {};
  function value(key, raw) {
    if (key === 'industryCategory' || key === 'expectedReturnDays') {
      const valid=key==='industryCategory' ? industries.some(p=>p.id===raw) : returnIntervals.some(p=>p.days===raw);
      if (raw!==null && !valid) errors[key]='Choose one of the available options.';
      return raw;
    }
    if (key === 'cafeLocation') {
      if (!validCafeLocation(raw)) errors[key] = 'Confirm coordinates to six decimal places and accuracy within 100 metres, or remove the unfinished location.';
      return raw;
    }
    if (textFields[key]) {
      if (raw == null) return null;
      const [label, max] = textFields[key];
      if (typeof raw !== 'string' || unsafeText.test(raw) || !wellFormed(raw)) {
        errors[key] = `${label} must not contain angle brackets or control characters.`;
        return raw;
      }
      const normalized = raw.normalize('NFC').trim();
      if (normalized.length > max) errors[key] = `${label} must be ${max} characters or fewer.`;
      return normalized || null;
    }
    if (colors.has(key)) {
      const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : raw;
      if (normalized == null || normalized === '') return null;
      if (typeof normalized !== 'string' || !/^#[a-f\d]{6}$/.test(normalized)) {
        errors[key] = 'Use a six-digit colour such as #336699, or leave blank for automatic colours.';
      }
      return normalized;
    }
    if (key === 'rewardThreshold') {
      if (raw == null || typeof raw === 'string' && !raw.trim()) return null;
      const number = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isInteger(number) || number < 1 || number > 20) errors[key] = 'Enter a whole number from 1 to 20, or leave blank while preparing.';
      return number;
    }
    if (enums[key]) {
      if (key === 'locationTimezone' && (raw == null || raw === '')) return null;
      if (!enums[key].includes(raw)) errors[key] = 'Choose one of the available options.';
    } else if (['birthdayRewardsEnabled', 'brandingLogoTileEnabled'].includes(key) && typeof raw !== 'boolean') {
      errors[key] = 'Choose whether this option is enabled.';
    }
    return raw;
  }
  const draft = Object.fromEntries(draftFields.filter(key => Object.hasOwn(preparation.draft, key)).map(key => [key, value(key, preparation.draft[key])]));
  if (!draft.industryCategory) { delete draft.industryCategory; delete draft.expectedReturnDays; }
  else draft.expectedReturnDays=industries.find(p=>p.id===draft.industryCategory)?.configurable?(draft.expectedReturnDays??30):null;
  draft.billingCadence = 'monthly';
  const experience = Object.fromEntries(experienceFields.filter(key => Object.hasOwn(preparation.experience, key)).map(key => [key, value(key, preparation.experience[key])]));
  const slug = typeof preparation.slug === 'string' ? preparation.slug.trim().toLowerCase() || null : preparation.slug ?? null;
  if (slug !== null && (typeof slug !== 'string' || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))) {
    errors.slug = 'Use up to 80 lowercase letters, numbers and single hyphens, for example monday-coffee. Leave blank while preparing.';
  } else if (slug && (reservedSlugs.has(slug) || slug.startsWith('ps-'))) errors.slug = 'This URL is reserved. Choose a different URL.';
  if (draft.locationTimezone && !MARKETS[draft.operatingCountry]?.timezones.includes(draft.locationTimezone)) {
    errors.locationTimezone = 'Choose a timezone for the selected country, or leave it blank while preparing.';
  }
  return {errors, payload: {expectedRevision: preparation.revision, slug, draft, experience}};
}

export function savedMatches(preparation, payload) {
  return preparation?.slug === payload.slug && ['draft', 'experience'].every(section =>
    Object.entries(payload[section]).every(([key, value]) => sameField(preparation[section]?.[key], value)));
}
export function canArchive(preparation) {
  return Boolean(preparation && preparation.state !== 'archived' && !preparation.claimed &&
    !preparation.draftId && !preparation.purchaseId && !preparation.merchantId && !preparation.imported);
}
export const missingLabels = {industry_category:'business type',cafe_name: 'café name', address: 'street address', reward_threshold: 'stamps required',
  reward_text: 'reward wording', slug: 'café URL', logo: 'logo', country_timezone: 'country and timezone', billing_cadence: 'monthly offer'};
export function validateLogo(file) {
  if (!file || !file.size) return {error: 'Choose a non-empty PNG, JPEG or WebP image.'};
  if (file.size > 4 * 1024 * 1024) return {error: 'Choose an image no larger than 4 MB.'};
  const fallback = {png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp'};
  const mime = file.type || fallback[file.name?.split('.').pop()?.toLowerCase()];
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) return {error: 'Choose a PNG, JPEG or WebP image. SVG, GIF and HEIC are not supported.'};
  // The server still checks the actual bytes, dimensions, animation and decoder limits.
  return {mime};
}
