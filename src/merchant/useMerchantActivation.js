import { useCallback, useEffect, useRef, useState } from "react";
import { fetchMerchantActivation, recordLaunchKitAccess } from "./api/merchantApi.js";

const POLL_MS = 20000;
const FOCUS_THROTTLE_MS = 1000;
const DATA_CHANGED = "pocketstamp:merchant-data-changed";
const STORAGE_KEY = "pocketstampMerchantDataChangedAt";

export default function useMerchantActivation(accessToken, scope = "") {
  const authority = JSON.stringify([accessToken, scope]);
  const [state, setState] = useState({ authority, status: "loading", data: null });
  const owner = useRef(null);
  const retry = useCallback(() => owner.current?.authority === authority
    ? owner.current.read("read") : Promise.resolve(), [authority]);
  const recordAccess = useCallback(() => owner.current?.authority === authority
    ? owner.current.read("access") : Promise.resolve(), [authority]);

  useEffect(() => {
    let live = true, complete = false, pending = null, queued = null;
    let controller = null, timer = null, lastRead = -Infinity, dirty = false;
    let activeKind = null, deferredAccess = false;
    const visible = () => document.visibilityState !== "hidden";
    const clearPoll = () => { window.clearTimeout(timer); timer = null; };
    function schedule() {
      clearPoll();
      if (live && accessToken && !complete && visible()) {
        timer = window.setTimeout(() => { void read("read"); }, Math.max(0, POLL_MS - (Date.now() - lastRead)));
      }
    }
    function read(kind) {
      if (!live || !accessToken) return Promise.resolve();
      if (!visible()) {
        dirty = true;
        if (kind === "access") deferredAccess = true;
        return Promise.resolve();
      }
      if (deferredAccess) { kind = "access"; deferredAccess = false; }
      if (pending) {
        // An operational change after a GET began needs a fresh projection.
        // Launch Kit's existing POST returns that projection itself.
        if (kind === "access" && activeKind !== "access") queued = "access";
        else if (kind === "change" && !queued) queued = "read";
        return pending;
      }
      clearPoll();
      pending = (async () => {
        do {
          activeKind = kind; queued = null; dirty = false; lastRead = Date.now();
          controller = new AbortController();
          const deadline = window.setTimeout(() => controller?.abort(), 15000);
          try {
            const result = await (kind === "access" ? recordLaunchKitAccess : fetchMerchantActivation)(accessToken, { signal: controller.signal });
            if (!result?.activation || typeof result.activation !== "object" || Array.isArray(result.activation) || result.ok === false) throw new Error("Activation unavailable");
            if (live && !queued) {
              complete = result.activation.legacy === true || result.activation.complete === true;
              setState({ authority, status: "ready", data: result.activation });
            }
          } catch {
            // Access recording was already best-effort. Its failure must not
            // prevent the independent, authorised resource read from working.
            if (live && kind === "access" && !queued) queued = "read";
            else if (live && !queued) {
              complete = false;
              setState({ authority, status: "error", data: null });
            }
          } finally {
            window.clearTimeout(deadline);
            controller = null;
          }
          kind = queued;
          if (kind && !visible()) {
            dirty = true; deferredAccess = kind === "access";
          }
        } while (live && kind && visible());
      })().finally(() => { pending = null; activeKind = null; schedule(); });
      return pending;
    }
    function wake() {
      if (!visible()) { clearPoll(); return; }
      if (dirty || Date.now() - lastRead >= FOCUS_THROTTLE_MS) void read("read");
      else if (!pending) schedule();
    }
    const changed = () => { void read("change"); };
    const storage = event => { if (event.key === STORAGE_KEY) changed(); };
    owner.current = { authority, read };
    setState({ authority, status: "loading", data: null });
    void read("read");
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener(DATA_CHANGED, changed);
    window.addEventListener("storage", storage);
    return () => {
      live = false; clearPoll(); controller?.abort();
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener(DATA_CHANGED, changed);
      window.removeEventListener("storage", storage);
      if (owner.current?.authority === authority) owner.current = null;
    };
  }, [accessToken, authority]);

  // Fence retained data during the render before an authority-change cleanup.
  const current = state.authority === authority ? state : { status: "loading", data: null };
  return { status: current.status, data: current.data, retry, recordAccess };
}
