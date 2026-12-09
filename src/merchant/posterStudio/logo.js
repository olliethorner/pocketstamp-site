import { analysePixels } from "./palettes.js";
const MAX_BYTES = 2 * 1024 * 1024, MAX_PIXELS = 4_000_000;
const STORAGE_ORIGIN = "https://cvuwiublamyuxrolkojs.supabase.co";
export function trustedLogoUrl(reference, merchantId) {
  const url = new URL(reference);
  const encoded = encodeURIComponent(merchantId);
  const allowed = ["public", "sign"].some(mode => url.pathname.startsWith(`/storage/v1/object/${mode}/merchant-assets/${encoded}/`));
  if (url.origin !== STORAGE_ORIGIN || url.username || url.password || url.hash || !allowed ||
      /%(?:2f|5c|2e)/i.test(url.pathname) || url.pathname.includes("\\")) throw new Error("Unsupported logo reference.");
  const signed = url.pathname.includes("/object/sign/");
  if (url.search && (!signed || [...url.searchParams.keys()].some(k => k !== "token"))) throw new Error("Unsupported logo reference.");
  return url.href;
}
export function rasterSize(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && [...bytes.slice(0,8)].join() === "137,80,78,71,13,10,26,10")
    return { type: "image/png", width: v.getUint32(16), height: v.getUint32(20) };
  if (bytes[0] === 255 && bytes[1] === 216) {
    for (let i = 2; i + 9 < bytes.length;) {
      if (bytes[i++] !== 255) break;
      const marker = bytes[i++]; if (marker === 216 || marker === 1) continue;
      const size = v.getUint16(i); if (size < 2 || i + size > bytes.length) break;
      if ([192,193,194].includes(marker)) return { type: "image/jpeg", height: v.getUint16(i+3), width: v.getUint16(i+5) };
      i += size;
    }
  }
  // Existing approved storage objects are raster PNGs. SVG/unknown formats never reach the DOM.
  throw new Error("This logo format is not supported for printing.");
}
export async function loadLogo(input, { signal, fetcher = fetch } = {}) {
  if (!input.logoReference) return { image: null, notice: "A simple monogram stands in for your logo." };
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 10000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true });
  let url;
  try {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const response = await fetcher(trustedLogoUrl(input.logoReference, input.merchantId), {
      mode: "cors", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal,
    });
    if (!response.ok || Number(response.headers.get("content-length") || 0) > MAX_BYTES || !response.body)
      throw new Error("Logo unavailable.");
    const reader = response.body.getReader(), parts = []; let size = 0;
    try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length;
      if (size > MAX_BYTES) throw new Error("Logo too large."); parts.push(value); }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    const bytes = new Uint8Array(size); let at = 0; for (const part of parts) { bytes.set(part, at); at += part.length; }
    const dimensions = rasterSize(bytes);
    if (!dimensions.width || !dimensions.height || dimensions.width > 4096 || dimensions.height > 4096 || dimensions.width * dimensions.height > MAX_PIXELS)
      throw new Error("Logo dimensions exceed the print limit.");
    url = URL.createObjectURL(new Blob([bytes], { type: dimensions.type }));
    if (controller.signal.aborted) throw new DOMException("Cancelled", "AbortError");
    const img = new Image(); await new Promise((resolve, reject) => {
      const cancel = () => { img.src = ""; reject(new DOMException("Cancelled", "AbortError")); };
      controller.signal.addEventListener("abort", cancel, { once: true });
      img.onload = () => { controller.signal.removeEventListener("abort", cancel); resolve(); };
      img.onerror = () => { controller.signal.removeEventListener("abort", cancel); reject(new Error("Logo could not load.")); };
      img.src = url;
    });
    if (img.naturalWidth !== dimensions.width || img.naturalHeight !== dimensions.height) throw new Error("Unsupported logo orientation.");
    const canvas = document.createElement("canvas"); canvas.width = dimensions.width; canvas.height = dimensions.height;
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
      const sample = document.createElement("canvas"), scale = Math.min(1,128 / Math.max(canvas.width,canvas.height));
      sample.width = Math.max(1,Math.round(canvas.width*scale)); sample.height = Math.max(1,Math.round(canvas.height*scale));
      const started=performance.now(); let analysis;
      try { const c=sample.getContext("2d",{willReadFrequently:true});c.drawImage(canvas,0,0,sample.width,sample.height);
        analysis=analysePixels(c.getImageData(0,0,sample.width,sample.height).data);
      } finally { sample.width=sample.height=1; }
      return { image: { src: canvas.toDataURL("image/png"), width: dimensions.width, height: dimensions.height,
        wide: dimensions.width / dimensions.height > 3, pale:analysis.pale, transparent:analysis.transparent, analysis, analysisMs:performance.now()-started }, notice: null };
    } finally { canvas.width = canvas.height = 1; img.src = ""; }
  } catch {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    return { image: null, notice: "Your logo couldn’t be used for this poster. We’ve used a monogram instead." };
  } finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); if (url) URL.revokeObjectURL(url); }
}
