import { useState } from "react";
import { Camera, Check, Gift, QrCode } from "lucide-react";
import { PhonePreview, StepDemo, WalletPassPreview } from "./VisualDemo.jsx";

export default function ScannerFlowDemo({ savedCounter = false }) {
  const [reward, setReward] = useState(false);
  return (
    <div>
      <div
        className="ps-visual-switch"
        role="group"
        aria-label="Choose scanner example"
      >
        <button
          type="button"
          aria-pressed={!reward}
          onClick={() => setReward(false)}
        >
          Add a stamp
        </button>
        <button
          type="button"
          aria-pressed={reward}
          onClick={() => setReward(true)}
        >
          Redeem a reward
        </button>
      </div>
      <StepDemo
        key={String(reward)}
        title={reward ? "From reward ready to redeemed" : "From scan to stamp"}
        steps={
          reward
            ? ["Ready card", "Scan", "Confirm", "Redeemed"]
            : ["Scanner", "Camera", "Scan", "Updated"]
        }
        caption="Practice only · no camera access, stamps or rewards are changed."
      >
        {({ step, advance }) => (
          <PhonePreview
            title={
              step === 3 || (reward && step === 0)
                ? "Customer’s Wallet"
                : "Scanner Mode"
            }
          >
            {step === 0 &&
              (reward ? (
                <>
                  <WalletPassPreview stamps={8} ready />
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    Present example pass
                  </button>
                </>
              ) : (
                <div className="ps-visual-scanner-state">
                  <QrCode size={56} strokeWidth={1.4} aria-hidden="true" />
                  <h4>Ready to scan</h4>
                  <p>{savedCounter ? "Reopen your saved PocketStamp Scanner." : "Open Scanner Mode using your business’s launch link."}</p>
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    <Camera size={18} aria-hidden="true" /> Scan with tablet
                    camera
                  </button>
                </div>
              ))}
            {step === 1 &&
              (reward ? (
                <div className="ps-visual-camera">
                  <div className="ps-visual-viewfinder">
                    <QrCode size={94} aria-hidden="true" />
                  </div>
                  <p>Read the customer’s Wallet QR.</p>
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    Scan example pass
                  </button>
                </div>
              ) : (
                <div className="ps-visual-browser-sheet">
                  <Camera size={36} aria-hidden="true" />
                  <h4>Allow camera access?</h4>
                  <p>
                    Your browser asks permission to use this device’s camera.
                  </p>
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    Allow in example
                  </button>
                  <p>Permission already granted? Go straight to scanning.</p>
                </div>
              ))}
            {step === 2 &&
              (reward ? (
                <div className="ps-visual-scanner-state">
                  <Gift size={50} aria-hidden="true" />
                  <h4>Reward ready</h4>
                  <p>A coffee on us</p>
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    Redeem reward
                  </button>
                  <p>Confirm when the customer takes their reward.</p>
                </div>
              ) : (
                <div className="ps-visual-camera">
                  <div className="ps-visual-viewfinder">
                    <QrCode size={94} aria-hidden="true" />
                  </div>
                  <p>Present the customer’s Wallet QR.</p>
                  <button
                    type="button"
                    className="ps-visual-primary"
                    onClick={advance}
                  >
                    Scan example pass
                  </button>
                </div>
              ))}
            {step === 3 && (
              <>
                <p className="ps-visual-success-label">
                  <Check size={18} aria-hidden="true" />{" "}
                  {reward ? "Reward redeemed" : "Stamp added"}
                </p>
                <WalletPassPreview stamps={reward ? 0 : 4} redeemed={reward} />
                {!reward && (
                  <p className="ps-visual-caption">3 stamps → 4 stamps</p>
                )}
              </>
            )}
          </PhonePreview>
        )}
      </StepDemo>
    </div>
  );
}
