import { cloneElement, useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Smartphone, QrCode, ArrowUpRight, ShieldCheck, Monitor, ScanLine } from "lucide-react";
import DashboardState from "../DashboardState.jsx";
import StaffQuickStart from "../StaffQuickStart.jsx";
import ScannerReopenHelp from "../ScannerReopenHelp.jsx";
import { openCurrentCounterScanner, readCurrentCounterSetup, setupCurrentCounterBrowser, currentCounterSetupMessage } from "../counterPairingBrowser.js";
import { counterDeviceKind, counterDeviceLastUsed } from "../counterDevicePresentation.js";
import { createCounterPairing, fetchCounterDevices, renameCounterDevice, revokeCounterDevice } from "../api/merchantApi.js";

const OWNER_WARNING = "You’ll be signed out of the owner dashboard in this browser, including its other tabs. Staff will only have access to PocketStamp Scanner. You can still sign in to your dashboard on another device.";

export default function MerchantCounter({ accessToken, merchantContext, optionalHardware }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pair, setPair] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [copied, setCopied] = useState(false);
  const [locationId, setLocationId] = useState(() => readCurrentCounterSetup()?.locationId || "");
  const [deviceName, setDeviceName] = useState(() => readCurrentCounterSetup()?.deviceName || "Main Counter");
  const [revokeId, setRevokeId] = useState(null);
  const [renameId, setRenameId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [currentDevice, setCurrentDevice] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const lock = useRef(false);
  const pairHeading = useRef(null);

  const refresh = useCallback(async ({ clearError = true } = {}) => {
    try {
      const result = await fetchCounterDevices(accessToken);
      setData(result);
      if (clearError) setError(null);
      try {
        const response = await fetch("/api/merchant/scanner/device", { credentials: "include", signal: AbortSignal.timeout(10000) });
        const current = response.ok ? await response.json() : null;
        setCurrentDevice(current?.merchantId === merchantContext.merchantId && result.devices.some(device => device.id === current.deviceId && device.status === "active") ? current : null);
      } catch { setCurrentDevice(null); }
      return result;
    } catch {
      setError({ message: "We couldn’t check your counter devices. Your existing setup is saved. Try again.", action: "refresh" });
      return null;
    }
  }, [accessToken, merchantContext.merchantId]);

  useEffect(() => {
    void Promise.resolve().then(() => refresh());
    const onFocus = () => void refresh({ clearError: false });
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  useEffect(() => {
    if (!pair) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((Date.parse(pair.expiresAt) - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    pairHeading.current?.focus();
    return () => window.clearInterval(timer);
  }, [pair]);

  const selectedLocation = data?.locations.some(location => location.id === locationId) ? locationId : data?.locations.length === 1 ? data.locations[0].id : "";
  const currentDeviceMatchesLocation = Boolean(currentDevice && data?.devices.some(device => device.id === currentDevice.deviceId && device.status === "active" && device.locationId === selectedLocation));
  const savedPairState = data?.pendingPairings?.find(item => item.id === pair?.pairingId)?.state;
  const used = savedPairState === "used";
  const expired = Boolean(pair && (remaining <= 0 || ["expired", "replaced"].includes(savedPairState)));

  useEffect(() => {
    if (!pair || expired || used) return;
    const timer = window.setInterval(() => void refresh({ clearError: false }), 10000);
    return () => window.clearInterval(timer);
  }, [pair, expired, used, refresh]);

  async function setupCurrent() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(null); setAnnouncement("Setting up this device…");
    try {
      await setupCurrentCounterBrowser({ accessToken, locationId: selectedLocation, deviceName: deviceName.trim() || "Main Counter" });
    } catch (cause) {
      const saved = readCurrentCounterSetup();
      if (cause?.code === "counter_setup_pending" && saved) {
        setLocationId(saved.locationId); setDeviceName(saved.deviceName);
      }
      setError({ message: currentCounterSetupMessage(cause), action: "current" });
      setAnnouncement("");
    } finally { lock.current = false; setBusy(false); }
  }

  async function setupAnother() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(null); setPair(null); setCopied(false); setAnnouncement("");
    try {
      const result = await createCounterPairing(accessToken, { locationId: selectedLocation, deviceName: deviceName.trim() || "Main Counter" });
      const url = new URL(result.pairingUrl);
      if (url.origin !== window.location.origin || url.pathname !== "/merchant/scanner" || !/^#pair=pspair_[A-Za-z0-9_-]{43}$/.test(url.hash) || !Number.isFinite(Date.parse(result.expiresAt))) throw new Error("invalid_pairing_response");
      setRemaining(Math.max(0, Math.ceil((Date.parse(result.expiresAt) - Date.now()) / 1000)));
      setPair(result);
    } catch {
      setError({ message: "We couldn’t create the setup QR. Your existing counter devices are unchanged. Try again to create a new QR.", action: "another" });
    } finally { lock.current = false; setBusy(false); }
  }

  async function revoke(id) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(null);
    try {
      await revokeCounterDevice(accessToken, id);
      setRevokeId(null);
      await refresh();
      setAnnouncement("Device access revoked. It can no longer scan.");
    } catch { setError({ message: "We couldn’t confirm that this device was revoked. Check devices again before handing it over.", action: "refresh" }); }
    finally { lock.current = false; setBusy(false); }
  }

  async function rename(event, id) {
    event.preventDefault();
    if (lock.current || !renameValue.trim()) return;
    lock.current = true;
    setBusy(true); setError(null);
    try {
      await renameCounterDevice(accessToken, id, { deviceName: renameValue.trim() });
      setRenameId(null);
      await refresh();
      setAnnouncement("Counter name updated.");
    } catch { setError({ message: "We couldn’t confirm the new counter name. Check devices again before retrying.", action: "refresh" }); }
    finally { lock.current = false; setBusy(false); }
  }

  async function openScanner() {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await openCurrentCounterScanner({ expectedDeviceId: currentDevice?.deviceId }); }
    catch (cause) { setError({ message: currentCounterSetupMessage(cause), action: "refresh" }); }
    finally { lock.current = false; setBusy(false); }
  }

  async function checkCurrent() {
    const latest = await refresh({ clearError: false });
    if (latest) await setupCurrent();
  }

  return <div className="md-counter-page">
    <p className="md-counter-intro">Choose how your business will scan customer loyalty cards.</p>
    <section className="md-card md-counter-setup" aria-labelledby="software-scanner-heading">
      <div className="md-counter-lead"><span className="md-feature-icon"><Smartphone size={24} aria-hidden="true" /></span><div>
        <span className="md-counter-included">Included with PocketStamp</span>
        <h2 id="software-scanner-heading">Software Scanner</h2>
        <h3 className="md-counter-benefit">Use a device you already have.</h3>
        <p>Use a phone, tablet or computer at the counter. Set it up once and staff can reopen PocketStamp Scanner without your owner login. No extra hardware required.</p>
      </div></div>
      {!data && !error && <DashboardState kind="loading" title="Checking your counter devices…" />}
      {data && <>
        <div className="md-counter-fields">
          <label>Counter name<span>So you can recognise it later</span><input maxLength={60} value={deviceName} disabled={busy} onChange={event => setDeviceName(event.target.value)} autoComplete="off" /></label>
          {data.locations.length > 1 && <label>Business location<select value={selectedLocation} disabled={busy} onChange={event => { setLocationId(event.target.value); setPair(null); }}><option value="">Choose a location</option>{data.locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>}
        </div>
        <div className="md-counter-options">
          <div><Monitor size={25} aria-hidden="true" /><h3>{currentDeviceMatchesLocation ? "This device is connected" : "Make this your counter device"}</h3>
            <p id="counter-owner-warning" className="md-counter-owner-warning">{OWNER_WARNING}</p>
            <button className="md-button md-button-primary" disabled={busy || !selectedLocation} aria-describedby="counter-owner-warning" onClick={() => currentDeviceMatchesLocation ? openScanner() : setupCurrent()}>{busy && !pair ? "Please wait…" : currentDeviceMatchesLocation ? "Open PocketStamp Scanner" : "Set up this device"}<ArrowUpRight size={17} aria-hidden="true" /></button>
          </div>
          <div><QrCode size={25} aria-hidden="true" /><h3>Keep your dashboard here</h3><p>Set up the phone, tablet or computer staff will use at the counter with a temporary setup QR. You stay signed in on this device.</p><button className="md-button" disabled={busy || !selectedLocation} onClick={setupAnother}>Set up another device</button></div>
        </div>
        {!selectedLocation && <p className="md-quiet-notice">{data.locations.length ? "Choose your business location to continue." : "No active business location is available. Contact PocketStamp for help."}</p>}
        <p className="md-counter-security"><ShieldCheck size={17} aria-hidden="true" />Staff can scan loyalty cards. Your billing, customers and owner settings stay private.</p>
      </>}
      {error && <div className="md-error-notice" role="alert"><p>{error.message}</p><button className="md-text-button" disabled={busy} onClick={error.action === "current" ? checkCurrent : error.action === "another" ? setupAnother : () => refresh()}>{error.action === "current" ? "Check device" : error.action === "another" ? "Try again" : "Check devices again"}</button></div>}
      <p className="md-sr-only" role="status">{announcement}</p>
    </section>

    {pair && <section className="md-card md-pair-card" aria-labelledby="counter-pair-heading">
      <span className="md-eyebrow">Software Scanner · Another device</span><h2 id="counter-pair-heading" ref={pairHeading} tabIndex={-1}>Set up another device</h2>
      {used ? <><p role="status">This setup QR has already been used. Your new counter device is shown below.</p><button className="md-button" disabled={busy} onClick={setupAnother}>Create another QR</button></> : expired ? <><p role="status">This setup QR has expired. Create a new one to continue.</p><button className="md-button md-button-primary" disabled={busy} onClick={setupAnother}>Create new QR</button></> : <>
        <p>Scan this QR with the phone, tablet or computer your staff will use at the counter. Open it in the browser they’ll keep using.</p>
        <div className="md-pair-qr"><QRCodeSVG value={pair.pairingUrl} size={240} level="M" includeMargin title="Temporary counter setup QR" /></div>
        <p className="md-pair-expiry" role="timer" aria-label={`Setup QR expires in ${Math.ceil(remaining / 60)} minutes`}>Expires in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</p>
        <p className="md-quiet-notice">Single use. Share only with the person setting up your counter. The device will remember its setup; staff won’t need this QR again.</p>
        <button className="md-button" onClick={async () => { try { await navigator.clipboard.writeText(pair.pairingUrl); setCopied(true); } catch { setError({ message: "Copy was unavailable. Scan the setup QR instead.", action: "refresh" }); } }}>{copied ? "Setup link copied" : "Copy temporary setup link"}</button>
        <span className="md-sr-only" role="status">{copied ? "Temporary setup link copied. Share only with the person setting up your counter." : ""}</span>
        <button className="md-text-button" onClick={() => { setPair(null); void refresh(); }}>Done · check counter devices</button>
      </>}
    </section>}

    {data && <section className="md-card md-counter-devices" aria-labelledby="counter-devices-heading">
      <div className="md-section-heading"><div><span className="md-eyebrow">You stay in control</span><h2 id="counter-devices-heading">Your counter devices</h2></div><button className="md-text-button" disabled={busy} onClick={() => refresh()}>Refresh devices</button></div>
      {!data.devices.length && <p>No counter devices yet. Set up a device above and it will appear here.</p>}
      <ul>{data.devices.map(device => {
        const isCurrent = device.id === currentDevice?.deviceId && device.status === "active";
        return <li key={device.id}>
          <div className="md-device-identity"><div className="md-device-title"><strong>{device.deviceName}</strong>{isCurrent && <span className="md-device-current">This device</span>}</div>
            <span>{counterDeviceKind(device)}{device.locationName ? ` · ${device.locationName}` : ""}</span>
            <span className="md-device-status">{device.status === "active" ? "Active" : "Revoked"} · {counterDeviceLastUsed(device)}</span>
          </div>
          {device.status === "active" && <div className="md-device-actions">
            {renameId === device.id ? <form className="md-device-rename" onSubmit={event => rename(event, device.id)}><label htmlFor={`counter-name-${device.id}`}>Counter name<input id={`counter-name-${device.id}`} value={renameValue} maxLength={60} disabled={busy} onChange={event => setRenameValue(event.target.value)} autoFocus /></label><button className="md-button" disabled={busy || !renameValue.trim()}>Save name</button><button type="button" className="md-text-button" disabled={busy} onClick={() => setRenameId(null)}>Cancel</button></form>
              : revokeId === device.id ? <div className="md-device-confirm"><p>Revoke access for <strong>{device.deviceName}</strong>? This device will stop scanning and will need setup again.</p><button disabled={busy} className="md-button md-button-revoke" onClick={() => revoke(device.id)}>Confirm revoke</button><button className="md-text-button" disabled={busy} onClick={() => setRevokeId(null)}>Keep device</button></div>
                : <>{isCurrent && <button className="md-button" aria-describedby="counter-owner-warning" disabled={busy} onClick={openScanner}>Open Scanner<ArrowUpRight size={15} aria-hidden="true" /></button>}<button className="md-text-button" disabled={busy} aria-label={`Rename ${device.deviceName}`} onClick={() => { setRenameId(device.id); setRenameValue(device.deviceName); setRevokeId(null); }}>Rename</button><button className="md-text-button md-revoke-action" disabled={busy} aria-label={`Revoke ${device.deviceName}`} onClick={() => { setRevokeId(device.id); setRenameId(null); }}>Revoke</button></>}
          </div>}
        </li>;
      })}</ul>
      {currentDevice && <p className="md-quiet-notice">Opening Scanner signs you out of the owner dashboard in this browser so it’s safe for staff to use.</p>}
    </section>}

    <ScannerReopenHelp configured={Boolean(currentDevice)} />

    <section className="md-card md-counter-hardware" aria-labelledby="dedicated-hardware-heading"><div className="md-counter-lead"><span className="md-feature-icon"><ScanLine size={24} aria-hidden="true" /></span><div><span className="md-eyebrow">Optional · Hardware not included</span><h2 id="dedicated-hardware-heading">Dedicated counter hardware</h2><p>Want a permanent counter station? Use PocketStamp’s Android scanner app with compatible dedicated hardware. This is separate from Software Scanner and isn’t required for your subscription.</p></div></div><details className="md-counter-hardware-details"><summary>View hardware setup</summary><div className="md-counter-hardware-body">{optionalHardware ? cloneElement(optionalHardware, { counterDevices: data?.devices ?? null }) : <p>Contact <a href="mailto:support@getpocketstamp.com">support@getpocketstamp.com</a> to confirm your hardware is supported before setting it up.</p>}</div></details></section>
    <details className="ps-save-print"><summary>Printable staff guide</summary><StaffQuickStart /></details>
    <p className="md-counter-help"><a href="/merchant/get-customers">Back to your Launch Kit</a><a href="mailto:support@getpocketstamp.com">Need help? Contact PocketStamp</a></p>
  </div>;
}
