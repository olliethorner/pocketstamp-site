export const PUBLIC_LAUNCH_PREVIEW = import.meta.env?.VITE_PUBLIC_LAUNCH_PREVIEW === "true";
// The dedicated assisted staging builder supplies its approved isolated origin.
// Existing production and retained preview builds keep their current behavior.
export const ISOLATED_PREVIEW_BACKEND = import.meta.env?.VITE_ISOLATED_PREVIEW_BACKEND || "https://public-launch-device-api-public-launch-device-test.up.railway.app";

export function previewScannerUrl(value, origin, preview = PUBLIC_LAUNCH_PREVIEW) {
  if (!preview) return value;
  const url = new URL(value);
  if (url.origin !== ISOLATED_PREVIEW_BACKEND || url.pathname !== "/merchant/scanner")
    throw new Error("Unexpected preview scanner destination");
  return new URL(url.pathname + url.search + url.hash, origin).href;
}
