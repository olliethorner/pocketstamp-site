// Device kind comes from server-side credential history, never names or agents.
export function counterDeviceKind(device) {
  if (device?.kind === "software") return "Software Scanner";
  if (device?.kind === "hardware") return "Dedicated hardware";
  if (device?.kind === "mixed") return "Software Scanner + dedicated hardware";
  return "Existing counter device";
}
export function counterDeviceLastUsed(device, now = new Date()) {
  if (!device?.lastSeenAt) return "No activity recorded";
  const seen = new Date(device.lastSeenAt);
  if (!Number.isFinite(seen.getTime()) || seen > now) return "Last used unavailable";
  const day = date => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (day(seen) === day(now)) return "Last used today";
  const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
  if (day(seen) === day(yesterday)) return "Last used yesterday";
  return `Last used ${seen.toLocaleDateString(undefined, { day: "numeric", month: "short", year: seen.getFullYear() !== now.getFullYear() ? "numeric" : undefined })}`;
}
