import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, Megaphone, Pause, Play } from "lucide-react";
import { CAMPAIGN_MESSAGE_MAX_LENGTH } from "../merchantCampaigns.js";
import { CAMPAIGN_EXAMPLE, CAMPAIGN_LOOP_MS, campaignFrame } from "./campaignStory.js";
import "./CampaignVisual.css";

// Illustrative display only: no forms, merchant session, API client or delivery calls.
export default function CampaignVisual() {
  const root = useRef(null);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeTab, setActiveTab] = useState(!document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.15), { threshold: 0.15 });
    observer.observe(root.current);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReducedMotion(media.matches);
    const visibility = () => setActiveTab(!document.hidden);
    media.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => { observer.disconnect(); media.removeEventListener("change", motion); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  const running = visible && activeTab && !paused && !reducedMotion;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setElapsed(value => (value + 100) % CAMPAIGN_LOOP_MS), 100);
    return () => clearInterval(timer);
  }, [running]);
  const frame = campaignFrame(elapsed, reducedMotion);
  return (
    <figure ref={root} className={`mk-campaign-demo${running ? " is-running" : ""}${reducedMotion ? " is-reduced" : ""}`} data-campaign-demo data-running={running}>
      <div className="mk-campaign-context"><span><Megaphone size={15} aria-hidden="true" /> PocketStamp <span>/ Marketing</span></span>
        {!reducedMotion && <button className="mk-campaign-motion" type="button" aria-label={paused ? "Play campaign illustration" : "Pause campaign illustration"} onClick={() => setPaused(!paused)}>{paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</button>}
      </div>
      <div className={`mk-campaign-sequence${frame.fading ? " is-fading" : ""}`} aria-hidden="true">
        <div className="mk-campaign-panel">
          <div className="mk-campaign-title"><h3>Promotional messages</h3><span>Illustration</span></div>
          <div className="mk-campaign-composer">
            <div className="mk-campaign-field-label">Message</div>
            <div className={`mk-campaign-text${frame.focused ? " is-focused" : ""}`} data-campaign-message>{frame.message || <span className="mk-campaign-placeholder">Share a short update</span>}{frame.focused && <i className="mk-campaign-caret" />}</div>
            <div className="mk-campaign-count">{frame.message.length} / {CAMPAIGN_MESSAGE_MAX_LENGTH}</div>
            <div className="mk-campaign-schedule-row"><div>
              <div className="mk-campaign-field-label">Schedule time</div>
              <div className={`mk-campaign-date${frame.scheduleFocused ? " is-focused" : ""}`}><span>{frame.timeSelected ? "Saturday, 09:00" : "dd/mm/yyyy, --:--"}</span><CalendarDays size={16} /></div>
            </div><div className={`mk-campaign-submit${frame.scheduling ? " is-pressed" : ""}`}>{frame.scheduling ? "Scheduling..." : "Schedule message"}</div></div>
            <p className="mk-campaign-timezone">Uses your business’s timezone (Europe/London).</p>
          </div>
          <div className={`mk-campaign-history-panel${frame.history ? " has-message" : ""}`}><h4>Message history</h4>
            <div className="mk-campaign-history-space">
              {!frame.history && <p className="mk-campaign-empty">No messages scheduled yet.</p>}
              {frame.history && <div className="mk-campaign-history-entry" data-campaign-history><div className="mk-campaign-history-top"><span>Saturday, 09:00</span><span className="mk-campaign-status">{frame.complete && <Check size={12} />}{frame.status}</span></div><p>{CAMPAIGN_EXAMPLE}</p><span className="mk-campaign-delivered">{frame.delivered || "Uses your business’s timezone"}</span></div>}
            </div>
          </div>
        </div>
        <div className={`mk-campaign-wallet${frame.complete ? " is-delivered" : ""}`} data-campaign-wallet>
          <div className="mk-campaign-wallet-caption"><span /> Sent through their Wallet card</div>
          <div className="mk-campaign-wallet-card"><span className="mk-brand-mark">P<span /></span><div><strong>Piccolo Rewards</strong><p>{CAMPAIGN_EXAMPLE}</p></div></div>
        </div>
      </div>
      <figcaption>Illustrative Apple Wallet campaign · timing condensed.</figcaption>
      <p className="mk-campaign-accessible">Campaign example: write “{CAMPAIGN_EXAMPLE}”, choose Saturday at 09:00 in your business’s timezone, then schedule the message. Message history progresses from Scheduled to Sending to Complete, with an illustrative 128 customers reached. The customer sees the same message through their Wallet card.</p>
    </figure>
  );
}
