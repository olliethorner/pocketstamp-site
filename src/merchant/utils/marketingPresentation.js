export function getReminderStats(summary) {
  const count = key => Number.isInteger(summary?.[key]) && summary[key] >= 0 ? summary[key] : 0;
  return { sentThisMonth: count("automatedRemindersSentThisMonth"), scheduled: count("scheduledReminderDeliveries"), sending: count("sending"), suppressed: count("suppressed"), failed: count("failed"), deliveryUnknown: count("deliveryUnknown"), partiallyDelivered: count("partiallyDelivered") };
}
export function getReminderStatusPresentation(event) {
  const status = typeof event === "string" ? event : event?.status;
  const labels = { scheduled: "Scheduled", sending: "Sending", sent: "Sent to Wallet/provider", suppressed: "Suppressed — no longer relevant", skipped: "Skipped", failed: "Failed", delivery_unknown: "Outcome uncertain — needs attention", partially_delivered: "Partially delivered" };
  return labels[status] || "Outcome uncertain — needs attention";
}
export function getReminderTypeLabel(type) {
  return { halfway: "Halfway", almost_there: "Almost there", reward_ready: "Reward ready", birthday: "Birthday", win_back: "Win-back" }[type] || "Loyalty reminder";
}

export function getReminderBehaviours(birthdayRewardsEnabled) {
  return [
    ["Halfway reminder", "A timely reminder when a customer reaches the halfway point."],
    ["Almost-there reminder", "A nudge when a customer is close to their next reward."],
    ["Reward-ready reminder", "Lets a customer know when their reward is ready."],
    [
      "Birthday reminder",
      birthdayRewardsEnabled
        ? "Birthday rewards are enabled for this loyalty programme."
        : "Available when birthday rewards are enabled for the loyalty programme.",
    ],
    ["Win-back reminder", "A gentle prompt after a period without a visit."],
  ];
}

export function canCancelCampaign(campaign, canManage) {
  return Boolean(canManage && campaign?.status === "scheduled");
}
