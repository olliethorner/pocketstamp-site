import { Check, QrCode, Wallet } from "lucide-react";
import { PhonePreview, StepDemo, WalletPassPreview } from "./VisualDemo.jsx";

export default function CustomerJourneyDemo() {
  return (
    <StepDemo
      title="What your customer sees"
      steps={["Scan QR", "Join", "Add card", "Wallet"]}
      caption="Illustrative Apple Wallet journey · example business and details."
    >
      {({ step, advance }) => (
        <PhonePreview
          title={
            step === 0
              ? "Camera"
              : step === 3
                ? "Apple Wallet"
                : "Join Corner Coffee"
          }
        >
          {step === 0 && (
            <div className="ps-visual-camera">
              <div className="ps-visual-viewfinder">
                <QrCode size={100} strokeWidth={1.4} aria-hidden="true" />
              </div>
              <p>Point the camera at the business’s join QR.</p>
              <button
                type="button"
                className="ps-visual-primary"
                onClick={advance}
              >
                Open join page
              </button>
            </div>
          )}
          {step === 1 && (
            <div className="ps-visual-join">
              <span className="ps-visual-brand">PS</span>
              <h4>
                Your next coffee
                <br />
                starts here.
              </h4>
              <div className="ps-visual-field">
                <small>Full name</small>
                <span>Sam Example</span>
              </div>
              <div className="ps-visual-field">
                <small>Email</small>
                <span>sam@example.com</span>
              </div>
              <p className="ps-visual-consent">
                <Check size={16} aria-hidden="true" /> Loyalty terms &amp;
                privacy notice
              </p>
              <button
                type="button"
                className="ps-visual-primary"
                onClick={advance}
              >
                Create example card
              </button>
            </div>
          )}
          {step === 2 && (
            <div className="ps-visual-wallet-add">
              <WalletPassPreview />
              <button
                type="button"
                className="ps-visual-primary"
                onClick={advance}
              >
                <Wallet size={18} aria-hidden="true" /> Add to Apple Wallet
              </button>
            </div>
          )}
          {step === 3 && (
            <div className="ps-visual-wallet-add">
              <WalletPassPreview />
              <p className="ps-visual-success-label">
                <Check size={16} aria-hidden="true" /> Saved and ready for the
                till
              </p>
            </div>
          )}
        </PhonePreview>
      )}
    </StepDemo>
  );
}
