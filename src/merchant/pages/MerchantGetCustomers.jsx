import CustomerJourneyDemo from "../components/CustomerJourneyDemo.jsx";
import DashboardState from "../DashboardState.jsx";
import { QRCodeSVG } from "qrcode.react";
import { getJoinAvailability } from "../utils/joinUrl.js";

export default function MerchantGetCustomers({
  joinUrl,
  setupStatus = "ready",
  copyState,
  onCopyJoinUrl,
  children,
}) {
  const availability = getJoinAvailability(joinUrl);

  return (
    <div className="md-join-hub">
      {!availability.hasJoinUrl ? <DashboardState kind={setupStatus === "loading" ? "loading" : "error"}
        title={setupStatus === "loading" ? "Loading your customer QR…" : "Your customer join link is not available yet."}>
        {setupStatus === "loading" ? "Checking your business’s saved customer setup." : "Use Check setup again to retry, or contact PocketStamp support if you need help."}
      </DashboardState> : (
      <section className="md-card md-join-card">
        <div className="md-join-intro">
          <span className="md-eyebrow">01 · Invite your customers</span><h2 className="text-2xl font-semibold">Your customer join QR</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[var(--ps-muted)]">
            Show this QR at the counter so customers can join your loyalty programme.
          </p>
        </div>

        {availability.showQr ? (
          <div className="ps-visual-counter-sign">
            <span className="ps-visual-eyebrow">Their next visit starts here</span>
            <strong>Scan. Join.<br />Enjoy.</strong>
            <div className="md-card rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
              <QRCodeSVG
                value={joinUrl}
                size={248}
                level="M"
                includeMargin
                role="img"
                title={`QR code for ${joinUrl}`}
                className="block h-auto w-full"
                bgColor="#ffffff"
                fgColor="#020617"
              />
            </div>
            <small>Your business’s customer join QR</small>
          </div>
        ) : null}

        <p className="md-join-url">
          {joinUrl}
        </p>

        {availability.showActions ? (
          <div className="mx-auto mt-4 grid max-w-md gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onCopyJoinUrl}
              className="md-button md-button-primary"
            >
              {copyState === "copied"
                ? "Link copied"
                : copyState === "failed"
                  ? "Copy failed"
                  : "Copy link"}
            </button>
            <a
              href={joinUrl}
              target="_blank"
              rel="noreferrer"
              className="md-button"
            >
              Open join page
            </a>
          </div>
        ) : null}
      </section>)}

      {children}
      <aside className="md-card col-span-full p-5 sm:p-6">
        <CustomerJourneyDemo />
        <p className="ps-visual-caption">Add to Apple Wallet or Google Wallet. This example shows the Apple Wallet journey; appearance varies by device.</p>
      </aside>
    </div>
  );
}
