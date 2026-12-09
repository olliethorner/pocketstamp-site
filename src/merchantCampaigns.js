import { localDateTimeToIso } from "./markets/dateTime.js";
import { marketFor } from "./markets/market.js";
const STATUS_PRESENTATION = {
  scheduled: { label: "Scheduled", tone: "neutral" },
  processing: { label: "Sending", tone: "progress" },
  sent: { label: "Sent to Wallet", tone: "success" },
  cancelled: { label: "Cancelled", tone: "muted" },
  partially_failed: { label: "Partially delivered", tone: "warning" },
  failed: { label: "Failed", tone: "warning" },
  delivery_unknown: { label: "Outcome uncertain", tone: "warning" },
};
export const CAMPAIGN_MESSAGE_MAX_LENGTH = 250;
const COUNT_FIELDS = ["deliveredCount", "failedCount", "unknownCount", "pendingCount", "sendingCount", "skippedCount", "recipientCount", "partialCount"];
const isNonNegativeCount = value => Number.isInteger(value) && value >= 0;

export function getCampaignStatusPresentation(campaignOrStatus) {
  const campaign = typeof campaignOrStatus === "string" ? { status: campaignOrStatus } : campaignOrStatus || {};
  const status = campaign.status;
  if (["cancelled", "canceled"].includes(status)) return STATUS_PRESENTATION.cancelled;
  if (["scheduled", "pending"].includes(status)) return STATUS_PRESENTATION.scheduled;
  if (campaign.unknownCount > 0 || status === "delivery_unknown") return STATUS_PRESENTATION.delivery_unknown;
  if (status === "processing" && campaign.recipientCount === 0) return STATUS_PRESENTATION.delivery_unknown;
  if (campaign.pendingCount > 0 || campaign.sendingCount > 0) return STATUS_PRESENTATION.processing;
  const finished = ["sent", "completed", "partially_failed", "failed", "completed_with_failures"].includes(status) || campaign.completedAt || campaign.completed_at;
  if (!finished && ["processing", "sending", "partially_sent"].includes(status)) return STATUS_PRESENTATION.processing;
  if (campaign.partialCount > 0 || ["partially_failed", "completed_with_failures"].includes(status)) return STATUS_PRESENTATION.partially_failed;
  if (campaign.failedCount > 0 || status === "failed") return campaign.deliveredCount > 0 ? STATUS_PRESENTATION.partially_failed : STATUS_PRESENTATION.failed;
  if (["sent", "completed"].includes(status) && campaign.deliveredCount !== 0) return STATUS_PRESENTATION.sent;
  if (campaign.recipientCount > 0 && campaign.deliveredCount === campaign.recipientCount) return STATUS_PRESENTATION.sent;
  return STATUS_PRESENTATION.delivery_unknown;
}

export function canManageCampaigns(merchantContext) {
  return (merchantContext?.role === "owner" || merchantContext?.role === "manager") && merchantContext?.locationId === null;
}
export function getCampaignStatusLabel(value) { return getCampaignStatusPresentation(value).label; }
export function getCampaignDeliveredText(value, deliveredCount) {
  const campaign = typeof value === "string" ? { status: value, deliveredCount } : { ...value, ...(deliveredCount !== undefined ? { deliveredCount } : {}) };
  if (["scheduled", "pending", "cancelled", "canceled"].includes(campaign.status)) return "";
  const details = [];
  if (isNonNegativeCount(campaign.deliveredCount)) details.push(`Sent to ${campaign.deliveredCount} Wallet ${campaign.deliveredCount === 1 ? "card" : "cards"}`);
  for (const [field, label] of [["failedCount", "Failed for"], ["partialCount", "Partially sent for"], ["unknownCount", "Outcome uncertain for"], ["skippedCount", "Skipped for"]]) {
    if (isNonNegativeCount(campaign[field]) && campaign[field] > 0) details.push(`${label} ${campaign[field]}`);
  }
  return details.join(" · ") || (getCampaignStatusLabel(campaign) === "Sending" ? "Sending to Wallet…" : "");
}
export function normalizeCampaignRows(payload) {
  const rows = Array.isArray(payload) ? payload : payload?.campaigns;
  if (!Array.isArray(rows)) return [];
  return rows.map(campaign => {
    const counts = Object.fromEntries(COUNT_FIELDS.filter(key => isNonNegativeCount(campaign?.[key])).map(key => [key, campaign[key]]));
    const safe = { id: typeof campaign?.id === "string" ? campaign.id : "", message: typeof campaign?.message === "string" ? campaign.message : "", scheduledAt: typeof campaign?.scheduledAt === "string" ? campaign.scheduledAt : "", status: typeof campaign?.status === "string" ? campaign.status : "", ...counts };
    const presentation = getCampaignStatusPresentation(safe);
    return { ...safe, statusLabel: presentation.label, statusTone: presentation.tone, deliveredText: getCampaignDeliveredText(safe) };
  });
}

export function isFutureLocalDateTime(value, now = new Date(), timeZone) {
  if (!value) return false;
  try { const date = new Date(timeZone ? localDateTimeToIso(value, timeZone) : value);
    return !Number.isNaN(date.getTime()) && date.getTime() > now.getTime(); } catch { return false; }
}

export function toScheduledAtIso(value, timeZone) {
  return timeZone ? localDateTimeToIso(value, timeZone) : new Date(value).toISOString();
}

export function formatCampaignDateTime(value, { timezone, country } = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(marketFor(country)?.locale, {
    ...(timezone ? { timeZone: timezone } : {}),
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
