export const WALLET_COORDINATE_SOURCES = Object.freeze([
  { value: "manual", label: "Entered manually" },
  { value: "merchant_confirmed", label: "Confirmed by merchant" },
  { value: "provider_verified", label: "Verified against mapping provider" },
]);

const APPROVED_SOURCES = new Set(WALLET_COORDINATE_SOURCES.map(({ value }) => value));

function present(value) {
  return value !== undefined && value !== null && String(value).trim() !== "";
}

export function validateWalletCoordinates({ latitude, longitude, coordinatesSource, enabled = false } = {}) {
  const hasLatitude = present(latitude);
  const hasLongitude = present(longitude);
  const errors = [];
  const parsedLatitude = hasLatitude ? Number(latitude) : null;
  const parsedLongitude = hasLongitude ? Number(longitude) : null;

  if (hasLatitude !== hasLongitude) errors.push("Enter both latitude and longitude.");
  if (hasLatitude && (!Number.isFinite(parsedLatitude) || parsedLatitude < -90 || parsedLatitude > 90)) errors.push("Latitude must be between -90 and 90.");
  if (hasLongitude && (!Number.isFinite(parsedLongitude) || parsedLongitude < -180 || parsedLongitude > 180)) errors.push("Longitude must be between -180 and 180.");

  const complete = hasLatitude && hasLongitude && !errors.length;
  const verified = complete && APPROVED_SOURCES.has(coordinatesSource);
  if (enabled && !verified) errors.push("Add verified coordinates before enabling nearby Wallet relevance.");

  return { errors, complete, verified, latitude: parsedLatitude, longitude: parsedLongitude };
}

export function buildOnboardingWalletLocationPayload(form, now = () => new Date().toISOString()) {
  const validation = validateWalletCoordinates({
    latitude: form.latitude,
    longitude: form.longitude,
    coordinatesSource: form.coordinatesSource,
    enabled: form.walletLocationRelevanceEnabled,
  });
  if (validation.errors.length) throw new Error(validation.errors[0]);
  return {
    latitude: validation.complete ? validation.latitude : null,
    longitude: validation.complete ? validation.longitude : null,
    coordinatesSource: validation.complete ? form.coordinatesSource : null,
    coordinatesVerifiedAt: validation.verified ? now() : null,
    walletLocationRelevanceEnabled: form.walletLocationRelevanceEnabled === true,
  };
}

export function normalizeWalletLocationConfiguration(payload = {}) {
  const value = payload.configuration || payload.data?.configuration || payload.result?.configuration || payload;
  return {
    merchantId: value.merchantId || "",
    locationId: value.locationId || "",
    loyaltyProgramId: value.loyaltyProgramId || "",
    enabled: value.enabled === true,
    latitude: value.latitude ?? "",
    longitude: value.longitude ?? "",
    coordinatesSource: value.coordinatesSource || "",
    coordinatesVerifiedAt: value.coordinatesVerifiedAt || "",
    reconciliationRequired: value.reconciliationRequired === true,
  };
}

export function buildWalletLocationMutation(configuration) {
  const validation = validateWalletCoordinates(configuration);
  if (validation.errors.length) throw new Error(validation.errors[0]);
  return {
    locationId: configuration.locationId,
    loyaltyProgramId: configuration.loyaltyProgramId,
    enabled: configuration.enabled === true,
    ...(validation.complete ? {
      latitude: validation.latitude,
      longitude: validation.longitude,
      coordinatesSource: configuration.coordinatesSource,
    } : {}),
  };
}

export function walletCoordinateSourceLabel(value) {
  return WALLET_COORDINATE_SOURCES.find((source) => source.value === value)?.label || "Not verified";
}
