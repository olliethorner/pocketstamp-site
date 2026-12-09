const JOIN_ORIGINS = new Set(["https://www.getpocketstamp.com", "https://getpocketstamp.com"]);
const COLOR = /^#[0-9a-f]{6}$/i;
export function trustedJoinUrl(value) {
  const url = new URL(value);
  if (!JOIN_ORIGINS.has(url.origin) || url.username || url.password || url.search || url.hash ||
      !/^\/join\/[a-zA-Z0-9%_-]{1,160}$/.test(url.pathname) || url.href.length > 220)
    throw new Error("Your join link is unavailable. Please try again from your dashboard.");
  return url.href;
}
export function validateInput(input) {
  if (typeof input?.name !== "string" || !input.name.trim() || input.name.length > 72 ||
      typeof input.reward !== "string" || !input.reward.trim() || input.reward.length > 300 ||
      !Number.isInteger(input.count) || input.count < 1 || input.count > 20)
    throw new Error("Your programme information is not ready for this template.");
  // Deliberately reject invisible controls and bidi overrides in printed terms.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/u.test(input.name + input.reward))
    throw new Error("Your programme contains characters this template cannot display safely.");
  trustedJoinUrl(input.url);
  return input;
}
// The parent already owns this read state. No API client, token or new polling here.
export function projectPosterInput(context, activation) {
  if (activation?.status === "loading") return { status: "loading" };
  try {
    const a = activation?.data, p = a?.walletPreview;
    if (activation?.status !== "ready" || context?.role !== "owner" || !context.merchantId ||
        a?.merchantId !== context.merchantId || !a.activeOwner || !p ||
        (context.locationId && a.locationId && context.locationId !== a.locationId))
      throw new Error("We couldn’t load your current programme. Use the dashboard refresh to try again.");
    const input = validateInput({
      scope: `${context.merchantId}:${context.locationId || a.locationId || "primary"}`,
      merchantId: context.merchantId,
      name: p.cafeName, reward: p.reward, count: p.threshold,
      url: trustedJoinUrl(a.joinUrl), logoReference: typeof p.logoUrl === "string" ? p.logoUrl : null,
      paper: COLOR.test(p.backgroundColor || "") ? p.backgroundColor : null,
      ink: COLOR.test(p.foregroundColor || "") ? p.foregroundColor : null,
    });
    // Covers every render input. Used as a React key so old exports cannot survive a refresh/account switch.
    const revision = JSON.stringify(input);
    return { status: "ready", input: Object.freeze(input), revision };
  } catch (error) { return { status: "unavailable", message: error.message }; }
}
