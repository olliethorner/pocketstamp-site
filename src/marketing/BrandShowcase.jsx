import { memo } from "react";
import { Wallet, Upload, Check, Sparkles, MousePointer2 } from "lucide-react";
import { StoryControls, StoryWalletCard } from "./ProductStoryPrimitives.jsx";
import { useStoryClock } from "./useStoryClock.js";
import { BRANDS, BUILDER_THEMES, DURATION, brandShowcaseFrame } from "./brandShowcase.js";
import "./BrandShowcase.css";

// Original fictional artwork. This component has no upload, draft or API client.
function BrandMark({ id }) {
  if (id === "piccolo") return <span className="mk-showcase-logo-art-piccolo">p.</span>;
  if (id === "luma") return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 9h10v20h20v10H9z" fill="currentColor" /><path d="m31 6 2.5 7.5L41 16l-7.5 2.5L31 26l-2.5-7.5L21 16l7.5-2.5z" fill="currentColor" /></svg>;
  return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 39V20m0 12C10 33 9 21 9 15c10 0 15 6 15 17Zm0-7c0-13 8-17 16-17 0 10-4 17-16 17Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
const PREVIEWS = Object.fromEntries(Object.entries(BUILDER_THEMES).map(([key, theme]) => [key, { ...BRANDS[0], ...theme }]));
const STYLES = [["premium_dark", "Premium Dark", "dark"], ["light_clean", "Light & Clean", "light"], ["brand_bold", "Bold Brand", "bold"], ["custom", "Custom", "piccolo"]];
const BrandCard = memo(function BrandCard({ brand, preview = false, logoAdded = true }) {
  return <StoryWalletCard brand={brand} preview={preview} logo={logoAdded ? <span key={brand.id} className="mk-showcase-logo-art"><BrandMark id={brand.id} /></span> : <span className="mk-builder-initial">P</span>} />;
});
function BuilderControls({ frame, brand, theme, reducedMotion }) {
  const style = reducedMotion ? "brand_bold" : frame.style;
  const activeColour = reducedMotion ? "#233c82" : frame.index ? brand.palette[0] : theme.accent;
  const logoAdded = reducedMotion || frame.logoAdded;
  return <div className="mk-brand-builder">
    <div className="mk-builder-heading"><span><Sparkles size={15} /> Make it yours</span><small>YOUR POCKETSTAMP</small></div>
    <div className={`mk-builder-logo${frame.step === "logo" ? " is-spotlight" : ""}`}>
      <span className={`mk-builder-logo-tile${logoAdded ? " has-logo" : ""}`} style={logoAdded ? { background: brand.logoBackground, color: brand.logoColor } : undefined}>{logoAdded ? <BrandMark id={brand.id} /> : <Upload size={22} />}</span>
      <div><strong>Add your logo</strong><small>Wallet card, Join Page & business poster</small><span className={logoAdded ? "is-ready" : ""}>{logoAdded ? <><Check size={12} /> Logo ready</> : "Choose logo"}</span></div>
    </div>
    <div className="mk-builder-styles"><strong>Choose your style</strong><div>{STYLES.map(([id, label, sample]) => <div className={`mk-builder-style${style === id ? " is-selected" : ""}`} key={id}>
      <span className="mk-builder-style-sample" style={{ background: style === id ? brand.background : BUILDER_THEMES[sample].background, color: style === id ? brand.foreground : BUILDER_THEMES[sample].foreground }}>{id === "custom" ? <Sparkles size={16} /> : "Aa"}<i>● ● ○ ○</i></span><span>{label}{style === id && <Check size={12} />}</span>
      {!reducedMotion && style === id && ["light", "bold"].includes(frame.step) && <MousePointer2 key={frame.step} className="mk-builder-cursor" size={19} fill="white" />}
    </div>)}</div></div>
    <div className="mk-builder-colours"><strong>Your signature colour</strong><div className="mk-builder-swatches">{["#2f6df6", "#233c82", "#315444", "#b85e43", "#b46076", "#b89940", ...(frame.index ? [brand.palette[0]] : [])].map(colour => <span key={colour} className={activeColour === colour ? "is-selected" : ""} style={{ "--swatch": colour }}>{activeColour === colour && <Check size={12} />}{!reducedMotion && frame.step === "colour" && activeColour === colour && <MousePointer2 className="mk-builder-cursor" size={18} fill="white" />}</span>)}</div></div>
    <div className="mk-builder-reward"><span>Your reward</span><strong>{brand.reward} <small>after {brand.threshold} stamps</small></strong></div>
  </div>;
}
export default function BrandShowcase() {
  const { ref, elapsed, reducedMotion, paused, togglePaused, running } = useStoryClock(DURATION);
  const frame = brandShowcaseFrame(elapsed, reducedMotion);
  const theme = BUILDER_THEMES[frame.step === "initial" || frame.step === "logo" ? "dark" : frame.step === "light" ? "light" : frame.step === "bold" ? "bold" : "piccolo"];
  const brand = frame.index ? BRANDS[frame.index] : PREVIEWS[frame.step === "initial" || frame.step === "logo" ? "dark" : frame.step === "light" ? "light" : frame.step === "bold" ? "bold" : "piccolo"];
  const builderBrand = reducedMotion ? BRANDS[0] : brand;
  return <figure ref={ref} className={`mk-brand-showcase phase-${frame.phase} step-${frame.step}${frame.fading ? " is-fading" : ""}${reducedMotion ? " is-reduced" : ""}${running ? " is-running" : ""}`} data-brand-showcase data-phase={frame.phase} data-step={frame.step} data-brand={brand.id} data-running={running}>
    <div className="mk-brand-stage" aria-hidden="true" style={{ "--brand-halo": brand.background }}>
      <div className="mk-brand-halo" />
      <BuilderControls frame={frame} brand={builderBrand} theme={theme} reducedMotion={reducedMotion} />
      <div className="mk-brand-main">
        <div className="mk-builder-preview-top"><span>Your business. Their Wallet.</span><strong><i /> Live preview</strong></div>
        <BrandCard brand={brand} preview logoAdded={frame.logoAdded} />
        <div className="mk-builder-preview-states"><span className="is-selected">Empty</span><span>Almost there</span><span>Reward ready</span></div>
        <p className="mk-builder-readability">{frame.index === 0 && theme.warnings.length > 0 ? <><Sparkles size={12} /> Colours gently adjusted for readability.</> : "Your business, in every detail."}</p>
      </div>
      <div className="mk-brand-gallery">{BRANDS.map(item => <div key={item.id} className={`mk-brand-gallery-item gallery-${item.id}`}><BrandCard brand={item} /><span>{item.name}</span></div>)}</div>
    </div>
    <div className="mk-brand-footer"><span className="mk-brand-signoff">One platform. <strong>Built your way.</strong></span><StoryControls paused={paused} togglePaused={togglePaused} reducedMotion={reducedMotion} label="brand showcase" /></div>
    <figcaption><span><Wallet size={14} aria-hidden="true" /> Apple Wallet + Google Wallet</span><small>Illustrative builder · Fictional businesses · Apple Wallet designs shown. Google Wallet uses its own layout.</small></figcaption>
    <p className="ps-story-sr">Build your own PocketStamp before creating an account. Add a logo, choose Premium Dark, Light &amp; Clean, Bold Brand or Custom, and set your signature colour. The live card preview updates as you choose. Empty, Almost there and Reward ready are preview states, not real stamps. Piccolo: cream and navy, free coffee after 9 stamps. Luma Coffee: coral and ink, free espresso after 6. Moss &amp; Mill: sage and forest, free pastry after 8. Your chosen reward comes from the Your reward step.</p>
  </figure>;
}
