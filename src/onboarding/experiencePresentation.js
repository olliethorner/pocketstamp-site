import {
  parseCssColor,
  chooseReadableTextColor,
  rgbToCss,
  contrastRatio,
} from "./onboardingPreviewTheme.js";
export const joinContent = Object.freeze({
  heading: "Your loyalty card, right in your phone.",
  button: "Create my loyalty card",
  helper:
    "We use your details to create and manage your digital loyalty card for this business.",
  terms: "I agree to the Loyalty Terms and acknowledge the Privacy Notice.",
  marketing:
    "I’d like to receive offers, rewards, and updates from this business by email. I can unsubscribe at any time.",
  footer: "No app required.",
  updates: "Your loyalty card will update automatically when stamps are added.",
});
// Presentation adapter of server.js:cleanJoinRewardText through formatJoinRewardLine.
export function joinReward(draft) {
  const reward = String(draft.rewardText || "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!?]+$/, "");
  const threshold = Number(draft.rewardThreshold);
  if (reward && /\b(collect|stamp|stamps)\b/i.test(reward))
    return /[.!?]$/.test(reward) ? reward : `${reward}.`;
  if (reward && Number.isFinite(threshold) && threshold > 0) {
    let object = reward.charAt(0).toLowerCase() + reward.slice(1);
    if (!/^(a|an|the|your)\s+/i.test(object))
      object = /^\d+(st|nd|rd|th)\s+/i.test(object)
        ? `your ${object}`
        : /^free\s+/i.test(object)
          ? `a ${object}`
          : /^[aeiou]/i.test(object)
            ? `an ${object}`
            : `a ${object}`;
    return `Collect ${threshold} stamps and get ${object}.`;
  }
  return threshold > 0
    ? `Collect ${threshold} stamps and earn rewards.`
    : `Collect stamps and earn rewards from ${draft.cafeName || "your business"}.`;
}
export function surfaceTheme(draft, experience, surface) {
  const background =
    experience[`${surface}BackgroundColor`] ||
    (surface === "join" ? "#ffffff" : "#f7f3eb");
  const readable = (color) => {
    const warm = chooseReadableTextColor(color);
    return contrastRatio(color, warm) >= 4.5
      ? warm
      : contrastRatio(color, [0, 0, 0]) >= 4.5
        ? [0, 0, 0]
        : [255, 255, 255];
  };
  const bg = parseCssColor(background) || [255, 255, 255],
    text = readable(bg);
  const requested =
    experience[`${surface}AccentColor`] ||
    draft.brandingAccentColor ||
    "#2f6df6";
  const requestedRgb = parseCssColor(requested) || [47, 109, 246];
  let accent = requestedRgb;
  for (let step = 1; contrastRatio(bg, accent) < 4.5 && step <= 20; step++)
    accent = requestedRgb.map((value, i) =>
      Math.round(value + ((text[i] - value) * step) / 20),
    );
  return {
    background,
    foreground: rgbToCss(text),
    accent: rgbToCss(accent),
    buttonText: rgbToCss(readable(accent)),
    adjusted: contrastRatio(bg, requestedRgb) < 4.5,
  };
}
