import { useState } from "react";
import { ArrowUpRight, CalendarDays, Clock3, Gift, RotateCcw, Sparkles, Wallet } from "lucide-react";
import { StoryControls } from "./ProductStoryPrimitives.jsx";
import { useStoryClock } from "./useStoryClock.js";
import { REMINDER_DURATION, REMINDER_MOMENTS, reminderStoryFrame } from "./reminderStory.js";
import "./RemindersStory.css";

const ICONS = { progress: Sparkles, gift: Gift, birthday: CalendarDays, return: RotateCcw };
// Reuse the original RemindersVisual Lock Screen shell; dates are illustrative
// moments across one fictional customer's lifecycle, not a delivery promise.
const LOCK_DATES = ["Tuesday, 9 June", "Tuesday, 16 June", "Wednesday, 17 June", "Thursday, 24 September", "Sunday, 25 October"];
export default function RemindersStory() {
  const { ref, elapsed, reducedMotion, paused, togglePaused, running, seek, pause } = useStoryClock(REMINDER_DURATION);
  const [selection, setSelection] = useState(null);
  const frame = reminderStoryFrame(elapsed, { reducedMotion: reducedMotion, selected: selection });
  const { moment } = frame;
  const Icon = ICONS[moment.icon];
  const birthday = moment.id === "birthday";
  function select(index) {
    setSelection(index);
    seek(REMINDER_MOMENTS[index].start + 2200);
    pause();
  }
  return <figure ref={ref} className={`mk-retention-story${frame.fading ? " is-fading" : ""}${reducedMotion ? " is-reduced" : ""}`} data-reminders-story data-moment={moment.id} data-running={running}>
    <div className="mk-retention-story-context"><span><Sparkles size={16} aria-hidden="true" /> Loyalty moments, handled.</span><span>No manual scheduling</span></div>
    <div className="mk-retention-story-layout">
      <div className="mk-retention-story-timeline" aria-label="Explore automatic reminders">
        {REMINDER_MOMENTS.map((item, index) => <button type="button" key={item.id} className={index === frame.index ? "is-active" : ""} onClick={() => select(index)} aria-pressed={index === frame.index}>
          <span className="mk-retention-story-number">0{index + 1}</span><span><strong>{item.label}</strong><small>{item.description}</small></span><ArrowUpRight size={16} aria-hidden="true" />
        </button>)}
        <p className="mk-retention-story-timeline-note">Automatic moments across a customer’s visits, birthday and time away.</p>
      </div>
      <div className={`mk-retention-story-stage${frame.notification ? " has-notification" : ""}`} aria-hidden="true">
        <div className="mk-retention-story-cause" data-reminder-cause><span className="mk-retention-story-cause-icon"><Icon size={20} strokeWidth={1.7} /></span><div><h3>{moment.cause}</h3><p>{moment.detail}</p></div></div>
        <div key={`time-${moment.id}`} className={`mk-retention-story-time${frame.timeCue ? " is-visible" : ""}`}><Clock3 size={13} /><span>{moment.timing}</span><small>Business-local time</small></div>
        <div className={`mk-lock-phone mk-retention-story-phone${frame.timeCue ? " is-awake" : ""}`} data-reminder-phone>
          <div className="mk-lock-island" />
          <div className="mk-lock-date">{LOCK_DATES[frame.index]}<strong data-lock-time>{birthday ? "9:00" : "7:30"}</strong></div>
          <div key={`notification-${moment.id}`} className="mk-retention-story-notification" data-notification-visible={frame.notification}>
            <div className="mk-retention-story-notification-head"><span className="mk-retention-story-notification-logo">p.</span><strong>Piccolo</strong><span>now</span></div>
            <p data-reminder-message>{moment.message}</p>
          </div>
          <div className="mk-phone-home" />
        </div>
        <p className="mk-retention-story-state-note">{birthday ? "A birthday shared. Seven days to enjoy their reward." : moment.id === "win_back" ? "A later moment, after another visit and 30 days away." : "One customer. A few well-timed reasons to return."}</p>
      </div>
    </div>
    <div className="mk-retention-story-footer"><span><Wallet size={14} aria-hidden="true" /> Apple Wallet illustration · Fictional business and customer</span><StoryControls paused={paused} togglePaused={togglePaused} reducedMotion={reducedMotion} label="automatic reminders" /></div>
    <figcaption>Automatically triggered by customer progress and activity. Birthday rewards are optional. Apple and Google Wallet presentation and delivery depend on device settings.</figcaption>
    <p className="ps-story-sr">Piccolo’s automatic loyalty reminders: at 5 of 9 stamps, halfway; at 8, almost there; at 9, reward ready. These milestone reminders are scheduled for the next business-local morning. On a separate birthday, if rewards are enabled and Alex has shared a birthday, a free coffee is available for seven calendar days without losing normal stamp progress. After 30 days without loyalty activity, a win-back reminder can welcome Alex back. Select a moment to read its actual customer message; no reminder or customer action is performed.</p>
    <p className="ps-story-sr">Selected example: {moment.label}. {moment.message}{birthday ? " Free coffee until 14 December. Normal stamp progress is saved." : ""}</p>
  </figure>;
}
