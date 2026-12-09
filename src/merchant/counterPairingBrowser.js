// Setup capabilities live only in this tab while recovering an uncertain request.
// Permanent scanner authentication remains in the existing HttpOnly API cookie.
export const COUNTER_PAIRING_STORAGE_KEY = "pocketstamp.scanner.pairing.v1";
export const COUNTER_HANDOFF_KEY = "pocketstamp.scanner.handoff.v1";
export const OWNER_AUTH_STORAGE_KEYS = Object.freeze([
  "pocketstampMerchantAccessToken",
  "pocketstampAdminSession",
  "pocketstamp.onboarding.auth.v1",
  "pocketstamp.onboarding.auth.v1-code-verifier",
  "pocketstamp.onboarding.auth.v1-user",
]);
const CAPABILITY = /^pspair_[A-Za-z0-9_-]{43}$/;
const PROOF = /^[A-Za-z0-9_-]{43}$/;
function setupError(code) { const error = new Error(code); error.code = code; return error; }
function randomBrowserProof(browser) {
  const bytes = new Uint8Array(32);
  browser.crypto.getRandomValues(bytes);
  return browser.btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function savedAttempt(browser) {
  const saved = JSON.parse(browser.sessionStorage.getItem(COUNTER_PAIRING_STORAGE_KEY) || "null");
  return saved && CAPABILITY.test(saved.pairingCredential) && PROOF.test(saved.retrySecret) ? saved : null;
}
export function prepareCounterBrowser(browser = window) {
  try {
    // Exact local keys only: do not sign the owner out on their other devices.
    let changed = false;
    for (const storage of [browser.localStorage, browser.sessionStorage]) {
      for (const key of OWNER_AUTH_STORAGE_KEYS) {
        if (storage.getItem(key) !== null) changed = true;
        storage.removeItem(key);
        if (storage.getItem(key) !== null) throw setupError("counter_storage_unavailable");
      }
    }
    if (changed || !browser.localStorage.getItem(COUNTER_HANDOFF_KEY)) {
      browser.localStorage.setItem(COUNTER_HANDOFF_KEY, `${Date.now()}:${browser.crypto.randomUUID()}`);
    }
    if (!browser.localStorage.getItem(COUNTER_HANDOFF_KEY)) throw setupError("counter_storage_unavailable");
  } catch { throw setupError("counter_storage_unavailable"); }
}
export function installCounterHandoffListener(browser = window) {
  let initialHandoff = null;
  try { initialHandoff = browser.localStorage.getItem(COUNTER_HANDOFF_KEY); } catch { /* No prior handoff. */ }
  const ownerSurface = () => /^\/(merchant(?:\/|$)|admin(?:\/|$)|get-started(?:\/|$))/.test(browser.location.pathname)
    && !/^\/merchant\/scanner\/?$/.test(browser.location.pathname);
  function handoff(event) {
    if (event.key !== COUNTER_HANDOFF_KEY || !event.newValue) return;
    // Other tabs can retain access tokens in memory after local storage clears.
    if (ownerSurface()) browser.location.reload();
  }
  function restore(event) {
    if (!event.persisted || !ownerSurface()) return;
    // The initiating tab receives no storage event. Its history cache must not
    // restore the old authenticated React tree after the counter handoff.
    try {
      const current = browser.localStorage.getItem(COUNTER_HANDOFF_KEY);
      if (current && current !== initialHandoff) browser.location.reload();
    } catch { browser.location.reload(); }
  }
  browser.addEventListener("storage", handoff);
  browser.addEventListener("pageshow", restore);
  return () => { browser.removeEventListener("storage", handoff); browser.removeEventListener("pageshow", restore); };
}
export function createCounterPairingEntry(browser = window) {
  const fragment = new URLSearchParams(browser.location.hash.slice(1));
  let attempt = null, error = null, pending = null, configured = false;
  if (fragment.has("pair")) {
    const pairingCredential = fragment.get("pair");
    // Remove it before any asynchronous work, API request or third-party load.
    browser.history.replaceState({}, "", browser.location.pathname);
    if (!CAPABILITY.test(pairingCredential) || fragment.has("launch")) {
      try { browser.sessionStorage.removeItem(COUNTER_PAIRING_STORAGE_KEY); } catch { /* Fail closed below. */ }
      error = setupError("pairing_unavailable");
    }
    else {
      try {
        const previous = savedAttempt(browser);
        attempt = previous?.pairingCredential === pairingCredential ? previous : { pairingCredential, retrySecret: randomBrowserProof(browser) };
        browser.sessionStorage.setItem(COUNTER_PAIRING_STORAGE_KEY, JSON.stringify(attempt));
        if (browser.sessionStorage.getItem(COUNTER_PAIRING_STORAGE_KEY) !== JSON.stringify(attempt)) throw new Error("storage");
      } catch { error = setupError("counter_storage_unavailable"); }
    }
  } else {
    try { attempt = savedAttempt(browser); }
    catch { /* An ordinary legacy scanner does not require setup storage. */ }
  }
  try { configured = Boolean(browser.localStorage.getItem(COUNTER_HANDOFF_KEY)); } catch { /* Detected during setup. */ }
  return {
    get isCounterBrowser() { return Boolean(attempt || error || configured); },
    get canExchangeLegacyLaunch() { return !attempt && !error; },
    async prepare(exchange, confirmExisting) {
      if (error) throw error;
      if (pending) return pending;
      pending = (async () => {
        if (attempt) {
          const established = await exchange(attempt);
          // Do not show Ready while an owner/admin session remains accessible.
          prepareCounterBrowser(browser);
          browser.sessionStorage.removeItem(COUNTER_PAIRING_STORAGE_KEY);
          if (browser.sessionStorage.getItem(COUNTER_PAIRING_STORAGE_KEY)) throw setupError("counter_storage_unavailable");
          attempt = null;
          configured = true;
          if (established?.device) rememberCounterSetup(established.device, browser);
        } else if (configured) {
          if (confirmExisting) await confirmExisting();
          prepareCounterBrowser(browser);
        }
      })();
      try { return await pending; } finally { pending = null; }
    },
  };
}
export function counterSetupMessage(error) {
  if (error?.code === "counter_cookie_unconfirmed") return "This counter was saved, but this browser hasn’t confirmed its connection. Allow website cookies, then try again in this tab.";
  if (error?.code === "counter_storage_unavailable") return "This browser couldn't finish safe counter setup. Use a normal browser window with website storage allowed, then try again.";
  if (error?.code === "pairing_unavailable" || [401,403,410].includes(error?.status)) return "This setup link has expired, already been used, or this counter is no longer connected. Ask the business owner to create a new setup link.";
  return "We couldn't finish connecting this counter. Your setup is saved in this tab. Check your connection and try again.";
}

export const COUNTER_CURRENT_SETUP_KEY = "pocketstamp.scanner.current-setup.v1";
export const COUNTER_SETUP_COMPLETE_KEY = "pocketstamp.scanner.setup-complete.v1";
const currentSetups = new WeakMap();
export function verifyCounterCookie(payload, expected) {
  const device = payload?.device || payload;
  if (!expected?.id || (device?.deviceId || device?.id) !== expected.id ||
      expected.locationId && device.locationId !== expected.locationId) throw setupError("counter_cookie_unconfirmed");
  return device;
}
export function rememberCounterSetup(device, browser = window) {
  if (!device?.id) return;
  browser.sessionStorage.setItem(COUNTER_SETUP_COMPLETE_KEY, JSON.stringify({deviceId:device.id,deviceName:device.deviceName}));
}
export function counterSetupCompletion(device, browser = window) {
  try {
    const value = JSON.parse(browser.sessionStorage.getItem(COUNTER_SETUP_COMPLETE_KEY) || "null");
    return value?.deviceId === (device?.deviceId || device?.id) ? value : null;
  } catch { return null; }
}
export function dismissCounterSetupCompletion(browser = window) {
  try { browser.sessionStorage.removeItem(COUNTER_SETUP_COMPLETE_KEY); } catch { /* Non-authoritative presentation only. */ }
}
export async function setupCurrentCounterBrowser({accessToken,locationId,deviceName}, browser = window) {
  if (currentSetups.has(browser)) return currentSetups.get(browser);
  const pending = (async () => {
    let attempt;
    try {
      attempt = JSON.parse(browser.sessionStorage.getItem(COUNTER_CURRENT_SETUP_KEY) || "null");
      if (attempt && (!PROOF.test(attempt.retrySecret) || typeof attempt.locationId !== "string" || typeof attempt.deviceName !== "string")) throw setupError("counter_storage_unavailable");
      if (attempt && (attempt.locationId !== locationId || attempt.deviceName !== deviceName)) throw setupError("counter_setup_pending");
      if (!attempt) {
        attempt = {locationId,deviceName,retrySecret:randomBrowserProof(browser)};
        browser.sessionStorage.setItem(COUNTER_CURRENT_SETUP_KEY, JSON.stringify(attempt));
        if (browser.sessionStorage.getItem(COUNTER_CURRENT_SETUP_KEY) !== JSON.stringify(attempt)) throw setupError("counter_storage_unavailable");
      }
    } catch (error) { throw error?.code ? error : setupError("counter_storage_unavailable"); }
    // Same-origin exchange is essential: the cookie belongs to this website,
    // while legacy owner API reads may use the backend origin directly.
    const response = await browser.fetch("/api/merchant/scanner/setup", {
      method:"POST",credentials:"include",headers:{"Content-Type":"application/json",Authorization:`Bearer ${accessToken}`},
      body:JSON.stringify(attempt),signal:AbortSignal.timeout(15000),
    });
    let result;
    try { result = await response.json(); } catch { throw setupError("counter_setup_uncertain"); }
    if (!response.ok) {
      if (response.status === 410 && result?.result === "setup_expired") browser.sessionStorage.removeItem(COUNTER_CURRENT_SETUP_KEY);
      const error = setupError(result?.result || "counter_setup_uncertain"); error.status = response.status; throw error;
    }
    if (!result?.device?.id) throw setupError("counter_setup_uncertain");
    const check = await browser.fetch("/api/merchant/scanner/device", {credentials:"include",signal:AbortSignal.timeout(10000)});
    if (!check.ok) throw setupError("counter_cookie_unconfirmed");
    verifyCounterCookie(await check.json(), result.device);
    // Keep the owner session until the SAME browser proves its cookie works.
    prepareCounterBrowser(browser);
    browser.sessionStorage.removeItem(COUNTER_CURRENT_SETUP_KEY);
    if (browser.sessionStorage.getItem(COUNTER_CURRENT_SETUP_KEY)) throw setupError("counter_storage_unavailable");
    rememberCounterSetup(result.device, browser);
    browser.location.assign("/merchant/scanner");
    return result;
  })();
  currentSetups.set(browser,pending);
  try { return await pending; } finally { currentSetups.delete(browser); }
}
export function currentCounterSetupMessage(error) {
  if (error?.code === "counter_storage_unavailable") return "This browser couldn’t finish safe setup. Allow website storage in a normal browser window, then try again.";
  if (error?.code === "counter_setup_pending") return "An earlier setup still needs to be checked. Keep its saved counter name and location, then try again.";
  if (error?.code === "counter_cookie_unconfirmed") return "This device was saved, but this browser hasn’t confirmed its connection. Allow website cookies, then check this device again.";
  if ([401,403].includes(error?.status)) return "Sign in with the business owner’s account to set up this device.";
  if (error?.status === 410) return "This setup attempt has expired or was revoked. Check your counter devices before starting a new setup.";
  return "We lost the connection while setting up this device. Check this device again before starting another setup.";
}
export function readCurrentCounterSetup(browser = window) {
  try {
    const saved = JSON.parse(browser.sessionStorage.getItem(COUNTER_CURRENT_SETUP_KEY) || "null");
    return saved && PROOF.test(saved.retrySecret) && typeof saved.locationId === "string" && typeof saved.deviceName === "string"
      ? {locationId:saved.locationId,deviceName:saved.deviceName} : null;
  } catch { return null; }
}
export async function openCurrentCounterScanner({expectedDeviceId}, browser = window) {
  const response = await browser.fetch("/api/merchant/scanner/device",{credentials:"include",signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw setupError("counter_cookie_unconfirmed");
  verifyCounterCookie(await response.json(), {id:expectedDeviceId});
  prepareCounterBrowser(browser);
  browser.location.assign("/merchant/scanner");
}
