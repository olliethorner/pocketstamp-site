import { CircleAlert, Inbox, LoaderCircle } from "lucide-react";

// Presentation only: callers retain their existing loading/error/data decisions.
export default function DashboardState({ kind = "empty", title, children }) {
  const Icon = kind === "loading" ? LoaderCircle : kind === "error" ? CircleAlert : Inbox;
  return <div className={`md-state md-state-${kind}`} role={kind === "error" ? "alert" : "status"}>
    <span className="md-state-icon"><Icon size={22} aria-hidden="true" /></span>
    <div>{title && <h3>{title}</h3>}<div>{children}</div></div>
  </div>;
}
