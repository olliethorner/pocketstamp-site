import { useState } from "react";
import { Check, Coffee, QrCode } from "lucide-react";

export function CounterVisual() {
  const [reward, setReward] = useState(false);
  return (
    <figure className="mk-counter-visual">
      <div className="mk-counter-stage">
        <div className="mk-tablet">
          <div className="mk-tablet-camera" aria-hidden="true" />
          <div className="mk-tablet-screen">
            <div className="mk-pos-placeholder">
              <div>
                <span className="mk-pos-app-icon">
                  <Coffee size={17} />
                </span>
                <strong>Your existing POS</strong>
                <span>Counter</span>
              </div>
              <div className="mk-pos-skeleton" aria-hidden="true">
                <div />
                <div />
                <div />
                <div />
                <div />
                <div />
              </div>
              <p>Your normal till software stays on screen.</p>
            </div>
            <div
              className="mk-counter-notification"
              aria-live="polite"
              aria-atomic="true"
            >
              <div>
                <span className="mk-mini-brand">P</span>
                <strong>PocketStamp</strong>
                <small>now</small>
              </div>
              <p>
                <Check size={18} />
                {reward ? "Reward ready" : "Stamp added"}
              </p>
              <span>
                {reward
                  ? "Your customer has earned their reward."
                  : "Loyalty progress updated. Keep serving."}
              </span>
              {reward && (
                <div className="mk-reward-actions">
                  <span>Redeem</span>
                  <span>Skip</span>
                </div>
              )}
            </div>
          </div>
        </div>
        <img
          src="/marketing/counter-scanner.png"
          alt="PocketStamp counter scanner"
          className="mk-counter-scanner"
          loading="lazy"
          decoding="async"
        />
        <div className="mk-counter-qr">
          <QrCode size={35} strokeWidth={1.4} />
          <span>
            Customer
            <br />
            Wallet QR
          </span>
        </div>
      </div>
      <div
        className="mk-counter-controls"
        aria-label="Preview a counter confirmation"
      >
        <button
          type="button"
          aria-pressed={!reward}
          onClick={() => setReward(false)}
        >
          Stamp collected
        </button>
        <button
          type="button"
          aria-pressed={reward}
          onClick={() => setReward(true)}
        >
          Reward ready
        </button>
      </div>
      <figcaption>
        Example loyalty confirmation · compatible Android POS setup
      </figcaption>
    </figure>
  );
}

export function DashboardVisual() {
  return (
    <figure className="mk-dashboard-visual">
      <div className="mk-browser-bar">
        <span />
        <span />
        <span />
        <p>getpocketstamp.com / merchant</p>
        <span className="mk-browser-example">Example dashboard</span>
      </div>
      <picture className="mk-dashboard-capture">
        <source width="780" height="2294" media="(max-width: 640px)" srcSet="/marketing/dashboard-overview-mobile-20261208.png" />
        <img
          src="/marketing/dashboard-overview-desktop-20261208.png"
          width="2880"
          height="2314"
          alt="PocketStamp Overview showing active customers, stamps awarded, reminders sent this month and a loyalty activity chart, with example data for Harbour House."
          loading="lazy"
          decoding="async"
        />
      </picture>
      <figcaption>
        Current PocketStamp dashboard · Example business and illustrative data.
      </figcaption>
    </figure>
  );
}
