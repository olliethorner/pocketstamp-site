import { Brand } from "../marketing/MarketingLayout.jsx";

export function MerchantAuthBrand() {
  return <div className="ps-auth-brand"><Brand /><p>Merchant dashboard</p></div>;
}

export default function AuthShell({ children, width = "max-w-md" }) {
  return <main className="ps-brand-surface ps-auth overflow-x-hidden px-4"><div className={`ps-auth-width ${width}`}><div className="ps-auth-card">{children}</div></div></main>;
}
