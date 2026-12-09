// One refresh per stored session across effects and tabs. Web Locks serializes
// token rotation; storage comparisons fence logout and a newer sign-in.
export function readStoredMerchantSession(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key));
    if (!value?.accessToken) return null;
    let jwtExpiry;
    try {
      const payload = JSON.parse(atob(value.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if (Number.isFinite(payload.exp) && payload.exp > 0) jwtExpiry = payload.exp * 1000;
    } catch { /* Opaque tokens require an explicitly stored expiry. */ }
    const expiresAt = Number.isFinite(value.expiresAt) ? Math.min(value.expiresAt, jwtExpiry || Infinity) : jwtExpiry || 0;
    // Expiry is only a conservative dispatch bound, never authentication. /me
    // and the resource APIs still verify the bearer with the Auth provider.
    return { ...value, expiresAt };
  } catch { return null; }
}

export function createMerchantSessionManager({ storage, key, refresh, locks, now = Date.now, changed = () => {} }) {
  let inFlight = null, epoch = 0;
  const error = (status, code) => Object.assign(new Error(code), { status, code });
  const read = () => readStoredMerchantSession(storage, key);
  function save(session) {
    epoch++;
    const next = { ...session, authSessionId: session.authSessionId || globalThis.crypto.randomUUID() };
    storage.setItem(key, JSON.stringify(next)); changed(next);
  }
  function clear() { epoch++; storage.removeItem(key); changed(null); }
  function renew(expected = read()) {
    if (inFlight) return inFlight;
    if (!expected?.refreshToken) return Promise.reject(error(401, "session_expired"));
    // An unsafe cross-tab rotation fallback could revoke the whole token family.
    // Keep credentials for explicit recovery on browsers without Web Locks.
    if (typeof locks?.request !== "function") return Promise.reject(error(503, "session_refresh_unavailable"));
    const started = epoch;
    inFlight = locks.request(`pocketstamp:merchant-session:${key}`, async () => {
      const current = read();
      if (!current || started !== epoch) throw error(409, "session_changed");
      if (current.refreshToken !== expected.refreshToken) {
        if (!expected.authSessionId || current.authSessionId !== expected.authSessionId) throw error(409, "session_changed");
        changed(current); return current;
      }
      let payload;
      try { payload = await refresh(current.refreshToken); }
      catch (failure) {
        if (failure?.status === 401 && started === epoch && read()?.refreshToken === current.refreshToken) clear();
        throw failure;
      }
      const value = payload?.session;
      if (!value?.accessToken || !value?.refreshToken || !Number.isFinite(Number(value.expiresIn)) || Number(value.expiresIn) <= 0)
        throw error(503, "session_refresh_unavailable");
      if (started !== epoch || read()?.refreshToken !== current.refreshToken) throw error(409, "session_changed");
      const next = { accessToken: value.accessToken, refreshToken: value.refreshToken, expiresAt: now() + Number(value.expiresIn) * 1000,
        authSessionId: current.authSessionId || globalThis.crypto.randomUUID() };
      save(next);
      return next;
    }).finally(() => { inFlight = null; });
    return inFlight;
  }
  async function token(expectedToken, force = false) {
    let current = read();
    if (!current) throw error(401, "session_expired");
    if (expectedToken && current.accessToken !== expectedToken) throw error(409, "session_changed");
    if (force || !Number.isFinite(current.expiresAt) || current.expiresAt <= now()) current = await renew(current);
    if (!current || current.expiresAt <= now() || read()?.accessToken !== current.accessToken) throw error(503, "session_refresh_unavailable");
    return current.accessToken;
  }
  return { read, save, clear, renew, token, isCurrent: token => read()?.accessToken === token };
}
