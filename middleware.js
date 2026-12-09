import { next } from "@vercel/functions";
import { attachIdentity } from "./frontendIdentity.js";

const PUBLIC_ORIGIN = "https://www.getpocketstamp.com";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;

export const config = {
  matcher: [
    "/join/:merchantSlug((?!pocket-stamp-demo$)[^/]+)",
    "/join/:merchantSlug((?!pocket-stamp-demo$)[^/]+)/success",
    "/join/:merchantSlug((?!pocket-stamp-demo$)[^/]+)/google-save-link",
    "/join/:merchantSlug((?!pocket-stamp-demo$)[^/]+)/verify",
  ],
};

function singleIpAddress(value) {
  if (typeof value !== "string" || value.length > 45) return null;
  if (/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(value)) {
    return value.split(".").every(part => Number(part) <= 255) ? value : null;
  }
  if (!value.includes(":") || !/^[a-fA-F0-9:.]+$/.test(value)) return null;
  try {
    // The URL parser validates IPv6 without a Node-only dependency in Edge middleware.
    const hostname = new URL(`http://[${value}]/`).hostname;
    return hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : null;
  } catch {
    return null;
  }
}

export default async function middleware(request) {
  const token = process.env.POCKETSTAMP_VERCEL_PROXY_TOKEN;
  const headers = new Headers(request.headers);
  headers.delete("x-pocketstamp-client-ip");
  headers.delete("x-pocketstamp-frontend-proof");
  headers.delete("x-pocketstamp-frontend-authorization");
  if (new URL(request.url).pathname === "/join/__pocketstamp_proxy_proof_v1") {
    await attachIdentity(request, headers, process.env, PUBLIC_ORIGIN, token);
  }
  if (new URL(request.url).origin !== PUBLIC_ORIGIN || !TOKEN_PATTERN.test(token || "")) {
    return next({ request: { headers } });
  }

  headers.set("x-pocketstamp-public-origin", PUBLIC_ORIGIN);
  headers.set("x-pocketstamp-proxy-token", token);
  // Vercel overwrites this platform header; never trust a client-supplied PocketStamp IP.
  // https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for
  const clientIp = singleIpAddress(request.headers.get("x-vercel-forwarded-for"));
  if (clientIp) headers.set("x-pocketstamp-client-ip", clientIp);
  return next({ request: { headers } });
}
