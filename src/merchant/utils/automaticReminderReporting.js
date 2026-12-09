const validCount = value => Number.isInteger(value) && value >= 0;

// Never turn an old/missing API response into a reassuring zero state.
export function getAutomaticReminderReport(summary) {
  const report = summary?.reporting;
  const month = report?.thisMonth;
  const earlier = report?.beforeThisMonth;
  const monthlyKeys = ["failed", "delivery_unknown", "partially_delivered", "suppressed", "skipped"];
  const totalKeys = ["automatedRemindersSentThisMonth", "scheduledReminderDeliveries", "failed", "deliveryUnknown", "partiallyDelivered"];
  if (report?.version !== 1 || !month || !earlier || !monthlyKeys.every(key => validCount(month[key])) ||
      !monthlyKeys.slice(0, 3).every(key => validCount(earlier[key])) ||
      !totalKeys.every(key => validCount(summary[key])) || !validCount(report.retrying) ||
      !report.period?.timezone || !Number.isFinite(Date.parse(report.period.start)) ||
      !Number.isFinite(Date.parse(report.period.end))) return null;
  // Separate calls may observe a transition while a worker finishes. Avoid
  // inventing negative earlier-history counts or contradictory retry totals.
  if (month.failed + earlier.failed > summary.failed || month.delivery_unknown + earlier.delivery_unknown > summary.deliveryUnknown ||
      month.partially_delivered + earlier.partially_delivered > summary.partiallyDelivered || report.retrying > summary.scheduledReminderDeliveries) return null;
  return {
    sent: summary.automatedRemindersSentThisMonth,
    waiting: summary.scheduledReminderDeliveries,
    retrying: report.retrying,
    timezone: report.period.timezone,
    month,
    earlier,
    // Old uncertain outcomes are not silently declared resolved at a month
    // boundary. Known historical failures, however, are not a current alert.
    needsSupport: month.failed + month.partially_delivered + month.delivery_unknown + earlier.delivery_unknown > 0,
    unconfirmed: month.delivery_unknown + earlier.delivery_unknown,
  };
}

export function reminderCount(count, singular, plural = `${singular}s`) {
  return `${count.toLocaleString("en-GB")} ${count === 1 ? singular : plural}`;
}
