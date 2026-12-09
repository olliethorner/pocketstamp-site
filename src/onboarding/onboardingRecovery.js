import { validTaxLocation } from "./taxLocation.js";
import { fields, uuidPattern } from "./onboardingContract.js";
import { validCafeLocation } from "./cafeLocation.js";
const PREFIX = "pocketstamp.onboarding.recovery.v1:";
const MAX_BYTES = 16000,
  TTL = 24 * 60 * 60 * 1000;
export function createRecoveryJournal({
  owner,
  fields: journalFields = fields,
  namespace = "draft",
  storage,
  sessionStorage,
  now = Date.now,
}) {
  if (!uuidPattern.test(owner)) throw new Error("Invalid identity");
  if (storage === undefined) {
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
  }
  if (sessionStorage === undefined) {
    try {
      sessionStorage = window.sessionStorage;
    } catch {
      sessionStorage = null;
    }
  }
  // Bound the total browser journal as well as each record. Never evict a valid
  // unsaved record to make room: tell the user recovery storage is unavailable.
  function keys() {
    return Array.from({ length: storage?.length || 0 }, (_, index) =>
      storage.key(index),
    ).filter((key) => key?.startsWith(PREFIX));
  }
  let session;
  try {
    session = sessionStorage.getItem(`${PREFIX}session`) || crypto.randomUUID();
    sessionStorage.setItem(`${PREFIX}session`, session);
  } catch {
    session = crypto.randomUUID();
  }
  const prefix = `${PREFIX}${owner}:${session}:${namespace === "draft" ? "" : `${namespace}:`}`;
  return {
    write(draft, local) {
      const key = prefix + draft.id;
      try {
        if (!Object.keys(local).length) {
          storage.removeItem(key);
          return true;
        }
        for (const existing of keys()) {
          try {
            const value = JSON.parse(storage.getItem(existing));
            if (!Number.isFinite(value.at) || now() - value.at > TTL)
              storage.removeItem(existing);
          } catch {
            storage.removeItem(existing);
          }
        }
        if (!storage.getItem(key) && keys().length >= 32) return false;
        const body = JSON.stringify({
          version: 1,
          owner,
          session,
          draftId: draft.id,
          at: now(),
          base: Object.fromEntries(
            journalFields.map((field) => [field, draft[field]]),
          ),
          revision: draft.revision,
          local,
        });
        if (new TextEncoder().encode(body).length > MAX_BYTES) return false;
        storage.setItem(key, body);
        return true;
      } catch {
        return false;
      }
    },
    read(draft) {
      const key = prefix + draft.id;
      try {
        if (!storage) return null;
        const raw = storage.getItem(key);
        if (!raw) return null;
        if (
          raw.length > MAX_BYTES ||
          new TextEncoder().encode(raw).length > MAX_BYTES
        )
          throw new Error("Oversized recovery");
        const value = JSON.parse(raw);
        // Older journals predate these optional fields; retain unsaved work.
        if (value?.base && typeof value.base === "object") {
          for (const [field, fallback] of [["industryCategory", null], ["expectedReturnDays", null], ["taxLocation", null], ["cafeLocation", null], ["birthdayRewardsEnabled", false], ["operatingCountry", "GB"], ["locationTimezone", "Europe/London"], ["addressCity", null], ["addressRegion", null], ["addressPostalCode", null]])
            if (journalFields.includes(field) && !Object.hasOwn(value.base, field)) value.base[field] = fallback;
        }
        if (
          value.version !== 1 ||
          value.owner !== owner ||
          value.session !== session ||
          value.draftId !== draft.id ||
          !Number.isFinite(value.at) ||
          now() - value.at > TTL ||
          value.at > now() ||
          !Number.isInteger(value.revision) ||
          value.revision < 1 ||
          !value.local ||
          !value.base ||
          Object.keys(value.local).some(
            (key) => !journalFields.includes(key),
          ) ||
          Object.keys(value.base).some((key) => !journalFields.includes(key)) ||
          !journalFields.every((field) => Object.hasOwn(value.base, field)) ||
          Object.entries(value.local).some(([key, v]) => key === "taxLocation" ? !validTaxLocation(v) : key === "cafeLocation"
            ? !validCafeLocation(v) : v !== null && !["string", "number", "boolean"].includes(typeof v)) ||
          (journalFields.includes("taxLocation") && !validTaxLocation(value.base.taxLocation)) ||
          (journalFields.includes("cafeLocation") && !validCafeLocation(value.base.cafeLocation))
        )
          throw new Error("Invalid recovery");
        return value;
      } catch {
        try {
          storage.removeItem(key);
        } catch {
          /* Storage is unavailable. */
        }
        return { invalid: true };
      }
    },
    clear() {
      try {
        for (const key of keys())
          if (key.startsWith(prefix)) storage.removeItem(key);
      } catch {
        /* Best effort; owner scoping still applies. */
      }
    },
  };
}
