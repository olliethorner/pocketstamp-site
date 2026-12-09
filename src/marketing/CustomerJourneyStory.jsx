import { Check, Coffee, QrCode, ScanLine, Smartphone, Stamp, Wallet, ArrowRight } from "lucide-react";
import { formatActivityTitle, formatActivityDetail } from "../merchant/utils/activityData.js";
import { StoryControls, StoryQr, StoryWalletCard } from "./ProductStoryPrimitives.jsx";
import { useStoryClock } from "./useStoryClock.js";
import "./CustomerJourneyStory.css";

const JOURNEY_DURATION = 20000;
const ACTIVITY = { type: "stamp", customerName: "Alex", balanceBefore: 0, balanceAfter: 1 };
const CHAPTERS = [
  ["discover", 2600, "A first hello.", "A quick scan of your business’s Join QR starts the story."],
  ["join", 6800, "A name. An email. They’re in.", "Alex creates a loyalty card, with email offers entirely optional."],
  ["wallet", 9600, "Saved for next time.", "Your branded card goes straight into Apple Wallet or Google Wallet."],
  ["return", 11500, "A few days later…", "Alex returns. Your business’s card is already on their phone."],
  ["scan", 14000, "One scan at the counter.", "Your team scans the membership QR in Scanner Mode."],
  ["stamp", 16600, "A little closer.", "One visit recorded. One stamp added to their Wallet card."],
  ["progress", 20000, "The start of a habit.", "Your dashboard records the visit. Alex is one visit closer."],
];

function journeyFrame(elapsed, reducedMotion = false) {
  const time = reducedMotion ? 18000 : ((elapsed % JOURNEY_DURATION) + JOURNEY_DURATION) % JOURNEY_DURATION;
  const index = CHAPTERS.findIndex(([, end]) => time < end);
  const [phase, , title, caption] = CHAPTERS[index];
  return {
    phase, title, caption, index,
    approach: Math.min(time / 2000, 1),
    chapter: index < 1 ? 0 : index < 2 ? 1 : index < 3 ? 2 : 3,
    name: time >= 3700 ? "Alex" : time >= 3100 ? "Al" : "",
    email: time >= 4400 ? "alex@example.com" : time >= 3900 ? "alex@" : "",
    accepted: time >= 5000,
    submitted: time >= 6000,
    wallet: time >= 6800,
    saved: time >= 8000,
    stamped: time >= 14000,
    activity: time >= 15400,
    fading: !reducedMotion && time >= 19300,
  };
}

function ActivityReceipt() {
  return <div className="mk-journey-activity" data-journey-activity>
    <div className="mk-journey-activity-heading"><span>Activity</span><span>Just now</span></div>
    <div className="mk-journey-activity-entry"><span className="mk-journey-event-icon"><Stamp size={18} /></span><div><strong>{formatActivityTitle(ACTIVITY)}</strong><p>{formatActivityDetail(ACTIVITY)}</p></div><span className="mk-journey-event-badge">Stamp</span></div>
  </div>;
}

function Poster() {
  return <div className="mk-journey-poster">
    <span className="mk-journey-cafe-logo ps-story-logo">p.</span>
    <span className="mk-journey-cafe-name">piccolo</span>
    <h3>Your next coffee<br />starts here.</h3>
    <div className="mk-journey-poster-qr"><StoryQr variant="join" label="Illustrative business Join QR, not scannable" /><span className="mk-journey-scan-sweep" /></div>
    <strong>Scan. Join. Enjoy.</strong>
    <p>Free coffee after 9 stamps</p>
    <span className="mk-journey-example-qr">Illustrative QR</span>
  </div>;
}

