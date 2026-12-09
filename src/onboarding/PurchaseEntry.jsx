import { loadAnonymous } from "./anonymousDraft.js";
import { uuidPattern } from "./onboardingContract.js";
import { useEffect, useState } from "react";
import OnboardingLayout from "./OnboardingLayout.jsx";
import { CommercialRetry, PreparedPurchase } from "./CommercialReview.jsx";
import { commercialMessage } from "./commercialState.js";

// Check the authenticated owner's purchase before the draft store can create anything.
export default function PurchaseEntry({ api, billingApi, pathname = "/get-started", signOut, children }) {
  const [attempt, setAttempt] = useState(0), [editing, setEditing] = useState(false);
  const [payment, setPayment] = useState(null);
  const [browserSetup, setBrowserSetup] = useState(false);
  useEffect(() => { let active = true; void loadAnonymous().then(value => { if (active) setBrowserSetup(!!value); }).catch(() => {}); return () => { active = false; }; }, []);
  const returnKind = pathname.startsWith("/onboarding/purchases/") ? "success" : pathname.replace(/\/$/, "") === "/onboarding/review" ? "cancel" : null;
  const requestedId = returnKind === "success" ? pathname.split("/")[3] : returnKind === "cancel" ? new URLSearchParams(window.location.search).get("purchaseId") : null;
  const [state, setState] = useState({ status: "loading" });
  useEffect(() => {
    let active = true, timer;
    async function read(failures = 0) {
      try {
        if (returnKind && !uuidPattern.test(requestedId || "")) throw { code: "not_found" };
        const current = returnKind ? { purchaseId: requestedId } : await api.current();
        const data = current.purchaseId ? await api.purchase(current.purchaseId) : null;
        if (active) setState({ status: "ready", data });
      } catch (error) {
        if (active) {
          const retrying = failures < 3 && (error.code === "network" || error.code === "rate_limited" || error.status >= 500);
          const delay = Math.max(3000, (error.retryAfter || 0) * 1000);
          setState({ status: "error", error: error.code, reference: error.reference, retryAt: Date.now() + delay, retrying });
          if (retrying) timer = setTimeout(() => { void read(failures + 1); }, delay);
        }
      }
    }
    void read();
    return () => { active = false; clearTimeout(timer); };
  }, [api, attempt, returnKind, requestedId]);
  if (editing || (state.status === "ready" && !state.data)) return children(editing ? "review" : null);
  return <OnboardingLayout purchase onSignOut={signOut}>
    {state.status === "loading" && <p role="status">Checking for a saved purchase…</p>}
    {state.status === "error" && <section className="ob-error-banner" role="alert"><h1>Let’s find your saved setup.</h1>
      <p>{commercialMessage(state.error)}</p>{state.error === "not_eligible" && <a className="ob-text-button" href="/merchant">Already running PocketStamp? Open merchant sign in</a>}{state.reference && <p>Support reference: {state.reference}</p>}
      {state.retrying && <p role="status">Reconnecting automatically. Your saved setup will appear here.</p>}
      <CommercialRetry retryAt={state.retryAt} busy={state.retrying} onRetry={() => { setState({ status: "loading" }); setAttempt(n => n + 1); }} />
    </section>}
    {state.status === "ready" && state.data && <>
      {browserSetup && <p className="ob-notice">You’re continuing your account’s saved purchase. The card you built in this browser is kept separately and has not replaced it.</p>}
      <PreparedPurchase data={state.data} billingApi={billingApi} returnKind={returnKind} onStatus={setPayment} />
      {payment?.checkoutState === "not_started" && <button className="ob-text-button" type="button" onClick={() => setEditing(true)}>Review saved setup</button>}
    </>}
  </OnboardingLayout>;
}
