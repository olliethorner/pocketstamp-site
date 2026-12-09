// Frontend availability only. Never included in onboarding state or purchase data.
export const POSTER_STUDIO_ENABLED = import.meta.env?.VITE_POSTER_STUDIO_ENABLED === "true";
export const canUsePosterStudio = (context, enabled = POSTER_STUDIO_ENABLED) => enabled && context?.role === "owner";
