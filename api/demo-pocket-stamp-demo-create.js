const API_BASE_URL = "https://pocketstamp-wallet-backend-production.up.railway.app";
const PUBLIC_SITE_BASE_URL = "https://getpocketstamp.com";

function toAbsoluteBackendUrl(pathOrUrl) {
  return new URL(pathOrUrl, API_BASE_URL).toString();
}

function getLegacyPassSerial(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  const reservedPrefixes = new Set([
    "admin",
    "merchant",
    "join",
    "pass",
    "demo",
    "api",
    "legal",
    "assets",
    "hero-wallet-cards",
    "_next",
  ]);

  if (parts.length === 2 && !reservedPrefixes.has(parts[0])) {
    return parts[1];
  }

  return "";
}

function toPublicCustomerUrl(pathOrUrl) {
  const url = new URL(pathOrUrl, API_BASE_URL);
  const legacyPassSerial = getLegacyPassSerial(url.pathname);

  if (legacyPassSerial) {
    return new URL(`/pass/${legacyPassSerial}${url.search}${url.hash}`, PUBLIC_SITE_BASE_URL).toString();
  }

  if (["/join/", "/pass/"].some((prefix) => url.pathname.startsWith(prefix))) {
    return new URL(`${url.pathname}${url.search}${url.hash}`, PUBLIC_SITE_BASE_URL).toString();
  }

  return url.toString();
}

function extractAddToWalletHref(html) {
  const linkMatch = html.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>\s*Add Demo Card to Apple Wallet\s*<\/a>/i);
  return linkMatch?.[1] || "";
}

function getBackendErrorMessage(text) {
  try {
    const payload = text ? JSON.parse(text) : null;
    return payload?.error || payload?.message || "";
  } catch {
    return text.trim();
  }
}

async function readBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString("utf8");
}

export default async function handler(request, response) {
  if (process.env.POCKETSTAMP_PUBLIC_PREVIEW === "true") {
    return response.status(503).json({ error: "Wallet issuance is unavailable in the PocketStamp preview." });
  }
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const body = await readBody(request);
    const createResponse = await fetch(`${API_BASE_URL}/join/pocket-stamp-demo`, {
      method: "POST",
      headers: {
        "Content-Type": request.headers["content-type"] || "application/x-www-form-urlencoded",
      },
      body,
      redirect: "manual",
    });

    const location = createResponse.headers.get("location");

    if (!createResponse.ok) {
      const responseText = await createResponse.text();
      response.status(createResponse.status).json({
        error: getBackendErrorMessage(responseText) || "Unable to create the demo Wallet card.",
      });
      return;
    }

    if (!location) {
      response.status(502).json({ error: "Demo card was created, but no success URL was returned." });
      return;
    }

    const successUrl = toAbsoluteBackendUrl(location);
    const successResponse = await fetch(successUrl);
    const successHtml = await successResponse.text();
    const passHref = extractAddToWalletHref(successHtml);

    if (!passHref) {
      response.status(502).json({ error: "Demo card was created, but no Wallet pass URL was found." });
      return;
    }

    response.status(200).json({
      successUrl: toPublicCustomerUrl(successUrl),
      passUrl: toPublicCustomerUrl(passHref),
    });
  } catch (error) {
    response.status(500).json({
      error: error.message || "Unable to create the demo Wallet card.",
    });
  }
}
