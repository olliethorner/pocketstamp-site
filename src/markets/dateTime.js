// Resolve a wall-clock input in an explicit IANA zone. Reject DST gaps/overlaps
// rather than silently moving a campaign by an hour or using the operator's device.
export function localDateTimeToIso(value, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) throw Error("Choose a valid business-local date and time.");
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  function parts(ms) { return Object.fromEntries(formatter.formatToParts(new Date(ms)).filter(p => p.type !== "literal").map(p => [p.type, Number(p.value)])); }
  const offsets = new Set();
  for (let hours = -36; hours <= 36; hours += 6) {
    const instant = naive + hours * 3600000, p = parts(instant);
    offsets.add(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - instant);
  }
  const matches = [...offsets].map(offset => naive - offset).filter(ms => {
    const p = parts(ms); return p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute;
  });
  if (matches.length !== 1) throw Error("This time falls in a daylight-saving clock change. Choose another time.");
  return new Date(matches[0]).toISOString();
}
