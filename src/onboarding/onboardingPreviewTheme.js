// Pure colour maths ported verbatim from services/passTheme.js at backend
// 56877085e4d51fe461ff3c773559a91a13744cc4. No provider calls or persisted resolved fields.
const VALID_THEME_MODES = new Set([
  "premium_dark",
  "light_clean",
  "brand_bold",
  "custom",
]);

const VALID_LOGO_FITS = new Set(["contain", "cover"]);
const CANONICAL_BRANDING_VERSION = 1;

const PREMIUM_DARK_FALLBACK = [20, 61, 59];
const ESPRESSO = [31, 41, 51];
const CREAM = [255, 250, 241];
const WARM_LABEL = [239, 220, 181];
const GOLD = [214, 171, 62];
const DARK_TEXT = [31, 26, 20];
const BLACK = [0, 0, 0];
const WHITE = [255, 255, 255];

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}

function parseCssColor(value) {
  const color = String(value || "").trim();
  const rgbMatch = color.match(
    /^rgb\(\s*(25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(25[0-5]|2[0-4]\d|1?\d?\d)\s*,\s*(25[0-5]|2[0-4]\d|1?\d?\d)\s*\)$/i,
  );
  if (rgbMatch) return rgbMatch.slice(1).map(Number);

  const shortHexMatch = color.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (shortHexMatch) {
    return shortHexMatch.slice(1).map((part) => parseInt(`${part}${part}`, 16));
  }

  const hexMatch = color.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (hexMatch) return hexMatch.slice(1).map((part) => parseInt(part, 16));

  return null;
}

function isValidCssColor(value) {
  return Boolean(parseCssColor(value));
}

function rgbToCss(rgb) {
  return `rgb(${Math.round(clamp(rgb[0]))}, ${Math.round(clamp(rgb[1]))}, ${Math.round(clamp(rgb[2]))})`;
}

function relativeLuminance(rgb) {
  const [red, green, blue] = rgb.map((channel) => {
    const value = clamp(channel) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first, second) {
  const light = Math.max(relativeLuminance(first), relativeLuminance(second));
  const dark = Math.min(relativeLuminance(first), relativeLuminance(second));
  return (light + 0.05) / (dark + 0.05);
}

function mixRgb(first, second, weight) {
  return first.map(
    (channel, index) => channel * (1 - weight) + second[index] * weight,
  );
}

function darken(rgb, amount) {
  return mixRgb(rgb, [0, 0, 0], amount);
}

function lighten(rgb, amount) {
  return mixRgb(rgb, WHITE, amount);
}

function desaturate(rgb, amount) {
  const gray = relativeLuminance(rgb) * 255;
  return mixRgb(rgb, [gray, gray, gray], amount);
}

function colorfulness(rgb) {
  return Math.max(...rgb) - Math.min(...rgb);
}

function chooseReadableTextColor(background) {
  return contrastRatio(background, CREAM) >=
    contrastRatio(background, DARK_TEXT)
    ? CREAM
    : DARK_TEXT;
}

function bestContrastingCandidate(candidates, background, minimumRatio) {
  const ranked = candidates
    .filter(Boolean)
    .map((rgb) => ({ rgb, ratio: contrastRatio(rgb, background) }))
    .sort((first, second) => second.ratio - first.ratio);

  return (
    ranked.find((candidate) => candidate.ratio >= minimumRatio) || ranked[0]
  );
}

function ensureContrast(foreground, background, minimumRatio = 4.5) {
  const base = foreground || chooseReadableTextColor(background);
  const candidates = [
    base,
    lighten(base, 0.22),
    lighten(base, 0.46),
    darken(base, 0.22),
    darken(base, 0.46),
    CREAM,
    WHITE,
    DARK_TEXT,
    ESPRESSO,
  ];
  return bestContrastingCandidate(candidates, background, minimumRatio).rgb;
}

function normalizeThemeMode(value) {
  const mode = String(value || "").trim();
  return VALID_THEME_MODES.has(mode) ? mode : "premium_dark";
}

function normalizeLogoFit(value) {
  const fit = String(value || "").trim();
  return VALID_LOGO_FITS.has(fit) ? fit : "contain";
}

function deriveDarkBrandBackground(brandRgb, warnings) {
  if (!brandRgb) return PREMIUM_DARK_FALLBACK;

  let background = brandRgb;
  if (relativeLuminance(background) > 0.22 || colorfulness(background) > 118) {
    background = darken(desaturate(background, 0.36), 0.5);
    warnings.push("Brand colour was darkened for readability");
  } else {
    background = darken(desaturate(background, 0.18), 0.18);
  }

  if (relativeLuminance(background) > 0.26) {
    background = darken(background, 0.34);
  }

  return background;
}

function firstReadableCandidate(candidates, background, minimumRatio) {
  return (
    candidates.find(
      (candidate) => contrastRatio(candidate, background) >= minimumRatio,
    ) || null
  );
}

function darkenUntilReadable(background, foreground, minimumRatio) {
  for (let percentage = 1; percentage <= 100; percentage += 1) {
    const candidate = darken(background, percentage / 100).map((channel) =>
      Math.round(clamp(channel)),
    );
    if (contrastRatio(foreground, candidate) >= minimumRatio) return candidate;
  }

  return BLACK;
}

function resolveBoldBackgroundAndForeground(brandRgb, warnings) {
  const background = brandRgb || PREMIUM_DARK_FALLBACK;
  const darkForeground = firstReadableCandidate(
    [DARK_TEXT, darken(DARK_TEXT, 0.22), darken(DARK_TEXT, 0.46), BLACK],
    background,
    7,
  );

  if (darkForeground) return { background, foreground: darkForeground };

  const lightForeground = firstReadableCandidate([CREAM, WHITE], background, 7);
  if (lightForeground) return { background, foreground: lightForeground };

  const adjustedBackground = darkenUntilReadable(background, CREAM, 7);
  if (
    adjustedBackground.some((channel, index) => channel !== background[index])
  ) {
    warnings.push("Brand colour was darkened for readability");
  }
  return { background: adjustedBackground, foreground: CREAM };
}

function makeAccent(brandRgb, background, warnings) {
  const preferred = brandRgb || GOLD;
  const accent = ensureContrast(preferred, background, 3);
  if (contrastRatio(preferred, background) < 3) {
    warnings.push("Accent colour was adjusted for contrast");
  }
  return accent;
}

function resolvePassTheme(config = {}) {
  const isCanonical = Boolean(
    config.passThemeResolved ?? config.pass_theme_resolved,
  );
  if (isCanonical) {
    const required = {
      passAccentColor: config.passAccentColor || config.pass_accent_color,
      backgroundColor: config.backgroundColor || config.background_color,
      foregroundColor: config.foregroundColor || config.foreground_color,
      labelColor: config.labelColor || config.label_color,
      stampEmptyColor:
        config.passStampEmptyColor || config.pass_stamp_empty_color,
      stampFilledColor:
        config.passStampFilledColor || config.pass_stamp_filled_color,
      logoTileColor: config.passLogoTileColor || config.pass_logo_tile_color,
    };
    const parsed = Object.fromEntries(
      Object.entries(required).map(([key, value]) => [
        key,
        parseCssColor(value),
      ]),
    );
    if (Object.values(parsed).some((value) => !value)) {
      throw new Error("Canonical branding is incomplete");
    }
    const background = parsed.backgroundColor;
    const divider =
      relativeLuminance(background) > 0.58
        ? mixRgb(parsed.stampEmptyColor, background, 0.55)
        : mixRgb(parsed.stampEmptyColor, background, 0.7);
    return {
      passThemeMode: normalizeThemeMode(
        config.passThemeMode || config.pass_theme_mode,
      ),
      passAccentColor: rgbToCss(parsed.passAccentColor),
      backgroundColor: rgbToCss(background),
      foregroundColor: rgbToCss(parsed.foregroundColor),
      labelColor: rgbToCss(parsed.labelColor),
      stampEmptyColor: rgbToCss(parsed.stampEmptyColor),
      stampFilledColor: rgbToCss(parsed.stampFilledColor),
      stampDividerColor: rgbToCss(divider),
      logoTileEnabled:
        config.passLogoTileEnabled ?? config.pass_logo_tile_enabled ?? true,
      logoTileColor: rgbToCss(parsed.logoTileColor),
      logoFit: normalizeLogoFit(config.passLogoFit || config.pass_logo_fit),
      isLightBackground: relativeLuminance(background) > 0.58,
      themeWarnings: [],
      passThemeResolved: true,
      passThemeResolutionVersion:
        Number(
          config.passThemeResolutionVersion ||
            config.pass_theme_resolution_version,
        ) || CANONICAL_BRANDING_VERSION,
    };
  }
  const warnings = [];
  const mode = normalizeThemeMode(
    config.passThemeMode || config.pass_theme_mode,
  );
  const legacyBrand = parseCssColor(config.labelColor || config.label_color);
  const brandRgb =
    parseCssColor(config.passAccentColor || config.pass_accent_color) ||
    legacyBrand ||
    GOLD;
  const manualBackground = parseCssColor(
    config.backgroundColor || config.background_color,
  );
  const manualForeground = parseCssColor(
    config.foregroundColor || config.foreground_color,
  );
  const manualLabel = parseCssColor(config.labelColor || config.label_color);
  let background;
  let foreground;
  let label;

  if (mode === "light_clean") {
    background = [246, 240, 228];
    foreground = DARK_TEXT;
    label = ensureContrast(brandRgb, background, 3.8);
  } else if (mode === "brand_bold") {
    ({ background, foreground } = resolveBoldBackgroundAndForeground(
      brandRgb,
      warnings,
    ));
    label = ensureContrast(lighten(brandRgb, 0.2), background, 3.8);
  } else if (mode === "custom") {
    background =
      manualBackground || deriveDarkBrandBackground(brandRgb, warnings);
    foreground = manualForeground || chooseReadableTextColor(background);
    label = manualLabel || brandRgb || WARM_LABEL;
  } else {
    background = deriveDarkBrandBackground(brandRgb, warnings);
    foreground = CREAM;
    label = ensureContrast(WARM_LABEL, background, 3.8);
  }

  const safeForeground = ensureContrast(foreground, background, 7);
  if (contrastRatio(foreground, background) < 7) {
    warnings.push("Foreground colour was adjusted for contrast");
  }

  const safeLabel = ensureContrast(label, background, 4.5);
  if (contrastRatio(label, background) < 4.5) {
    warnings.push("Label colour was adjusted for contrast");
  }

  const isLight = relativeLuminance(background) > 0.58;
  const accent = makeAccent(brandRgb, background, warnings);
  const configuredEmpty = parseCssColor(
    config.passStampEmptyColor || config.pass_stamp_empty_color,
  );
  const configuredFilled = parseCssColor(
    config.passStampFilledColor || config.pass_stamp_filled_color,
  );
  const stampEmpty = ensureContrast(
    configuredEmpty ||
      (isLight ? mixRgb(ESPRESSO, accent, 0.35) : lighten(background, 0.58)),
    background,
    2.8,
  );
  const stampFilled = ensureContrast(
    configuredFilled || (isLight ? accent : mixRgb(accent, WARM_LABEL, 0.18)),
    background,
    3.2,
  );
  const divider = isLight
    ? mixRgb(stampEmpty, background, 0.55)
    : mixRgb(stampEmpty, background, 0.7);

  if (configuredEmpty && contrastRatio(configuredEmpty, background) < 2.8) {
    warnings.push("Empty stamp colour was adjusted for contrast");
  }
  if (configuredFilled && contrastRatio(configuredFilled, background) < 3.2) {
    warnings.push("Filled stamp colour was adjusted for contrast");
  }

  return {
    passThemeMode: mode,
    passAccentColor: rgbToCss(accent),
    backgroundColor: rgbToCss(background),
    foregroundColor: rgbToCss(safeForeground),
    labelColor: rgbToCss(safeLabel),
    stampEmptyColor: rgbToCss(stampEmpty),
    stampFilledColor: rgbToCss(stampFilled),
    stampDividerColor: rgbToCss(divider),
    logoTileEnabled:
      config.passLogoTileEnabled ?? config.pass_logo_tile_enabled ?? true,
    logoTileColor: rgbToCss(
      parseCssColor(config.passLogoTileColor || config.pass_logo_tile_color) ||
        (isLight ? WHITE : CREAM),
    ),
    logoFit: normalizeLogoFit(config.passLogoFit || config.pass_logo_fit),
    isLightBackground: isLight,
    themeWarnings: [...new Set(warnings)],
  };
}

function buildCanonicalBrandingConfig(config = {}) {
  const theme = resolvePassTheme({
    ...config,
    passThemeResolved: false,
    pass_theme_resolved: false,
  });
  return Object.freeze({
    ...theme,
    passThemeResolved: true,
    passThemeResolutionVersion: CANONICAL_BRANDING_VERSION,
  });
}

export {
  VALID_THEME_MODES,
  VALID_LOGO_FITS,
  parseCssColor,
  isValidCssColor,
  rgbToCss,
  relativeLuminance,
  contrastRatio,
  chooseReadableTextColor,
  darken,
  lighten,
  desaturate,
  ensureContrast,
  resolvePassTheme,
  buildCanonicalBrandingConfig,
  CANONICAL_BRANDING_VERSION,
};

export function previewInput(draft) {
  const custom = draft.brandingThemeMode === "custom";
  return {
    passThemeMode: draft.brandingThemeMode,
    passAccentColor: draft.brandingAccentColor,
    backgroundColor: custom ? draft.brandingBackgroundColor : null,
    foregroundColor: custom ? draft.brandingForegroundColor : null,
    labelColor: custom ? draft.brandingLabelColor : null,
    passStampEmptyColor: draft.brandingStampEmptyColor,
    passStampFilledColor: draft.brandingStampFilledColor,
    passLogoTileColor: draft.brandingLogoTileColor,
    passLogoTileEnabled: draft.brandingLogoTileEnabled,
    passLogoFit: draft.brandingLogoFit,
  };
}
export function previewTheme(draft) {
  return resolvePassTheme(previewInput(draft));
}
export function stampProgress(threshold, stamps = 0) {
  const total =
    Number.isInteger(threshold) && threshold >= 1 && threshold <= 20
      ? threshold
      : 9;
  const count = Math.max(
    0,
    Math.min(Number.isFinite(stamps) ? Math.floor(stamps) : 0, total),
  );
  return {
    total,
    count,
    ready: count >= total,
    stamps: Array.from({ length: total }, (_, index) => index < count),
  };
}
export function cafeInitials(name) {
  const words = String(name || "")
    .trim()
    .split(/\s+/u)
    .filter(Boolean);
  return words.length
    ? words
        .slice(0, 2)
        .map((word) => [...word][0])
        .join("")
        .toLocaleUpperCase("en-GB")
    : "P";
}

// Actual Apple card-front reward formatting. Full copy remains available in card details.
export function shortRewardText(rewardText) {
  const text = String(rewardText || "")
    .trim()
    .replace(/\s+/g, " ");
  const coffeeFreeMatch = text.match(
    /\b(\d+(?:st|nd|rd|th)\s+coffee\s+free)\b/i,
  );
  if (coffeeFreeMatch) return coffeeFreeMatch[1].toLowerCase();

  const getFreeMatch = text.match(/\b(get\s+[^.!,;]{1,18}\s+free)\b/i);
  if (getFreeMatch) return getFreeMatch[1].replace(/^get\s+/i, "");

  if (text.length <= 24) return text;
  return `${text.slice(0, 23).trim()}…`;
}
