import { useEffect, useId, useRef, useState } from "react";
import { Pause, Play, Smartphone, Store, Wallet } from "lucide-react";
import "./LocationAwareWalletStory.css";

export default function LocationAwareWalletStory() {
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeTab, setActiveTab] = useState(!document.hidden);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const mapRef = useRef(null);
  const routeId = useId();
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= .15), { threshold: .15 });
    observer.observe(mapRef.current);
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    const visibility = () => setActiveTab(!document.hidden);
    query.addEventListener("change", update);
    document.addEventListener("visibilitychange", visibility);
    return () => { observer.disconnect(); query.removeEventListener("change", update); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  const running = visible && activeTab && !paused && !reducedMotion;
  useEffect(() => {
    const map = mapRef.current;
    if (!running) map.pauseAnimations();
    else map.unpauseAnimations();
  }, [running]);
  return (
    <section id="location-aware-loyalty" className="mk-section mk-location" aria-labelledby="location-aware-title">
      <div className="mk-container mk-split mk-location-grid">
        <div className="mk-section-heading">
          <p className="mk-eyebrow">Location-aware loyalty</p>
          <h2 id="location-aware-title">Be there when they’re nearby.</h2>
          <p className="mk-lede">Put their rewards back in view. PocketStamp can help your loyalty card surface when customers are near your business. No PocketStamp app required.</p>
          <div className="mk-location-platforms">
            <div><span className="mk-location-platform-icon"><Smartphone size={20} aria-hidden="true" /></span><div><h3>Apple Wallet</h3><p>Can surface the loyalty card on the Lock Screen when it becomes relevant nearby.</p></div></div>
            <div><span className="mk-location-platform-icon"><Wallet size={20} aria-hidden="true" /></span><div><h3>Google Wallet</h3><p>Can send a nearby Wallet notification when the saved loyalty card becomes relevant.</p></div></div>
          </div>
        </div>
        <figure className="mk-location-figure">
          <div className={`mk-location-scene${running ? "" : " is-paused"}`} data-location-animation data-running={running}>
            <div className="mk-location-art" role="img" aria-label="A customer approaches your business’s nearby area and a PocketStamp Store nearby notification appears.">
              <svg ref={mapRef} className="mk-location-map" viewBox="0 0 560 460" aria-hidden="true">
                <g className="mk-location-blocks">
                  <rect x="-18" y="30" width="130" height="88" rx="18" />
                  <rect x="136" y="-22" width="128" height="140" rx="18" />
                  <rect x="288" y="30" width="120" height="88" rx="18" />
                  <rect x="432" y="-22" width="150" height="140" rx="18" />
                  <rect x="-18" y="142" width="130" height="120" rx="18" />
                  <rect x="136" y="142" width="128" height="120" rx="18" />
                  <rect x="288" y="142" width="120" height="120" rx="18" />
                  <rect x="432" y="142" width="150" height="120" rx="18" />
                  <rect x="-18" y="286" width="192" height="120" rx="18" />
                  <rect x="198" y="286" width="108" height="120" rx="18" />
                  <rect x="330" y="286" width="110" height="120" rx="18" />
                  <rect x="464" y="286" width="120" height="120" rx="18" />
                  <rect x="46" y="430" width="200" height="88" rx="18" />
                  <rect x="270" y="430" width="210" height="88" rx="18" />
                </g>
                <circle className="mk-location-radius" cx="348" cy="196" r="125" />
                <circle className="mk-location-pulse" cx="348" cy="196" r="125" />
                <path id={routeId} className="mk-location-route" d="M60 418 H166 Q186 418 186 398 V294 Q186 274 206 274 H236 Q256 274 256 254 V244" />
                <g className="mk-location-customer" transform={reducedMotion ? "translate(256 244)" : undefined}>
                  {!reducedMotion && <animateMotion dur="22s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.08;0.48;1" calcMode="linear" rotate="0"><mpath href={`#${routeId}`} /></animateMotion>}
                  <circle r="17" /><rect x="-5" y="-8" width="10" height="16" rx="2.5" /><path d="M-1 4h2" /></g>
              </svg>
              <div className="mk-location-cafe"><span><Store size={25} strokeWidth={1.7} /></span><strong>Your business</strong></div>
              <div className="mk-location-notification" data-nearby-notification><span className="mk-brand-mark">P<span /></span><div><strong>PocketStamp</strong><span>Store nearby</span></div><span className="mk-location-notification-dot" /></div>
            </div>
            <div className="mk-location-scene-footer"><span>Closer to their next visit.</span><button type="button" className="mk-location-motion" aria-label={paused ? "Play nearby illustration" : "Pause nearby illustration"} onClick={() => setPaused(value => !value)}>{paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</button></div>
          </div>
          <figcaption>Illustrative nearby area. Apple and Google control proximity, timing and presentation. Availability depends on device settings, including notifications and location permissions.</figcaption>
        </figure>
      </div>
    </section>
  );
}
