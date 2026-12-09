import {
  makePatch,
  parseDraftResponse,
  uuidPattern,
} from "./onboardingContract.js";
export class OnboardingApiError extends Error {
  constructor(code, status = 0, retryAfter = 0, reference = null) {
    super(code);
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
    this.reference = reference;
  }
}
const allowedErrors = [
  "unauthorized",
  "verified_identity_required",
  "auth_unavailable",
  "storage_unavailable",
  "not_eligible",
  "not_found",
  "revision_conflict",
  "revision_exhausted",
  "validation_error",
  "rate_limited",
  "payload_too_large",
  "unsupported_media_type",
  "unavailable",
];
export function createOnboardingApi({
  accessToken,
  fetchImpl = globalThis.fetch,
}) {
  async function request(suffix = "", method = "GET", body, refreshed = false) {
    let token;
    try {
      token = await accessToken(refreshed);
    } catch {
      throw new OnboardingApiError("unauthorized", 401);
    }
    if (!token) throw new OnboardingApiError("unauthorized", 401);
    let response;
    try {
      response = await fetchImpl(`/api/onboarding/drafts${suffix}`, {
        method,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body } : {}),
      });
    } catch {
      throw new OnboardingApiError("network");
    }
    if (response.status === 401 && !refreshed)
      return request(suffix, method, body, true);
    let value;
    try {
      value = await response.json();
    } catch {
      throw new OnboardingApiError("malformed_response", response.status);
    }
    if (!response.ok) {
      const code = allowedErrors.includes(value?.result)
        ? value.result
        : "unavailable";
      const delay = Math.max(
        1,
        Math.min(60, Number(response.headers.get("Retry-After")) || 60),
      );
      const reference = response.headers.get("X-Request-Id");
      throw new OnboardingApiError(
        code,
        response.status,
        response.status === 429 ? delay : 0,
        /^[a-f\d-]{36}$/i.test(reference || "") ? reference : null,
      );
    }
    try {
      return parseDraftResponse(value);
    } catch {
      throw new OnboardingApiError("malformed_response", response.status);
    }
  }
  function safeId(id) {
    if (!uuidPattern.test(id)) throw new OnboardingApiError("not_found", 404);
    return id;
  }
  return {
    current: () => request("/current"),
    create: () => request("", "POST", "{}"),
    get: (id) => request(`/${safeId(id)}`),
    patch: (id, revision, changes) =>
      request(`/${safeId(id)}`, "PATCH", makePatch(revision, changes)),
  };
}
