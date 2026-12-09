import { PUBLIC_LAUNCH_PREVIEW } from "../../publicLaunchPreview.js";
// Normal builds retain the existing API; the dedicated preview uses its isolated same-origin proxy.
const localBackend = import.meta.env?.DEV && /^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(import.meta.env.VITE_POCKETSTAMP_BACKEND_URL || "")
  ? import.meta.env.VITE_POCKETSTAMP_BACKEND_URL : null;
const API_BASE_URL = PUBLIC_LAUNCH_PREVIEW ? "" : localBackend || "https://pocketstamp-wallet-backend-production.up.railway.app";

let sessionAuthority = null;
export function setMerchantSessionAuthority(authority) {
  sessionAuthority = authority;
  return () => { if (sessionAuthority === authority) sessionAuthority = null; };
}
let authenticationFailureHandler = null;
let authenticationFailureNotified = false;

export function isMerchantAuthenticationError(error) {
  return error?.status === 401;
}

export function setMerchantAuthenticationFailureHandler(handler) {
  authenticationFailureHandler = typeof handler === "function" ? handler : null;
  authenticationFailureNotified = false;

  return () => {
    if (authenticationFailureHandler === handler) {
      authenticationFailureHandler = null;
      authenticationFailureNotified = false;
    }
  };
}

export function resetMerchantAuthenticationFailure() {
  authenticationFailureNotified = false;
}

function notifyAuthenticationFailure(error) {
  if (
    !isMerchantAuthenticationError(error) ||
    !authenticationFailureHandler ||
    authenticationFailureNotified
  ) {
    return;
  }

  authenticationFailureNotified = true;
  authenticationFailureHandler(error);
}

async function requestMerchantJson(path, options = {}, { authenticated = false, authenticatedToken = null } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const text = await response.text();
  let payload;

  try {
    payload = text ? JSON.parse(text) : null;
  } catch (parseError) {
    parseError.status = response.status;
    parseError.responseText = text;
    if (authenticated && (!sessionAuthority || sessionAuthority.isCurrent(authenticatedToken))) notifyAuthenticationFailure(parseError);
    throw parseError;
  }

  if (!response.ok) {
    const message =
      payload?.error ||
      payload?.message ||
      "Something went wrong. Please try again.";
    const error = new Error(message);
    error.status = response.status;
    error.code = payload?.result || null;
    error.responseText = text;
    if (authenticated && (!sessionAuthority || sessionAuthority.isCurrent(authenticatedToken))) notifyAuthenticationFailure(error);
    throw error;
  }

  return payload;
}

function withMerchantSession(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

async function requestAuthenticatedMerchantJson(accessToken, path, options = {}) {
  if (sessionAuthority) accessToken = await sessionAuthority.token(accessToken);
  return requestMerchantJson(
    path,
    {
      ...options,
      headers: {
        ...withMerchantSession(accessToken),
        ...options.headers,
      },
    },
    { authenticated: true, authenticatedToken: accessToken },
  );
}

export function loginMerchant(email, password) {
  return requestMerchantJson("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function refreshMerchantSession(refreshToken) {
  return requestMerchantJson("/api/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken }), signal: AbortSignal.timeout(15000) });
}

export function logoutMerchant(accessToken) {
  return requestMerchantJson("/api/auth/logout", { method: "POST", headers: withMerchantSession(accessToken) });
}

export function requestMerchantPasswordRecovery(email) {
  return requestMerchantJson("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

export function updateMerchantPassword(accessToken, password) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/auth/password", { method: "POST", body: JSON.stringify({ password }) });
}

export function fetchMerchantSetupInvite(token) {
  const params = new URLSearchParams({ token });
  return requestMerchantJson(`/api/merchant/setup?${params.toString()}`);
}

export function activateMerchantSetup({ token, name, password, confirmPassword }) {
  return requestMerchantJson("/api/merchant/setup", {
    method: "POST",
    body: JSON.stringify({ token, name, password, confirmPassword }),
  });
}

export function acceptExistingMerchantSetup({ token, password }) {
  return requestMerchantJson("/api/merchant/setup/accept-existing", { method: "POST", body: JSON.stringify({ token, password }) });
}

export function fetchMerchantMe(accessToken) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/auth/me");
}

export function fetchMerchantActivity(accessToken, { limit = 10, page = null, pageSize = null, period = null } = {}) {
  const params = new URLSearchParams();
  if (page !== null) params.set("page", String(page));
  if (pageSize !== null) params.set("pageSize", String(pageSize));
  else params.set("limit", String(limit));
  if (period) params.set("period", period);
  return requestAuthenticatedMerchantJson(accessToken, `/api/merchant/activity?${params.toString()}`);
}

export function fetchMerchantCustomers(
  accessToken,
  { search = "", status = "all", page = 1, pageSize = 10 } = {},
) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    status,
  });

  if (search.trim()) {
    params.set("search", search.trim());
  }

  return requestAuthenticatedMerchantJson(
    accessToken,
    `/api/merchant/customers?${params.toString()}`,
  );
}

