import { sameField } from "./cafeLocation.js";
import {
  fields as draftFields,
  validateChanges as validateDraftChanges,
} from "./onboardingContract.js";

export function reconcile(
  base,
  local,
  latest,
  validate = validateDraftChanges,
) {
  const remaining = {},
    conflicts = {};
  for (const [field, value] of Object.entries(local)) {
    const normalized = validate({ [field]: value }).normalized;
    const intended = Object.hasOwn(normalized, field)
      ? normalized[field]
      : value;
    if (sameField(latest[field], intended)) continue;
    remaining[field] = value;
    if (!sameField(base[field], latest[field]))
      conflicts[field] = { mine: value, latest: latest[field] };
  }
  return { local: remaining, conflicts };
}

export function createDraftStore({
  api,
  recovery,
  contract = { fields: draftFields, validateChanges: validateDraftChanges },
  debounceMs = 650,
  intervalMs = 3000,
  now = Date.now,
}) {
  const { fields, validateChanges } = contract;
  let state = {
    draft: null,
    local: {},
    status: "loading",
    error: null,
    errors: {},
    conflicts: {},
    retryAt: 0,
    recoveryNotice: null,
  };
  const listeners = new Set();
  let timer,
    busy,
    initialization,
    lastWrite = 0,
    active = true,
    needsReconcile = false,
    reconcileBase,
    inFlight = null;
  function emit(patch) {
    state = { ...state, ...patch };
    for (const fn of listeners) fn();
  }
  function journal() {
    if (state.draft && recovery && !recovery.write(state.draft, state.local))
      emit({
        recoveryNotice:
          "Your browser cannot keep a recovery copy. Keep this page open until your changes are saved.",
      });
  }
  function schedule() {
    clearTimeout(timer);
    if (
      !active ||
      !Object.keys(state.local).length ||
      Object.keys(state.conflicts).length ||
      state.error
    )
      return;
    timer = setTimeout(
      () => {
        void flush();
      },
      Math.max(debounceMs, intervalMs - (now() - lastWrite)),
    );
  }
  function adopt(latest, base = state.draft) {
    const result = reconcile(base, state.local, latest, validateChanges);
    emit({
      draft: latest,
      ...result,
      status: Object.keys(result.conflicts).length
        ? "conflict"
        : Object.keys(result.local).length
          ? "dirty"
          : "saved",
      error: null,
      errors: validateChanges(result.local).errors,
    });
    journal();
  }
  function failure(error) {
    emit({
      status: "error",
      error: error.code || "unavailable",
      retryAt: error.retryAfter ? now() + error.retryAfter * 1000 : 0,
    });
    journal();
  }
  async function start() {
    active = true;
    if (initialization) return initialization;
    initialization = (async () => {
      try {
        let draft;
        try {
          draft = await api.current();
        } catch (error) {
          if (error.code !== "not_found") throw error;
          draft = await api.create();
        }
        emit({ draft, status: "saved", error: null });
        const saved = recovery?.read(draft);
        if (saved?.invalid)
          emit({
            recoveryNotice:
              "A browser recovery copy could not be read. Your saved setup has been loaded.",
          });
        else if (saved) {
          const result = reconcile(
            saved.base,
            saved.local,
            draft,
            validateChanges,
          );
          emit({
            ...result,
            status: Object.keys(result.conflicts).length
              ? "conflict"
              : Object.keys(result.local).length
                ? "dirty"
                : "saved",
            errors: validateChanges(result.local).errors,
            recoveryNotice:
              "We recovered changes from this browser. Check them before continuing.",
          });
          journal();
          schedule();
        }
      } catch (error) {
        failure(error);
        initialization = null;
      }
    })();
    return initialization;
  }
  function edit(field, value) {
    if (!state.draft || !fields.includes(field)) return;
    const local = { ...state.local, [field]: value };
    if (sameField(value, state.draft[field]) && !Object.hasOwn(inFlight || {}, field))
      delete local[field];
    emit({
      local,
      errors: validateChanges(local).errors,
      status: Object.keys(state.conflicts).length
        ? "conflict"
        : busy
          ? "saving"
          : Object.keys(local).length
            ? "dirty"
            : "saved",
    });
    journal();
    schedule();
  }
  async function performSave() {
    try {
      if (needsReconcile) {
        const latest = await api.current();
        adopt(latest, reconcileBase);
        needsReconcile = false;
      }
      if (Object.keys(state.conflicts).length) return false;
      if (!Object.keys(state.local).length) {
        emit({ status: "saved", error: null });
        return true;
      }
      const { errors } = validateChanges(state.local);
      if (Object.keys(errors).length) {
        emit({ errors, status: "dirty" });
        return false;
      }
      const wait = Math.max(
        0,
        intervalMs - (now() - lastWrite),
        state.retryAt - now(),
      );
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      if (!active) return false;
      // Re-snapshot after waiting: colour drags and typing are coalesced.
      const current = validateChanges(state.local);
      if (Object.keys(current.errors).length) {
        emit({ errors: current.errors, status: "dirty" });
        return false;
      }
      const sent = { ...current.normalized },
        base = state.draft;
      if (!Object.keys(sent).length) return true;
      emit({ status: "saving", error: null, retryAt: 0 });
      lastWrite = now();
      inFlight = sent;
      try {
        const latest = await api.patch(base.id, base.revision, sent);
        // An edit made while this request was in flight must survive its acknowledgement.
        const local = { ...state.local };
        for (const field of Object.keys(sent)) {
          const result = validateChanges({ [field]: local[field] }).normalized;
          if (Object.hasOwn(local, field) && sameField(result[field], sent[field]))
            delete local[field];
        }
        emit({
          draft: latest,
          local,
          status: Object.keys(local).length ? "dirty" : "saved",
          error: null,
          errors: validateChanges(local).errors,
        });
        journal();
        return !Object.keys(local).length;
      } catch (error) {
        if (
          [
            "revision_conflict",
            "network",
            "malformed_response",
            "storage_unavailable",
            "unavailable",
          ].includes(error.code)
        ) {
          needsReconcile = true;
          reconcileBase = base;
          // A failed response may follow a committed PATCH. Read before any retry.
          try {
            const latest = await api.current();
            adopt(latest, base);
            needsReconcile = false;
            if (Object.keys(state.conflicts).length) return false;
            if (!Object.keys(state.local).length) return true;
            if (error.code === "revision_conflict") return false;
          } catch {
            /* Preserve the original failure and reconcile before the next write. */
          }
        }
        failure(error);
        return false;
      }
    } catch (error) {
      failure(error);
      return false;
    } finally {
      inFlight = null;
    }
  }
  async function flush() {
    clearTimeout(timer);
    if (!state.draft || !active) return false;
    if (busy) {
      await busy;
      if (state.error || Object.keys(state.conflicts).length) return false;
      return flush();
    }
    if (state.error && state.retryAt > now()) return false;
    busy = performSave();
    let saved;
    try {
      saved = await busy;
    } finally {
      busy = null;
      schedule();
    }
    if (
      !saved &&
      active &&
      !state.error &&
      !Object.keys(state.conflicts).length &&
      !Object.keys(state.errors).length &&
      Object.keys(state.local).length
    )
      return flush();
    return saved;
  }
  return {
    getSnapshot: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    start,
    edit,
    flush,
    async retry() {
      if (state.retryAt > now()) return false;
      emit({ error: null });
      if (!state.draft) {
        initialization = null;
        return start();
      }
      return flush();
    },
    resolve(field, choice) {
      if (!Object.hasOwn(state.conflicts, field)) return;
      const local = { ...state.local },
        conflicts = { ...state.conflicts };
      if (choice === "latest") delete local[field];
      delete conflicts[field];
      emit({
        local,
        conflicts,
        status: Object.keys(conflicts).length
          ? "conflict"
          : Object.keys(local).length
            ? "dirty"
            : "saved",
      });
      journal();
      schedule();
    },
    stop() {
      active = false;
      clearTimeout(timer);
    },
    async refresh() {
      if (busy) await busy;
      if (!active || !state.draft || state.retryAt > now()) return;
      const base = state.draft;
      busy = (async () => {
        try {
          const latest = await api.current();
          if (active) adopt(latest, base);
        } catch (error) {
          if (active) failure(error);
        }
      })();
      try {
        await busy;
      } finally {
        busy = null;
        schedule();
      }
    },
    clearRecovery() {
      recovery?.clear();
    },
  };
}
