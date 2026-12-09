import { ScanLine, UserRound, Wallet, CircleCheck, Gift } from "lucide-react";
export default function CustomerJourneyPreview({ draft, summary = false }) {
  const journey = [
    [ScanLine, "Scan", "Your business’s join QR"],
    [UserRound, "Join", "A quick signup"],
    [Wallet, "Add to Wallet", "Always on hand"],
    [CircleCheck, "Collect stamps", "Scan at the counter"],
    [Gift, "Earn a reward", `After ${draft.rewardThreshold || 9} stamps`],
  ];
  return (
    <section
      className={`ob-journey${summary ? " ob-journey-summary" : ""}`}
      aria-label="Customer experience preview"
    >
      <div className="ob-section-heading">
        <span className="ob-eyebrow">From first scan to familiar face</span>
        <h2>Their next favourite loyalty card.</h2>
        <p>Here’s how customers will experience your PocketStamp.</p>
      </div>
      <ol>
        {journey.map(([Icon, title, copy]) => (
          <li key={title}>
            <span className="ob-journey-icon">
              <Icon size={21} aria-hidden="true" />
            </span>
            <strong>{title}</strong>
            <span>{copy}</span>
          </li>
        ))}
      </ol>
      {!summary && (
        <div className="ob-join-composition">
          <div className="ob-inert-qr">
            <ScanLine size={40} aria-hidden="true" />
            <strong>Preview</strong>
            <span>Your join QR will belong here</span>
          </div>
          <div className="ob-join-card">
            <span className="ob-small-brand">P.</span>
            <h3>A little loyalty. A lovely reward.</h3>
            <p>Join {draft.cafeName || "your business"}’s loyalty programme.</p>
            <div className="ob-inert-field">Your name</div>
            <div className="ob-inert-field">Email address</div>
            <span className="ob-inert-cta">Add your loyalty card</span>
            <small>Illustrative customer signup</small>
          </div>
        </div>
      )}
      <p className="ob-provider-note">
        Apple Wallet + Google Wallet supported. Card appearance and notification
        features vary by Wallet.
      </p>
    </section>
  );
}