export function fetchMerchantReminderSummary(accessToken) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/reminders/summary");
}

export function fetchMerchantDashboardSummary(accessToken) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/dashboard/summary");
}

export function fetchMerchantScannerLaunchOptions(accessToken) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/scanner/launch-options");
}

export function createMerchantScannerLaunch(accessToken, deviceId) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/scanner/launch-sessions", {
    method: "POST",
    body: JSON.stringify({ deviceId }),
  });
}

export function createNativeScannerProvisioningLaunch(accessToken, deviceId) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/scanner/native-provisioning/launch-sessions", {
    method: "POST",
    body: JSON.stringify({ deviceId }),
  });
}

export function fetchMerchantCampaigns(accessToken) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/campaigns");
}

export function createMerchantCampaign(accessToken, { message, scheduledAt }) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/campaigns", {
    method: "POST",
    body: JSON.stringify({ message, scheduledAt }),
  });
}

export function cancelMerchantCampaign(accessToken, campaignId) {
  return requestAuthenticatedMerchantJson(
    accessToken,
    `/api/merchant/campaigns/${encodeURIComponent(campaignId)}/cancel`,
    {
      method: "POST",
    },
  );
}

export function fetchCustomerSetup(token) { return requestAuthenticatedMerchantJson(token, "/api/merchant/customer-setup", { signal: AbortSignal.timeout(15000) }); }
export function completeCustomerSetup(token, kind) {
  if (!["scanner", "google"].includes(kind)) throw new Error("Invalid setup action");
  return requestAuthenticatedMerchantJson(token, `/api/merchant/customer-setup/${kind}`, { method:"POST", body:"{}", signal: AbortSignal.timeout(25000) });
}
export function fetchCustomerAsset(token, id) { return requestAuthenticatedMerchantJson(token, `/api/merchant/customer-setup/assets/${encodeURIComponent(id)}/url`, { signal: AbortSignal.timeout(15000) }); }

export function getMerchantRetention(accessToken) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/customer-setup/retention");
}
export function updateMerchantRetention(accessToken, change) {
  return requestAuthenticatedMerchantJson(accessToken, "/api/merchant/customer-setup/retention", { method: "PUT", body: JSON.stringify(change) });
}

export function fetchMerchantSubscription(accessToken) { return requestAuthenticatedMerchantJson(accessToken,"/api/merchant/subscription",{signal:AbortSignal.timeout(20000)}); }
export function cancelMerchantSubscription(accessToken,body) { return requestAuthenticatedMerchantJson(accessToken,"/api/merchant/subscription/cancel",{method:"POST",body:JSON.stringify(body),signal:AbortSignal.timeout(25000)}); }

export function fetchMerchantActivation(token, {signal} = {}) { return requestAuthenticatedMerchantJson(token, "/api/merchant/activation", {signal:signal || AbortSignal.timeout(15000)}); }
export function recordLaunchKitAccess(token, {signal} = {}) { return requestAuthenticatedMerchantJson(token, "/api/merchant/activation/launch-kit/access", {method:"POST",body:"{}",signal:signal || AbortSignal.timeout(15000)}); }
export function fetchLaunchKitAsset(token,id) { return requestAuthenticatedMerchantJson(token, `/api/merchant/activation/assets/${encodeURIComponent(id)}/url`, {signal:AbortSignal.timeout(15000)}); }
export function fetchCounterDevices(token) { return requestAuthenticatedMerchantJson(token, "/api/merchant/counter-devices", {signal:AbortSignal.timeout(15000)}); }
export function createCounterPairing(token, body) { return requestAuthenticatedMerchantJson(token, "/api/merchant/counter-devices/pairings", {method:"POST",body:JSON.stringify(body),signal:AbortSignal.timeout(15000)}); }
export function renameCounterDevice(token, id, body) { return requestAuthenticatedMerchantJson(token, `/api/merchant/counter-devices/${encodeURIComponent(id)}/rename`, {method:"POST",body:JSON.stringify(body),signal:AbortSignal.timeout(15000)}); }
export function revokeCounterDevice(token,id) { return requestAuthenticatedMerchantJson(token, `/api/merchant/counter-devices/${encodeURIComponent(id)}/revoke`, {method:"POST",body:"{}",signal:AbortSignal.timeout(15000)}); }

// Direction B reporting is on demand; existing endpoints remain compatible.
export function fetchMerchantReporting(accessToken, view, query = {}, signal) {
  const routes = { summary: '/api/merchant/analytics', history: '/api/merchant/analytics/history', activity: '/api/merchant/analytics/activity', customers: '/api/merchant/reporting/customers' };
  const { customerId, ...parameters } = query;
  const route = view === 'detail' ? `/api/merchant/reporting/customers/${encodeURIComponent(customerId)}` : routes[view];
  if (!route) throw new Error('Unknown report.');
  return requestAuthenticatedMerchantJson(accessToken, `${route}?${new URLSearchParams(parameters)}`, { signal });
}
