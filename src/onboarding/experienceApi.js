import { OnboardingApiError } from "./onboardingApi.js";
import { uuidPattern } from "./onboardingContract.js";
import { makePatch, parseAsset, parseSnapshot } from "./experienceContract.js";
const codes = [
  "unauthorized",
  "verified_identity_required",
  "not_eligible",
  "not_found",
  "revision_conflict",
  "revision_exhausted",
  "validation_error",
  "rate_limited",
  "payload_too_large",
  "unsupported_media_type",
  "invalid_image",
  "animated_image",
  "mime_mismatch",
  "image_dimensions",
  "processing_timeout",
  "processor_busy",
  "idempotency_conflict",
  "upload_processing",
  "upload_expired",
  "asset_capacity",
  "auth_unavailable",
  "storage_unavailable",
  "unavailable",
];
export const acceptedLogoTypes = ["image/png", "image/jpeg", "image/webp"];
export function validateLogo(file) {
  if (!file || !acceptedLogoTypes.includes(file.type))
    throw new OnboardingApiError("unsupported_media_type");
  if (file.size > 4194304) throw new OnboardingApiError("payload_too_large");
  if (!file.size) throw new OnboardingApiError("invalid_image");
  return file;
}
function failure(status, body, retry) {
  const code = codes.includes(body?.result) ? body.result : "unavailable";
  return new OnboardingApiError(
    code,
    status,
    Math.max(
      0,
      Math.min(86400, Number(retry) || ([429, 503].includes(status) ? 2 : 0)),
    ),
  );
}
export function createExperienceApi({
  accessToken,
  fetchImpl = globalThis.fetch,
  xhrFactory = () => new XMLHttpRequest(),
}) {
  function path(draftId, suffix = "") {
    if (!uuidPattern.test(draftId)) throw new OnboardingApiError("not_found");
    return `/api/onboarding/drafts/${draftId}/experience${suffix}`;
  }
  async function token(refreshed) {
    try {
      const value = await accessToken(refreshed);
      if (value) return value;
    } catch {
      /* Owner-bound refresh. */
    }
    throw new OnboardingApiError("unauthorized", 401);
  }
  async function request(
    draftId,
    {
      method = "GET",
      body,
      suffix = "",
      asset,
      signal,
      refreshed = false,
    } = {},
  ) {
    const auth = await token(refreshed);
    let response;
    try {
      response = await fetchImpl(path(draftId, suffix), {
        method,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
          : AbortSignal.timeout(30000),
        headers: {
          Authorization: `Bearer ${auth}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body } : {}),
      });
    } catch {
      throw new OnboardingApiError("network");
    }
    if (response.status === 401 && !refreshed)
      return request(draftId, {
        method,
        body,
        suffix,
        asset,
        signal,
        refreshed: true,
      });
    if (!response.ok) {
      let value;
      try {
        value = await response.json();
      } catch {
        throw new OnboardingApiError("malformed_response");
      }
      throw failure(
        response.status,
        value,
        response.headers.get("Retry-After"),
      );
    }
    try {
      if (asset) {
        if (response.headers.get("content-type")?.split(";")[0] !== "image/png")
          throw new Error();
        const blob = await response.blob();
        if (blob.size !== asset.bytes) throw new Error();
        const bytes = await blob.arrayBuffer();
        const hash = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("");
        if (
          hash !== asset.sha256 ||
          !new Uint8Array(bytes)
            .slice(0, 8)
            .every((b, i) => b === [137, 80, 78, 71, 13, 10, 26, 10][i])
        )
          throw new Error();
        return blob;
      }
      return parseSnapshot(await response.json());
    } catch {
      throw new OnboardingApiError(
        asset ? "storage_unavailable" : "malformed_response",
      );
    }
  }
  async function upload(
    draftId,
    file,
    key,
    { onProgress = () => {}, signal, refreshed = false } = {},
  ) {
    validateLogo(file);
    if (!uuidPattern.test(key))
      throw new OnboardingApiError("validation_error");
    const auth = await token(refreshed);
    const result = await new Promise((resolve, reject) => {
      const xhr = xhrFactory();
      const abort = () => xhr.abort();
      const end = (fn) => (value) => {
        signal?.removeEventListener("abort", abort);
        fn(value);
      };
      const fail = end(reject),
        done = end(resolve);
      xhr.open("POST", path(draftId, "/assets"));
      xhr.timeout = 60000;
      xhr.withCredentials = false;
      xhr.setRequestHeader("Authorization", `Bearer ${auth}`);
      xhr.setRequestHeader("Content-Type", file.type);
      xhr.setRequestHeader("Idempotency-Key", key);
      xhr.upload.onprogress = (e) =>
        onProgress(
          e.lengthComputable
            ? Math.min(100, Math.round((e.loaded / e.total) * 100))
            : null,
        );
      xhr.upload.onload = () => onProgress(100);
      xhr.onerror =
        xhr.ontimeout =
        xhr.onabort =
          () => fail(new OnboardingApiError("network"));
      xhr.onload = () => {
        let body;
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          fail(new OnboardingApiError("malformed_response"));
          return;
        }
        done({
          status: xhr.status,
          body,
          retry: xhr.getResponseHeader("Retry-After"),
        });
      };
      if (signal?.aborted) {
        fail(new OnboardingApiError("network"));
        return;
      }
      signal?.addEventListener("abort", abort, { once: true });
      xhr.send(file);
    });
    if (result.status === 401 && !refreshed)
      return upload(draftId, file, key, {
        onProgress,
        signal,
        refreshed: true,
      });
    if (result.status < 200 || result.status >= 300)
      throw failure(result.status, result.body, result.retry);
    try {
      if (result.body.ok !== true || typeof result.body.replayed !== "boolean")
        throw new Error();
      return parseAsset(result.body.asset);
    } catch {
      throw new OnboardingApiError("malformed_response");
    }
  }
  return {
    get: (id) => request(id),
    create: (id) => request(id, { method: "POST", body: "{}" }),
    patch: (id, revision, changes) =>
      request(id, { method: "PATCH", body: makePatch(revision, changes) }),
    upload,
    readAsset: (id, asset, signal) =>
      request(id, { suffix: `/assets/${parseAsset(asset).id}`, asset, signal }),
  };
}
