import { useId, useState } from "react";
import CafeLogo from "./CafeLogo.jsx";
import {
  joinContent,
  joinReward,
  surfaceTheme,
} from "./experiencePresentation.js";
export default function JoinPagePreview({
  draft,
  experience,
  logo,
  compact = false,
}) {
  const id = useId(),
    [view, setView] = useState("form"),
    [device, setDevice] = useState("iphone");
  const theme = surfaceTheme(draft, experience, "join");
  return (
    <figure
      className={`ob-join-preview${compact ? " is-compact" : ""}`}
      aria-label="Join page preview — sample only"
    >
      {!compact && (
        <div
          className="ob-segmented ob-join-state"
          aria-label="Join preview state"
        >
          {[
            ["form", "Join form"],
            ["wallet", "Add to Wallet"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="ob-join-phone">
        <div className="ob-preview-browser">
          <span aria-hidden="true">● ● ●</span>
          <span>Customer preview</span>
        </div>
        <div
          className="ob-join-page"
          style={{
            "--join-bg": theme.background,
            "--join-fg": theme.foreground,
            "--join-accent": theme.accent,
            "--join-button-text": theme.buttonText,
          }}
        >
          <CafeLogo
            draft={draft}
            logo={logo}
            className={`ob-join-logo${experience.joinLogoPresentation === "tile" ? " on-tile" : ""}`}
          />
          <p className="ob-join-cafe-name">{draft.cafeName || "Your business"}</p>
          <h3>
            {view === "form"
              ? experience.joinHeading || joinContent.heading
              : `Your ${draft.cafeName || "business"} loyalty card is ready.`}
          </h3>
          <p className="ob-join-reward">{joinReward(draft)}</p>
          {view === "form" ? (
            <>
              {experience.joinSupportingText && (
                <p className="ob-join-supporting">
                  {experience.joinSupportingText}
                </p>
              )}
              <div className="ob-join-fields">
                <label htmlFor={`${id}-name`}>
                  Full name <span>(required)</span>
                </label>
                <input
                  id={`${id}-name`}
                  value="Alex Taylor"
                  readOnly
                  tabIndex={-1}
                  autoComplete="off"
                />
                <label htmlFor={`${id}-email`}>
                  Email address <span>(required)</span>
                </label>
                <input
                  id={`${id}-email`}
                  type="email"
                  value="alex@example.com"
                  readOnly
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>
              <button type="button" className="ob-join-create" disabled>
                {joinContent.button}
              </button>
              <div className="ob-join-consents">
                <p>{joinContent.helper}</p>
                <label>
                  <input type="checkbox" disabled checked={false} readOnly />{" "}
                  <span>
                    {joinContent.terms} <strong>(required)</strong>
                  </span>
                </label>
                <label>
                  <input type="checkbox" disabled checked={false} readOnly />
                  <span>
                    {joinContent.marketing} <strong>(optional)</strong>
                  </span>
                </label>
              </div>
            </>
          ) : (
            <div className="ob-join-success">
              <div className="ob-segmented" aria-label="Example customer phone">
                {[
                  ["iphone", "iPhone"],
                  ["android", "Android"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={device === value}
                    onClick={() => setDevice(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="ob-provider-example">
                Example on {device === "iphone" ? "iPhone" : "Android"}
              </span>
              <button type="button" className="ob-join-create" disabled>
                Add to {device === "iphone" ? "Apple" : "Google"} Wallet
              </button>
              <p>{joinContent.updates}</p>
            </div>
          )}
          <p className="ob-join-footer">{joinContent.footer}</p>
        </div>
      </div>
      {!compact && (
        <figcaption>
          Sample only. Customers can’t join from this preview.
        </figcaption>
      )}
    </figure>
  );
}
