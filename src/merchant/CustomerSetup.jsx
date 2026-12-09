import { Download, ScanLine, Wallet, ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fetchCustomerSetup, completeCustomerSetup, fetchCustomerAsset } from "./api/merchantApi.js";
const googleLabels = { ready: "Ready", pending_review: "Waiting for Google approval", retry: "Setup saved — try again", not_started: "Not set up yet", unavailable: "Temporarily unavailable", needs_attention: "Needs support" };
export default function CustomerSetup({ accessToken, onSetupChanged, onLoadStateChange, scannerAction, supportOnly = false }) {
  const [setup, setSetup] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const lock = useRef(false), notify = useRef(onSetupChanged), report = useRef(onLoadStateChange);
  useEffect(() => { notify.current = onSetupChanged; report.current = onLoadStateChange; }, [onSetupChanged, onLoadStateChange]);
  useEffect(() => {
    let live = true;
    report.current?.("loading");
    fetchCustomerSetup(accessToken).then(data => { if (live) { setSetup(data.setup); notify.current?.(data.setup); report.current?.("ready"); } }).catch(e => { if (live) { report.current?.("error"); if (e.status !== 404 || report.current) setError("We couldn’t check customer setup. Please try again."); } });
    return () => { live = false; };
  }, [accessToken]);
  async function perform(kind) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    report.current?.("loading");
    try {
      const data = kind ? await completeCustomerSetup(accessToken,kind) : await fetchCustomerSetup(accessToken);
      setSetup(data.setup); notify.current?.(data.setup); report.current?.("ready");
    } catch {
      // An uncertain response is recovered with a status read, never an automatic POST.
      try { const data = await fetchCustomerSetup(accessToken); setSetup(data.setup); notify.current?.(data.setup); report.current?.("ready"); } catch { report.current?.("error"); /* Keep the last known setup, but do not expose an unresolved join URL. */ }
      setError("We couldn’t confirm setup. Check again before retrying; your business and existing setup are saved.");
    } finally { lock.current = false; setBusy(false); }
  }
  async function download(id) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { const result = await fetchCustomerAsset(accessToken,id); const url = new URL(result.url); if (!['https:', ...(import.meta.env.DEV ? ['http:'] : [])].includes(url.protocol)) throw Error(); window.location.assign(url.href); }
    catch { setError("We couldn’t download that poster. Please try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  if (supportOnly && setup?.google.state === "ready" && !error) return null;
  if (!setup && !error) return null; // Legacy/admin merchants retain their existing dashboard.
  return <section className="md-customer-setup" aria-label="Customer setup" aria-busy={busy}>
    <div className="md-section-heading"><div><span className="md-eyebrow">Your customer experience</span><h2>{supportOnly ? "Wallet setup" : "Customer setup"}</h2></div><button className="md-text-button" disabled={busy} onClick={() => perform(null)}>{busy ? "Checking setup…" : "Check setup again"}</button></div>
    {setup && <>
      {!supportOnly && <div className="md-setup-grid">
        <section className="md-card md-setup-card"><span className="md-feature-icon"><Download size={22} aria-hidden="true" /></span><h3>Download your poster</h3><p>Put your customer QR where people order and pay.</p>
          <div className="md-setup-actions">{setup.assets.filter(a => a.state === "ready").map(asset => <button className="md-button" key={asset.id} disabled={busy} onClick={() => download(asset.id)}><Download size={16} aria-hidden="true" />Download poster {asset.type.endsWith("pdf") ? "PDF" : "PNG"}</button>)}</div>
          {!setup.assets.some(a => a.state === "ready") && <p className="md-quiet-notice">Your poster isn’t ready to download yet. Check setup again for the latest status.</p>}
          {!busy && !error && setup.joinUrl && <a className="md-text-link" href={setup.joinUrl} target="_blank" rel="noreferrer">Open your customer join page<ArrowUpRight size={15} aria-hidden="true" /></a>}
        </section>
        <section className="md-card md-setup-card"><span className="md-feature-icon"><ScanLine size={22} aria-hidden="true" /></span><h3>Open Scanner Mode</h3><p>Scan loyalty cards in your browser. No dedicated hardware needed.</p>
          <p className="md-scanner-readiness">Scanner: {setup.scanner.state === "ready" ? "Ready" : setup.scanner.state === "not_started" ? "Set up your first counter scanner" : "Needs support"}</p>
          {setup.scanner.state === "not_started" && <button className="md-button md-button-primary" disabled={busy} onClick={() => perform("scanner")}>Set up scanner</button>}
          {scannerAction || (setup.scanner.state === "ready" && <p>Use Open Scanner Mode in your dashboard navigation.</p>)}
        </section>
      </div>
      }
      {!supportOnly && setup.retention && <section className="md-card md-wallet-readiness" aria-label="Loyalty options">
        <h3>Loyalty options</h3>
        <p><strong>Business location:</strong> {setup.retention.location.configured ? "Saved for nearby Wallet relevance" : "Not configured"}{setup.retention.location.address ? ` · ${setup.retention.location.address}` : ""}.</p>
        <p><strong>Birthday reward:</strong> {setup.retention.birthdayRewardsEnabled ? "Enabled — see Loyalty settings for the birthday offer, separate from normal stamps" : "Disabled"}.</p>
        <p>Apple and Google control nearby visibility. Customers need the relevant Wallet and location settings enabled.</p>
      </section>}
      <section className="md-card md-wallet-readiness"><div className="md-wallet-title"><Wallet size={21} aria-hidden="true" /><h3>Wallet readiness</h3></div><div className="md-wallet-grid">
        {!supportOnly && <div><strong>Apple Wallet</strong><p>Checks passed at account activation. This is not a live device delivery check.</p></div>}
        <div><strong>Google Wallet</strong><p>{supportOnly && ["not_started","retry","pending_review"].includes(setup.google.state) ? "Your Google Wallet card is being prepared. We’ll keep checking; your business setup is saved." : `${googleLabels[setup.google.state] || "Needs support"}.`}</p>
          {["not_started","retry","pending_review"].includes(setup.google.state) && <button className="md-text-button" disabled={busy} onClick={() => perform("google")}>{supportOnly ? "Check Wallet setup" : setup.google.state === "not_started" ? "Set up Google Wallet" : "Retry Google Wallet setup"}</button>}
        </div></div>
      </section>
    </>}
    {error && <p className="md-error-notice" role="alert">{error}</p>}
  </section>;
}
