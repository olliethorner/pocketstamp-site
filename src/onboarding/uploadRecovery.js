import { uuidPattern } from "./onboardingContract.js";
// A small owner/session-scoped replay receipt, never image bytes, filenames or URLs.
export function createUploadRecovery({ owner, storage, now = Date.now }) {
  if (!uuidPattern.test(owner)) throw new Error("Invalid identity");
  if (storage === undefined) {
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
  }
  const prefix = `pocketstamp.onboarding.upload.v1:${owner}:`;
  return {
    async key(draftId, file) {
      const hash = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const path = prefix + draftId;
      let previous;
      try {
        const raw = storage?.getItem(path);
        if (raw?.length < 600) previous = JSON.parse(raw);
      } catch {
        /* A missing receipt requires a new attempt. */
      }
      if (
        previous?.draftId === draftId &&
        previous.hash === hash &&
        previous.type === file.type &&
        uuidPattern.test(previous.key) &&
        Number.isFinite(previous.at) &&
        now() >= previous.at &&
        now() - previous.at < 86400000
      )
        return previous.key;
      const key = crypto.randomUUID();
      try {
        storage?.setItem(
          path,
          JSON.stringify({ draftId, hash, type: file.type, key, at: now() }),
        );
      } catch {
        /* Same-page retries still retain the key in memory. */
      }
      return key;
    },
    clear(draftId) {
      try {
        storage?.removeItem(prefix + draftId);
      } catch {
        /* Owner isolation remains. */
      }
    },
  };
}
