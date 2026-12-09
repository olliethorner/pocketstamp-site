import { ScanLine } from "lucide-react";
import { POSTER_STUDIO_ENABLED } from "../merchant/posterStudio/feature.js";
import WalletPreview from "./WalletPreview.jsx";
import { headlines } from "./experienceContract.js";
import { surfaceTheme } from "./experiencePresentation.js";
export default function PosterPreview({
  draft,
  experience,
  logo,
  compact = false,
}) {
  const theme = surfaceTheme(draft, experience, "poster");
  const headline =
    headlines[experience.posterHeadlineId] || headlines.collect_rewards;
  return (
    <figure
      className={`ob-poster-preview${compact ? " is-compact" : ""}`}
      aria-label="A4 business poster preview, with a non-scannable QR placeholder"
    >
      <div
        className="ob-poster"
        style={{
          "--poster-bg": theme.background,
          "--poster-fg": theme.foreground,
          "--poster-accent": theme.accent,
        }}
      >
        <header className="ob-poster-intro">
          <p className="ob-poster-cafe">{draft.cafeName || "Your business"}</p>
          <h3>
            <span>{headline[0]}</span>
            <span>{headline[1]}</span>
          </h3>
          <p className="ob-poster-description">
            Your favourite business. A little thank you for coming back.
          </p>
        </header>
        <div className="ob-poster-join">
          <div
            className="ob-poster-qr"
            role="img"
            aria-label="Join QR preview. No code or link is encoded."
          >
            <ScanLine aria-hidden="true" />
            <strong>Join QR preview</strong>
            <span>SCAN TO JOIN</span>
          </div>
          <p>Your join QR appears once PocketStamp is live.</p>
          <span>No app required.</span>
        </div>
        <div className="ob-poster-phone-scene">
          <div className="ob-poster-phone" aria-hidden="true">
            <div className="ob-poster-island" />
            <span>
              <b>P.</b> PocketStamp
            </span>
          </div>
          <div className="ob-poster-wallet">
            <WalletPreview
              draft={draft}
              logo={logo}
              progress={Math.min(1, draft.rewardThreshold || 9)}
              compact
            />
          </div>
        </div>
      </div>
      {!compact && (
        <figcaption>A4 business poster · Customers scan this to join.{POSTER_STUDIO_ENABLED && <p>This is an example of your loyalty poster. Once your account is activated, choose a professional template, personalise the wording and colours, and download print-ready posters from your dashboard.</p>}</figcaption>
      )}
    </figure>
  );
}
