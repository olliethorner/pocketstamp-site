import { useEffect, useMemo, useState } from "react";
import { createBillingApi, paymentConfirmed } from "../onboarding/billingApi.js";
import ProvisioningStatus from "../onboarding/ProvisioningStatus.jsx";
import OnboardingLayout from "../onboarding/OnboardingLayout.jsx";
import "../onboarding/onboarding.css";

// Identity is established by the merchant login; every status request is still
// authorized independently by the existing purchase-owner API. No operations.
export default function PaidMerchantStatus({ purchaseId, sessionManager, onLogout, onCheckAccess }) {
  const api = useMemo(() => createBillingApi({ accessToken: refresh => sessionManager.token(null, refresh) }), [sessionManager]);
  const [attempt, setAttempt] = useState(0), [state, setState] = useState({ loading: true });
  useEffect(() => {
    let active = true, timer;
    async function read(round = 0) {
      try {
        const payment = await api.status(purchaseId);
        if (!active) return;
        setState({ payment });
        if (!paymentConfirmed(payment) && payment.state !== "needs_attention" && round < 12)
          timer = setTimeout(() => { void read(round + 1); }, 5000);
      } catch { if (active) setState({ error: true }); }
    }
    void read();
    return () => { active = false; clearTimeout(timer); };
  }, [api, purchaseId, attempt]);
  return <OnboardingLayout purchase onSignOut={onLogout}>
    <h1>Your saved PocketStamp setup</h1>
    <p>You’re signed in securely. You can return here from any device using the same email and password.</p>
    {state.loading && <p role="status">Checking your saved payment…</p>}
    {paymentConfirmed(state.payment) ? <ProvisioningStatus api={api} purchaseId={purchaseId} onDashboard={onCheckAccess} /> : <section aria-label="Payment status">
      <h2>{state.error ? "Status temporarily unavailable" : state.payment?.state === "needs_attention" || state.payment?.entitlement === "ended" ? "Your payment needs a check" : "Payment confirmation pending"}</h2>
      <p>If you’ve paid, don’t pay again. Your saved purchase remains linked to this account.</p>
      <button className="ob-button" onClick={() => { setState({ loading: true }); setAttempt(n => n + 1); }}>Check again</button>
      <a className="ob-text-button" href="/get-started">View your saved purchase</a>
      <a className="ob-text-button" href={`mailto:support@getpocketstamp.com?subject=${encodeURIComponent(`Setup help — ${purchaseId}`)}`}>Contact PocketStamp support</a>
    </section>}
    <p className="ob-support-reference">Purchase reference: {purchaseId}</p>
  </OnboardingLayout>;
}
