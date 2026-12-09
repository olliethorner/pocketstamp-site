import { useId, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coffee,
  QrCode,
  Wallet,
} from "lucide-react";
import "./visualDemo.css";

// Presentation only: these components never receive API clients or customer records.
export function StepDemo({ title, steps, children, caption }) {
  const [step, setStep] = useState(0);
  const id = useId();
  const last = step === steps.length - 1;
  function advance() {
    setStep((current) => Math.min(current + 1, steps.length - 1));
    // A hotspot can disappear after use. Move focus to the persistent step heading.
    requestAnimationFrame(() =>
      document.getElementById(`${id}-status`)?.focus({ preventScroll: true }),
    );
  }
  return (
    <section className="ps-visual" aria-label={title}>
      <div className="ps-visual-heading">
        <span className="ps-visual-eyebrow">Interactive example</span>
        <h3>{title}</h3>
      </div>
      <ol className="ps-visual-steps" aria-label={`${title} steps`}>
        {steps.map((label, index) => (
          <li key={label}>
            <button
              type="button"
              aria-label={`Step ${index + 1}: ${label}`}
              aria-pressed={step === index}
              aria-controls={id}
              onClick={() => setStep(index)}
            >
              <span>{index + 1}</span>
              <small>{label}</small>
            </button>
          </li>
        ))}
      </ol>
      <div id={id} className="ps-visual-stage">
        {children({ step, advance })}
      </div>
      <div className="ps-visual-controls">
        <button
          type="button"
          aria-label="Previous step"
          disabled={step === 0}
          onClick={() => setStep(step - 1)}
        >
          <ArrowLeft size={17} aria-hidden="true" />
        </button>
        <p id={`${id}-status`} tabIndex={-1} role="status" aria-atomic="true">
          {step + 1} / {steps.length}
          <strong>{steps[step]}</strong>
        </p>
        <button
          type="button"
          aria-label={last ? "Replay example" : "Next step"}
          onClick={() => setStep(last ? 0 : step + 1)}
        >
          {last ? "Replay" : <ArrowRight size={17} aria-hidden="true" />}
        </button>
      </div>
      {caption && <p className="ps-visual-caption">{caption}</p>}
    </section>
  );
}

export function PhonePreview({ title, children, className = "" }) {
  return (
    <div className={`ps-visual-phone ${className}`}>
      <div className="ps-visual-phone-status" aria-hidden="true">
        <span>9:41</span>
        <i />
        <span>••• ▰</span>
      </div>
      <div className="ps-visual-phone-title">{title}</div>
      <div className="ps-visual-phone-body">{children}</div>
      <div className="ps-visual-home-bar" aria-hidden="true" />
    </div>
  );
}

export function WalletPassPreview({
  stamps = 0,
  ready = false,
  redeemed = false,
}) {
  return (
    <div
      className="ps-visual-pass"
      aria-label={`Example loyalty card: ${redeemed ? "reward redeemed" : ready ? "reward ready" : `${stamps} of 8 stamps`}`}
    >
      <div className="ps-visual-pass-brand">
        <Coffee size={23} aria-hidden="true" />
        <strong>
          Corner Coffee<small>YOUR DAILY LITTLE RITUAL</small>
        </strong>
      </div>
      <p className="ps-visual-pass-reward">
        {redeemed
          ? "See you for the next one."
          : ready
            ? "This one’s on us."
            : "Good coffee. On repeat."}
      </p>
      <div className="ps-visual-stamps" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className={i < stamps ? "is-filled" : ""}>
            {i < stamps ? <Coffee size={17} /> : i + 1}
          </span>
        ))}
      </div>
      <div className="ps-visual-pass-details">
        <span>
          REWARD<strong>A coffee on us</strong>
        </span>
        <span>
          PROGRESS
          <strong>
            {redeemed
              ? "Redeemed"
              : ready
                ? "Reward ready"
                : `${stamps} / 8 stamps`}
          </strong>
        </span>
      </div>
      <div className="ps-visual-pass-qr">
        <QrCode size={54} strokeWidth={1.4} aria-hidden="true" />
        <small>Example card · not scannable</small>
      </div>
    </div>
  );
}

export function MessagePreview({
  message,
  title = "Corner Coffee",
  label = "Example Apple Wallet message",
}) {
  return (
    <figure className="ps-visual-message-scene">
      <div className="ps-visual-message-time" aria-hidden="true">
        9:41<small>Your business, a little closer.</small>
      </div>
      <div className="ps-visual-notification">
        <div>
          <span className="ps-visual-wallet-icon">
            <Wallet size={20} aria-hidden="true" />
          </span>
          <strong>{title}</strong>
          <small>now</small>
        </div>
        <p>{message}</p>
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function EmptyStatePreview({ kind = "customers", compact = false }) {
  const customers = kind === "customers";
  return (
    <div
      className={`ps-visual ps-visual-empty ${compact ? "ps-visual-empty-compact" : ""}`}
    >
      <div>
        <span className="ps-visual-eyebrow">
          {customers ? "Your regulars start here" : "Every visit tells a story"}
        </span>
        <h3>
          {customers
            ? "Meet your first loyalty customer"
            : "Your first visits will appear here"}
        </h3>
        <p>
          {customers
            ? "Share your join QR to start growing your list."
            : "Joins, stamps and rewards, in one place."}
        </p>
        <a href="/merchant/get-customers" className="ps-visual-primary">
          Get your join QR <ArrowRight size={16} aria-hidden="true" />
        </a>
      </div>
      <div className="ps-visual-example-list">
        <span className="ps-visual-eyebrow">Example only</span>
        {customers ? (
          <div className="ps-visual-example-customer">
            <span className="ps-visual-avatar" aria-hidden="true">
              S
            </span>
            <div>
              <strong>Sam · example customer</strong>
              <span className="ps-visual-example-dots" aria-hidden="true">
                ● ● ● ○ ○ ○ ○ ○
              </span>
              <small>3 / 8 stamps</small>
            </div>
          </div>
        ) : (
          <ol>
            {[
              [QrCode, "Customer joined", "Wallet card created"],
              [Coffee, "Stamp collected", "One visit closer"],
              [Check, "Reward redeemed", "A reason to come back"],
            ]
              .slice(0, compact ? 2 : 3)
              .map(([Icon, title, detail]) => (
                <li key={title}>
                  <span>
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <small>{detail}</small>
                  </div>
                </li>
              ))}
          </ol>
        )}
      </div>
    </div>
  );
}
