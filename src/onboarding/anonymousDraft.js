import { marketDraftDefaults } from "../markets/market.js";
import {
  fields,
  textLimits,
  colorFields,
  normalizeField,
  uuidPattern,
} from "./onboardingContract.js";
import {
  defaults as experienceDefaults,
  fields as experienceFields,
  normalizeField as normalizeExperience,
} from "./experienceContract.js";
import { validateLogo } from "./experienceApi.js";
export const anonymousSteps = [
  "cafe",
  "loyalty",
  "branding",
  "customer",
  "save",
];
export const anonymousKey = "pocketstamp.anonymous.v1";
// Keep the existing database/store/record. The IDB version is an access fence:
// deployed legacy readers explicitly open version 1 and must never see the new
// editing/byte format. Upgrading waits for every old connection to close.
export const anonymousDatabaseVersion = 2;
const lifetime = 7 * 86400000;
// Safari can invalidate an IndexedDB-backed Blob after its record is replaced.
// Materialize it while readable, before exposing it to the editor/adoption flow.
// Blob identity is immutable: ordinary edits reuse private bytes; replacements
// get their own snapshot. Weak keys retain neither old drafts nor removed logos.
const logoSnapshots = new WeakMap();
async function snapshotLogo(logo) {
  if (logo === null) return null;
  validateLogo(logo);
  let pending = logoSnapshots.get(logo);
  if (!pending) {
    pending = (async () => {
      const bytes = await logo.arrayBuffer();
      if (!(bytes instanceof ArrayBuffer) || bytes.byteLength !== logo.size)
        throw Error("local_invalid");
      return {
        logo: new Blob([bytes], { type: logo.type }),
        encoded: { encoding: "bytes_v1", type: logo.type, bytes },
      };
    })();
    logoSnapshots.set(logo, pending);
  }
  try {
    const snapshot = await pending;
    logoSnapshots.set(snapshot.logo, pending);
    return snapshot;
  } catch (error) {
    // A transient read failure must remain retryable, never a cached success.
    if (logoSnapshots.get(logo) === pending) logoSnapshots.delete(logo);
    throw error;
  }
}
export const blankDraft = () => ({
  ...marketDraftDefaults(),
  ...Object.fromEntries(
    [...Object.keys(textLimits), ...colorFields].map((k) => [k, null]),
  ),
  taxLocation: null,
  industryCategory: null,
  expectedReturnDays: null,
  cafeLocation: null,
  birthdayRewardsEnabled: false,
  rewardThreshold: null,
  rewardText: null,
  billingCadence: null,
  resumeStep: "cafe",
  brandingThemeMode: "premium_dark",
  brandingLogoTileEnabled: true,
  brandingLogoFit: "contain",
});
export function freshAnonymous(now = Date.now()) {
  return {
    version: 1,
    id: crypto.randomUUID(),
    revision: 0,
    updatedAt: now,
    step: "cafe",
    draft: blankDraft(),
    experience: { ...experienceDefaults },
    logo: null,
    auth: null,
    adoption: null,
  };
}
export function validateAnonymous(value, now = Date.now(), { allowExpired = false } = {}) {
  if (value?.version !== 1) throw Error("local_version");
  if (
    !value ||
    value.version !== 1 ||
    !uuidPattern.test(value.id) ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 0 ||
    !Number.isFinite(value.updatedAt) ||
    value.updatedAt > now + 60000 ||
    !anonymousSteps.includes(value.step)
  )
    throw Error("local_invalid");
  function check(input, allowed, normalize, editing = false) {
    if (!input || Object.keys(input).some((k) => !allowed.includes(k)))
      throw Error("local_invalid");
    for (const key of allowed) {
      try {
        normalize(key, input[key]);
      } catch {
        // Browser editing state is not a server snapshot. Preserve bounded input,
        // including each keystroke of a colour, until normal step/adoption validation.
        const textLimit = textLimits[key] || { joinHeading: 72, joinSupportingText: 160 }[key];
        const editingText = typeof input[key] === "string" && (
          (textLimit && input[key].length <= textLimit) ||
          (key.endsWith("Color") && input[key].length <= 7)
        );
        const editingThreshold = key === "rewardThreshold" && typeof input[key] === "number" &&
          Number.isFinite(input[key]) && Math.abs(input[key]) <= 1000;
        if (!editing || (!editingText && !editingThreshold)) throw Error("local_invalid");
      }
    }
    return Object.fromEntries(allowed.map((k) => [k, input[k]]));
  }
  const draft = check(marketDraftDefaults({ industryCategory:null, expectedReturnDays:null, cafeLocation: null, birthdayRewardsEnabled: false, ...value.draft }), fields, normalizeField, true),
    experience = check(value.experience, experienceFields, normalizeExperience, true);
  // Anonymous state never supplies a server asset ID or URL.
  if (experience.logoAssetId !== null) throw Error("local_invalid");
  let logo = value.logo;
  if (logo !== null && !(logo instanceof Blob)) {
    // Some WebKit storage implementations reject Blob/File cloning while
    // accepting ArrayBuffers. Decode our bounded, explicit binary envelope;
    // old Blob records remain readable and no server asset reference is allowed.
    if (!logo || Object.getPrototypeOf(logo) !== Object.prototype ||
      Object.keys(logo).sort().join() !== "bytes,encoding,type" || logo.encoding !== "bytes_v1" ||
      !(logo.bytes instanceof ArrayBuffer) || logo.bytes.byteLength < 1 || logo.bytes.byteLength > 4194304 ||
      !["image/png", "image/jpeg", "image/webp"].includes(logo.type)) throw Error("local_invalid");
    logo = new Blob([logo.bytes], { type: logo.type });
  }
  if (logo !== null) validateLogo(logo);
  const auth =
    value.auth &&
    ["signup", "signin", "verify"].includes(value.auth.mode) &&
    typeof value.auth.email === "string" &&
    value.auth.email.length <= 254
      ? { mode: value.auth.mode, email: value.auth.email }
      : null;
  const a = value.adoption;
  if (
    a &&
    (!uuidPattern.test(a.owner) ||
      !uuidPattern.test(a.draftId) ||
      !uuidPattern.test(a.uploadKey))
  )
    throw Error("local_invalid");
  const checked = {
    version: 1,
    id: value.id,
    revision: value.revision,
    updatedAt: value.updatedAt,
    step: value.step,
    draft,
    experience,
    logo,
    auth,
    adoption: a
      ? {
          owner: a.owner,
          draftId: a.draftId,
          uploadKey: a.uploadKey,
          baseDraft: check({taxLocation:null,industryCategory:null,expectedReturnDays:null,...a.baseDraft}, fields, normalizeField),
          baseExperience: check(
            a.baseExperience,
            experienceFields,
            normalizeExperience,
          ),
          assetId: a.assetId && uuidPattern.test(a.assetId) ? a.assetId : null,
        }
      : null,
  };
  // Expiry is recoverable only after the entire saved record has passed the
  // same structural checks as a current draft. Age must never mask corruption.
  if (!allowExpired && now - value.updatedAt > lifetime) throw Error("local_expired");
  return checked;
}
export function createAnonymousStorage(indexedDB) {
  let database, upgradeBlocked = false;
  async function open() {
    // A rejected blocked request still occupies the browser's open queue until
    // the old connection closes. Further callers must receive the same guidance
    // instead of queuing an open that cannot yet emit its own blocked event.
    if (upgradeBlocked) throw Error("local_upgrade_blocked");
    if (database) return database;
    database = new Promise((resolve, reject) => {
      // Access itself can throw when storage is disabled. Retry a failed open;
      // never cache a rejected promise for the entire page lifetime.
      let request, rejected = false;
      const fail = (code = "local_unavailable") => { rejected = true; reject(Error(code)); };
      try {
        const factory = indexedDB === undefined ? globalThis.indexedDB : indexedDB;
        if (!factory) return fail();
        request = factory.open(anonymousKey, anonymousDatabaseVersion);
        request.onupgradeneeded = () => {
          // A blocked attempt has already returned guidance to the user. Do not
          // let its pending request silently upgrade later; Retry starts afresh.
          if (rejected) { request.transaction.abort(); return; }
          // Never rewrite, clear, normalize or reset the saved draft on upgrade.
          if (!request.result.objectStoreNames.contains("setup")) request.result.createObjectStore("setup");
        };
        request.onsuccess = () => {
          upgradeBlocked = false;
          const db = request.result;
          if (rejected) { db.close(); return; }
          db.onversionchange = () => { db.close(); database = undefined; };
          db.onclose = () => { database = undefined; };
          resolve(db);
        };
        request.onerror = () => {
          upgradeBlocked = false;
          fail(request.error?.name === "VersionError" ? "local_version" : "local_unavailable");
        };
        request.onblocked = () => { upgradeBlocked = true; fail("local_upgrade_blocked"); };
      } catch { fail(); }
    });
    try { return await database; }
    catch (error) { database = undefined; throw error; }
  }
  async function operation(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("setup", mode),
        store = tx.objectStore("setup");
      let result, failure;
      tx.oncomplete = () => resolve(result);
      tx.onerror = tx.onabort = () =>
        reject(failure || Error(tx.error?.name === "QuotaExceededError" ? "local_quota" : "local_unavailable"));
      const get = store.get("active");
      get.onsuccess = () => {
        try {
          result = action(store, get.result);
        } catch (e) {
          failure = e.name === "QuotaExceededError" ? Error("local_quota") : e;
          try { tx.abort(); } catch { reject(failure); } // It may already be aborted.
        }
      };
    });
  }
  return {
    read: () => operation("readonly", (_, value) => value || null),
    write: async (value, previous) => {
      const checked = validateAnonymous(value);
      const snapshot = await snapshotLogo(checked.logo);
      checked.logo = snapshot?.logo ?? null;
      // Finish asynchronous byte reading before opening the transaction; never
      // await inside a live IDB transaction or declare success before commit.
      const encoded = { ...checked, logo: snapshot?.encoded ?? null };
      return operation("readwrite", (store, current) => {
        if (
          current &&
          (current.id !== value.id || current.revision !== previous)
        )
          throw Error("local_conflict");
        if (!current && previous !== 0) throw Error("local_conflict");
        store.put(encoded, "active");
        return checked;
      });
    },
    clear: (id, revision) =>
      operation("readwrite", (store, current) => {
        if (current?.id === id) {
          if (revision !== undefined && current.revision !== revision)
            throw Error("local_conflict");
          store.delete("active");
        }
      }),
  };
}
export const anonymousStorage = createAnonymousStorage();
export async function loadAnonymous(storage = anonymousStorage) {
  const raw = await storage.read();
  if (!raw) return null;
  try {
    const checked = validateAnonymous(raw, Date.now(), { allowExpired: true });
    checked.logo = (await snapshotLogo(checked.logo))?.logo ?? null;
    if (Date.now() - checked.updatedAt > lifetime) throw Error("local_expired");
    return checked;
  } catch (error) {
    // Never erase expired, incompatible or unreadable user work on load.
    // A blocked entry must not be replaced by a fresh anonymous draft.
    throw Error(["local_version", "local_expired"].includes(error.message) ? error.message : "local_invalid");
  }
}
export async function resumeAnonymous(storage = anonymousStorage) {
  const raw = await storage.read();
  if (!raw) throw Error("local_conflict");
  const checked = validateAnonymous(raw, Date.now(), { allowExpired: true });
  checked.logo = (await snapshotLogo(checked.logo))?.logo ?? null;
  // The regular write retains revision/owner fences and commits before the UI
  // resumes. No auth credentials are added and no existing setup is replaced.
  return saveAnonymous(checked, storage);
}
export async function saveAnonymous(value, storage = anonymousStorage) {
  const next = {
    ...value,
    revision: value.revision + 1,
    updatedAt: Date.now(),
  };
  return storage.write(next, value.revision);
}
export function meaningfulDraft(draft, experience) {
  const empty = blankDraft();
  return (
    fields.some((k) => draft[k] !== empty[k]) ||
    experienceFields.some((k) => experience[k] !== experienceDefaults[k])
  );
}
