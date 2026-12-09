import { Pause, Play, Check } from "lucide-react";
import "./ProductStoryPrimitives.css";

export function StoryControls({ paused, togglePaused, reducedMotion, label }) {
  if (reducedMotion) return null;
  return <button type="button" className="ps-story-control" onClick={togglePaused} aria-label={`${paused ? "Play" : "Pause"} ${label}`}>
    {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
  </button>;
}
// Deliberately illustrative QR geometry: contains no URL, membership or pass token.
export function StoryQr({ label = "Illustrative QR, not scannable", variant = "membership" }) {
  const cells = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
    if ((x * (variant === "join" ? 11 : 7) + y * 11 + x * y + (variant === "join" ? 3 : 0)) % 5 < 2) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
  }
  return <svg className="ps-story-qr" viewBox="-2 -2 25 25" role="img" aria-label={label}>
    <rect x="-2" y="-2" width="25" height="25" fill="white" />
    <g fill="#14213d">{cells}{[[0, 0], [14, 0], [0, 14]].map(([x,y]) => <g key={`${x}-${y}`}><rect x={x} y={y} width="7" height="7" /><rect x={x+1} y={y+1} width="5" height="5" fill="white" /><rect x={x+2} y={y+2} width="3" height="3" /></g>)}</g>
  </svg>;
}
// Defaults are the established customer-journey fixture. Brand variants change
// only supported logo/colour/reward/threshold fields, never native Wallet layout.
export function StoryWalletCard({ stamps = 0, compact = false, brand, logo, preview = false, rewardLabel = "REWARD" }) {
  const threshold = brand?.threshold ?? 9;
  const style = brand ? {
    "--story-card": brand.background, "--story-foreground": brand.foreground,
    "--story-label": brand.label, "--story-logo-bg": brand.logoBackground,
    "--story-logo-color": brand.logoColor, "--story-stamp-empty": brand.stampEmpty,
    "--story-stamp-columns": threshold, "--story-stamp-filled": brand.stampFilled,
    "--story-stamp-divider": brand.stampDivider,
  } : undefined;
  return <div className={`ps-story-wallet${compact ? " is-compact" : ""}`} data-story-wallet data-stamps={stamps} data-brand={brand?.id} style={style}>
    <div className="ps-story-wallet-head"><span className="ps-story-logo">{logo || "p."}</span><strong>{brand?.name || "Piccolo"}<span>Rewards</span></strong><div className="ps-story-wallet-count"><small>STAMPS</small><b>{stamps}<span> / {threshold}</span></b></div></div>
    <div className="ps-story-stamp-area"><small>LOYALTY REWARDS</small><div className="ps-story-stamps">{Array.from({length:threshold}, (_, i) => <span key={i} className={i < stamps ? "is-filled" : ""}>{i < stamps && <Check size={12} strokeWidth={2.5} />}</span>)}</div></div>
    <div className="ps-story-wallet-details"><div><small>CUSTOMER</small><strong>Alex</strong></div><div><small>{rewardLabel}</small><strong>{brand?.reward || "Free coffee"}</strong></div></div>
    <div className="ps-story-wallet-qr">{preview ? <div className="ps-story-preview-placeholder"><span>P.</span><small>PREVIEW</small></div> : <StoryQr />}</div>
  </div>;
}
