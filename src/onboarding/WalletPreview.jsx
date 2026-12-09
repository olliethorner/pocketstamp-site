import {
  shortRewardText,
  previewTheme,
  stampProgress,
  parseCssColor,
  rgbToCss,
  chooseReadableTextColor,
} from "./onboardingPreviewTheme.js";
import CafeLogo from "./CafeLogo.jsx";
export default function WalletPreview({
  draft,
  logo,
  progress = 0,
  compact = false,
}) {
  const theme = previewTheme(draft),
    stamps = stampProgress(draft.rewardThreshold, progress);
  const reward = draft.rewardText || "Your lovely reward";
  const shortReward = shortRewardText(reward);
  return (
    <figure
      className={`ob-wallet-figure${compact ? " ob-wallet-compact" : ""}`}
    >
      <div
        className="ob-wallet"
        style={{
          "--card-bg": theme.backgroundColor,
          "--card-text": theme.foregroundColor,
          "--card-label": theme.labelColor,
          "--card-empty": theme.stampEmptyColor,
          "--card-filled": theme.stampFilledColor,
          "--tile-text": rgbToCss(
            chooseReadableTextColor(parseCssColor(theme.logoTileColor)),
          ),
          "--card-tile": theme.logoTileColor,
          "--card-divider": theme.stampDividerColor,
        }}
        aria-label={`Illustrative loyalty card for ${draft.cafeName || "Your business"}, ${stamps.count} of ${stamps.total} stamps`}
      >
        <div className="ob-wallet-head">
          <CafeLogo
            draft={draft}
            logo={logo}
            className={`ob-cafe-monogram${theme.logoTileEnabled ? " ob-cafe-monogram-tile" : ""}`}
            fit={draft.brandingLogoFit}
          />
          <strong className="ob-wallet-cafe">
            {draft.cafeName || "Your business"}
          </strong>
          <span className="ob-wallet-count">
            <small>STAMPS</small>
            {stamps.count}
            <span>/{stamps.total}</span>
          </span>
        </div>
        <div className="ob-wallet-stamp-area">
          <span className="ob-wallet-label">LOYALTY REWARDS</span>
          <div
            className="ob-stamps"
            style={{ "--stamp-total": stamps.total }}
            aria-hidden="true"
          >
            {stamps.stamps.map((filled, i) => (
              <span key={i} className={filled ? "is-filled" : ""} />
            ))}
          </div>
        </div>
        <div className="ob-wallet-details">
          <div>
            <span className="ob-wallet-label">CUSTOMER</span>
            <strong>Alex</strong>
          </div>
          <div>
            <span className="ob-wallet-label">
              {stamps.ready ? "REWARD READY" : "REWARD"}
            </span>
            <strong>{shortReward}</strong>
          </div>
        </div>
        <div
          className="ob-wallet-placeholder"
          aria-label="Preview placeholder, not a scannable QR code"
        >
          <span className="ob-scan-corners" aria-hidden="true">
            <span>P.</span>
          </span>
          <span>PREVIEW</span>
        </div>
      </div>
      <figcaption>
        Wallet card preview <span aria-hidden="true">·</span> Illustrative
        design
      </figcaption>
      {shortReward !== reward && (
        <details className="ob-full-reward">
          <summary>Full reward description</summary>
          <p>{reward}</p>
          <small>The full description appears in the card details.</small>
        </details>
      )}
    </figure>
  );
}
