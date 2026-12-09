// This is a frontend presentation switch, not an authorization boundary.
// Supabase signup settings and the backend launch access gate must also be enabled.
export function isPublicSignupEnabled({
  url = import.meta.env?.VITE_SUPABASE_URL,
  origin = globalThis.location?.origin,
  enabled = import.meta.env?.VITE_PUBLIC_SIGNUP_ENABLED,
  stripeMode = import.meta.env?.VITE_STRIPE_MODE,
  preview = import.meta.env?.VITE_PUBLIC_LAUNCH_PREVIEW,
} = {}) {
  return enabled === "true" && stripeMode === "live" && preview !== "true"
    && origin === "https://www.getpocketstamp.com"
    && ["https://cvuwiublamyuxrolkojs.supabase.co", "https://cvuwiublamyuxrolkojs.supabase.co/"].includes(url);
}
