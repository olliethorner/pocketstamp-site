import { EmptyStatePreview } from "../components/VisualDemo.jsx";
import { useMerchantOperatingContext } from "../operatingContext.js";
import DashboardState from "../DashboardState.jsx";
import {
  formatCustomerShortDate,
  getCustomerDetailFields,
  getCustomerId,
  getCustomerName,
  getCustomerStampProgress,
  getCustomerStatus,
  getCustomerStatusClass,
  supportsScannedTodayFilter,
} from "../utils/customerData.js";

const baseFilters = [
  ["all", "All"],
  ["almost_there", "Almost there"],
  ["reward_ready", "Reward ready"],
  ["birthday_saved", "Birthday saved"],
];

function Pagination({ page, pageCount, onPageChange }) {
  if (pageCount <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
      <p className="text-sm font-semibold text-slate-500">Page {page} of {pageCount}</p>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-45">Previous</button>
        <button type="button" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-45">Next</button>
      </div>
    </div>
  );
}

export default function MerchantCustomers({
  customers,
  isLoading,
  error,
  search,
  onSearchChange,
  status,
  onStatusChange,
  pagination,
  onPageChange,
  expandedCustomerId,
  onExpandedCustomerChange,
  birthdayRewardsEnabled = false,
}) {
  const operating = useMerchantOperatingContext();
  const scannedTodaySupported = supportsScannedTodayFilter(customers);
  const filters = [
    ...baseFilters.filter(([value]) => birthdayRewardsEnabled || value !== "birthday_saved"),
    ...(scannedTodaySupported ? [["scanned_today", "Scanned today"]] : []),
  ];
  const page = pagination?.page || 1;
  const pageSize = pagination?.pageSize || 10;
  const total = pagination?.total || 0;
  const pageCount = Math.max(1, pagination?.totalPages || 0);
  const pageStart = (page - 1) * pageSize;

  const countText = isLoading
    ? "Loading customers"
    : customers.length
      ? `Showing ${pageStart + 1}-${Math.min(pageStart + customers.length, total)} of ${total} customers`
      : "Showing 0 customers";

  const emptyText = search.trim()
    ? "No customers match your search."
    : status === "scanned_today"
      ? "No customers in these results were scanned today."
      : status !== "all"
        ? "No customers match this filter."
        : "Your first customer will appear here after someone scans your join QR.";

  return (
    <section className="md-customers">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Loyalty customers</h2>
          <p className="mt-1 text-sm text-[var(--ps-muted)]">See customer progress and recent loyalty activity.</p>
          <p className="mt-2 text-sm font-semibold text-[var(--ps-muted)]">{countText}</p>
        </div>
        <label className="w-full md:max-w-sm">
          <span className="sr-only">Search loyalty customers</span>
          <input type="search" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search by name or email" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-[var(--ps-blue)] focus:ring-4 focus:ring-blue-100" />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Customer status filters">
        {filters.map(([value, label]) => (
          <button key={value} type="button" onClick={() => onStatusChange(value)} aria-pressed={status === value} className={`rounded-full px-3 py-2 text-sm font-semibold transition ${status === value ? "bg-[var(--ps-blue)] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5 overflow-hidden md-card rounded-2xl bg-white ring-1 ring-slate-200">
        {isLoading ? <DashboardState kind="loading">Loading loyalty customers...</DashboardState>
          : error ? <DashboardState kind="error" title="Customers couldn’t be loaded">{error}</DashboardState>
            : !customers.length ? (search.trim() || status !== "all" ? <DashboardState title="No matches yet">{emptyText}</DashboardState> : <EmptyStatePreview kind="customers" />)
              : <div className="divide-y divide-slate-100">
                {customers.map((customer, index) => {
                  const customerId = getCustomerId(customer, pageStart + index);
                  const customerStatus = getCustomerStatus(customer, birthdayRewardsEnabled);
                  const isExpanded = expandedCustomerId === customerId;
                  return (
                    <div key={customerId}>
                      <button type="button" aria-expanded={isExpanded} onClick={() => onExpandedCustomerChange(isExpanded ? null : customerId)} className="md-customer-row grid w-full gap-3 p-4 text-left hover:bg-slate-50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-950">{getCustomerName(customer)}</span>
                          <span className="mt-1 block truncate text-sm text-slate-500">{customer.email || "No email saved"}</span>
                        </span>
                        <span className="grid grid-cols-[auto_auto] items-center justify-start gap-2 sm:flex sm:justify-end">
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-700">{getCustomerStampProgress(customer)} stamps</span>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getCustomerStatusClass(customerStatus)}`}>{customerStatus}</span>
                          <span className="col-span-2 text-sm text-slate-500 sm:col-span-1">Last activity {formatCustomerShortDate(customer.lastUpdated, operating)}</span>
                          <span aria-hidden="true" className={`text-slate-400 ${isExpanded ? "rotate-180" : ""}`}>⌄</span>
                        </span>
                      </button>
                      {isExpanded ? (
                        <div className="border-t border-slate-100 bg-[var(--ps-cream)] px-4 py-4 sm:px-5">
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {getCustomerDetailFields(customer, birthdayRewardsEnabled, operating).map(([label, value]) => (
                              <div key={label} className="min-w-0">
                                <p className="text-xs font-semibold text-slate-400">{label}</p>
                                <p className="mt-1 truncate text-sm font-semibold text-slate-700" title={String(value)}>{value}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>}
      </div>
      <Pagination
        page={page}
        pageCount={pageCount}
        onPageChange={onPageChange}
      />
    </section>
  );
}
