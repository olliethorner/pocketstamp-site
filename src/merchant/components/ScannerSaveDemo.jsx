import { lazy, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Check, EllipsisVertical, Monitor, PlusSquare, ScanLine, Share, Smartphone, Star } from "lucide-react";
import AsyncContent from "../../AsyncContent.jsx";
import { PhonePreview, StepDemo } from "./VisualDemo.jsx";
const ScannerFlowDemo = lazy(() => import("./ScannerFlowDemo.jsx"));
const platforms = [["iphone", "iPhone / iPad"], ["android", "Android"], ["computer", "Computer"]];
function ScannerMini() {
  return <div className="ps-save-scanner-mini"><span>PocketStamp Scanner</span><ScanLine size={40} aria-hidden="true" /><h4>Ready to scan</h4><p>Customer’s Wallet QR</p><small>Configured counter · example</small></div>;
}
function ScannerIcon({ onOpen }) {
  return <button className="ps-save-home-icon" type="button" aria-label="Open saved Scanner in safe practice" onClick={onOpen}><img src="/scanner-icon-192.png" width="64" height="64" alt="" /><strong>PocketStamp<br />Scanner</strong></button>;
}
export default function ScannerSaveDemo() {
  const [platform, setPlatform] = useState("iphone");
  const [practice, setPractice] = useState(false);
  const practiceHeading = useRef(null);
  const returnTarget = useRef(null);
  const computer = platform === "computer", iphone = platform === "iphone";
  function startPractice() {
    setPractice(true);
    requestAnimationFrame(() => practiceHeading.current?.focus({ preventScroll: true }));
  }
  function backToSaving() {
    setPractice(false);
    requestAnimationFrame(() => returnTarget.current?.focus({ preventScroll: true }));
  }
  if (practice) return <div className="ps-save-demo ps-save-practice">
    <h3 ref={practiceHeading} tabIndex={-1}>Saved. Try tomorrow’s scan.</h3>
    <p>Safe practice only. No camera, customer data or real stamps.</p>
    <button type="button" className="ps-save-back" onClick={backToSaving}><ArrowLeft size={17} aria-hidden="true" />Back to saving guide</button>
    <AsyncContent label="Loading safe scanner practice…"><ScannerFlowDemo savedCounter /></AsyncContent>
  </div>;
  const steps = computer ? ["Open", "Bookmark", "Save", "Reopen"] : ["Open", iphone ? "Share" : "Menu", "Add", "Save", "Reopen"];
  return <div className="ps-save-demo">
    <div className="ps-visual-switch" role="group" aria-label="Choose scanner device">
      {platforms.map(([value, label], index) => <button key={value} type="button" ref={index === 0 ? returnTarget : null} aria-pressed={platform === value} onClick={() => setPlatform(value)}>{value === "computer" ? <Monitor size={17} aria-hidden="true" /> : <Smartphone size={17} aria-hidden="true" />}{label}</button>)}
    </div>
    <StepDemo key={platform} title={computer ? "Save a Scanner bookmark" : `Save Scanner in ${iphone ? "Safari" : "Chrome"}`} steps={steps} caption="Interactive illustration · menus and icon names vary by browser. Save the Scanner page after setup, never the temporary setup link.">
      {({ step, advance }) => {
        const final = step === steps.length - 1;
        const contents = <>
          {step === 0 && <><div className="ps-save-address"><span>getpocketstamp.com</span><small>/merchant/scanner</small></div><ScannerMini /><button type="button" className="ps-visual-primary" onClick={advance}>{computer ? <><Star size={20} aria-hidden="true" />Bookmark this page</> : iphone ? <><Share size={20} aria-hidden="true" />Open Safari Share</> : <><EllipsisVertical size={20} aria-hidden="true" />Open Chrome menu</>}</button>{iphone && <p className="ps-save-hint">Share may be inside Safari’s page menu.</p>}</>}
          {step === 1 && <div className="ps-save-browser-menu"><span className="ps-save-eyebrow">{computer ? "Browser bookmark" : iphone ? "Safari · Share" : "Chrome · Menu"}</span><div className="ps-save-page-label"><img src="/scanner-icon-192.png" width="34" height="34" alt="" /><strong>PocketStamp Scanner</strong></div>
            {computer ? <><h4>Bookmark this page</h4><p>Save the configured Scanner page.</p><button type="button" className="ps-visual-primary" onClick={advance}><Bookmark size={20} aria-hidden="true" />Save bookmark</button></> : <><div className="ps-save-menu-muted" aria-hidden="true">{iphone ? "Copy link" : "Bookmarks"}</div><button type="button" onClick={advance}><PlusSquare size={20} aria-hidden="true" />{iphone ? "Add to Home Screen" : "Add to Home screen"}</button>{!iphone && <p>Some Chrome versions call this “Install and create shortcut”.</p>}</>}
          </div>}
          {step === 2 && (computer ? <div className="ps-save-browser-menu"><Check size={32} aria-hidden="true" /><h4>Bookmark saved</h4><div className="ps-save-bookmark-row"><Bookmark size={18} aria-hidden="true" />PocketStamp Scanner</div><button type="button" className="ps-visual-primary" onClick={advance}>See tomorrow’s bookmark</button></div> : <div className="ps-save-browser-menu"><h4>{iphone ? "Add to Home Screen" : "Create shortcut"}</h4><div className="ps-save-page-label"><img src="/scanner-icon-192.png" width="44" height="44" alt="" /><strong>PocketStamp Scanner</strong></div><p>{iphone ? "Use this name so staff recognise the Scanner." : "Choose Create shortcut if offered, then name it PocketStamp Scanner."}</p><button type="button" className="ps-visual-primary" onClick={advance}>Add</button>{!iphone && <small>Only Install offered? Follow Chrome’s install prompts.</small>}</div>)}
          {!computer && step === 3 && <div className="ps-save-home"><span className="ps-save-eyebrow">Home screen</span><div className="ps-save-app-placeholders" aria-hidden="true"><i /><i /><i /></div><img src="/scanner-icon-192.png" width="64" height="64" alt="PocketStamp Scanner icon" /><strong>PocketStamp Scanner</strong><p>Your saved shortcut.</p><button type="button" className="ps-visual-primary" onClick={advance}>Try opening it tomorrow</button></div>}
          {final && <div className="ps-save-home"><span className="ps-save-eyebrow">Tomorrow at the counter</span>{computer ? <button type="button" className="ps-save-bookmark-row" onClick={startPractice}><Bookmark size={21} aria-hidden="true" />PocketStamp Scanner</button> : <ScannerIcon onOpen={startPractice} />}<p>Tap to try a safe example scan.</p>{iphone && <small>If it asks for setup, use your Safari bookmark. See “Having trouble?” below.</small>}</div>}
        </>;
        return computer ? <div className="ps-save-computer"><div className="ps-save-computer-bar"><span aria-hidden="true">● ● ●</span><strong>Browser · example</strong></div><div className="ps-save-computer-body">{contents}</div></div> : <PhonePreview title={step >= 3 ? "Home screen · example" : `${iphone ? "Safari" : "Chrome"} · example`}>{contents}</PhonePreview>;
      }}
    </StepDemo>
    <details className="ps-save-trouble"><summary>Having trouble?</summary><div>
      <p><strong>iPhone / iPad:</strong> A Home Screen icon may open separately from the Safari browser you configured and ask for setup. A bookmark in that same Safari browser is the safer fallback: Share → Add Bookmark. Reopen it there, or ask the owner for a fresh setup QR in the browser you want to use.</p>
      <p><strong>Missing menu option?</strong> In Safari, check Share → Edit Actions. In Chrome, look for Add to Home screen or Install and create shortcut. If neither is offered, save a browser bookmark. Computer app installation is optional.</p>
      <p>Open the saved shortcut once before handing over the counter. It should show “Ready to scan”. If it needs setup, ask the business owner.</p>
    </div></details>
  </div>;
}
