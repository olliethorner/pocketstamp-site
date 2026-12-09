import { lazy } from "react";
import DemoDisclosure from "../components/DemoDisclosure.jsx";
const BrowserInstallDemo = lazy(() => import("../components/BrowserInstallDemo.jsx"));
const ScannerFlowDemo = lazy(() => import("../components/ScannerFlowDemo.jsx"));
import { Users, Stamp, Gift, Send, ArrowRight } from "lucide-react";
import { getAutomaticReminderReport } from "../utils/automaticReminderReporting.js";
function MetricCard({ label, value, helper, iconLabel }) {
  const Icon = iconLabel === "Customers" ? Users : iconLabel === "Stamps" ? Stamp : Gift;
  return (
    <div className="ps-dashboard-card md-metric rounded-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--ps-muted)]">{label}</p>
          <p className="mt-2 text-3xl font-semibold text-[var(--ps-espresso)]">{value}</p>
          {helper ? <p className="mt-1.5 text-sm text-[var(--ps-muted)]">{helper}</p> : null}
        </div>
        <span className="rounded-xl bg-[var(--ps-blue-soft)] px-3 py-2 text-xs font-bold text-[var(--ps-blue)]">
          <Icon size={20} aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

export function ReminderMetricCard({ summary, error, isLoading }) {
  const report = getAutomaticReminderReport(summary);
  const unavailable = Boolean(error) || !report;

  return (
    <section aria-labelledby="overview-reminders-title" aria-busy={isLoading || undefined} className="ps-dashboard-card md-metric md-reminder-metric rounded-2xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="overview-reminders-title" className="text-sm font-semibold text-[var(--ps-muted)]">Reminders sent this month</h2>
          <p className={`md-reminder-value mt-2 text-3xl font-semibold text-[var(--ps-espresso)]${!isLoading && unavailable ? " md-reminder-unavailable" : ""}`}>
            {isLoading ? "—" : unavailable ? "Unavailable" : report.sent.toLocaleString("en-GB")}
          </p>
          {isLoading ? <p role="status" className="mt-1.5 text-sm text-[var(--ps-muted)]">Loading reminders…</p> :
            unavailable ? <p role="status" className="mt-1.5 text-sm text-[var(--ps-muted)]">Please try refreshing the page.</p> : <>
              <p className="mt-1.5 text-sm text-[var(--ps-muted)]">Accepted for delivery · views aren’t measured</p>
              {report.waiting > 0 && <p className="mt-1.5 text-sm text-[var(--ps-muted)]">{report.waiting.toLocaleString("en-GB")} waiting to send</p>}
              {report.needsSupport && <p className="mt-2 text-sm text-[var(--ps-muted)]">Some deliveries need a PocketStamp check. View reminders for details.</p>}
            </>}
          <a href="/merchant/marketing#automatic-reminders" className="md-reminders-link mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[var(--ps-blue)] focus-visible:outline-2 focus-visible:outline-offset-4">
            View reminders <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <span className="shrink-0 rounded-xl bg-[var(--ps-blue-soft)] px-3 py-2 text-[var(--ps-blue)]"><Send size={20} aria-hidden="true" /></span>
      </div>
    </section>
  );
}

export default function MerchantOverview({
  dashboardSummary,
  dashboardSummaryError,
  isDashboardSummaryLoading,
  activityContent,
  reminderSummary,
  reminderError,
  isReminderSummaryLoading,
  joinUrl,
  copyState,
  onCopyJoinUrl,
}) {
  const metricFallback = dashboardSummaryError ? "Unavailable" : "—";
  const helperFallback = dashboardSummaryError
    ? "This total could not be loaded."
    : "Loading...";

  return (
    <div className="md-overview space-y-7">
      <div className="md-overview-metrics grid gap-4 md:grid-cols-3">
        <MetricCard
          label="Loyalty customers"
          value={isDashboardSummaryLoading ? "..." : dashboardSummary?.activeWalletCards ?? metricFallback}
          helper={isDashboardSummaryLoading || dashboardSummaryError ? helperFallback : null}
          iconLabel="Customers"
        />
        <MetricCard
          label="Stamps today"
          value={isDashboardSummaryLoading ? "..." : dashboardSummary?.stampsToday ?? metricFallback}
          helper={isDashboardSummaryLoading || dashboardSummaryError ? helperFallback : null}
          iconLabel="Stamps"
        />
        <ReminderMetricCard summary={reminderSummary} error={reminderError} isLoading={isReminderSummaryLoading} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(17rem,0.55fr)]">
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold">Recent activity</h2>
            </div>
            <a href="/merchant/activity" className="text-sm font-semibold text-[var(--ps-blue)]">View all activity</a>
          </div>
          {activityContent}
        </section>

        <aside className="ps-dashboard-card md-quick-actions rounded-2xl p-5">
          <h2 className="text-xl font-semibold">Quick actions</h2>
          <div className="mt-4 grid gap-2">
            <a href="/merchant/customers" className="rounded-xl border border-[var(--ps-border)] bg-white px-4 py-3 text-center text-sm font-semibold">View Customers</a>
            <a href="/merchant/get-customers" className="rounded-xl border border-[var(--ps-border)] bg-white px-4 py-3 text-center text-sm font-semibold">Open Launch Kit</a>
            {joinUrl ? (
              <button type="button" onClick={onCopyJoinUrl} className="rounded-xl border border-[var(--ps-border)] bg-white px-4 py-3 text-sm font-semibold">
                {copyState === "copied" ? "Join link copied" : copyState === "failed" ? "Copy failed" : "Copy Join Link"}
              </button>
            ) : null}
          </div>
        </aside>
      </div>

      <MetricCard
        label="Rewards redeemed"
        value={isDashboardSummaryLoading ? "..." : dashboardSummary?.rewardsRedeemed ?? metricFallback}
        helper={isDashboardSummaryLoading || dashboardSummaryError ? helperFallback : "All time"}
        iconLabel="✓"
      />
      <div className="ps-visual-guides">
        <DemoDisclosure title="Add your dashboard to your phone"><BrowserInstallDemo /></DemoDisclosure>
        <DemoDisclosure title="Practise a scan or reward redemption"><ScannerFlowDemo /></DemoDisclosure>
      </div>
    </div>
  );
}
