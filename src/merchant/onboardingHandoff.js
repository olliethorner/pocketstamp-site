const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const merchant = /^ps-[a-f0-9-]{36}$/;
export const handoffStorageKey = 'pocketstamp.merchant.onboarding.v1';
const failure = (status, code) => Object.assign(new Error(code), { status, code });
export function hasOnboardingHandoff(storage) {
  try { return storage.getItem(handoffStorageKey) !== null; } catch { return false; }
}
export function clearOnboardingHandoff(storage) {
  try { storage.removeItem(handoffStorageKey); } catch { /* An unavailable store remains isolated. */ }
}

// JWT fields only fence session changes; the server still authenticates every
// request and independently binds this purchase to the authenticated owner.
export function sessionIdentity(session) {
  try {
    const payload = JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!uuid.test(payload.sub) || !uuid.test(payload.session_id) || session.user?.id !== payload.sub
      || !Number.isFinite(payload.exp) || payload.exp <= 0) return null;
    return { userId: payload.sub, sessionId: payload.session_id, expiresAt: payload.exp * 1000 };
  } catch { return null; }
}
export function readOnboardingHandoff(storage, now = Date.now) {
  try {
    const item = JSON.parse(storage.getItem(handoffStorageKey));
    if (item?.version !== 1 || !['pending', 'active'].includes(item.state) || !uuid.test(item.userId)
      || !uuid.test(item.sessionId) || !uuid.test(item.purchaseId) || !merchant.test(item.merchantId)
      || !Number.isFinite(item.createdAt) || item.createdAt > now()
      || (item.state === 'pending' && now() - item.createdAt > 600000)) return null;
    return item;
  } catch { return null; }
}
export async function beginOnboardingHandoff({ auth, purchaseId, merchantId, storage, locks, now = Date.now }) {
  if (!auth || typeof locks?.request !== 'function') throw failure(503, 'handoff_unavailable');
  if (!uuid.test(purchaseId) || !merchant.test(merchantId)) throw failure(409, 'handoff_mismatch');
  const { data, error } = await auth.session();
  const identity = !error && sessionIdentity(data?.session);
  if (!identity || identity.expiresAt <= now()) throw failure(401, 'session_expired');
  const item = { version: 1, state: 'pending', userId: identity.userId, sessionId: identity.sessionId,
    purchaseId, merchantId, createdAt: now() };
  storage.setItem(handoffStorageKey, JSON.stringify(item));
  return item;
}

export async function verifyHandoffAccess({ handoff, token, access, fetchImpl = fetch }) {
  if (access?.ok !== true || access.merchantContext?.merchantId !== handoff.merchantId)
    throw failure(401, 'handoff_mismatch');
  let response;
  try {
    response = await fetchImpl(`/api/onboarding/purchases/${handoff.purchaseId}/provisioning/activation`, {
      method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch { throw failure(503, 'handoff_unavailable'); }
  if (!response.ok) throw failure([401, 403, 404].includes(response.status) ? 401 : 503, 'handoff_unavailable');
  let value;
  try { value = await response.json(); } catch { throw failure(503, 'handoff_unavailable'); }
  if (value?.ok !== true || value.schemaVersion !== 1 || value.purchaseId !== handoff.purchaseId
    || value.activation?.state !== 'activated' || value.activation.accessReady !== true
    || value.activation.merchantId !== handoff.merchantId) throw failure(401, 'handoff_mismatch');
}

export function createOnboardingMerchantSession({ auth, handoff, storage, locks, changed = () => {}, now = Date.now,
  verifyAccess = verifyHandoffAccess }) {
  let current = null, epoch = 0, subscription = null, stopped = false, inFlight = null;
  const matches = session => {
    const identity = sessionIdentity(session);
    return identity && identity.userId === handoff.userId && identity.sessionId === handoff.sessionId ? identity : null;
  };
  function clear() {
    epoch++; stopped = true; current = null;
    // Keep a tab-local signed-out marker: reloading after logout must not revive
    // a different merchant's older session from the shared merchant store.
    try { storage.setItem(handoffStorageKey, JSON.stringify({ version: 1, state: 'signed_out' })); }
    catch { /* View/dispatch fencing must still complete. */ }
    changed(null);
  }
  function accept(session) {
    const identity = matches(session);
    if (!identity) { clear(); throw failure(401, 'session_changed'); }
    const next = { accessToken: session.access_token, expiresAt: identity.expiresAt,
      authSessionId: identity.sessionId, refreshManaged: true, source: 'onboarding' };
    if (current?.accessToken !== next.accessToken || current.expiresAt !== next.expiresAt) {
      current = next; changed(next);
    }
    return current;
  }
  function renew() {
    if (stopped) return Promise.reject(failure(401, 'session_expired'));
    if (typeof locks?.request !== 'function') return Promise.reject(failure(503, 'session_refresh_unavailable'));
    if (inFlight) return inFlight;
    const started = epoch;
    // getSession itself rotates expiring sessions under the SDK's shared lock.
    // A second tab reads the first tab's rotation; there is no second manager
    // making a competing refresh request or storing a second refresh token.
    const pending = (async () => {
      const { data, error } = await auth.session();
      if (started !== epoch || stopped) throw failure(409, 'session_changed');
      if (error) throw failure(error.status === 400 || error.status === 401 ? 401 : 503, 'session_refresh_unavailable');
      const next = accept(data?.session);
      if (next.expiresAt <= now()) throw failure(503, 'session_refresh_unavailable');
      return next;
    })().finally(() => { if (inFlight === pending) inFlight = null; });
    inFlight = pending;
    return inFlight;
  }
  async function start() {
    epoch++; stopped = false;
    const started = epoch;
    subscription?.unsubscribe();
    subscription = auth.subscribe(session => {
      if (stopped || started !== epoch) return;
      // Keep SDK event callbacks synchronous: requesting the SDK lock from
      // inside a callback would deadlock the refresh operation that emitted it.
      try { accept(session); } catch { /* clear() already fenced the old view. */ }
    });
    return renew();
  }
  function dispose() { epoch++; stopped = true; inFlight = null; subscription?.unsubscribe(); subscription = null; }
  async function token(expectedToken) {
    if (expectedToken) {
      const expected = sessionIdentity({ access_token: expectedToken, user: { id: handoff.userId } });
      if (!expected || expected.sessionId !== handoff.sessionId) throw failure(409, 'session_changed');
    }
    return (await renew()).accessToken;
  }
  async function validateAccess(access, accessToken) {
    const started = epoch;
    await verifyAccess({ handoff, token: accessToken, access });
    if (stopped || started !== epoch || current?.accessToken !== accessToken) throw failure(409, 'session_changed');
    storage.setItem(handoffStorageKey, JSON.stringify({ ...handoff, state: 'active' }));
  }
  async function logout() {
    clear();
    // Public SDK signOut owns local-session removal and broadcasts the result.
    // No manual merchant endpoint rotates or revokes this shared SDK session.
    await auth.signOut();
  }
  return { source: 'onboarding', start, dispose, read: () => current, clear, renew, token, validateAccess, logout,
    isCurrent: accessToken => !stopped && current?.accessToken === accessToken };
}
