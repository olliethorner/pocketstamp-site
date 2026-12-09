import { useState } from "react";
import {
  ArrowUpFromLine,
  Ellipsis,
  EllipsisVertical,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { PhonePreview, StepDemo } from "./VisualDemo.jsx";

function DashboardMini() {
  return (
    <div className="ps-visual-dashboard-mini">
      <span className="ps-visual-eyebrow">PocketStamp Merchant</span>
      <h4>Overview</h4>
      <div>
        <span>
          Wallet cards<strong>24</strong>
        </span>
        <span>
          Stamps today<strong>6</strong>
        </span>
      </div>
      <p>Example dashboard</p>
      <span className="ps-visual-static-action">View Join QR</span>
    </div>
  );
}

export default function BrowserInstallDemo() {
  const [platform, setPlatform] = useState("iphone");
  const iphone = platform === "iphone";
  const steps = iphone
    ? ["Safari", "Share", "Add", "Home screen", "Launch"]
    : ["Chrome", "Menu", "Shortcut", "Add", "Home screen", "Launch"];
  return (
    <div className="ps-visual-install">
      <div
        className="ps-visual-switch"
        role="group"
        aria-label="Choose phone browser"
      >
        <button
          type="button"
          aria-pressed={iphone}
          onClick={() => setPlatform("iphone")}
        >
          iPhone · Safari
        </button>
        <button
          type="button"
          aria-pressed={!iphone}
          onClick={() => setPlatform("android")}
        >
          Android · Chrome
        </button>
      </div>
      <StepDemo
        key={platform}
        title="Your dashboard, one tap away"
        steps={steps}
        caption="Open /merchant on your phone first. Browser menus and shortcut icons vary; you may need to sign in again."
      >
        {({ step, advance }) => {
          const addStep = iphone ? 2 : 3;
          const homeStep = addStep + 1;
          return (
            <PhonePreview
              title={
                step === homeStep
                  ? "Home screen"
                  : step > homeStep
                    ? "PocketStamp"
                    : iphone
                      ? "Safari"
                      : "Chrome"
              }
            >
              {step === 0 && (
                <>
                  <div className="ps-visual-address">
                    getpocketstamp.com/merchant
                  </div>
                  <DashboardMini />
                  <button
                    type="button"
                    className="ps-visual-browser-action"
                    onClick={advance}
                  >
                    {iphone ? (
                      <>
                        <Ellipsis size={18} aria-hidden="true" />
                        <Share size={20} aria-hidden="true" /> More → Share
                      </>
                    ) : (
                      <>
                        <EllipsisVertical size={22} aria-hidden="true" /> Open
                        Chrome menu
                      </>
                    )}
                  </button>
                </>
              )}
              {step === 1 && (
                <>
                  <div className="ps-visual-address">PocketStamp · dashboard</div>
                  <div className="ps-visual-browser-sheet">
                    <span className="ps-visual-brand">PS</span>
                    <h4>{iphone ? "Share" : "Chrome menu"}</h4>
                    <div className="ps-visual-muted-line">
                      {iphone ? "Copy link" : "Bookmarks"}
                    </div>
                    <button type="button" onClick={advance}>
                      <PlusSquare size={21} aria-hidden="true" /> Add to Home
                      Screen
                    </button>
                    <p>
                      {iphone
                        ? "Scroll down the Share menu. If missing, use Edit Actions to add it."
                        : "Choose the option for this webpage."}
                    </p>
                  </div>
                </>
              )}
              {!iphone && step === 2 && (
                <div className="ps-visual-browser-sheet">
                  <Smartphone size={35} aria-hidden="true" />
                  <h4>Add to home screen</h4>
                  <button type="button" onClick={advance}>
                    <ArrowUpFromLine size={20} aria-hidden="true" /> Create
                    shortcut
                  </button>
                </div>
              )}
              {step === addStep && (
                <div className="ps-visual-browser-sheet">
                  <span className="ps-visual-brand">PS</span>
                  <h4>Add to Home Screen</h4>
                  <div className="ps-visual-field">
                    <small>Shortcut name</small>
                    <span>PocketStamp</span>
                  </div>
                  <p>Name the shortcut PocketStamp.</p>
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    Add
                  </button>
                </div>
              )}
              {step === homeStep && (
                <div className="ps-visual-homescreen">
                  <div className="ps-visual-app-grid" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                  <button
                    type="button"
                    aria-label="Open PocketStamp shortcut in example"
                    onClick={advance}
                  >
                    <span className="ps-visual-brand">PS</span>
                    <strong>PocketStamp</strong>
                  </button>
                  <p>Tap your new shortcut.</p>
                </div>
              )}
              {step > homeStep && (
                <>
                  <DashboardMini />
                  <p className="ps-visual-success-label">
                    Back to your dashboard.
                  </p>
                  <p className="ps-visual-caption">Sign in if prompted.</p>
                </>
              )}
            </PhonePreview>
          );
        }}
      </StepDemo>
      <a
        className="ps-visual-help-link"
        href={
          iphone
            ? "https://support.apple.com/guide/iphone/iphea86e5236/ios"
            : "https://support.google.com/chrome/answer/15085120?co=GENIE.Platform%3DAndroid&hl=en"
        }
        target="_blank"
        rel="noreferrer"
      >
        {iphone ? "Apple" : "Google"} browser instructions ↗
      </a>
    </div>
  );
}
