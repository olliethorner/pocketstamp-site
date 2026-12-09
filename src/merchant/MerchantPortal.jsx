import BrandedState from "../BrandedState.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import MerchantLogin from "./MerchantLogin.jsx";
import PaidMerchantStatus from "./PaidMerchantStatus.jsx";
import { createMerchantSessionManager, readStoredMerchantSession } from "./sessionManager.js";
import {
  fetchMerchantMe, logoutMerchant, refreshMerchantSession, isMerchantAuthenticationError,
  resetMerchantAuthenticationFailure, setMerchantAuthenticationFailureHandler, setMerchantSessionAuthority,
} from "./api/merchantApi.js";
import { resolveMerchantManagementPage, resolveSafeMerchantReturnTo } from "./merchantRoutes.js";
import { normalizeMerchantContext } from "./utils/merchantData.js";
import { clearOnboardingHandoff, createOnboardingMerchantSession, hasOnboardingHandoff, readOnboardingHandoff } from "./onboardingHandoff.js";
import { getSharedOnboardingAuth } from "../onboarding/sharedOnboardingAuth.js";

export default function MerchantPortal({ DashboardComponent, tokenStorageKey, page }) {
  const [fromOnboarding, setFromOnboarding] = useState(() => new URLSearchParams(window.location.search).get("from") === "onboarding" || hasOnboardingHandoff(sessionStorage));
  const [handoff, setHandoff] = useState(() => readOnboardingHandoff(sessionStorage));
  const [session, setSession] = useState(() => {
    if (fromOnboarding || handoff) return null;
    return readStoredMerchantSession(localStorage, tokenStorageKey);
  });
  const [access, setAccess] = useState(null), [authError, setAuthError] = useState("");
  const [authState, setAuthState] = useState(session?.accessToken || handoff ? "checking" : "unauthenticated");
  const [activePage, setActivePage] = useState(() => resolveSafeMerchantReturnTo(window.location.href, window.location.origin).page || page);
  const changed = useCallback(next => {
    setSession(next); setAccess(null); setAuthError("");
    setAuthState(next?.accessToken ? "checking" : "unauthenticated");
    resetMerchantAuthenticationFailure();
  }, []);
  const storedManager = useMemo(() => createMerchantSessionManager({ storage: localStorage, key: tokenStorageKey,
    refresh: refreshMerchantSession, locks: navigator.locks, changed }), [tokenStorageKey, changed]);
  const manager = useMemo(() => handoff ? createOnboardingMerchantSession({ auth: getSharedOnboardingAuth(), handoff,
    storage: sessionStorage, locks: navigator.locks, changed: next => {
      if (!next) {
        // Preserve tab isolation on reload even if storage becomes unavailable.
        window.history.replaceState(null, "", "/merchant?from=onboarding"); setFromOnboarding(true);
      }
      changed(next);
    } }) : storedManager, [handoff, storedManager, changed]);
  const clear = useCallback(() => manager.clear(), [manager]);

  useEffect(() => setMerchantAuthenticationFailureHandler(clear), [clear]);
  useEffect(() => setMerchantSessionAuthority(manager), [manager]);
  useEffect(() => {
    if (manager.source !== "onboarding") return undefined;
    let active = true;
    void manager.start().catch(error => {
      if (!active) return;
      if (isMerchantAuthenticationError(error)) manager.clear();
      else { setAuthError("We couldn’t reconnect your session yet. Your setup is saved."); setAuthState("error"); }
    });
    return () => { active = false; manager.dispose(); };
  }, [manager]);
  useEffect(() => {
    function storageChanged(event) { if (!fromOnboarding && !handoff && (event.key === tokenStorageKey || event.key === null)) changed(manager.read()); }
    window.addEventListener("storage", storageChanged);
    return () => window.removeEventListener("storage", storageChanged);
  }, [tokenStorageKey, manager, changed, fromOnboarding, handoff]);

  useEffect(() => {
    if (!session?.accessToken || (fromOnboarding && !handoff)) return undefined;
    let cancelled = false, retryTimer;
    const expiration = Number.isFinite(session.expiresAt) ? session.expiresAt : 0;
    // Even if renewal is offline, unmount all privileged views at expiry.
    const expiryTimer = setTimeout(() => {
      if (manager.isCurrent(session.accessToken)) {
        setAccess(null); setAuthError("Your session needs to reconnect. Your saved setup is safe."); setAuthState("error");
      }
    }, Math.max(0, expiration - Date.now()));
    async function renew(attempt = 0) {
      try { await manager.renew(session); }
      catch (error) {
        if (cancelled || !manager.isCurrent(session.accessToken) || isMerchantAuthenticationError(error)) return;
        setAuthError("Session renewal is temporarily unavailable. We’ll try again; you do not need to pay again.");
        if (attempt < 5) retryTimer = setTimeout(() => { void renew(attempt + 1); }, [5000, 15000, 30000, 60000, 60000][attempt]);
      }
    }
    if (session.refreshToken || session.refreshManaged) retryTimer = setTimeout(() => { void renew(); }, Math.max(0, expiration - Date.now() - 60000));
    return () => { cancelled = true; clearTimeout(retryTimer); clearTimeout(expiryTimer); };
  }, [session, manager, fromOnboarding, handoff]);

  useEffect(() => {
    if (!session?.accessToken || authState !== "checking") return undefined;
    let active = true;
    async function validate() {
      try {
        const current = (session.refreshToken || session.refreshManaged) && (!Number.isFinite(session.expiresAt) || session.expiresAt < Date.now() + 60000)
          ? await manager.renew(session) : session;
        const token = await manager.token(current.accessToken);
        const payload = await fetchMerchantMe(token);
        if (!active || !manager.isCurrent(token)) return;
        if (!payload?.merchantContext && !payload?.onboardingContext?.purchaseId) throw new Error("Invalid login access");
        if (manager.validateAccess) await manager.validateAccess(payload, token);
        if (!active || !manager.isCurrent(token)) return;
        if (fromOnboarding && handoff) { window.history.replaceState(null, "", "/merchant"); setFromOnboarding(false); }
        setAccess(payload); setAuthError(""); setAuthState("authenticated"); resetMerchantAuthenticationFailure();
      } catch (error) {
        if (!active) return;
        if (isMerchantAuthenticationError(error)) { if (manager.isCurrent(session.accessToken)) manager.clear(); }
        else { setAccess(null); setAuthError("We couldn’t load your account right now. Your saved setup is safe."); setAuthState("error"); }
      }
    }
    void validate();
    return () => { active = false; };
  }, [session, authState, manager, fromOnboarding, handoff]);

  useEffect(() => {
    const handle = () => { const next = resolveMerchantManagementPage(window.location.pathname); if (next) setActivePage(next); };
    window.addEventListener("popstate", handle); return () => window.removeEventListener("popstate", handle);
  }, []);
  function handleLogin(nextSession) {
    if (handoff) { manager.clear(); setHandoff(null); }
    clearOnboardingHandoff(sessionStorage);
    // An explicit new sign-in supersedes the old tab fence only after the SDK
    // manager has been cleared, whose callback intentionally restores it.
    if (fromOnboarding || handoff) window.history.replaceState(null, "", "/merchant");
    setFromOnboarding(false);
    storedManager.save(nextSession);
  }
  function handleLogout() {
    if (manager.source === "onboarding") { void manager.logout().catch(() => {}); return; }
    const token = manager.read()?.accessToken;
    manager.clear(); // Fence an in-flight refresh before waiting on the provider.
    if (token) void logoutMerchant(token).catch(() => {});
  }
  function checkAccess() {
    setAuthError(""); setAuthState("checking");
    if (!session?.accessToken && manager.source === "onboarding") {
      void manager.start().catch(error => {
        if (isMerchantAuthenticationError(error)) manager.clear();
        else { setAuthError("We couldn’t reconnect your session yet. Your setup is saved."); setAuthState("error"); }
      });
    }
  }
  if (authState === "checking") return <BrandedState title="Checking merchant session..." />;
  if (authState === "error") return <BrandedState kind="error" title="Account temporarily unavailable" action={<>
    <button className="ps-button-primary mt-6" onClick={checkAccess}>Retry</button>
    <button className="ml-4 underline" onClick={handleLogout}>Sign out</button>
  </>}>{authError}</BrandedState>;
  if (authState === "unauthenticated" || !session || !access) return <MerchantLogin onLogin={handleLogin} tokenStorageKey={tokenStorageKey} />;
  if (access.onboardingContext) return <PaidMerchantStatus purchaseId={access.onboardingContext.purchaseId} sessionManager={manager} onLogout={handleLogout} onCheckAccess={checkAccess} />;
  return <>{authError && <p role="status">{authError}</p>}<DashboardComponent accessToken={session.accessToken}
    merchantContext={normalizeMerchantContext(access)} onLogout={handleLogout}
    onNavigate={(href, next) => { window.history.pushState({}, "", href); setActivePage(next); }} page={activePage} /></>;
}
