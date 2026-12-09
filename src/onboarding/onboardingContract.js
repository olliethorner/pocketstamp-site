// Frontend mirror of Phase 1B schema v1 at backend 56877085e4d51fe461ff3c773559a91a13744cc4.
// The HTTP backend remains authoritative. This module contains business-facing intent only.
import { validTaxLocation } from "./taxLocation.js";
import { markets, marketDraftDefaults, marketErrors } from "../markets/market.js";
import { validCafeLocation, sameField } from "./cafeLocation.js";
import { industries, returnIntervals } from "./industryReminders.js";
export const steps = ["cafe", "loyalty", "branding", "review"];
export const themes = ["premium_dark", "light_clean", "brand_bold", "custom"];
export const textLimits = {
  cafeName: 72,
  contactName: 80,
  contactPhone: 32,
  address: 300,
  addressCity: 100,
  addressRegion: 100,
  addressPostalCode: 20,
  rewardText: 300,
};
export const colorFields = [
  "brandingAccentColor",
  "brandingBackgroundColor",
  "brandingForegroundColor",
  "brandingLabelColor",
  "brandingStampEmptyColor",
  "brandingStampFilledColor",
  "brandingLogoTileColor",
];
export const fields = [
  "industryCategory", "expectedReturnDays",
  "taxLocation", "operatingCountry", "locationTimezone",
  "cafeLocation",
  "birthdayRewardsEnabled",
  ...Object.keys(textLimits),
  "rewardThreshold",
  "billingCadence",
  "resumeStep",
  "brandingThemeMode",
  ...colorFields,
  "brandingLogoTileEnabled",
  "brandingLogoFit",
];
export const uuidPattern =
  /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export const labels = {
  industryCategory: "Business type", expectedReturnDays: "Return frequency",
  taxLocation: "Business billing address",
  operatingCountry: "Country", locationTimezone: "Business timezone", addressCity: "City", addressRegion: "State or county", addressPostalCode: "Postal code",
  cafeLocation: "Business location",
  birthdayRewardsEnabled: "Birthday reward",
  cafeName: "Business name",
  contactName: "Contact name",
  contactPhone: "Phone",
  address: "Address",
  rewardText: "Reward",
  rewardThreshold: "Stamps",
  billingCadence: "Billing",
  resumeStep: "Step",
  brandingThemeMode: "Style",
  brandingAccentColor: "Brand colour",
  brandingBackgroundColor: "Card background",
  brandingForegroundColor: "Card text",
  brandingLabelColor: "Card labels",
  brandingStampEmptyColor: "Empty stamps",
  brandingStampFilledColor: "Filled stamps",
  brandingLogoTileColor: "Name tile colour",
  brandingLogoTileEnabled: "Name tile",
  brandingLogoFit: "Logo fit",
};
export function normalizeField(field, value) {
  if (!fields.includes(field)) throw new Error("Unsupported field");
  if (field === "industryCategory" && (value === null || industries.some(profile=>profile.id===value))) return value;
  if (field === "expectedReturnDays" && (value === null || returnIntervals.some(option=>option.days===value))) return value;
  if (field === "taxLocation") { if (!validTaxLocation(value)) throw new Error("Confirm a complete US billing address."); return value; }
  if (field === "cafeLocation") {
    if (!validCafeLocation(value)) throw new Error("Confirm an accurate business location, or leave it unset.");
    return value;
  }
  if (field === "birthdayRewardsEnabled" && typeof value === "boolean") return value;
  const nullable =
    Object.hasOwn(textLimits, field) ||
    colorFields.includes(field) ||
    ["rewardThreshold", "billingCadence", "locationTimezone"].includes(field);
  if (value === null && nullable) return null;
  if (Object.hasOwn(textLimits, field)) {
    if (
      typeof value !== "string" ||
      // eslint-disable-next-line no-control-regex -- Exact Phase 1B text prohibition.
      /[\u0000-\u001f\u007f-\u009f<>]/u.test(value) ||
      !value.isWellFormed()
    )
      throw new Error("Use plain text without special markup or line breaks.");
    const result = value.normalize("NFC").trim();
    if (!result.length || result.length > textLimits[field])
      throw new Error(
        `Use 1–${textLimits[field]} characters, or clear this field.`,
      );
    return result;
  }
  if (colorFields.includes(field)) {
    if (typeof value !== "string" || !/^#[a-f\d]{6}$/i.test(value))
      throw new Error("Use a six-digit colour, such as #2f6df6.");
    return value.toLowerCase();
  }
  if (field === "rewardThreshold") {
    if (!Number.isInteger(value) || value < 1 || value > 20)
      throw new Error("Choose between 1 and 20 stamps.");
    return value;
  }
  if (field === "brandingLogoTileEnabled" && typeof value === "boolean")
    return value;
  const enums = {
    operatingCountry: Object.keys(markets),
    locationTimezone: Object.values(markets).flatMap(m => m.timezones),
    resumeStep: steps,
    brandingThemeMode: themes,
    billingCadence: ["monthly", "annual"],
    brandingLogoFit: ["contain", "cover"],
  };
  if (enums[field]?.includes(value)) return value;
  throw new Error("Choose one of the available options.");
}
export function validateChanges(changes) {
  const errors = {},
    normalized = {};
  for (const [field, value] of Object.entries(changes)) {
    try {
      normalized[field] = normalizeField(field, value);
    } catch (error) {
      errors[fields.includes(field) ? field : "form"] = error.message;
    }
  }
  return { normalized, errors };
}
export function parseDraftResponse(body) {
  const draft = body?.draft && {taxLocation:null,industryCategory:null,expectedReturnDays:null,reminderContractVersion:0,...marketDraftDefaults(body.draft)};
  if (
    body?.ok !== true ||
    body?.agreement?.available !== false ||
    body?.agreement?.version !== null ||
    !draft ||
    !uuidPattern.test(draft.id) ||
    draft.schemaVersion !== 1 ||
    draft.brandingSchemaVersion !== 1 ||
    ![0,1].includes(draft.reminderContractVersion) ||
    !Number.isInteger(draft.revision) ||
    draft.revision < 1 ||
    draft.revision > 2147483647 ||
    !["editing", "review_ready"].includes(draft.state) ||
    !["createdAt", "updatedAt"].every(
      (key) =>
        typeof draft[key] === "string" &&
        Number.isFinite(Date.parse(draft[key])),
    )
  )
    throw new Error("malformed_response");
  for (const field of fields)
    if (
      !Object.hasOwn(draft, field) ||
      !sameField(normalizeField(field, draft[field]), draft[field])
    )
      throw new Error("malformed_response");
  return Object.freeze(
    Object.fromEntries(
      [
        "id",
        "schemaVersion",
        "brandingSchemaVersion",
        "revision",
        "createdAt",
        "updatedAt",
        "state",
        "reminderContractVersion",
        ...fields,
      ].map((key) => [key, draft[key]]),
    ),
  );
}
export function makePatch(revision, changes) {
  const { normalized, errors } = validateChanges(changes);
  if (
    !Number.isInteger(revision) ||
    revision < 1 ||
    !Object.keys(normalized).length ||
    Object.keys(errors).length
  )
    throw new Error("validation_error");
  const body = JSON.stringify({ expectedRevision: revision, ...normalized });
  if (new TextEncoder().encode(body).length > 8192)
    throw new Error("validation_error");
  return body;
}
export function stepErrors(step, draft) {
  const required =
    {
      cafe: ["cafeName"],
      loyalty: ["rewardThreshold", "rewardText"],
      branding: [],
      review: ["cafeName", "rewardThreshold", "rewardText", "billingCadence"],
    }[step] || [];
  return { ...(["cafe", "review"].includes(step) && draft.reminderContractVersion !== 0 && !draft.industryCategory ? {industryCategory:"Choose your business type to continue."} : {}), ...(["cafe", "review"].includes(step) ? marketErrors(marketDraftDefaults(draft)) : {}), ...Object.fromEntries(
    required
      .filter((field) => draft[field] === null || draft[field] === "")
      .map((field) => [field, `${labels[field]} is needed to continue.`]),
  ) };
}
