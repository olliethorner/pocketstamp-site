import AuthShell from "./merchant/AuthShell.jsx";
import { Brand } from "./marketing/MarketingLayout.jsx";
import DashboardState from "./merchant/DashboardState.jsx";

export default function BrandedState({ title, children, kind = "loading", action }) {
  return <AuthShell><Brand /><div className="ps-system-state"><DashboardState kind={kind} title={title}>{children}</DashboardState>{action}</div></AuthShell>;
}
