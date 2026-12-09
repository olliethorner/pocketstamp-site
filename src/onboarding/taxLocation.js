import { markets } from "../markets/market.js";
export function validTaxLocation(a) {
  return a === null || Boolean(a && Object.getPrototypeOf(a) === Object.prototype && Object.keys(a).sort().join(",") === "city,country,line1,postal_code,state"
    && a.country === "US" && markets.US.address.regions.includes(a.state) && /^\d{5}(-\d{4})?$/.test(a.postal_code)
    // eslint-disable-next-line no-control-regex -- Match the authoritative address contract.
    && [a.line1,a.city].every(v=>typeof v === "string" && v.length>0 && v.length<=200 && v===v.normalize("NFC").trim() && !/[<>\u0000-\u001f\u007f]/.test(v)));
}
export function taxLocationFromDraft(draft) {
  return {country:"US",line1:draft.address||"",city:draft.addressCity||"",state:draft.addressRegion||"",postal_code:draft.addressPostalCode||""};
}
