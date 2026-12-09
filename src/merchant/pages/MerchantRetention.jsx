import { marketFor } from "../../markets/market.js";
import { useEffect, useState } from "react";
import DashboardState from "../DashboardState.jsx";
import CafeLocationCapture from "../../onboarding/CafeLocationCapture.jsx";
import { getMerchantRetention, updateMerchantRetention } from "../api/merchantApi.js";
import { industryFor, returnFrequency } from "../../onboarding/industryReminders.js";

export default function MerchantRetention({ accessToken, merchantContext }) {
  const [settings, setSettings] = useState(null);
  const [state, setState] = useState("loading");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const owner = merchantContext.role === "owner";
  useEffect(() => {
    if (!owner) return;
    let cancelled = false;
    getMerchantRetention(accessToken).then(({ settings: value }) => {
      if (!cancelled) { setSettings(value); setState("ready"); }
    }).catch(() => { if (!cancelled) { setState("error"); setMessage("We couldn’t load your loyalty settings. Your existing settings are unchanged. Please try again."); } });
    return () => { cancelled = true; };
  }, [accessToken, owner, reload]);
  async function save(kind, value) {
    if (state !== "ready") return;
    setState("saving"); setMessage("");
    try {
      const response = await updateMerchantRetention(accessToken, { expectedRevision: settings.revision, kind, value });
      setSettings(response.settings); setState("ready"); setMessage("Settings saved.");
    } catch (error) {
      setState("error");
      setMessage(error.status === 409 ? "Your settings changed in another session. Reload the saved settings before making another change." : "We couldn’t confirm the change. Check the saved settings before trying again.");
    }
  }
  function retry() { setState("loading"); setMessage(""); setReload(v => v + 1); }
  if (!owner) return <section className="md-card"><h2>Loyalty settings</h2><p>Only the business owner can manage these settings.</p></section>;
  if (state === "loading") return <section className="md-card" aria-busy="true" aria-label="Loading loyalty settings"><DashboardState kind="loading" title="Loading your loyalty settings…" /></section>;
  return <div className="md-retention">
    {message && <div className="md-card" role={state === "error" ? "alert" : "status"}><p>{message}</p>{state === "error" && <button type="button" className="md-button md-button-secondary" onClick={retry}>Reload saved settings</button>}</div>}
    {settings && <>
      {settings.reminderProfile && <section className="md-card" aria-label="Industry and reminders">
        <h2>Industry and reminders</h2>
        <dl className="md-industry-settings"><div><dt>Business type</dt><dd>{industryFor(settings.reminderProfile.industry)?.label}</dd></div>
          <div><dt>Usual return frequency</dt><dd>{returnFrequency(settings.reminderProfile.industry,settings.reminderProfile.expectedReturnDays)}</dd></div></dl>
        <p>PocketStamp times your loyalty reminders around your business. These choices were saved during setup and are read-only after activation.</p>
      </section>}
      <section className="md-card" aria-label="Business country and time"><h2>Business country and time</h2>
        <p>{marketFor(settings.operatingCountry)?.name || "Country not yet confirmed"} · {settings.timezone || "Timezone unavailable"}</p>
        <p>Rewards, reminders and dashboard dates use your business’s local time. Your subscription keeps the market and currency agreed at purchase.</p>
      </section>
      <section className="md-card" aria-label="Location-aware loyalty">
        <div className="md-section-heading"><h2>Location-aware loyalty</h2><span className="md-pill">{settings.location.configured ? "On" : "Not set up"}</span></div>
        <p>Help Apple Wallet and Google Wallet surface your loyalty card when customers are near your business.</p>
        <CafeLocationCapture dashboard value={settings.location.configured ? {} : null} disabled={state !== "ready"} onChange={value => save("location", value)} />
        {settings.walletUpdates !== "current" && <p role="status">{settings.walletUpdates === "retrying" ? "Your location is saved. Some Wallet updates are delayed and will retry automatically." : "Your location is saved. Existing Wallet cards are updating."} <button className="ob-text-button" onClick={retry} disabled={state === "saving"}>Check updates</button></p>}
      </section>
      <section className="md-card" aria-label="Birthday rewards">
        <div className="md-section-heading"><h2>Birthday rewards</h2><span className="md-pill">{settings.birthdayRewardsEnabled ? "On" : "Off"}</span></div>
        <p>Automatically give customers a birthday reward, valid for seven days. Earned stamps stay unchanged. Customers can optionally provide their birthday when joining.</p>
        <p><strong>{settings.birthdayRewardsEnabled ? "Current birthday offer: " : "Enable with this reward: "}</strong>{settings.birthdayRewardsEnabled ? (settings.birthdayRewardDescription || "Free coffee") : (settings.programReward || "Your configured stamp reward")}</p>
        {settings.birthdayRewardsEnabled && !settings.birthdayRewardUsesProgramReward && <p>Your original free coffee birthday offer is preserved. If you turn it off and enable it again here, future birthday rewards will use your configured stamp reward. Already-issued rewards keep their original benefit.</p>}
        <p>Rewards become available from 9am on the customer’s birthday and remain valid for seven calendar days, including the birthday in your business’s time zone{settings.timezone ? ` (${settings.timezone})` : ""}.</p>
        <p>Turning this off stops future birthday rewards and reminders. Previously issued rewards keep their original expiry. Saved birthdays and reward history are retained.</p>
        <button type="button" role="switch" aria-checked={settings.birthdayRewardsEnabled} aria-label="Birthday rewards" className="md-button md-button-secondary" disabled={state !== "ready" || (!settings.birthdayRewardsEnabled && !settings.programReward)} onClick={() => save(settings.birthdayRewardsEnabled ? "birthday" : "birthday_program_reward", !settings.birthdayRewardsEnabled)}>{settings.birthdayRewardsEnabled ? "Turn birthday rewards off" : "Enable birthday rewards"}</button>
      </section>
    </>}
    {state === "saving" && <p role="status">Saving settings…</p>}
  </div>;
}
