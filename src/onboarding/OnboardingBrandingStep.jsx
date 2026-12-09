import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import WalletPreview from "./WalletPreview.jsx";
import ColourControl from "./ColourControl.jsx";
import { previewTheme } from "./onboardingPreviewTheme.js";
import { themeContent } from "./onboardingContent.js";
const palette = [
  ["Royal blue", "#2f6df6"],
  ["Forest", "#315444"],
  ["Terracotta", "#b85e43"],
  ["Espresso", "#725440"],
  ["Rose", "#b46076"],
  ["Mustard", "#b89940"],
];
export default function OnboardingBrandingStep({ draft, edit, errors, logo }) {
  const [progress, setProgress] = useState("almost");
  const resolved = previewTheme(draft),
    total = draft.rewardThreshold || 9;
  const control = (field, fallback) => (
    <ColourControl
      key={field}
      field={field}
      fallback={fallback}
      draft={draft}
      edit={edit}
      errors={errors}
    />
  );
  return (
    <>
      <div className="ob-editor-grid ob-branding-editor">
        <div className="ob-controls">
          <fieldset className="ob-theme-fieldset">
            <legend>Choose your style</legend>
            <div className="ob-theme-grid">
              {themeContent.map(([id, title, description]) => {
                const theme = previewTheme({ ...draft, brandingThemeMode: id });
                return (
                  <button
                    className={`ob-theme-option${draft.brandingThemeMode === id ? " is-selected" : ""}`}
                    key={id}
                    type="button"
                    aria-pressed={draft.brandingThemeMode === id}
                    onClick={() => edit("brandingThemeMode", id)}
                  >
                    <span
                      className="ob-theme-sample"
                      style={{
                        background: theme.backgroundColor,
                        color: theme.foregroundColor,
                      }}
                    >
                      <span>
                        {id === "custom" ? (
                          <Sparkles size={20} aria-hidden="true" />
                        ) : (
                          "Aa"
                        )}
                      </span>
                      <i style={{ color: theme.stampFilledColor }}>● ● ● ○ ○</i>
                    </span>
                    <span className="ob-theme-name">
                      {title}
                      {draft.brandingThemeMode === id && (
                        <Check size={16} aria-hidden="true" />
                      )}
                    </span>
                    <small>{description}</small>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="ob-brand-colour">
            <h2>Your signature colour</h2>
            <div className="ob-palette" aria-label="Suggested brand colours">
              {palette.map(([name, colour]) => (
                <button
                  type="button"
                  key={name}
                  aria-label={`Use ${name.toLowerCase()}`}
                  aria-pressed={draft.brandingAccentColor === colour}
                  style={{ "--swatch": colour }}
                  onClick={() => edit("brandingAccentColor", colour)}
                >
                  {draft.brandingAccentColor === colour && (
                    <Check size={17} aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
            {control("brandingAccentColor", resolved.passAccentColor)}
          </div>
          {(draft.brandingThemeMode === "custom" || errors.brandingBackgroundColor || errors.brandingForegroundColor || errors.brandingLabelColor) && (
            <section
              className="ob-custom-colours"
              aria-label="Custom card colours"
            >
              <h2>Make every detail yours</h2>
              {control("brandingBackgroundColor", resolved.backgroundColor)}
              {control("brandingForegroundColor", resolved.foregroundColor)}
              {control("brandingLabelColor", resolved.labelColor)}
            </section>
          )}
          <details
            className="ob-appearance"
            open={
              Boolean(
                errors.brandingStampEmptyColor ||
                  errors.brandingStampFilledColor ||
                  errors.brandingLogoTileColor,
              ) || undefined
            }
          >
            <summary>Stamps & logo</summary>
            {control("brandingStampEmptyColor", resolved.stampEmptyColor)}
            {control("brandingStampFilledColor", resolved.stampFilledColor)}
            <label className="ob-checkbox">
              <input
                type="checkbox"
                checked={draft.brandingLogoTileEnabled}
                onChange={(e) =>
                  edit("brandingLogoTileEnabled", e.target.checked)
                }
              />
              <span>Put your logo on a tile</span>
            </label>
            {draft.brandingLogoTileEnabled &&
              control("brandingLogoTileColor", resolved.logoTileColor)}
          </details>
          {resolved.themeWarnings.length > 0 && (
            <p className="ob-readability-note">
              <Sparkles size={16} aria-hidden="true" /> We’ve gently adjusted a
              colour so your card stays easy to read.
            </p>
          )}
        </div>
        <div className="ob-preview-stage ob-preview-sticky">
          <div className="ob-preview-topline">
            <span>Your business. Their Wallet.</span>
            <span className="ob-preview-badge">Live preview</span>
          </div>
          <WalletPreview
            draft={draft}
            logo={logo}
            progress={
              progress === "ready"
                ? total
                : progress === "almost"
                  ? Math.max(0, total - 1)
                  : 0
            }
          />
          <div className="ob-segmented" aria-label="Card preview progress">
            {[
              ["empty", "Empty"],
              ["almost", "Almost there"],
              ["ready", "Reward ready"],
            ].map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={progress === id}
                onClick={() => setProgress(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="ob-preview-note">
            A familiar little reminder of your business,
            <br />
            right there in their Wallet.
          </p>
        </div>
      </div>
    </>
  );
}
