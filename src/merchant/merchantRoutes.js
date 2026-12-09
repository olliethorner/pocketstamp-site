import { POSTER_STUDIO_ENABLED } from "./posterStudio/feature.js";
export const MERCHANT_MANAGEMENT_ROUTES = Object.freeze({
  ...(POSTER_STUDIO_ENABLED ? { "/merchant/poster-studio": "poster-studio" } : {}),
  "/merchant": "overview",
  "/merchant/": "overview",
  "/merchant/customers": "customers",
  "/merchant/activity": "activity",
  "/merchant/marketing": "marketing",
  "/merchant/get-customers": "get-customers",
  "/merchant/counter": "counter",
  "/merchant/account": "account",
  "/merchant/loyalty-settings": "loyalty-settings",
});

export function resolveMerchantManagementPage(pathname) {
  return MERCHANT_MANAGEMENT_ROUTES[pathname] || null;
}

export function resolveMerchantManagementNavigation(href, origin) {
  try {
    const url = new URL(href, origin);
    if (url.origin !== origin) return null;

    const page = resolveMerchantManagementPage(url.pathname);
    return page ? { href: `${url.pathname}${url.search}${url.hash}`, page } : null;
  } catch {
    return null;
  }
}

export function resolveSafeMerchantReturnTo(value, origin) {
  return resolveMerchantManagementNavigation(value, origin) || {
    href: "/merchant",
    page: "overview",
  };
}

export function isMerchantSetupPath(pathname) {
  return pathname === "/merchant/setup";
}

export function isMerchantForgotPasswordPath(pathname) { return pathname === "/merchant/forgot-password"; }
export function isMerchantResetPasswordPath(pathname) { return pathname === "/merchant/reset-password"; }

export function isMerchantScannerPath(pathname) {
  return pathname === "/merchant/scanner";
}
