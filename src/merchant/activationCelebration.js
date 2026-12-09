export const CELEBRATION_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const CELEBRATION_VISIBLE_MS = 12000;

export function firstVisitMilestone(activation, now = Date.now()) {
  if (!activation || activation.legacy === true || activation.cohortEligible !== true
    || activation.complete !== true || activation.ready !== true) return null;
  const { merchantId, locationId, firstStampAt } = activation;
  if (![merchantId, locationId].every(value => typeof value === "string" && value.trim())
    || typeof firstStampAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(firstStampAt)) return null;
  const at = Date.parse(firstStampAt), age = now - at;
  if (!Number.isFinite(at) || !Number.isFinite(now) || age < 0 || age >= CELEBRATION_MAX_AGE_MS) return null;
  const key = `pocketstamp.activation.firstVisit.v1:${encodeURIComponent(merchantId)}:${encodeURIComponent(locationId)}`;
  return { key, identity: `${key}:${at}`, firstStampAt, expiresAt: at + CELEBRATION_MAX_AGE_MS };
}

export async function claimFirstVisit(milestone, isCurrent, browser = window) {
  // Defer the claim until after effect cleanup, including React Strict Mode's
  // setup/cleanup replay. An unmounted or hidden view must not consume it.
  await Promise.resolve();
  const claim = () => {
    try {
      if (!isCurrent() || browser.document.visibilityState === "hidden"
        || Date.now() >= milestone.expiresAt) return false;
      const storage = browser.localStorage;
      if (storage.getItem(milestone.key) !== null) return false;
      storage.setItem(milestone.key, milestone.firstStampAt);
      return storage.getItem(milestone.key) === milestone.firstStampAt;
    } catch {
      // This optional celebration must not repeat or break the dashboard when
      // the browser cannot retain a receipt.
      return false;
    }
  };
  try {
    // Coordinate simultaneous tabs where Web Locks is available.
    return browser.navigator?.locks?.request
      ? await browser.navigator.locks.request(milestone.key, claim)
      : claim();
  } catch { return false; }
}

export function startCelebrationCountdown(element, expiresAt, onExpire, browser = window) {
  const doc = browser.document;
  let remaining = CELEBRATION_VISIBLE_MS, startedAt = null, timer = null;
  let hovered = false, focused = element.contains(doc.activeElement), finished = false;
  const stop = () => {
    browser.clearTimeout(timer);
    timer = null;
    if (startedAt !== null) remaining = Math.max(0, remaining - (browser.performance.now() - startedAt));
    startedAt = null;
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    stop();
    onExpire();
  };
  const resume = () => {
    stop();
    if (finished) return;
    if (remaining <= 0 || Date.now() >= expiresAt) { finish(); return; }
    if (doc.visibilityState === "hidden" || hovered || focused) return;
    startedAt = browser.performance.now();
    timer = browser.setTimeout(finish, Math.min(remaining, expiresAt - Date.now()));
  };
  const enter = event => { if (event.pointerType === "mouse") { hovered = true; resume(); } };
  const leave = event => { if (event.pointerType === "mouse") { hovered = false; resume(); } };
  const focus = () => { focused = true; resume(); };
  const blur = event => { focused = element.contains(event.relatedTarget); resume(); };
  element.addEventListener("pointerenter", enter);
  element.addEventListener("pointerleave", leave);
  element.addEventListener("focusin", focus);
  element.addEventListener("focusout", blur);
  doc.addEventListener("visibilitychange", resume);
  // Freshness still expires even while someone pauses the reading timer.
  const expiry = browser.setTimeout(finish, Math.max(0, expiresAt - Date.now()));
  resume();
  return () => {
    finished = true;
    stop();
    browser.clearTimeout(expiry);
    element.removeEventListener("pointerenter", enter);
    element.removeEventListener("pointerleave", leave);
    element.removeEventListener("focusin", focus);
    element.removeEventListener("focusout", blur);
    doc.removeEventListener("visibilitychange", resume);
  };
}