function JoinSurface({ frame }) {
  return <div className="mk-journey-join" data-journey-join>
    <div className="mk-journey-join-brand"><span className="ps-story-logo">p.</span><strong>piccolo</strong></div>
    <h3>Your loyalty card,<br />right in your phone.</h3>
    <p className="mk-journey-join-reward">Free coffee after 9 stamps</p>
    <div className={`mk-journey-field${frame.name && !frame.email ? " is-typing" : ""}`}><span>Full name</span><strong>{frame.name || <i>Your name</i>}</strong></div>
    <div className={`mk-journey-field${frame.email && !frame.accepted ? " is-typing" : ""}`}><span>Email address</span><strong>{frame.email || <i>you@example.com</i>}</strong></div>
    <div className={`mk-journey-create${frame.submitted ? " is-submitted" : ""}`}>{frame.submitted ? <><Check size={16} /> Card created</> : "Create my loyalty card"}</div>
    <div className="mk-journey-consent">
      <p>We use your details to create and manage your digital loyalty card for this business.</p>
      <div><span className={`mk-journey-checkbox${frame.accepted ? " is-checked" : ""}`}>{frame.accepted && <Check size={11} />}</span><span>I agree to the <u>Loyalty Terms</u> and acknowledge the <u>Privacy Notice</u>.</span></div>
      <div data-journey-marketing-consent="unchecked"><span className="mk-journey-checkbox" /><span>I’d like to receive offers, rewards, and updates from this business by email. I can unsubscribe at any time. <em>Optional</em></span></div>
    </div>
  </div>;
}

function ScannerSurface({ frame }) {
  return <div className={`mk-journey-scanner${frame.stamped ? " is-stamped" : ""}`} data-journey-scanner>
    <div className="mk-journey-scanner-header"><span className="mk-brand-mark">P<span /></span><div><span>PocketStamp Scanner Mode</span><strong>Piccolo</strong></div></div>
    <div className="mk-journey-scanner-state"><span className="mk-journey-scan-icon">{frame.stamped ? <Check size={30} /> : <ScanLine size={30} />}</span><h3>{frame.stamped ? "Stamp added" : "Ready to scan"}</h3><p>{frame.stamped ? "Alex" : "Scan the customer’s Wallet QR"}</p></div>
    <div className="mk-journey-scanner-stats"><div><span>Customer</span><strong>{frame.stamped ? "Alex" : "—"}</strong></div><div><span>Stamps</span><strong>{frame.stamped ? "1 / 9" : "—"}</strong></div></div>
  </div>;
}

function StaticJourney() {
  const frame = journeyFrame(18000, true);
  return <div className="mk-journey-static" aria-hidden="true">
    <div className="mk-journey-static-step"><span className="mk-journey-static-label">01 · Scan & join</span><div className="mk-journey-static-qr"><StoryQr variant="join" label="Illustrative business Join QR, not scannable" /><span>Your business’s Join QR<small>A quick scan starts the story.</small></span></div><JoinSurface frame={frame} /></div>
    <div className="mk-journey-static-step"><span className="mk-journey-static-label">02 · Save to Wallet</span><StoryWalletCard stamps={0} compact /><p className="mk-journey-static-wallet"><Wallet size={16} /> Apple Wallet or Google Wallet</p><p className="mk-journey-static-explain">Alex saves the card at 0 / 9, ready for the next visit.</p></div>
    <div className="mk-journey-static-step"><span className="mk-journey-static-label">03 · Return & collect</span><ScannerSurface frame={frame} /><ActivityReceipt /><p className="mk-journey-static-explain">On the next visit, scan the Wallet QR.<br />0 / 9 becomes 1 / 9. One visit closer.</p></div>
  </div>;
}

