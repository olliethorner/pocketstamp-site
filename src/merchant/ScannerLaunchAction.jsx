import { useEffect, useRef, useState } from "react";

const APK_PATH = "/downloads/PocketStamp-Scanner-v1.1.1.apk";

export default function ScannerLaunchAction({ devices = [], counterDevices = null, isLoading, error, onLaunch, onNativeSetup, nativeOnly = false }) {
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [nativeSetup, setNativeSetup] = useState(null);
  const [nativeBusy, setNativeBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [copyState, setCopyState] = useState("");
  const [setupError, setSetupError] = useState("");
  const [expired, setExpired] = useState(false);
  const requestLock = useRef(false);
  const knownDevices = devices.filter(device => !nativeOnly || counterDevices?.some(counter => counter.id === device.id)).map(device => ({ ...device, ...counterDevices?.find(counter => counter.id === device.id) }));
  // Evidence comes from purpose-bound server records, never the device's name,
  // stamp mode or absence of a recent heartbeat. Unclassified legacy records stay explicit.
  const hardwareDevices = knownDevices.filter(device => device.kind !== "software" && device.status !== "inactive" && device.mode === "auto_stamp");
  const options = nativeOnly ? hardwareDevices : knownDevices;
  const selectedId = options.some(device => device.id === selectedDeviceId) ? selectedDeviceId : options.length === 1 ? options[0].id : "";
  const selectedHardware = hardwareDevices.find(device => device.id === selectedId);

  useEffect(() => {
    if (!nativeSetup) return;
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, Date.parse(nativeSetup.expiresAt) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [nativeSetup]);

  function chooseDevice(value) {
    setSelectedDeviceId(value);
    setConfirmed(false);
    setNativeSetup(null);
    setCopyState("");
    setSetupError("");
  }

  async function createSetup() {
    if (requestLock.current || !selectedHardware || !confirmed) return;
    requestLock.current = true;
    setNativeBusy(true);
    setNativeSetup(null);
    setCopyState("");
    setSetupError("");
    setExpired(false);
    try {
      const result = await onNativeSetup(selectedId);
      if (!/^pslaunch_[A-Za-z0-9_-]{43}$/.test(result?.setupCredential || "") || !Number.isFinite(Date.parse(result?.expiresAt)) || Date.parse(result.expiresAt) <= Date.now()) throw new Error("Setup unavailable");
      setNativeSetup({ setupCredential: result.setupCredential, expiresAt: result.expiresAt, deviceId: selectedId });
    } catch {
      setSetupError("We couldn’t create the hardware setup code. Your current setup is unchanged. Please try again.");
    } finally {
      requestLock.current = false;
      setNativeBusy(false);
    }
  }

  const hardware = <div className="md-hardware-setup space-y-4">
    <p className="text-sm text-[var(--ps-muted)]">Use PocketStamp’s Android app with compatible dedicated scanner hardware. This is optional and isn’t included with the software subscription.</p>
    <ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-[var(--ps-muted)]">
      <li><strong className="text-[var(--ps-espresso)]">Install the official Android app.</strong> Open this dashboard on the Android tablet, then download PocketStamp Scanner.
        <a className="md-button mt-2" href={APK_PATH} download="PocketStamp-Scanner-v1.1.1.apk">Download Android app · v1.1.1</a>
      </li>
      <li><strong className="text-[var(--ps-espresso)]">Connect the supported scanner.</strong> Connect the Zebra DS9308 by USB OTG and allow the Android USB access request. Contact PocketStamp to confirm compatibility before using other hardware.</li>
      <li><strong className="text-[var(--ps-espresso)]">Copy a temporary setup code.</strong> Open the installed app, paste it into <strong>Setup code</strong>, then choose <strong>Set up scanner</strong>. You don’t need to enter any account or business details.</li>
      <li><strong className="text-[var(--ps-espresso)]">Confirm Scanner ready.</strong> Staff then reopen the installed PocketStamp Scanner app each day. They don’t need your dashboard login. Sign out of the owner dashboard on that tablet before handing it to staff.</li>
    </ol>
    {!hardwareDevices.length ? <p className="md-quiet-notice">No dedicated hardware setup is available for this business yet. <a href="mailto:support@getpocketstamp.com">Contact PocketStamp for hardware setup</a>. You can use Software Scanner straight away.</p> : <>
      {nativeOnly && hardwareDevices.length > 1 && <label className="block text-sm font-semibold text-[var(--ps-muted)]">Choose a hardware counter
        <select className="ps-input mt-2" value={selectedId} disabled={nativeBusy} onChange={event => chooseDevice(event.target.value)}>
          <option value="">Choose a counter</option>
          {hardwareDevices.map(device => <option key={device.id} value={device.id}>{device.deviceName}{device.locationName ? ` · ${device.locationName}` : ""}</option>)}
        </select>
      </label>}
      {selectedHardware && <div className="rounded-xl border border-[var(--ps-border)] bg-white p-4 space-y-2">
        <p className="text-sm font-semibold text-[var(--ps-espresso)]">{selectedHardware.deviceName}{selectedHardware.locationName ? ` · ${selectedHardware.locationName}` : ""}</p>
        <p className="text-xs text-[var(--ps-muted)]">{selectedHardware.kind === "hardware" ? "Dedicated hardware" : selectedHardware.kind === "mixed" ? "Dedicated hardware and Software Scanner" : "Existing scanner · setup type not recorded"}</p>
        <p className="text-sm leading-6 text-[var(--ps-muted)]">Using the new code replaces any Android app setup already using this counter. Only continue for the tablet you intend to set up.</p>
        <label className="flex min-h-11 items-start gap-3 py-2 text-sm leading-6"><input className="mt-1" type="checkbox" checked={confirmed} disabled={nativeBusy} onChange={event => setConfirmed(event.target.checked)} />I’m setting up this hardware counter and understand that its previous Android setup will stop working.</label>
        <button className="md-button" type="button" disabled={nativeBusy || !confirmed} onClick={createSetup}>{nativeBusy ? "Creating setup code…" : "Create setup code"}</button>
      </div>}
      {nativeSetup?.deviceId === selectedId && <div className="rounded-xl border border-[var(--ps-border)] bg-white p-4 space-y-3" aria-label="Hardware setup code">
        {expired ? <p role="status">This setup code has expired. Create a new code to continue.</p> : <>
          <p className="text-sm leading-6">Single use. Expires in five minutes. Copy it on the Android tablet, then paste it into the installed app’s Setup code field. Don’t share it with anyone else.</p>
          <button className="md-button" type="button" onClick={async () => {
            try { if (Date.parse(nativeSetup.expiresAt) <= Date.now()) { setExpired(true); return; } await navigator.clipboard.writeText(nativeSetup.setupCredential); setCopyState("copied"); }
            catch { setCopyState("failed"); }
          }}>{copyState === "copied" ? "Setup code copied" : "Copy setup code"}</button>
          <p className="text-sm text-[var(--ps-muted)]" role="status">{copyState === "copied" ? "Open the PocketStamp Scanner Android app and paste the code." : copyState === "failed" ? "Copy isn’t available here. Select and copy the temporary code below." : ""}</p>
          {copyState === "failed" && <label className="block text-sm">Temporary setup code<input readOnly className="ps-input mt-2" value={nativeSetup.setupCredential} onFocus={event => event.target.select()} /></label>}
        </>}
        <button type="button" className="md-text-button min-h-11" onClick={() => { setNativeSetup(null); setCopyState(""); }}>Close setup code</button>
      </div>}
    </>}
    {(setupError || error) && <p role="alert" className="text-sm font-semibold text-red-700">{setupError || error}</p>}
  </div>;

  if (isLoading || (nativeOnly && counterDevices === null)) return <p role="status" className="text-sm text-[var(--ps-muted)]">Checking counter setup…</p>;
  if (nativeOnly) return hardware;
  return <div className="md-scanner-action space-y-2">
    {!options.length ? <p>Software Scanner isn’t set up yet.</p> : <>
      {options.length > 1 ? <label className="block text-sm">Choose a scanner<select className="ps-input mt-2" value={selectedId} onChange={event => chooseDevice(event.target.value)}><option value="">Select a device</option>{options.map(device => <option key={device.id} value={device.id}>{device.deviceName}{device.locationName ? ` · ${device.locationName}` : ""}</option>)}</select></label> : <p>{options[0].deviceName}{options[0].locationName ? ` · ${options[0].locationName}` : ""}</p>}
      <button className="md-button" type="button" disabled={!selectedId} onClick={() => onLaunch(selectedId)}>Open PocketStamp Scanner</button>
    </>}
    <details className="md-optional-hardware"><summary>Dedicated counter hardware · Optional</summary>{hardware}</details>
  </div>;
}
