import { useEffect, useRef, useState } from "react";
import { FileDown, ImageDown, Check, RotateCcw, LockKeyhole } from "lucide-react";
import { createPosterClient, exportBlob } from "../posterStudio/client.js";
import { loadLogo } from "../posterStudio/logo.js";
import { suggestPalettes } from "../posterStudio/palettes.js";
import { COLOUR_ROLES, defaultCopy, contradiction, isHex } from "../posterStudio/customisation.js";
import "../posterStudio/studio.css";

const templates = [{ id: "bakery", name: "Bakery editorial", detail: "Warm & welcoming" }, { id: "blend", name: "Café editorial", detail: "Quiet & considered" }];
const defaults = (input, palettes) => ({ template: "bakery", palette: palettes[0].id, copy: defaultCopy(input), colors: palettes[0].colors });
export default function MerchantPosterStudio({ input: initialInput }) {
  // The parent keys this component by the complete authorised input revision.
  // Identical dashboard polls preserve the worker; changed data remounts it.
  const [input] = useState(initialInput);
  const [options, setOptions] = useState(() => defaults(input, suggestPalettes(input))), [attempt, setAttempt] = useState(0);
  const [palettes, setPalettes] = useState(() => suggestPalettes(input));
  const [logo, setLogo] = useState(null), [notice, setNotice] = useState(null), [logoReady, setLogoReady] = useState(false);
  const [preview, setPreview] = useState(null), [error, setError] = useState(null), [busy, setBusy] = useState(false), [ready, setReady] = useState(null);
  const client = useRef(null), lifecycle = useRef(null), revision = useRef(0), fileUrl = useRef(null);
  const clearFile = () => { if (fileUrl.current) URL.revokeObjectURL(fileUrl.current); fileUrl.current = null; setReady(null); };
  useEffect(() => {
    const controller = new AbortController(); lifecycle.current = controller;
    let current;
    try { current = createPosterClient(); client.current = current; }
    catch {
      // Synchronise a failed external Worker constructor with the feature's recovery UI.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("This browser can’t prepare posters. Try a current version of Safari or Chrome.");
    }
    return () => { controller.abort(); current?.dispose(); client.current = null;
      if (fileUrl.current) URL.revokeObjectURL(fileUrl.current); fileUrl.current = null; };
  }, [input, attempt]);
  useEffect(() => {
    const controller=new AbortController();
    loadLogo(input,{signal:controller.signal}).then(result=>{
      if(controller.signal.aborted)return;
      const choices=suggestPalettes(input,result.image?.analysis);
      setLogo(result.image);setNotice(result.notice);setPalettes(choices);
      setOptions(old=>({...old,palette:choices[0].id,colors:choices[0].colors}));setLogoReady(true);
    }).catch(()=>{if(!controller.signal.aborted)setError("Your logo could not load. Please try again.");});
    return ()=>controller.abort();
  },[input]);
  useEffect(() => {
    if (!logoReady || !client.current) return;
    let live = true; const current = ++revision.current;
    clearFile(); setPreview(null); setError(null);
    const timer = setTimeout(() => client.current.render(input, options, logo).then(result => {
      if (live && current === revision.current) setPreview(result);
    }).catch(e => { if (live && current === revision.current) setError(e.message); }), 120);
    return () => { live = false; clearTimeout(timer); };
  }, [input, options, logo, logoReady, attempt]);
  function choose(key, value) { revision.current++; clearFile(); setPreview(null); setOptions(old => ({ ...old, [key]: value })); }
  function retry() { revision.current++; clearFile(); setPreview(null); setError(null); setBusy(false); setAttempt(a => a + 1); }
  async function prepare(format) {
    if (!preview || preview.issues?.length || busy || !client.current) return;
    const current = revision.current, signal = lifecycle.current.signal;
    clearFile(); setBusy(true); setError(null);
    try {
      const result = await client.current.export(preview.sceneId, format), blob = await exportBlob(result, signal);
      if (signal.aborted || current !== revision.current) return;
      const url = URL.createObjectURL(blob); fileUrl.current = url;
      const name = input.name.normalize("NFKD").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0,60) || "loyalty";
      setReady({ url, blob, format, name: `${name}-${options.template}-a4.${format}` });
    } catch (e) { if (!signal.aborted && current === revision.current) setError(e.message); }
    finally { if (!signal.aborted && current === revision.current) setBusy(false); }
  }
  async function share() {
    if (!ready) return;
    try { await navigator.share({ files: [new File([ready.blob], ready.name, { type: ready.blob.type })] }); }
    catch (e) { if (e.name !== "AbortError") setError("Sharing is unavailable. Use Save or Open instead."); }
  }
  const shareable = ready && navigator.canShare?.({ files: [new File([ready.blob], ready.name, { type: ready.blob.type })] });
  const customised = JSON.stringify(options.copy) !== JSON.stringify(defaultCopy(input));
  const warning = contradiction(options.copy,input.count);
  function reset(){revision.current++;clearFile();setPreview(null);setError(null);setOptions(defaults(input,palettes));}
  function colour(role,value){revision.current++;clearFile();setPreview(null);setOptions(old=>({...old,palette:"custom",colors:{...old.colors,[role]:value}}));}
  const blocked = busy || !preview || !!error || !!preview?.issues?.length;
  return <div className="poster-studio">
    <div className="studio-intro"><p>Choose a design. Add your touch. Give loyalty a place on your counter.</p><span>A4 portrait</span></div>
    <div className="studio-workspace"><section className="studio-controls" aria-label="Poster design controls">
      <div className="studio-panel"><p className="studio-step">01 / CHOOSE A DESIGN</p><h2>Make it feel like you.</h2>
        <div className="studio-templates">{templates.map(t => <button key={t.id} type="button" disabled={busy} aria-pressed={options.template === t.id} onClick={() => choose("template", t.id)}>
          <span className={`studio-mini ${t.id}`} aria-hidden="true"><i/><b>Collect stamps.</b><em>A little reward.</em><small>▦</small></span>
          <strong>{t.name}{options.template === t.id && <Check size={14} aria-hidden="true"/>}</strong><span>{t.detail}</span>
        </button>)}</div>
        <label htmlFor="studio-main">Main headline</label><textarea id="studio-main" rows={2} value={options.copy.main} disabled={busy} onChange={e=>choose("copy",{...options.copy,main:e.target.value})} aria-describedby="studio-copy-help"/>
        <label htmlFor="studio-reward">Reward headline</label><textarea id="studio-reward" rows={3} value={options.copy.reward} disabled={busy} onChange={e=>choose("copy",{...options.copy,reward:e.target.value})} aria-describedby="studio-copy-help"/>
        <p className="studio-hint" id="studio-copy-help">Up to 100 headline characters and 300 reward characters, if they fit. Use Enter for a new line.</p>
        {customised && <p className="studio-hint">This is poster wording only. Your programme still requires {input.count} {input.count===1?"stamp":"stamps"} for {input.reward}.</p>}
        {warning && <p className="studio-warning" role="status">{warning}</p>}
        <h3 className="studio-colour-heading">Suggested colours</h3>
        <div className="studio-palettes" aria-label="Suggested colour palettes">{palettes.map(p=><button type="button" key={p.id} disabled={busy||!logoReady} aria-pressed={options.palette===p.id} onClick={()=>{revision.current++;clearFile();setPreview(null);setOptions(old=>({...old,palette:p.id,colors:p.colors}));}}><span aria-hidden="true" className="studio-swatches">{['paper','main','reward','accent'].map(k=><i key={k} style={{backgroundColor:p.colors[k]}}/>)}</span>{p.name}</button>)}</div>
        <p className="studio-hint">{palettes[0].source==='logo'?'Inspired by your logo.':palettes[0].source==='brand'?'Inspired by your saved brand colours.':'A considered neutral starting point.'}</p>
        <details className="studio-colours"><summary>Customise colours</summary>{Object.entries(COLOUR_ROLES).map(([role,label])=><div className="studio-colour" key={role}><label htmlFor={`studio-hex-${role}`}>{label}</label><div><input type="color" aria-label={`${label} colour picker`} value={isHex(options.colors[role])?options.colors[role]:'#000000'} disabled={busy} onChange={e=>colour(role,e.target.value)}/><input id={`studio-hex-${role}`} type="text" spellCheck={false} autoComplete="off" maxLength={7} aria-invalid={!isHex(options.colors[role])} value={options.colors[role]} disabled={busy} onChange={e=>colour(role,e.target.value)} /></div></div>)}<p className="studio-hint">Use six-digit HEX colours. The join code stays black on white.</p></details>
        <button type="button" className="studio-text-button studio-reset" disabled={busy||!logoReady} onClick={reset}><RotateCcw size={14} aria-hidden="true"/>Reset design</button>
      </div>
      <div className="studio-panel"><p className="studio-step">02 / YOUR LOYALTY PROGRAMME</p><h2>{input.name}</h2><p className="studio-terms">{input.count} {input.count === 1 ? "stamp" : "stamps"} · {input.reward}</p>
        <p className="studio-hint"><LockKeyhole size={13} aria-hidden="true"/> Programme terms and join destination are read-only. Editing this poster does not change them.</p>
        {notice && <p className="studio-hint" role="note">{notice}</p>}
      </div>
      <div className="studio-panel"><p className="studio-step">03 / DOWNLOAD YOUR POSTER</p><h2>Take it to print.</h2><p className="studio-hint">A4 · Print at actual size / 100%.</p>
        <div className="studio-exports"><button type="button" className="studio-primary" disabled={blocked} onClick={() => prepare("pdf")}><FileDown size={18} aria-hidden="true"/>Prepare PDF<span>Vector artwork</span></button>
          <button type="button" disabled={blocked} onClick={() => prepare("png")}><ImageDown size={18} aria-hidden="true"/>Prepare PNG<span>300 DPI image</span></button></div>
        <p role="status" aria-live="polite" className="studio-status">{busy ? "Preparing your poster…" : error ? "" : ready ? `Your ${ready.format.toUpperCase()} is ready to save.` : preview ? "Your preview is ready." : "Preparing your preview…"}</p>
        {preview?.issues?.length > 0 && <div className="studio-warning" role="status"><p>Increase text contrast before downloading. Your selected colours have not been changed.</p>{preview.issues.map(i=><p key={i.role}>{i.label}: {i.ratio.toFixed(2)}:1 — needs {i.minimum}:1 against the background.</p>)}<p>Choose a suggested palette or adjust the colours above.</p></div>}
        {busy && <button type="button" className="studio-text-button" onClick={retry}>Cancel preparation</button>}
        {error && <div role="alert" className="studio-error"><p>{error}</p><button type="button" onClick={retry}><RotateCcw size={14} aria-hidden="true"/>Try again</button></div>}
        {ready && <div className="studio-ready"><a className="studio-save" href={ready.url} download={ready.name}>Save {ready.format.toUpperCase()}</a><a href={ready.url} target="_blank" rel="noopener">Open file ↗</a>{shareable && <button type="button" onClick={share}>Share file</button>}</div>}
      </div>
    </section><section className="studio-canvas" aria-label="Live poster preview"><div className="studio-preview-caption"><span>LIVE PREVIEW</span><span>210 × 297 mm</span></div>
      {preview ? <div className="studio-artwork" dangerouslySetInnerHTML={{ __html: preview.svg }}/> : <div className="studio-placeholder" aria-busy={!error}>{error ? "Your preview is unavailable." : "Bringing your poster together…"}</div>}
      <p className="studio-canvas-foot">A little loyalty. A lovely first impression.</p>
    </section></div>
  </div>;
}
