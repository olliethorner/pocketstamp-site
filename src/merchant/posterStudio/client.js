export function createPosterClient(factory = () => new Worker(new URL("./export.worker.js", import.meta.url), { type: "module" }), timeoutMs = 15000) {
  const worker = factory(), pending = new Map(); let next = 0, closed = false;
  const dispose = (reason = "Poster preparation cancelled.") => {
    if (closed) return; closed = true; worker.terminate();
    for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(new Error(reason)); }
    pending.clear();
  };
  worker.onmessage = ({ data }) => {
    const task = pending.get(data.id); if (!task) return;
    clearTimeout(task.timer); pending.delete(data.id);
    if (data.error) task.reject(new Error(data.error)); else task.resolve(data.result);
  };
  worker.onerror = event => { event.preventDefault?.(); dispose("Poster preparation stopped. Please try again."); };
  worker.onmessageerror = () => dispose("Poster preparation stopped. Please try again.");
  const request = payload => new Promise((resolve, reject) => {
    if (closed) { reject(new Error("Poster preparation stopped. Please try again.")); return; }
    const id = ++next, timer = setTimeout(() => dispose("Preparation took too long. Please try again."), timeoutMs);
    pending.set(id, { resolve, reject, timer });
    try { worker.postMessage({ ...payload, id }); }
    catch { dispose("This browser couldn’t start poster preparation."); }
  });
  return { render: ({ name, reward, count, url, paper, ink }, options, logo) => request({
    type: "render", input: { name, reward, count, url, paper, ink }, options, logo,
  }),
    export: (sceneId, format) => request({ type: "export", sceneId, format }), dispose };
}

export async function exportBlob(result, signal) {
  if (!result.fallback) return new Blob([result.bytes], { type: result.mime });
  // Older browser fallback: shaping/PDF still stay in the worker; only one fixed canvas uses the main thread.
  const { drawPng } = await import("./png.js");
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  const blob = await drawPng(result.fallback, document.createElement("canvas"), src => new Promise((resolve, reject) => {
    const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error("Logo could not render.")); image.src = src;
  }));
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  return blob;
}
