import { createDraftStore } from "./onboardingState.js";
import { fields, validateChanges } from "./experienceContract.js";
import { validateLogo } from "./experienceApi.js";
export const uploadMessages = {
  unsupported_media_type: "Choose a PNG, JPEG or WebP image.",
  payload_too_large: "That image is too large. Choose one under 4 MB.",
  invalid_image:
    "We couldn’t process that image. Try another PNG, JPEG or WebP.",
  animated_image: "Choose a still image for your business logo.",
  mime_mismatch:
    "That image’s format could not be read. Export it as PNG, JPEG or WebP and try again.",
  image_dimensions:
    "That image is too large to prepare. Try a smaller version.",
  processing_timeout:
    "That image took too long to prepare. Try a smaller version.",
  upload_processing:
    "Your logo is still being prepared. Try checking again shortly.",
  processor_busy: "We’re preparing other logos just now. Try again shortly.",
  upload_expired:
    "This upload is no longer available. Choose your image again.",
  idempotency_conflict:
    "This upload could not be confirmed. Choose your image again.",
  rate_limited: "Please wait before trying again. Your current logo is safe.",
  asset_capacity:
    "You’ve reached the logo upload limit. Please try again later.",
  network:
    "We couldn’t confirm the upload. Check your connection, then retry the same image.",
  malformed_response:
    "We couldn’t confirm the upload. Retry to check it safely.",
  storage_unavailable:
    "We couldn’t finish preparing that logo. Please retry shortly.",
  unavailable: "We couldn’t finish that upload. Please try again shortly.",
  unauthorized: "Sign in again to continue with your logo.",
  verified_identity_required:
    "Verify your email before continuing with your logo.",
  not_eligible: "This account can no longer edit this setup.",
  not_found: "This logo is no longer available. Choose your image again.",
};
const blocked = ["unauthorized", "verified_identity_required", "not_eligible"];
const idleUpload = () => ({
  phase: "idle",
  progress: 0,
  error: null,
  retryAt: 0,
});
export function createExperienceStore({
  api,
  coordinator,
  recovery,
  uploadRecovery,
  now = Date.now,
  createObjectURL = (blob) => URL.createObjectURL(blob),
  revokeObjectURL = (url) => URL.revokeObjectURL(url),
  queueOptions = {},
}) {
  let draftId,
    active = true,
    epoch = 0,
    assetRead,
    uploadAbort,
    attempt,
    uploadBusy;
  let extra = {
    coherent: null,
    logo: { status: "missing", url: null, id: null, sha256: null },
    upload: idleUpload(),
  };
  let state;
  const listeners = new Set();
  function publish(patch = {}) {
    extra = { ...extra, ...patch };
    state = { ...queue.getSnapshot(), ...extra };
    for (const fn of listeners) fn();
  }
  function clearImage(status = "missing", asset = null) {
    assetRead?.abort();
    assetRead = null;
    if (extra.logo.url) revokeObjectURL(extra.logo.url);
    extra = {
      ...extra,
      logo: {
        status,
        url: null,
        id: asset?.id ?? null,
        sha256: asset?.sha256 ?? null,
      },
    };
  }
  async function loadLogo(asset, force = false) {
    if (!active) return;
    if (!asset) {
      clearImage();
      publish();
      return;
    }
    if (
      !force &&
      extra.logo.id === asset.id &&
      extra.logo.sha256 === asset.sha256 &&
      ["ready", "loading"].includes(extra.logo.status)
    )
      return;
    clearImage("loading", asset);
    const controller = new AbortController(),
      generation = epoch;
    assetRead = controller;
    publish();
    try {
      const blob = await api.readAsset(draftId, asset, controller.signal);
      if (!active || generation !== epoch || controller.signal.aborted) return;
      publish({
        logo: {
          status: "ready",
          url: createObjectURL(blob),
          id: asset.id,
          sha256: asset.sha256,
        },
      });
    } catch (error) {
      if (!active || generation !== epoch || controller.signal.aborted) return;
      clearImage("error", asset);
      publish({ logo: { ...extra.logo, error: error.code || "unavailable" } });
    }
  }
  function receive(value) {
    if (value.draft.id !== draftId)
      throw Object.assign(new Error("malformed_response"), {
        code: "malformed_response",
      });
    const previous = extra.coherent;
    if (
      active &&
      (!previous ||
        (value.snapshot.draftRevision >= previous.snapshot.draftRevision &&
          value.snapshot.experienceRevision >=
            previous.snapshot.experienceRevision))
    ) {
      publish({ coherent: value });
      void loadLogo(value.selectedAsset);
    }
    return { ...value.experience, id: value.experience.draftId };
  }
  async function read() {
    try {
      return receive(await api.get(draftId));
    } catch (error) {
      if (
        active &&
        extra.coherent?.selectedAsset &&
        error.code === "storage_unavailable"
      ) {
        clearImage("error", extra.coherent.selectedAsset);
        publish({ coherent: null });
      }
      throw error;
    }
  }
  const queue = createDraftStore({
    contract: { fields, validateChanges },
    recovery,
    ...queueOptions,
    api: {
      current: read,
      create: () =>
        coordinator.write(async () => receive(await api.create(draftId))),
      patch: (_, revision, changes) =>
        coordinator.write(async () =>
          receive(await api.patch(draftId, revision, changes)),
        ),
    },
  });
  state = { ...queue.getSnapshot(), ...extra };
  queue.subscribe(() => {
    const q = queue.getSnapshot();
    if (blocked.includes(q.error)) {
      epoch++;
      uploadAbort?.abort();
      clearImage("error");
      extra = { ...extra, coherent: null };
    }
    if (
      attempt?.asset &&
      q.draft?.logoAssetId === attempt.asset.id &&
      !Object.hasOwn(q.local, "logoAssetId")
    ) {
      attempt = null;
      uploadRecovery?.clear(draftId);
      extra = { ...extra, upload: { ...idleUpload(), phase: "ready" } };
    } else if (attempt?.asset && Object.keys(q.conflicts).length)
      extra = { ...extra, upload: { ...extra.upload, phase: "selection" } };
    publish();
  });
  async function select() {
    if (!active || !attempt?.asset) return false;
    publish({ upload: { ...extra.upload, phase: "selection", error: null } });
    // The queued UUID is a processed candidate, never a user-supplied path.
    queue.edit("logoAssetId", attempt.asset.id);
    return queue.flush();
  }
  async function runUpload() {
    if (!active || !attempt) return false;
    if (extra.upload.retryAt > now()) {
      publish({
        upload: { ...extra.upload, phase: "error", error: "rate_limited" },
      });
      return false;
    }
    if (attempt.asset) return select();
    const current = attempt,
      generation = epoch;
    uploadAbort = new AbortController();
    publish({
      upload: { phase: "uploading", progress: 0, error: null, retryAt: 0 },
    });
    try {
      const asset = await coordinator.write(() =>
        api.upload(draftId, current.file, current.key, {
          signal: uploadAbort.signal,
          onProgress: (progress) => {
            if (active && generation === epoch)
              publish({
                upload: {
                  ...extra.upload,
                  phase: progress === 100 ? "processing" : "uploading",
                  progress,
                },
              });
          },
        }),
      );
      if (!active || generation !== epoch) return false;
      current.asset = asset;
      current.file = null;
      return select();
    } catch (error) {
      if (!active || generation !== epoch) return false;
      publish({
        upload: {
          ...extra.upload,
          phase: "error",
          error: error.code || "unavailable",
          retryAt: error.retryAfter ? now() + error.retryAfter * 1000 : 0,
        },
      });
      if (blocked.includes(error.code)) {
        clearImage("error");
        publish({ coherent: null });
      }
      return false;
    }
  }
  function singleUpload() {
    if (uploadBusy) return uploadBusy;
    uploadBusy = runUpload().finally(() => {
      uploadBusy = null;
    });
    return uploadBusy;
  }
  return {
    getSnapshot: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async start(id) {
      draftId = id;
      active = true;
      await queue.start();
      if (extra.coherent) void loadLogo(extra.coherent.selectedAsset);
    },
    edit: queue.edit,
    flush: queue.flush,
    refresh: queue.refresh,
    async retry() {
      if (queue.getSnapshot().retryAt > now()) return false;
      if (blocked.includes(extra.upload.error))
        publish({
          upload: {
            ...extra.upload,
            phase: "error",
            error: "network",
            retryAt: 0,
          },
        });
      const result = await queue.retry();
      if (queue.getSnapshot().draft) await queue.refresh();
      return result;
    },
    async upload(file) {
      if (uploadBusy || !draftId) return false;
      try {
        validateLogo(file);
      } catch (error) {
        publish({
          upload: { ...idleUpload(), phase: "error", error: error.code },
        });
        return false;
      }
      const generation = epoch;
      publish({
        upload: { ...extra.upload, phase: "processing", error: null },
      });
      try {
        const key = uploadRecovery
          ? await uploadRecovery.key(draftId, file)
          : crypto.randomUUID();
        if (!active || generation !== epoch) return false;
        attempt = { file, key, asset: null };
        return singleUpload();
      } catch {
        publish({
          upload: { ...extra.upload, phase: "error", error: "unavailable" },
        });
        return false;
      }
    },
    retryUpload: singleUpload,
    resolve(field, choice) {
      queue.resolve(field, choice);
      if (field === "logoAssetId" && choice === "latest") {
        attempt = null;
        publish({ upload: idleUpload() });
      }
    },
    async remove() {
      attempt = null;
      publish({ upload: idleUpload() });
      queue.edit("logoAssetId", null);
      return queue.flush();
    },
    retryLogo() {
      return loadLogo(extra.coherent?.selectedAsset, true);
    },
    imageFailed() {
      clearImage("error", extra.coherent?.selectedAsset);
      publish();
    },
    stop() {
      active = false;
      epoch++;
      queue.stop();
      uploadAbort?.abort();
      attempt = null;
      clearImage();
      publish({ coherent: null, upload: idleUpload() });
    },
    clearRecovery() {
      queue.clearRecovery();
      uploadRecovery?.clear(draftId);
    },
  };
}
