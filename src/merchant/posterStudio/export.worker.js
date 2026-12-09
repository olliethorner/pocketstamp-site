import { loadFonts, sceneFor, svgFor } from "./layout.js";
import { drawPng } from "./png.js";

let scene = null, sceneId = null, generation = 0;
self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    if (type === "render") {
      const current = ++generation;
      await loadFonts();
      if (current !== generation) {
        self.postMessage({ id, error: "Preview superseded by your latest choice." }); return;
      }
      const start = performance.now();
      scene = sceneFor(data.input, data.options.template, data.options.palette, data.options.headline, data.logo, data.options.colors ? data.options : null);
      sceneId = id;
      self.postMessage({ id, result: { sceneId, svg: svgFor(scene), renderMs: performance.now() - start,
        qr: scene.qr, colors: scene.colors, issues: scene.issues, text: scene.text.map(({ text, size, lines, box }) => ({ text, size, lines, box })) } });
    } else if (type === "export") {
      if (!scene || data.sceneId !== sceneId) throw new Error("Your preview changed. Please prepare the file again.");
      if (scene.issues.length) throw new Error("Increase text contrast before downloading. Your selected colours have not been changed.");
      const snapshot = scene, start = performance.now();
      let blob;
      if (data.format === "pdf") blob = await (await import("./pdf.js")).pdfFor(snapshot);
      else if (data.format === "png") {
        if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") {
          self.postMessage({ id, result: { fallback: snapshot } }); return;
        }
        blob = await drawPng(snapshot, new OffscreenCanvas(1, 1), async src => {
          const bytes = Uint8Array.from(atob(src.split(",")[1]), c => c.charCodeAt(0));
          return createImageBitmap(new Blob([bytes], { type: "image/png" }));
        });
      } else throw new Error("Unsupported download format.");
      if (blob.size > 10 * 1024 * 1024) throw new Error("The file exceeds the download limit.");
      const bytes = await blob.arrayBuffer();
      self.postMessage({ id, result: { bytes, mime: blob.type, exportMs: performance.now() - start } }, [bytes]);
    }
  } catch (error) {
    self.postMessage({ id, error: error.message || "Your poster could not be prepared." });
  }
};