export default function CustomerJourneyStory() {
  const { ref, elapsed, reducedMotion, paused, togglePaused, running } = useStoryClock(JOURNEY_DURATION);
  const frame = journeyFrame(elapsed, reducedMotion);
  return <figure ref={ref} className={`mk-customer-journey${running ? " is-running" : ""}${reducedMotion ? " is-reduced" : ""}`} data-customer-journey data-phase={frame.phase} data-running={running}>
    <div className="mk-journey-top"><div><span className="mk-journey-story-dot" /><strong>A customer’s story</strong><span className="mk-journey-illustration-label">Illustration</span></div><StoryControls paused={paused} togglePaused={togglePaused} reducedMotion={reducedMotion} label="customer journey" /></div>
    <div className="mk-journey-chapters" aria-hidden="true">{[[QrCode, "Scan"], [Coffee, "Join"], [Wallet, "Save"], [Stamp, "Return & collect"]].map(([Icon, label], index) => <div key={label} className={frame.chapter === index ? "is-current" : frame.chapter > index ? "is-done" : ""}><span>{frame.chapter > index ? <Check size={15} /> : <Icon size={15} />}</span><strong>{label}</strong>{index < 3 && <i />}</div>)}</div>
    {reducedMotion ? <StaticJourney /> : <div className={`mk-journey-story${frame.fading ? " is-fading" : ""}`} aria-hidden="true">
      <div className="mk-journey-narrative"><span className="mk-journey-chapter-number">0{frame.chapter + 1}</span><h3 data-journey-title>{frame.title}</h3><p>{frame.caption}</p><div className="mk-journey-narrative-rule"><span style={{ transform: `scaleX(${(frame.index + 1) / CHAPTERS.length})` }} /></div></div>
      <div className="mk-journey-canvas" data-journey-canvas>
        <div className={`mk-journey-source mk-journey-discover${frame.phase === "discover" ? " is-visible" : ""}`}><Poster /></div>
        <div className={`mk-journey-source mk-journey-joining${frame.phase === "join" || frame.phase === "wallet" ? " is-visible" : ""}`}><JoinSurface frame={frame} /></div>
        <div className={`mk-journey-source mk-journey-scanning${frame.index >= 3 ? " is-visible" : ""}`}><ScannerSurface frame={frame} /><div className={`mk-journey-activity-wrap${frame.activity ? " is-visible" : ""}`}><ActivityReceipt /></div></div>
        <div className={`mk-journey-incoming-phone${frame.phase === "discover" ? " is-visible" : ""}`} style={{ transform: `translate(${28 * (1 - frame.approach)}px, ${20 * (1 - frame.approach)}px) rotate(${9 - 5 * frame.approach}deg)` }}><div className="mk-journey-phone-lens" /><ScanLine size={56} strokeWidth={1} /><span>Scan business QR</span></div>
        <div className={`mk-journey-transfer${frame.phase === "wallet" ? " is-visible" : ""}`}><ArrowRight size={22} /></div>
        <div className={`mk-journey-saved-wallet${frame.wallet ? " is-visible" : ""}${frame.stamped ? " is-stamped" : ""}`} data-journey-wallet>
          <div className="mk-journey-wallet-caption">{frame.phase === "wallet" ? (frame.saved ? <><Check size={16} /> Saved to Wallet</> : <><Wallet size={16} /> Add to Apple Wallet</>) : frame.stamped ? <><Check size={16} /> One visit closer.</> : <><Smartphone size={16} /> Back at Piccolo</>}</div>
          <StoryWalletCard stamps={frame.stamped ? 1 : 0} compact />
          <div className="mk-journey-wallet-providers"><span>Apple Wallet</span><i /><span>Google Wallet</span></div>
          <div className={`mk-journey-scan-halo${frame.phase === "scan" ? " is-visible" : ""}`}><ScanLine size={24} /></div>
        </div>
      </div>
    </div>}
    <figcaption>One business. One customer. Every visit connected.<span>Apple Wallet shown · illustrative journey.</span></figcaption>
    <p className="mk-journey-accessible">Illustrative customer journey: Alex scans Piccolo’s business Join QR and enters a name and email. They agree to the Loyalty Terms and acknowledge the Privacy Notice; email offers remain optional and unchecked. They create the card and add it to Apple Wallet or Google Wallet at zero of nine stamps. A few days later, they return and their membership QR is scanned in PocketStamp Scanner Mode. Stamp added: Alex’s card moves from zero to one of nine. The merchant’s Activity records “Stamp added, Alex, zero to one stamps.” No real customer or Wallet operation occurs.</p>
  </figure>;
}
