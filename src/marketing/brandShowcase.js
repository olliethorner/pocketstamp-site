// Original fictional café identities. Marketing-only; no customer or merchant data.
// Text/label/stamp colours are the current custom-theme resolver outputs; the
// focused fidelity test checks them without importing onboarding at runtime.
export const BRANDS = Object.freeze([
  { id: "piccolo", name: "Piccolo", reward: "Free coffee", threshold: 9,
    background: "#233c82", foreground: "#ffffff", label: "#ffffff",
    logoBackground: "#fff9ed", logoColor: "#233c82", stampEmpty: "#ffffff", palette: ["#fff9ed", "#233c82"] },
  { id: "luma", name: "Luma Coffee", reward: "Free espresso", threshold: 6,
    background: "#ff876f", foreground: "#14121e", label: "#1f1a14",
    logoBackground: "#252238", logoColor: "#ffad9c", stampEmpty: "#1f1a14", palette: ["#ff876f", "#252238"] },
  { id: "moss", name: "Moss & Mill", reward: "Free pastry", threshold: 8,
    background: "#dbe8cb", foreground: "#1f1a14", label: "#1f1a14",
    logoBackground: "#263e32", logoColor: "#e8eedc", stampEmpty: "#1f1a14", palette: ["#dbe8cb", "#263e32"] },
]);
// Snapshot of actual Make it yours presets. Fidelity tests use the real resolver.
export const BUILDER_THEMES = {
  "dark": {
    "themeMode": "premium_dark",
    "accent": "#2f6df6",
    "background": "rgb(23, 43, 87)",
    "foreground": "rgb(255, 255, 255)",
    "label": "rgb(255, 255, 255)",
    "stampEmpty": "rgb(255, 255, 255)",
    "stampFilled": "rgb(255, 255, 255)",
    "stampDivider": "rgb(93, 107, 137)",
    "logoBackground": "rgb(255, 249, 237)",
    "logoColor": "#233c82",
    "warnings": [
      "Brand colour was darkened for readability"
    ]
  },
  "light": {
    "themeMode": "light_clean",
    "accent": "#2f6df6",
    "background": "rgb(246, 240, 228)",
    "foreground": "rgb(17, 14, 11)",
    "label": "rgb(17, 14, 11)",
    "stampEmpty": "rgb(17, 19, 22)",
    "stampFilled": "rgb(17, 14, 11)",
    "stampDivider": "rgb(143, 141, 135)",
    "logoBackground": "rgb(255, 249, 237)",
    "logoColor": "#233c82",
    "warnings": []
  },
  "bold": {
    "themeMode": "brand_bold",
    "accent": "#2f6df6",
    "background": "rgb(34, 80, 180)",
    "foreground": "rgb(255, 255, 255)",
    "label": "rgb(255, 255, 255)",
    "stampEmpty": "rgb(255, 255, 255)",
    "stampFilled": "rgb(255, 255, 255)",
    "stampDivider": "rgb(100, 133, 203)",
    "logoBackground": "rgb(255, 249, 237)",
    "logoColor": "#233c82",
    "warnings": [
      "Brand colour was darkened for readability",
      "Accent colour was adjusted for contrast"
    ]
  },
  "piccolo": {
    "themeMode": "brand_bold",
    "accent": "#233c82",
    "background": "rgb(35, 60, 130)",
    "foreground": "rgb(255, 255, 255)",
    "label": "rgb(255, 255, 255)",
    "stampEmpty": "rgb(255, 255, 255)",
    "stampFilled": "rgb(255, 255, 255)",
    "stampDivider": "rgb(101, 119, 168)",
    "logoBackground": "rgb(255, 249, 237)",
    "logoColor": "#233c82",
    "warnings": [
      "Accent colour was adjusted for contrast"
    ]
  }
};
export const DURATION = 22000;
export function brandShowcaseFrame(elapsed, reducedMotion = false) {
  const t = reducedMotion ? 18000 : elapsed % DURATION;
  return { index: t < 11000 ? 0 : t < 14000 ? 1 : 2,
    phase: t < 17000 ? "builder" : "gallery",
    step: t < 1200 ? "initial" : t < 3000 ? "logo" : t < 5000 ? "light" : t < 7000 ? "bold" : t < 9000 ? "colour" : t < 11000 ? "complete" : t < 17000 ? "variety" : "gallery",
    style: t < 3000 ? "premium_dark" : t < 5000 ? "light_clean" : t < 11000 ? "brand_bold" : "custom",
    logoAdded: t >= 1200, previewStamps: 0,
    fading: !reducedMotion && t >= 21300 };
}
