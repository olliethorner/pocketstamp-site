import { lazy } from "react";
import { ArrowRight, Check, QrCode, ScanLine, Star } from "lucide-react";
import DemoDisclosure from "./components/DemoDisclosure.jsx";
import "./components/scannerSaveDemo.css";
const ScannerSaveDemo = lazy(() => import("./components/ScannerSaveDemo.jsx"));

export default function ScannerReopenHelp({ configured = false }) {
  return <section className="ps-scanner-guide" aria-label="Open Scanner tomorrow">
    <header>
      <span className="ps-save-eyebrow">{configured ? "This counter is connected" : "After one-time counter setup"}</span>
      <h2>Tomorrow: tap, scan, done.</h2>
      <p>No owner login. No email. No daily setup.</p>
    </header>
    <ol className="ps-save-tomorrow" aria-label="Tomorrow’s three steps">
      <li><div className="ps-save-tomorrow-scene"><img src="/scanner-icon-192.png" width="52" height="52" alt="" /><span>PocketStamp<br />Scanner</span></div><strong><span>1</span>Tap your saved Scanner</strong></li>
      <li><div className="ps-save-tomorrow-scene"><span className="ps-save-qr"><QrCode size={38} aria-hidden="true" /><ScanLine size={60} aria-hidden="true" /></span><ArrowRight size={18} aria-hidden="true" /><span>Customer’s<br />Wallet QR</span></div><strong><span>2</span>Scan their Wallet card</strong></li>
      <li><div className="ps-save-tomorrow-scene ps-save-outcomes"><span><Check size={17} aria-hidden="true" />Stamp added</span><span><Star size={17} aria-hidden="true" />Reward ready</span></div><strong><span>3</span>Wait for confirmation</strong></li>
    </ol>
    <p className="ps-save-reward-note">Reward ready? Redeem only when the customer claims it.</p>
    <DemoDisclosure title="Save PocketStamp Scanner to this device"><ScannerSaveDemo /></DemoDisclosure>
    <p className="ps-save-persistence"><strong>Keep using the same browser on this counter device.</strong> Use a normal browser window. Private sessions don’t keep setup after they close; clearing website data, expired access or revoking this counter means setup is needed again.</p>
  </section>;
}
