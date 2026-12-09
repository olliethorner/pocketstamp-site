import "./merchant-dashboard.css";
import { canUsePosterStudio } from "./posterStudio/feature.js";
import { LayoutDashboard, Users, Activity, Megaphone, QrCode, Settings, Store, LogOut, RefreshCw, Menu, X, ScanLine } from "lucide-react";
import { useState } from "react";
import { resolveMerchantManagementNavigation } from "./merchantRoutes.js";

const icons = { counter: ScanLine, "loyalty-settings": Settings, overview: LayoutDashboard, customers: Users, activity: Activity, marketing: Megaphone, "get-customers": QrCode };
const descriptions = { counter: "Use a device you already have. Set it up once. Ready for every visit.", "loyalty-settings": "Give customers another reason to come back.", overview: "A little loyalty, in focus. Here’s how your business is doing.", customers: "The people who keep coming back, and their next little reward.", activity: "Recorded stamps, rewards and customer activity, in one place.", marketing: "Keep your business in mind between visits.", "get-customers": "Everything you need for your first loyalty visit.", account: "Your details and sign-in settings." };
const navigation = [
  ["/merchant", "Overview", "overview"],
  ["/merchant/customers", "Customers", "customers"],
  ["/merchant/activity", "Activity", "activity"],
  ["/merchant/marketing", "Marketing", "marketing"],
  ["/merchant/get-customers", "Launch Kit", "get-customers"],
  ["/merchant/counter", "Counter setup", "counter"],
  ["/merchant/loyalty-settings", "Loyalty settings", "loyalty-settings"],
];

function NavigationLinks({ page, merchantContext }) {
  const links = canUsePosterStudio(merchantContext) ? [...navigation.slice(0, 5), ["/merchant/poster-studio", "Poster Studio", "poster-studio"], ...navigation.slice(5)] : navigation;
  return <nav aria-label="Merchant navigation" className="md-navigation">{links.map(([href, label, key]) => {
    const Icon = icons[key] || Megaphone;
    return <a key={href} href={href} aria-current={page === key ? "page" : undefined}><Icon size={19} aria-hidden="true" />{label}</a>;
  })}</nav>;
}
function Brand() {
  return <a href="/merchant" className="md-brand" aria-label="PocketStamp merchant overview"><span>P.</span>PocketStamp</a>;
}

export default function MerchantLayout({
  children,
  merchantContext,
  page,
  pageTitle,
  onLogout,
  onNavigate,
  onRefresh,
  refreshLabel,
}) {
  const [openMenuPage, setOpenMenuPage] = useState(null);
  const isMenuOpen = openMenuPage === page;

  function handleManagementLinkClick(event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const anchor = event.target.closest?.("a[href]");
    if (
      !anchor ||
      anchor.hasAttribute("download") ||
      (anchor.target && anchor.target !== "_self")
    ) {
      return;
    }

    const destination = resolveMerchantManagementNavigation(
      anchor.href,
      window.location.origin,
    );
    if (!destination) return;

    event.preventDefault();
    setOpenMenuPage(null);
    onNavigate(destination.href, destination.page);
  }

  const account = <a href="/merchant/account" aria-current={page === "account" ? "page" : undefined} className="md-account-link"><Settings size={18} aria-hidden="true" />Account &amp; Security</a>;
  const actions = <div className="md-session-actions"><button type="button" onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" />{refreshLabel}</button><button type="button" onClick={onLogout}><LogOut size={15} aria-hidden="true" />Sign out</button></div>;
  return (
    <main className="ps-dashboard merchant-dashboard" onClick={handleManagementLinkClick}>
      <div className="md-shell">
        <aside className="md-sidebar">
          <Brand />
          <div className="md-merchant-identity"><Store size={19} aria-hidden="true" /><div><strong>{merchantContext.merchantName}</strong>{merchantContext.locationName && <span>{merchantContext.locationName}</span>}</div></div>
          <p className="md-nav-caption">Your business</p>
          <NavigationLinks page={page} merchantContext={merchantContext} />
          <div className="md-sidebar-account"><span className="md-role">{merchantContext.role}</span>{account}{actions}</div>
        </aside>
        <div className="md-workspace">
          <header className="md-mobile-header">
            <div className="md-mobile-bar"><Brand /><button type="button" aria-expanded={isMenuOpen} aria-controls="merchant-mobile-menu" onClick={() => setOpenMenuPage(isMenuOpen ? null : page)} className="md-menu-toggle">{isMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}{isMenuOpen ? "Close" : "Menu"}</button></div>
            {isMenuOpen && <div id="merchant-mobile-menu"><div className="md-mobile-identity"><strong>{merchantContext.merchantName}</strong><span>{merchantContext.locationName}</span></div><NavigationLinks page={page} merchantContext={merchantContext} />{account}{actions}</div>}
          </header>
          <div className="md-content">
            <header className="md-page-heading"><div><span className="md-eyebrow">Your PocketStamp</span><h1>{pageTitle}</h1><p>{descriptions[page]}</p></div><span className="md-cafe-label"><Store size={15} aria-hidden="true" />{merchantContext.merchantName}</span></header>
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
