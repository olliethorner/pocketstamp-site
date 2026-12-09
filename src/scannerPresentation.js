// Presentation only. Never infer the business timezone from its country or name.
export function getScannerTimeContext(device = {}, deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const valid = value => {
    if (!value || typeof value !== 'string') return false;
    try { new Intl.DateTimeFormat('en-GB', { timeZone: value }).format(0); return true; } catch { return false; }
  };
  const cafeTimezone = [device.locationTimezone, device.location?.timezone, device.merchantTimezone, device.merchant?.timezone].find(valid);
  const timeZone = cafeTimezone || (valid(deviceTimezone) ? deviceTimezone : 'UTC');
  return { timeZone, label: `${cafeTimezone ? 'Business' : 'Device'} time · ${timeZone.replaceAll('_', ' ')}` };
}

export function formatScannerTimestamp(value, { timeZone = 'UTC' } = {}) {
  if (!value) return { text: 'Time unavailable', full: 'Time unavailable', iso: undefined };
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return { text: 'Time unavailable', full: 'Time unavailable', iso: undefined };
  // Full date remains truthful on a counter left open overnight. Keep seconds
  // and the DST offset in the accessible full timestamp, not the visual feed.
  const day = new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'short' }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
  const full = new Intl.DateTimeFormat('en-GB', { timeZone, year:'numeric', month:'long', day:'numeric', hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'longOffset',hourCycle:'h23' }).format(date);
  return { text: `${day} · ${time}`, full: `${full} (${timeZone})`, iso: date.toISOString() };
}
