export function validCafeLocation(value) {
  return value === null || Boolean(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === 4 && value.confirmed === true &&
    typeof value.latitude === "number" && Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90 && Number(value.latitude.toFixed(6)) === value.latitude &&
    typeof value.longitude === "number" && Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180 && Number(value.longitude.toFixed(6)) === value.longitude &&
    typeof value.accuracyMeters === "number" && Number.isInteger(value.accuracyMeters) && value.accuracyMeters >= 0 && value.accuracyMeters <= 100);
}

export function sameField(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => Object.hasOwn(b, k) && a[k] === b[k]);
}
export function capturedCafeLocation(position) {
  const c = position?.coords;
  const value = { latitude: typeof c?.latitude === "number" ? Number(c.latitude.toFixed(6)) : null, longitude: typeof c?.longitude === "number" ? Number(c.longitude.toFixed(6)) : null, accuracyMeters: typeof c?.accuracy === "number" && c.accuracy >= 0 ? Math.ceil(c.accuracy) : null, confirmed: true };
  if (!validCafeLocation(value)) throw Error("Your location isn’t accurate enough yet. Move near a window or try again outside your business.");
  // Named coordinates, never an ambiguous positional [x,y] pair.
  return value;
}
export function locationMapUrl(point) {
  if (!validCafeLocation(point) || point === null) return null;
  return `https://www.openstreetmap.org/?mlat=${point.latitude}&mlon=${point.longitude}#map=18/${point.latitude}/${point.longitude}`;
}
