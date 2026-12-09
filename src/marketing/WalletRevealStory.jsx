import { Check, Wallet } from "lucide-react";
import { StoryControls, StoryWalletCard } from "./ProductStoryPrimitives.jsx";
import "./WalletRevealStory.css";
import { useStoryClock } from "./useStoryClock.js";

function walletRevealFrame(elapsed, reducedMotion = false) {
  const t = reducedMotion ? 10000 : elapsed % 13000;
  return { phase: t < 2400 ? "identity" : t < 5600 ? "building" : t < 8200 ? "wallet" : "stamp", stamps: t >= 8200 ? 4 : 3, fading: t >= 12500 };
}
export default function WalletRevealStory() {
  const { ref, elapsed, reducedMotion, paused, togglePaused, running } = useStoryClock(13000);
  const frame = walletRevealFrame(elapsed, reducedMotion);
  return <figure ref={ref} className={`mk-wallet-reveal phase-${frame.phase}${frame.fading ? " is-fading" : ""}${reducedMotion ? " is-reduced" : ""}${running ? " is-running" : ""}`} data-wallet-reveal data-phase={frame.phase} data-running={running}>
    <div className="mk-wallet-reveal-top"><span>Your brand. Always with them.</span><StoryControls paused={paused} togglePaused={togglePaused} reducedMotion={reducedMotion} label="Wallet reveal" /></div>
    <div className="mk-wallet-reveal-stage" aria-hidden="true">
      <div className="mk-wallet-reveal-halo" />
      <div className="mk-wallet-reveal-device"><div className="mk-wallet-reveal-status"><span>9:41</span><span>•••</span></div><div className="mk-wallet-reveal-toolbar"><strong>Wallet</strong><span>•••</span></div><i /></div>
      <div className="mk-wallet-reveal-card"><StoryWalletCard stamps={frame.stamps} /></div>
      <div className="mk-wallet-reveal-identity"><span className="mk-wallet-reveal-swatch" /> Free coffee after 9 stamps</div>
      <div className="mk-wallet-reveal-success"><span><Check size={14} /></span> Stamp added <strong>4 / 9</strong></div>
      <div className="mk-wallet-reveal-step">{frame.phase === "identity" ? "A little business personality." : frame.phase === "building" ? "Made into a PocketStamp." : frame.phase === "wallet" ? "Saved in their Wallet." : "One visit closer."}</div>
    </div>
    <figcaption><span><Wallet size={14} aria-hidden="true" /> Apple Wallet + Google Wallet</span><small>Apple Wallet shown · fictional business · illustrative QR</small></figcaption>
    <p className="ps-story-sr">Piccolo’s logo, colour and free-coffee reward become a loyalty card in the customer’s Wallet. Alex collects a stamp: progress updates from 3 of 9 to 4 of 9. Available in Apple Wallet and Google Wallet, with provider-specific presentation.</p>
  </figure>;
}
