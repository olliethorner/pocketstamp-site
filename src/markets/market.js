import catalog from "./catalog.json" with { type: "json" };
export const markets = catalog;
export const marketFor = country => Object.hasOwn(catalog, country) ? catalog[country] : null;
export const validTimezone = (country, timezone) => Boolean(marketFor(country)?.timezones.includes(timezone));
export function marketDraftDefaults(draft = {}) {
  return { taxLocation: null, operatingCountry: "GB", locationTimezone: "Europe/London", addressCity: null, addressRegion: null, addressPostalCode: null, ...draft };
}
export function marketErrors(draft) {
  const market = marketFor(draft.operatingCountry), errors = {};
  if (!market) errors.operatingCountry = "Choose the country where your business operates.";
  else {
    if (!validTimezone(draft.operatingCountry, draft.locationTimezone)) errors.locationTimezone = "Choose your business’s timezone.";
    if (market.address.regions.length && draft.addressRegion && !market.address.regions.includes(draft.addressRegion)) errors.addressRegion = "Choose a valid state.";
    if (draft.operatingCountry === "US" && draft.addressPostalCode && !/^\d{5}(-\d{4})?$/.test(draft.addressPostalCode)) errors.addressPostalCode = "Enter a 5-digit ZIP code or ZIP+4.";
  }
  return errors;
}
export function formatLocalDate(value, { country = "GB", timezone = "Europe/London", ...options } = {}) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(marketFor(country)?.locale || "en-GB", { timeZone: timezone, ...options }).format(date) : "—";
}
