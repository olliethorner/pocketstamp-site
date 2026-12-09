import { useState } from "react";
import { capturedCafeLocation, locationMapUrl } from "./cafeLocation.js";
export default function CafeLocationCapture({ value, onChange, disabled = false, dashboard = false }) {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function locate() {
    setError(""); setPending(null);
    if (!navigator.geolocation) { setError("Location is unavailable on this device. You can continue without it."); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(position => {
      setBusy(false);
      try { setPending(capturedCafeLocation(position)); } catch (e) { setError(e.message); }
    }, e => {
      setBusy(false);
      setError(e.code === 1 ? "Location access is off. Allow it in your browser settings and try again, or continue without it." : "We couldn’t find an accurate location. Try again at your business, or continue without it.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
  return <div className="ob-field">
    <p className="ob-field-hint">Your Wallet card may appear when customers are near your business. Apple and Google control when it appears; customers need the relevant device settings enabled.</p>
    {value && <p role="status">Business location saved for nearby Wallet relevance.</p>}
    <button type="button" className="ob-text-button" disabled={busy || disabled} onClick={locate}>{busy ? "Finding your location…" : value ? "Replace business location" : dashboard ? "Use my current location" : "I’m at the business — use this location"}</button>
    {pending && <div className="ob-suggestion">
      <p>Only confirm if you’re at your business. Your device reports accuracy within {Math.ceil(pending.accuracyMeters)} metres.</p>
      <a href={locationMapUrl(pending)} target="_blank" rel="noreferrer">Check the point on a map</a>
      <button type="button" className="ob-text-button" disabled={disabled} onClick={() => { onChange(pending); setPending(null); }}>Confirm this is my business</button>
      <button type="button" className="ob-text-button" onClick={() => setPending(null)}>Cancel</button>
    </div>}
    {value && <button type="button" className="ob-text-button" disabled={disabled} onClick={() => { onChange(null); setPending(null); }}>Remove saved location</button>}
    {error && <p role="alert" className="ob-field-error">{error}</p>}
    <p className="ob-field-hint">{dashboard ? "Only use your location when you’re at the business. Removing it stops nearby relevance on future Wallet updates." : "Optional. Your address alone won’t set a nearby location. You can continue without one."}</p>
  </div>;
}
