import { ArrowRight, Check, LoaderCircle, QrCode, ScanLine, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { CommercialRetry } from "./CommercialReview.jsx";
import { beginOnboardingHandoff } from "../merchant/onboardingHandoff.js";
import { getSharedOnboardingAuth } from "./sharedOnboardingAuth.js";
const stages = ["Creating your loyalty programme", "Preparing your branding", "Creating your QR code and poster", "Activating your account"];
export default function ProvisioningStatus({ api, purchaseId, onDashboard }) {
  const [attempt, setAttempt] = useState(0), [state, setState] = useState({ loading: true });
  const [opening, setOpening] = useState(false), [openError, setOpenError] = useState(false);
  async function openDashboard() {
    if (opening) return;
    setOpening(true); setOpenError(false);
    try {
      await beginOnboardingHandoff({ auth: getSharedOnboardingAuth(), purchaseId, merchantId: state.data.merchantId,
        storage: sessionStorage, locks: navigator.locks });
      window.location.assign("/merchant?from=onboarding");
    } catch { setOpening(false); setOpenError(true); }
  }
  useEffect(() => {
    let active = true, timer;
    async function read(round = 0, failures = 0) {
      try {
        const data = await api.provisioning(purchaseId);
        if (!active) return;
        const pending = data.state === "working" || data.googlePending;
        setState({ data, delayed: pending && round >= 12, polling: pending && round < 28 });
        // Fast initial feedback, then slower checks for up to five minutes.
        if (pending && round < 28) timer = setTimeout(() => { void read(round + 1); }, round < 12 ? 5000 : 15000);
      } catch (error) {
        if (active) {
          const retrying = failures < 3 && (error.code === "network" || error.code === "rate_limited" || error.status >= 500);
          const delay = Math.max(3000, (error.retryAfter || 0) * 1000);
          setState(previous => ({ data: previous.data, error: true, reference: error.reference, retryAt: Date.now() + delay, retrying }));
          // Status reads are safe to repeat; this never restarts setup or payment.
          if (retrying) timer = setTimeout(() => { void read(round, failures + 1); }, delay);
        }
      }
    }
    void read();
    return () => { active = false; clearTimeout(timer); };
  }, [api, purchaseId, attempt]);
  const ready = state.data?.state === "ready", attention = state.data?.state === "attention" || state.error || state.delayed;
  return <section className={`ob-setup${ready ? " ob-setup-ready" : ""}`} aria-label="PocketStamp setup">
    <p className="ob-payment-received"><Check size={16} aria-hidden="true" />Payment received</p>
    {ready && <span className="ob-ready-icon" aria-hidden="true"><Sparkles size={32} /></span>}
    <h2>{state.error ? "Setup status temporarily unavailable" : ready ? state.data.googlePending ? "Your account is active" : "Your PocketStamp is ready" : state.data?.state === "attention" ? "Your setup needs attention" : state.delayed ? "Your setup is taking longer than expected" : "Setting up your PocketStamp…"}</h2>
    <p>{ready ? "Your Launch Kit is prepared and your Dashboard is available." : "Your payment was successful. You don’t need to pay again."}</p>
    {state.data?.googlePending && <p role="status">Google Wallet setup is still pending. You can open your Dashboard while we finish the Wallet checks.</p>}
    {!ready && <p>You can return to <a href="/merchant">merchant sign in</a> from any device to view this saved status.</p>}
    {state.loading && <p className="ob-setup-loading" role="status"><LoaderCircle className="ob-journey-spinner" size={18} aria-hidden="true" />Checking your saved setup…</p>}
    {state.data?.state === "working" && !state.delayed && <ol className="ob-setup-progress" aria-label="Setup progress">{stages.map((label, index) => {
      const completed = index < state.data.stage, current = index === state.data.stage;
      return <li key={label} className={completed ? "is-complete" : current ? "is-current" : "is-upcoming"} aria-current={current ? "step" : undefined}>
        <span className="ob-stage-marker" aria-hidden="true">{completed ? <Check size={17} /> : current ? <LoaderCircle className="ob-journey-spinner" size={18} /> : index + 1}</span>
        <span>{label}<small>{completed ? "Complete" : current ? "In progress" : "Up next"}</small></span>
      </li>;
    })}</ol>}
    {attention && <div className="ob-setup-recovery"><p role="status">{state.data?.state === "attention"
      ? "Setup has stopped and needs our review. Contact support with this reference. Check again only reads the latest status; it does not restart setup or take another payment."
      : state.error ? state.retrying ? "Reconnecting automatically. Your payment and setup are saved." : "We couldn’t read the latest status. Your saved purchase is safe. Check again when the connection is available."
      : state.polling ? "Your setup is saved. We’re still checking automatically; you can keep this page open or return later."
      : "Your setup is saved. Check again or return later. If it remains delayed, contact support with this reference."}</p>
      <p className="ob-support-reference">Reference: {state.data?.reference || state.reference || purchaseId}</p>
      <a className="ob-text-button" href={`mailto:support@getpocketstamp.com?subject=${encodeURIComponent(`Setup help — ${purchaseId}`)}`}>Contact PocketStamp support</a>
      <CommercialRetry retryAt={state.retryAt || 0} busy={state.retrying} onRetry={() => { setState(previous => ({ data: previous.data, loading: true })); setAttempt(n => n + 1); }} />
    </div>}
    {ready && <><p className="ob-ready-guidance">Open your Dashboard to get your Launch Kit and set up your counter. You’re already signed in on this device.</p>
      {onDashboard ? <button className="ob-button" onClick={onDashboard}>Go to dashboard<ArrowRight size={18} aria-hidden="true" /></button>
        : <button className="ob-button" disabled={opening} onClick={openDashboard}>{opening ? "Opening your dashboard…" : "Go to dashboard"}<ArrowRight size={18} aria-hidden="true" /></button>}
      {openError && <p role="alert">We couldn’t reconnect your session. Try again, or <a className="ob-text-button" href="/merchant?from=onboarding">sign in with your account</a>. Your setup is saved.</p>}
      <ul className="ob-ready-next" aria-label="In your dashboard">
        <li><QrCode size={20} aria-hidden="true" /><span>Get your customer QR &amp; poster</span></li>
        <li><ScanLine size={20} aria-hidden="true" /><span>Set up your counter</span></li>
      </ul></>}
  </section>;
}
