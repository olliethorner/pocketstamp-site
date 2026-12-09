import { useEffect, useRef } from "react";
import { SUPPORT_EMAIL } from "../contactEmails.js";
import { getAutomaticReminderReport, reminderCount } from "./utils/automaticReminderReporting.js";

export default function AutomaticReminderSummary({ summary, isLoading, error, birthdayRewardsEnabled, detailsOpen, onToggleDetails }) {
  const sectionRef = useRef(null);
  useEffect(() => {
    if (window.location.hash !== "#automatic-reminders") return;
    const frame = window.requestAnimationFrame(() => {
      sectionRef.current?.focus({ preventScroll: true });
      sectionRef.current?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const report = getAutomaticReminderReport(summary);
  const unavailable = error || !report;
  return (
    <section id="automatic-reminders" ref={sectionRef} tabIndex={-1} aria-labelledby="automatic-reminders-title" className="md-card min-w-0 p-5 sm:p-6">
      <h2 id="automatic-reminders-title" className="text-lg font-semibold">Automatic reminders</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--ps-muted)]">
        PocketStamp sends these automatically.
      </p>
      <div className="mt-5" aria-busy={isLoading || undefined}>
        {isLoading ? <p role="status" className="text-sm text-[var(--ps-muted)]">Loading reminder information…</p> :
          unavailable ? <p role="status" className="text-sm text-[var(--ps-muted)]">Reminder information is unavailable right now. Please try refreshing the page.</p> : <>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm font-semibold text-[var(--ps-muted)]">Sent this month</dt>
                <dd className="mt-2 text-3xl font-semibold text-[var(--ps-espresso)]">{report.sent.toLocaleString("en-GB")}</dd>
              </div>
              <div className="border-l border-[var(--ps-border)] pl-4">
                <dt className="text-sm font-semibold text-[var(--ps-muted)]">Waiting to send</dt>
                <dd className="mt-2 text-3xl font-semibold text-[var(--ps-espresso)]">{report.waiting.toLocaleString("en-GB")}</dd>
              </div>
            </dl>
            {report.needsSupport && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
              <h3 className="font-semibold">Some deliveries need a PocketStamp check</h3>
              {report.month.failed > 0 && <p>{reminderCount(report.month.failed, "reminder wasn’t", "reminders weren’t")} sent this month.</p>}
              {report.month.partially_delivered > 0 && <p>{reminderCount(report.month.partially_delivered, "reminder was", "reminders were")} only partly sent this month.</p>}
              {report.unconfirmed > 0 && <p>{reminderCount(report.unconfirmed, "delivery result is", "delivery results are")} unconfirmed, including any earlier months.</p>}
              <p className="mt-2">These are delivery issues for PocketStamp support to investigate. You don’t need to change your reminder settings or resend them.</p>
              <a className="mt-2 inline-block font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4" href={`mailto:${SUPPORT_EMAIL}?subject=Automatic%20Wallet%20reminders`}>Contact PocketStamp support</a>
            </div>}

          </>}
      </div>
      <div className="mt-5">
        <h3 id="automatic-reminder-types" className="text-sm font-semibold">Reminder types</h3>
        <ul aria-labelledby="automatic-reminder-types" className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[var(--ps-muted)]">
          {["Halfway", "Almost there", "Reward ready", birthdayRewardsEnabled ? "Birthday" : "Birthday — when enabled", "Win-back"].map(type => (
            <li key={type} className="py-1">{type}</li>
          ))}
        </ul>
      </div>
      {!isLoading && !unavailable && <button id="automatic-reminder-details-toggle" type="button" aria-expanded={detailsOpen} aria-controls="automatic-reminder-details" onClick={onToggleDetails}
        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--ps-blue)] focus-visible:outline-2 focus-visible:outline-offset-4">
        <span aria-hidden="true">{detailsOpen ? "▾" : "▸"}</span>View delivery details
      </button>}
    </section>
  );
}

export function AutomaticReminderDetails({ summary, open }) {
  const report = getAutomaticReminderReport(summary);
  if (!report) return null;
  // Presentation only: a partly delivered reminder cannot be called "Not sent".
  const notFullySent = report.month.failed + report.month.partially_delivered;
  return (
    <section id="automatic-reminder-details" aria-labelledby="automatic-reminder-details-title" hidden={!open} className="md-card p-5 sm:p-6">
      <h2 id="automatic-reminder-details-title" className="text-lg font-semibold">Delivery details</h2>
      <div className="mt-4 max-w-xl text-sm leading-6">
        <h3 id="reminder-report-period" className="font-semibold">This month <span className="font-normal text-[var(--ps-muted)]">· business local time</span></h3>
        <dl aria-labelledby="reminder-report-period" className="mt-2 space-y-1">
          <div className="flex justify-between gap-4"><dt>Sent</dt><dd className="font-semibold">{report.sent.toLocaleString("en-GB")}</dd></div>
          {notFullySent > 0 && <div className="flex justify-between gap-4"><dt>{report.month.partially_delivered > 0 ? "Not fully sent" : "Not sent"}</dt><dd className="font-semibold">{notFullySent.toLocaleString("en-GB")}</dd></div>}
          {report.month.delivery_unknown > 0 && <div className="flex justify-between gap-4"><dt>Delivery not confirmed</dt><dd className="font-semibold">{report.month.delivery_unknown.toLocaleString("en-GB")}</dd></div>}
        </dl>
        {report.earlier.delivery_unknown > 0 && <dl className="mt-3 border-t border-[var(--ps-border)] pt-3">
          <div className="flex justify-between gap-4"><dt>Earlier · delivery not confirmed</dt><dd className="font-semibold">{report.earlier.delivery_unknown.toLocaleString("en-GB")}</dd></div>
        </dl>}
        <p className="mt-4 text-[var(--ps-muted)]">Sent means the reminder was accepted for delivery. It doesn’t confirm it was seen.</p>
      </div>
    </section>
  );
}
