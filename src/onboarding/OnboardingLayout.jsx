import SetupProgress from "./SetupProgress.jsx";
import { PUBLIC_LAUNCH_PREVIEW } from "../publicLaunchPreview.js";
import { ArrowLeft, ArrowRight, LogOut } from "lucide-react";
import { stepContent } from "./onboardingContent.js";
import SaveStatus from "./SaveStatus.jsx";
export default function OnboardingLayout({
  children,
  step,
  state,
  onStep,
  onContinue,
  onSignOut,
  busy,
  blocked = false,
  ready,
  purchase = false,
  contentItems = stepContent,
  localDraft = false,
  onSignIn,
}) {
  const current = contentItems.findIndex((item) => item.id === step),
    content = contentItems[current];
  return (
    <div className="ob-app">
      <a className="ob-skip" href="#ob-main">
        Skip to setup
      </a>
      <header className="ob-header">
        <a href="/" className="ob-brand" aria-label="PocketStamp home">
          <span>P.</span>PocketStamp
        </a>
        <div className="ob-header-actions">
          {state?.draft && !localDraft && <SaveStatus state={state} />}
          {onSignIn && <button className="ob-text-button" onClick={onSignIn}>Already have an account? Sign in</button>}
          {onSignOut && (
            <button
              className="ob-account"
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </header>
      {content && (
        <SetupProgress contentItems={contentItems} step={step} onStep={onStep} disabled={busy || blocked} fiveSteps={localDraft} />
      )}
      <main
        id="ob-main"
        className={`ob-main${purchase ? " ob-main-purchase" : !content ? " ob-main-auth" : ""}`}
      >
        {PUBLIC_LAUNCH_PREVIEW && <p className="ob-preview-notice" role="note"><strong>PocketStamp preview · Stripe TEST</strong><span>Designated accounts only. No real money or live service activation. Merchant Agreement v1.0 is an unpublished candidate; acceptance is for this test only.</span></p>}
        {content && (
          <div className="ob-title-block">
            <span className="ob-eyebrow">
              {ready && step === "review" ? "Made by you" : content.eyebrow}
            </span>
            <h1 tabIndex="-1" id="ob-title">
              {ready && step === "review"
                ? "Your PocketStamp is ready."
                : content.title}
            </h1>
            <p>
              {ready && step === "review"
                ? "Your business, your reward, your own little reason to return."
                : content.description}
            </p>
          </div>
        )}
        {children}
        {content && state?.draft && !(localDraft && step === "save") && (
          <footer className="ob-step-footer">
            <div>
              {current > 0 && (
                <button
                  type="button"
                  className="ob-back"
                  onClick={() => onStep(contentItems[current - 1].id)}
                  disabled={busy || blocked}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                  Back
                </button>
              )}
              {!localDraft && <SaveStatus state={state} announce={false} />}
            </div>
            <button
              type="button"
              className="ob-button"
              onClick={onContinue}
              disabled={busy || blocked || Object.keys(state.conflicts).length > 0}
            >
              {busy
                ? "Saving…"
                : localDraft ? "Continue" : current === 3
                  ? "Save setup"
                  : "Save and continue"}
              {current < 3 && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </footer>
        )}
      </main>
      <footer className="ob-footer">
        <span>A little loyalty goes a long way.</span>
        <a href="mailto:support@getpocketstamp.com">Need a hand?</a>
      </footer>
    </div>
  );
}
