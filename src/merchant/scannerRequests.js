export function buildScannerScanRequest({ deviceToken, scanValue, requestId, birthdayPurchase }) {
  return { deviceToken, scanValue, requestId, birthdayRewardsSupported: true,
    ...(birthdayPurchase ? { action: "birthday_purchase", eventId: birthdayPurchase.eventId, birthdayRewardYear: birthdayPurchase.birthdayRewardYear } : {}) };
}

export function buildScannerLookupRequest({ deviceToken, scanValue, pass = {} }) {
  return {
    deviceToken,
    ...(scanValue ? { scanValue } : {}),
    ...pass,
  };
}

export function getScannerLookupIdentifier(source = {}, fallback = "") {
  return fallback || source.passSerial || source.passSerialNumber || source.serialNumber || source.customerId || source.scanValue || "";
}

export function buildScannerAdjustmentRequest({ deviceToken, stamps, note, requestId, pass = {} }) {
  return {
    deviceToken,
    stamps,
    stampCount: stamps,
    currentStamps: stamps,
    requestId,
    ...(note ? { note, reason: note } : {}),
    ...pass,
  };
}

export function buildScannerRedemptionRequest({ action = {}, requestId, rewardType, birthdayRewardYear }) {
  return { ...action, requestId, ...(rewardType === "birthday" ? { rewardType, birthdayRewardYear } : {}) };
}

export function buildScannerUndoRequest({ action = {} }) {
  return action;
}
