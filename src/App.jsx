import launchPrivacy from "./legal/launchPrivacy.json";
import { Brand, Navigation, Footer } from "./marketing/MarketingLayout.jsx";
import BrandedState from "./BrandedState.jsx";
import PricingPage from "./marketing/PricingPage.jsx";
import { lazy, Suspense, Component, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import AsyncContent from "./AsyncContent.jsx";
const MarketingHomepage = lazy(() => import("./marketing/MarketingHomepage.jsx"));
const AssistedOwner = lazy(() => import("./assisted/AssistedOwner.jsx"));
const AdminPortal = lazy(() => import("./AdminPortal.jsx"));
const AdminSetPasswordPage = lazy(() => import("./AdminPortal.jsx").then(module => ({ default: module.AdminSetPasswordPage })));
import MerchantPortalShell from "./merchant/MerchantPortal.jsx";
import MerchantSetup from "./merchant/MerchantSetup.jsx";
import { createCounterPairingEntry, counterSetupMessage, installCounterHandoffListener, verifyCounterCookie, counterSetupCompletion, dismissCounterSetupCompletion } from "./merchant/counterPairingBrowser.js";
const ScannerReopenHelp = lazy(() => import("./merchant/ScannerReopenHelp.jsx"));
import MerchantForgotPassword from "./merchant/MerchantForgotPassword.jsx";
import MerchantResetPassword from "./merchant/MerchantResetPassword.jsx";
const MerchantDashboard = lazy(() => import("./merchant/MerchantDashboard.jsx"));
const MerchantDashboardDemo = lazy(() => import("./merchant/MerchantDashboardDemo.jsx"));
import {
  isMerchantScannerPath,
  isMerchantSetupPath,
  isMerchantForgotPasswordPath,
  isMerchantResetPasswordPath,
  resolveMerchantManagementPage,
} from "./merchant/merchantRoutes.js";
import { SUPPORT_EMAIL } from "./contactEmails.js";
import "./App.css";
import "./brand-surfaces.css";
import "./merchant/scannerWorkspace.css";
import ScannerHelpDialog from "./merchant/ScannerHelpDialog.jsx";
import ScannerDialog from "./merchant/ScannerDialog.jsx";
import { getScannerTimeContext, formatScannerTimestamp } from "./scannerPresentation.js";
import {
  createOptimisticScannerActivity,
  getQuickExtraStampTarget,
  getScannerActivitySummary,
  normalizeScannerActivities,
  prependScannerActivity,
} from "./scannerActivity";
import {
  createScannerMutationActionController,
} from "./merchant/requestIds.js";
import {
  buildScannerAdjustmentRequest,
  buildScannerLookupRequest,
  buildScannerRedemptionRequest,
  buildScannerScanRequest,
  buildScannerUndoRequest,
  getScannerLookupIdentifier,
} from "./merchant/scannerRequests.js";
import {
  applyManualPaste,
  getSuccessfulCustomerPass,
  normalizeManualScanValue,
  sanitizeScannerMessage,
} from "./merchant/scannerManualEntry.js";

const OnboardingApp = lazy(() => import("./onboarding/OnboardingApp.jsx"));

const TOKEN_STORAGE_KEY = "pocketstampMerchantAccessToken";
const MERCHANT_DATA_CHANGED_EVENT = "pocketstamp:merchant-data-changed";
const MERCHANT_DATA_CHANGED_STORAGE_KEY = "pocketstampMerchantDataChangedAt";

const demoJoinUrl = "/join/pocket-stamp-demo";
const demoSuccessUrl = "/join/pocket-stamp-demo/success";
const demoCreateCardUrl = "/demo/pocket-stamp-demo/create";
const contactUrl = "/contact";
const privacyPolicyUrl = "/legal/privacy";
const loyaltyTermsUrl = "/legal/terms";
const demoPassStorageKey = "pocketstampDemoPassUrl";
const demoMerchantName = "PocketStamp Demo";
const consentVersions = {
  privacyNoticeVersion: launchPrivacy.version,
  loyaltyTermsVersion: "loyalty_terms_v1_2026_07",
  marketingConsentTextVersion: "marketing_consent_v1_2026_07",
};

function getLoyaltyTermsSections(cafeName = "this business") {
  return [
    {
      body: `These Loyalty Terms apply when you create and use a digital loyalty card for ${cafeName} through PocketStamp.`,
    },
    {
      title: "1. How the loyalty card works",
      body: `Your loyalty card lets you collect stamps or rewards when you make eligible purchases at ${cafeName}. The reward shown on the join page or Wallet card explains the current reward offer.`,
    },
    {
      title: "2. Earning stamps",
      body: `Stamps are added by ${cafeName} staff or approved scanning tools. Stamps may only be added for genuine eligible purchases. ${cafeName} may refuse, remove, or correct stamps if there has been a mistake, misuse, suspected fraud, or abuse of the loyalty programme.`,
    },
    {
      title: "3. Redeeming rewards",
      body: `When you have collected enough stamps for a reward, ${cafeName} may mark the reward as redeemed. Rewards have no cash value, cannot be exchanged for cash, and are not transferable unless ${cafeName} agrees.`,
    },
    {
      title: "4. Changes to the programme",
      body: `${cafeName} may change, pause, or end its loyalty programme, reward offer, or eligibility rules at any time. Where reasonable, existing customers will be given notice through the business, email, Apple Wallet updates, or other available channels.`,
    },
    {
      title: "5. Your Wallet card",
      body: "Your loyalty card is provided through Apple Wallet. You are responsible for keeping access to your device and Wallet secure. Apple is not responsible for this loyalty programme, stamps, rewards, or customer support.",
    },
    {
      title: "6. Contact",
      body: `Questions about stamps, rewards, or the loyalty programme should be directed to ${cafeName}. Questions about the PocketStamp technology can be sent to ${SUPPORT_EMAIL}.`,
    },
  ];
}

function getPrivacyNoticeSections(cafeName = "this business") {
  return launchPrivacy.sections.map((section) => ({ ...section, body: section.body.replaceAll("{{cafe}}", cafeName) }));
}

const SCANNER_API_BASE_URL = "";

async function scannerRequestJson(path, options = {}) {
  const response = await fetch(`${SCANNER_API_BASE_URL}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(payload?.message || "Could not connect to this scanner device.");
    error.status = response.status;
    error.payload = payload;
    throw error;
  }
  return payload;
}

function exchangeScannerLaunch(launchCredential) {
  return scannerRequestJson("/api/merchant/scanner/launch-sessions/exchange", {
    method: "POST",
    body: JSON.stringify({ launchCredential }),
  });
}

async function fetchScannerDevice(deviceToken) {
  const tokenQuery = deviceToken ? `?deviceToken=${encodeURIComponent(deviceToken)}` : "";
  const requestUrl = `${SCANNER_API_BASE_URL}/api/merchant/scanner/device${tokenQuery}`;
  const response = await fetch(requestUrl, {
    method: "GET",
    credentials: "include",
  });

  const text = await response.text();
  let payload;

  try {
    payload = text ? JSON.parse(text) : null;
  } catch (parseError) {
    parseError.status = response.status;
    parseError.responseText = text;
    parseError.requestUrl = requestUrl;
    throw parseError;
  }

  if (!response.ok) {
    const message =
      payload?.error ||
      payload?.message ||
      "Could not connect to this scanner device.";
    const error = new Error(message);
    error.status = response.status;
    error.payload = payload;
    error.responseText = text;
    error.requestUrl = requestUrl;
    throw error;
  }

  return payload;
}

function fetchScannerActivity(deviceToken) {
  const tokenQuery = deviceToken ? `?deviceToken=${encodeURIComponent(deviceToken)}` : "";
  return scannerRequestJson(`/api/merchant/scanner/activity${tokenQuery}`);
}

function submitScannerScan({ deviceToken, scanValue, requestId, birthdayPurchase }) {
  return scannerRequestJson("/api/merchant/scanner/scan", {
    method: "POST",
    body: JSON.stringify(buildScannerScanRequest({ deviceToken, scanValue, requestId, birthdayPurchase })),
  });
}

function lookupScannerPass({ deviceToken, scanValue, scanResult }) {
  return scannerRequestJson("/api/merchant/scanner/lookup-pass", {
    method: "POST",
    body: JSON.stringify(buildScannerLookupRequest({
      deviceToken,
      scanValue,
      pass: buildScannerPassBody(scanResult),
    })),
  });
}

function adjustScannerStamps({ deviceToken, scanResult, stamps, note, requestId }) {
  return scannerRequestJson("/api/merchant/scanner/adjust-stamps", {
    method: "POST",
    body: JSON.stringify(buildScannerAdjustmentRequest({
      deviceToken,
      stamps,
      note,
      requestId,
      pass: buildScannerPassBody(scanResult),
    })),
  });
}

function redeemScannerReward({ deviceToken, scanResult, requestId }) {
  return scannerRequestJson("/api/merchant/scanner/redeem", {
    method: "POST",
    body: JSON.stringify(buildScannerRedemptionRequest({
      action: buildScannerActionBody(deviceToken, scanResult),
      rewardType: scanResult?.rewardType,
      birthdayRewardYear: scanResult?.birthdayRewardYear,
      requestId,
    })),
  });
}

function undoScannerStamp({ deviceToken, scanResult }) {
  return scannerRequestJson("/api/merchant/scanner/undo", {
    method: "POST",
    body: JSON.stringify(buildScannerUndoRequest({
      action: buildScannerActionBody(deviceToken, scanResult),
    })),
  });
}

function notifyMerchantDataChanged(detail = {}) {
  if (typeof window === "undefined") return;
  const payload = {
    changedAt: Date.now(),
    ...detail,
  };

  window.dispatchEvent(new CustomEvent(MERCHANT_DATA_CHANGED_EVENT, { detail: payload }));

  try {
    window.localStorage.setItem(MERCHANT_DATA_CHANGED_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Same-tab custom events still cover the common case when storage is unavailable.
  }
}

function toTitle(value) {
  if (!value) return "Activity";
  return String(value)
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function pickFirst(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== "");
}

function buildScannerPassBody(scanResult = {}) {
  const scan = scanResult || {};
  const customerId = pickFirst(
    scan.customerId,
    scan.customer_id,
    scan.passCustomerId,
    scan.customer?.id,
    scan.id,
    scan.result?.customerId,
    scan.result?.customer_id,
    scan.result?.customer?.id,
    scan.data?.customerId,
    scan.data?.customer_id,
    scan.data?.customer?.id,
  );
  const passId = pickFirst(
    scan.passId,
    scan.walletPassId,
    scan.pass?.id,
    scan.result?.passId,
    scan.result?.pass?.id,
    scan.data?.passId,
    scan.data?.pass?.id,
  );
  const serialNumber = pickFirst(
    scan.passSerial,
    scan.pass_serial,
    scan.serialNumber,
    scan.serial_number,
    scan.passSerialNumber,
    scan.pass?.serial_number,
    scan.pass?.serialNumber,
    scan.result?.passSerial,
    scan.result?.pass_serial,
    scan.result?.serialNumber,
    scan.result?.serial_number,
    scan.result?.pass?.serial_number,
    scan.result?.pass?.serialNumber,
    scan.data?.passSerial,
    scan.data?.pass_serial,
    scan.data?.serialNumber,
    scan.data?.serial_number,
    scan.data?.pass?.serial_number,
    scan.data?.pass?.serialNumber,
  );

  return {
    ...(customerId ? { customerId } : {}),
    ...(passId ? { passId } : {}),
    ...(serialNumber ? { serialNumber, passSerial: serialNumber, passSerialNumber: serialNumber } : {}),
  };
}

function buildScannerActionBody(deviceToken, scanResult = {}) {
  const scan = scanResult || {};
  const eventId = pickFirst(
    scan.eventId,
    scan.scanEventId,
    scan.stampEventId,
    scan.activityId,
    scan.result?.eventId,
    scan.event?.id,
  );
  const customerId = pickFirst(
    scan.customerId,
    scan.passCustomerId,
    scan.customer?.id,
    scan.result?.customerId,
  );

  return {
    deviceToken,
    ...(eventId ? { eventId, scanEventId: eventId } : {}),
    ...(customerId ? { customerId } : {}),
  };
}

function DemoWalletPreview() {
  return (
    <div className="ps-demo-pass">
      <div className="ps-demo-pass-top">
        <div>
          <p className="ps-demo-pass-brand">PocketStamp</p>
          <p className="ps-demo-pass-subtitle">Apple Wallet loyalty card</p>
        </div>
        <span>Demo</span>
      </div>

      <div className="ps-demo-pass-stamps">
        <p>Stamps</p>
        <strong>0/10</strong>
      </div>

      <div className="ps-demo-stamp-grid" aria-label="Ten empty demo stamp circles">
        {Array.from({ length: 10 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>

      <div className="ps-demo-pass-bottom">
        <div>
          <p>Reward</p>
          <strong>10th coffee free</strong>
        </div>
        <div className="ps-demo-marker" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, index) => (
            <span key={index} className={index % 3 === 0 ? "is-dark" : ""} />
          ))}
        </div>
      </div>
    </div>
  );
}

function DemoJoinPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [legalModal, setLegalModal] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const isFormValid = Boolean(fullName.trim() && emailIsValid && termsAccepted);

  function openLegalModal(event, type) {
    event.preventDefault();
    event.stopPropagation();
    setLegalModal(type);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!fullName.trim()) {
      setError("Please enter your name to create your loyalty card.");
      return;
    }

    if (!emailIsValid) {
      setError("Please enter a valid email address to create your loyalty card.");
      return;
    }

    if (!termsAccepted) {
      setError("Please agree to the Loyalty Terms and acknowledge the Privacy Notice to create your loyalty card.");
      return;
    }

    setIsSubmitting(true);

    const params = new URLSearchParams();

    if (fullName.trim()) params.set("name", fullName.trim());
    if (email.trim()) params.set("email", email.trim());
    params.set("birthdayMonth", "");
    params.set("birthdayDay", "");
    params.set("termsAccepted", termsAccepted ? "true" : "false");
    params.set("marketingOptIn", marketingOptIn ? "true" : "false");
    params.set("privacyNoticeVersion", consentVersions.privacyNoticeVersion);
    params.set("loyaltyTermsVersion", consentVersions.loyaltyTermsVersion);
    params.set("marketingConsentTextVersion", consentVersions.marketingConsentTextVersion);

    try {
      const response = await fetch(demoCreateCardUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });

      const payload = await response.json();
      const passUrl = payload?.passUrl || "";

      if (!response.ok || !passUrl) {
        throw new Error(
          payload?.error ||
            "Demo card was created, but no Wallet pass URL was returned.",
        );
      }

      sessionStorage.setItem(demoPassStorageKey, passUrl);

      const successParams = new URLSearchParams({
        passUrl,
      });

      if (payload?.successUrl) successParams.set("successUrl", payload.successUrl);

      if (fullName.trim()) successParams.set("name", fullName.trim());

      window.location.href = `${demoSuccessUrl}?${successParams.toString()}`;
    } catch (submitError) {
      setError(
        submitError.message ||
          "Unable to create the demo Wallet card right now. Please try again.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <main className="ps-brand-surface ps-demo-flow ps-flow min-h-screen px-5 py-8 text-[var(--ps-espresso)] sm:px-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="ps-flow-card">
          <Brand />

          <div className="mt-10">
            <p className="ps-eyebrow">Demo Wallet card</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight text-[var(--ps-espresso)] sm:text-5xl">
              Try a PocketStamp demo card
            </h1>
            <p className="mt-5 text-lg leading-8 text-[var(--ps-muted)]">
              Create a sample loyalty card and add it to Apple Wallet on your
              iPhone.
            </p>
            <p className="mt-3 leading-7 text-[var(--ps-muted)]">
              PocketStamp helps businesses replace paper stamp cards with a branded
              Apple Wallet loyalty card, customer list, and automatic reminders.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <label className="block">
              <span className="text-sm font-semibold text-[var(--ps-espresso)]">
                Full name
              </span>
              <input
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                required
                className="ps-input mt-2"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-[var(--ps-espresso)]">
                Email address
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
                className="ps-input mt-2"
              />
            </label>

            <div className="ps-consent-section">
              <p className="ps-consent-helper">
                We use your details to create and manage your Apple Wallet loyalty card for this business.
              </p>

              <label className="ps-consent-option">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(event) => setTermsAccepted(event.target.checked)}
                  required
                />
                <span>
                  I agree to the{" "}
                  <button
                    type="button"
                    className="ps-inline-link"
                    onClick={(event) => openLegalModal(event, "terms")}
                  >
                    Loyalty Terms
                  </button>{" "}
                  and acknowledge the{" "}
                  <button
                    type="button"
                    className="ps-inline-link"
                    onClick={(event) => openLegalModal(event, "privacy")}
                  >
                    Privacy Notice
                  </button>
                  .
                </span>
              </label>

              <label className="ps-consent-option">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(event) => setMarketingOptIn(event.target.checked)}
                />
                <span>
                  I’d like to receive offers, rewards, and updates from this business by email and Apple Wallet notifications. I can unsubscribe at any time.
                </span>
              </label>
            </div>

            {error ? (
              <div className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700 ring-1 ring-red-100">
                {error}
              </div>
            ) : null}

            <button type="submit" disabled={isSubmitting || !isFormValid} className="ps-button-primary w-full">
              {isSubmitting ? "Creating demo card..." : "Create Demo Wallet Card"}
            </button>
          </form>

          <p className="mt-5 text-sm leading-6 text-[var(--ps-muted)]">
            Best opened on iPhone. After signup, your demo card will open in
            Apple Wallet. This is a sample PocketStamp card. No purchase
            required.
          </p>
        </section>

        <section className="relative">
          <div className="ps-flow-glow" aria-hidden="true" />
          <DemoWalletPreview />
        </section>
      </div>

      <LegalNoticeModal
        cafeName={demoMerchantName}
        type={legalModal}
        onClose={() => setLegalModal("")}
      />
    </main>
  );
}

function LegalNoticeModal({ cafeName = "this business", type, onClose }) {
  useEffect(() => {
    if (!type) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, type]);

  if (!type) return null;

  const isTerms = type === "terms";
  const title = isTerms ? "Loyalty Terms" : "Privacy Notice";
  const titleId = isTerms ? "loyaltyTermsTitle" : "privacyNoticeTitle";
  const sections = isTerms
    ? getLoyaltyTermsSections(cafeName)
    : getPrivacyNoticeSections(cafeName);

  return (
    <div className="ps-legal-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="ps-legal-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="ps-legal-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            <p className="ps-legal-version">
              Version: {consentVersions.privacyNoticeVersion} and{" "}
              {consentVersions.loyaltyTermsVersion}
            </p>
          </div>
          <button
            type="button"
            className="ps-legal-close"
            onClick={onClose}
            aria-label="Close legal text"
          >
            ×
          </button>
        </div>
        <div className="ps-legal-body">
          {sections.map((section) => (
            <section key={section.title || section.body}>
              {section.title ? <h3>{section.title}</h3> : null}
              <p>{section.body}</p>
              {section.items ? (
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
        <div className="ps-legal-footer">
          <p>Please read these terms before creating your loyalty card.</p>
          <button type="button" className="ps-legal-done" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function DemoSuccessPage() {
  const params = new URLSearchParams(window.location.search);
  const customerName = params.get("name")?.trim();
  const passUrl = params.get("passUrl") || sessionStorage.getItem(demoPassStorageKey) || "";
  const hasPassUrl = Boolean(passUrl);

  return (
    <main className="ps-brand-surface ps-demo-flow ps-flow min-h-screen px-5 py-8 text-[var(--ps-espresso)] sm:px-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
        <section className="ps-flow-card">
          <Brand />

          <div className="mt-10">
            <p className="ps-eyebrow">Demo card ready</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight text-[var(--ps-espresso)] sm:text-5xl">
              {hasPassUrl
                ? "Your PocketStamp demo card is ready."
                : "Create your PocketStamp demo card."}
            </h1>
            <p className="mt-5 text-lg leading-8 text-[var(--ps-muted)]">
              {hasPassUrl
                ? `${customerName ? `${customerName}, use the button below` : "Use the button below"} to open Apple Wallet and add your card.`
                : "This success page needs a fresh demo Wallet card link. Head back to create a sample card first."}
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {hasPassUrl ? (
              <a
                href={passUrl}
                className="ps-button-primary"
              >
                Add Demo Card to Apple Wallet
              </a>
            ) : null}
            <a href={demoJoinUrl} className="ps-button-secondary">
              {hasPassUrl ? "Edit details" : "Create a demo card"}
            </a>
          </div>

          <p className="mt-5 text-sm leading-6 text-[var(--ps-muted)]">
            {hasPassUrl
              ? "Safari may briefly open the pass file before Apple Wallet appears. After adding the card, you can return to this page."
              : "This is a sample PocketStamp card. It updates like a real business loyalty card."}
          </p>
        </section>

        <section className="relative">
          <div className="ps-flow-glow" aria-hidden="true" />
          <DemoWalletPreview />
        </section>
      </div>
    </main>
  );
}

function usePageMetadata({ title, description, canonicalUrl }) {
  useLayoutEffect(() => {
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonicalUrl);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", title);
    document.querySelector('meta[name="twitter:description"]')?.setAttribute("content", description);
  }, [canonicalUrl, description, title]);
}

function PublicLegalPage({ type }) {
  const isTerms = type === "terms";
  const title = isTerms ? "Loyalty Terms" : "Privacy Policy";
  const description = isTerms
    ? "Read the PocketStamp loyalty card terms."
    : "Read the PocketStamp privacy policy for digital loyalty cards.";
  const canonicalPath = isTerms ? loyaltyTermsUrl : privacyPolicyUrl;
  const sections = isTerms
    ? getLoyaltyTermsSections("your business")
    : getPrivacyNoticeSections("your business");

  usePageMetadata({
    title: `${title} | PocketStamp`,
    description,
    canonicalUrl: `https://www.getpocketstamp.com${canonicalPath}`,
  });

  return (
    <div className="mk-site ps-public-page">
      <Navigation currentPage="support" />

      <main id="main-content" className="mk-container ps-public-content ps-public-legal">
        <p className="ps-eyebrow">Legal</p>
        <h1 className="ps-display">{title}</h1>
        <p className="ps-public-legal-version">
          Version: {isTerms ? consentVersions.loyaltyTermsVersion : consentVersions.privacyNoticeVersion}
        </p>
        <div className="ps-public-legal-sections">
          {sections.map((section) => (
            <section key={section.title || section.body}>
              {section.title ? <h2 className="ps-display">{section.title}</h2> : null}
              <p>{section.body}</p>
              {section.items ? (
                <ul>
                  {section.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : null}
            </section>
          ))}
          {!isTerms && <section><h2 className="ps-display">Service providers and subprocessors</h2>
            <ul>{launchPrivacy.providers.map(provider => <li key={provider.name}><a href={provider.url} target="_blank" rel="noreferrer">{provider.name}</a> — {provider.purpose}</li>)}</ul>
          </section>}
        </div>
      </main>

      <Footer />
    </div>
  );
}

function ContactPage() {
  usePageMetadata({
    title: "Contact PocketStamp | Customer Support",
    description: "Contact PocketStamp for customer support, loyalty card help, or business enquiries.",
    canonicalUrl: "https://www.getpocketstamp.com/contact",
  });

  return (
    <div className="mk-site ps-public-page">
      <Navigation currentPage="support" />

      <main id="main-content" className="mk-container ps-public-content">
        <section className="ps-contact-intro" aria-labelledby="contact-title">
          <p className="ps-eyebrow">Support</p>
          <h1 id="contact-title" className="ps-display">Contact PocketStamp</h1>
          <p>
            Need help with PocketStamp, your loyalty card, or setting up PocketStamp for your business?
            Get in touch and we’ll be happy to help.
          </p>
        </section>

        <div className="ps-contact-grid">
          <section className="ps-contact-card">
            <h2 className="ps-display">Customer support</h2>
            <p>
              For questions about your PocketStamp loyalty card, account, or anything not working as
              expected, email our support team.
            </p>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Email customer support at {SUPPORT_EMAIL}</a>
            <p className="ps-contact-note">We aim to respond within one business day.</p>
          </section>

          <section className="ps-contact-card">
            <h2 className="ps-display">Business enquiries</h2>
            <p>
              Interested in offering PocketStamp at your business or business? Start building your loyalty card,
              or contact us to discuss how PocketStamp could work for you.
            </p>
            <a href="/get-started">Get started</a>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Email PocketStamp business enquiries at {SUPPORT_EMAIL}</a>
          </section>
        </div>

        <nav className="ps-contact-links" aria-label="Useful links">
          <h2 className="ps-display">Useful links</h2>
          <div>
            <a href={privacyPolicyUrl}>Privacy Policy</a>
            <a href={loyaltyTermsUrl}>Loyalty Terms</a>
            <a href="/">Home</a>
          </div>
        </nav>
      </main>

      <Footer />
    </div>
  );
}

function extractScannerDevice(payload = {}) {
  return (
    payload.device ||
    payload.scannerDevice ||
    payload.result?.device ||
    payload.data?.device ||
    payload.result ||
    payload.data ||
    payload
  );
}

function RetiredDownloadRedirect() {
  useEffect(() => {
    window.location.replace("/");
  }, []);

  return <BrandedState title="Opening PocketStamp…" action={<a href="/">Go to homepage</a>} />;
}

function getScannerMerchantName(device = {}) {
  return pickFirst(
    device.merchantName,
    device.cafeName,
    device.merchant?.name,
    device.merchant?.cafeName,
    device.merchant?.displayName,
    "PocketStamp business",
  );
}

function getScannerDeviceName(device = {}) {
  return pickFirst(device.deviceName, device.name, device.label, "Counter scanner");
}

function getScanStatus(payload = {}) {
  const text = [
    payload.status,
    payload.result,
    payload.resultType,
    payload.type,
    payload.outcome,
    payload.action,
    payload.code,
    payload.scan?.status,
    payload.data?.status,
    payload.result?.status,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (text.includes("reward") && text.includes("redeem")) return "reward_redeemed";
  if (text.includes("reward") && (text.includes("ready") || text.includes("earned"))) return "reward_ready";
  if (text.includes("already") || text.includes("cooldown") || text.includes("recent")) {
    return "already_stamped_recently";
  }
  if (text.includes("undo")) return "undo_success";
  if (text.includes("stamp") || text.includes("success") || text.includes("added")) return "stamp_added";
  return "stamp_added";
}

function normalizeScannerScanValue(value) {
  return normalizeManualScanValue(value);
}

function getScanCustomerName(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.customerName,
    scan.customer?.name,
    scan.customer?.fullName,
    scan.customer?.firstName && scan.customer?.lastName
      ? `${scan.customer.firstName} ${scan.customer.lastName}`
      : null,
    scan.customer?.firstName,
    scan.pass?.customerName,
    scan.result?.customerName,
    scan.result?.customer?.name,
    scan.data?.customerName,
    scan.data?.customer?.name,
  );
}

function getScanCustomerEmail(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.customerEmail,
    scan.email,
    scan.customer?.email,
    scan.pass?.customerEmail,
    scan.pass?.email,
    scan.result?.customerEmail,
    scan.result?.customer?.email,
    scan.data?.customerEmail,
    scan.data?.customer?.email,
  );
}

function getScanCurrentStamps(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.currentStamps,
    scan.stamps,
    scan.stampCount,
    scan.customer?.currentStamps,
    scan.customer?.stamps,
    scan.pass?.currentStamps,
    scan.pass?.stamps,
    scan.result?.currentStamps,
    scan.result?.stamps,
    scan.result?.stampCount,
    scan.result?.customer?.currentStamps,
    scan.data?.currentStamps,
    scan.data?.stamps,
    scan.data?.stampCount,
    scan.data?.customer?.currentStamps,
  );
}

function getScanRewardThreshold(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.rewardThreshold,
    scan.threshold,
    scan.customer?.rewardThreshold,
    scan.customer?.threshold,
    scan.pass?.rewardThreshold,
    scan.pass?.threshold,
    scan.result?.rewardThreshold,
    scan.result?.threshold,
    scan.result?.customer?.rewardThreshold,
    scan.data?.rewardThreshold,
    scan.data?.threshold,
    scan.data?.customer?.rewardThreshold,
  );
}

function getScanStamps(result = {}) {
  const current = getScanCurrentStamps(result);
  const threshold = getScanRewardThreshold(result);

  if (current === undefined && threshold === undefined) return "";
  return `${current ?? "?"}/${threshold ?? "?"}`;
}

function getScanPassSerial(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.passSerial,
    scan.pass_serial,
    scan.serialNumber,
    scan.serial_number,
    scan.passSerialNumber,
    scan.pass?.serial_number,
    scan.pass?.serialNumber,
    scan.result?.passSerial,
    scan.result?.pass_serial,
    scan.result?.serialNumber,
    scan.result?.serial_number,
    scan.result?.pass?.serial_number,
    scan.result?.pass?.serialNumber,
    scan.data?.passSerial,
    scan.data?.pass_serial,
    scan.data?.serialNumber,
    scan.data?.serial_number,
    scan.data?.pass?.serial_number,
    scan.data?.pass?.serialNumber,
  );
}

function getScanCustomerId(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.customerId,
    scan.customer_id,
    scan.passCustomerId,
    scan.customer?.id,
    scan.id,
    scan.result?.customerId,
    scan.result?.customer_id,
    scan.result?.customer?.id,
    scan.result?.id,
    scan.data?.customerId,
    scan.data?.customer_id,
    scan.data?.customer?.id,
    scan.data?.id,
  );
}

function getScanLastActivity(result = {}) {
  const scan = result || {};
  return pickFirst(
    scan.lastActivityAt,
    scan.lastScanAt,
    scan.lastScannedAt,
    scan.customer?.lastActivityAt,
    scan.customer?.lastScanAt,
    scan.pass?.lastActivityAt,
    scan.result?.lastActivityAt,
    scan.result?.customer?.lastActivityAt,
    scan.data?.lastActivityAt,
    scan.data?.customer?.lastActivityAt,
  );
}

function maskScannerId(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (text.length <= 10) return text;
  return `${text.slice(0, 5)}...${text.slice(-4)}`;
}

function formatScannerDateTime(value, timeContext) {
  return value ? formatScannerTimestamp(value, timeContext).full : "";
}

function cameraContextAllowsScanning() {
  const hostname = window.location.hostname;
  const isLocalhost = ["localhost", "127.0.0.1", "::1"].includes(hostname);
  return window.location.protocol === "https:" || isLocalhost;
}

function getCooldownText(result = {}) {
  const scan = result || {};
  const seconds = Number(
    pickFirst(
      scan.cooldownSecondsRemaining,
      scan.secondsUntilNextStamp,
      scan.retryAfterSeconds,
      scan.cooldownRemainingSeconds,
    ),
  );

  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  if (seconds < 60) return `${Math.ceil(seconds)} seconds until next stamp`;
  return `${Math.ceil(seconds / 60)} minutes until next stamp`;
}

function getScanMessage(errorOrPayload) {
  return sanitizeScannerMessage(pickFirst(
    errorOrPayload?.message,
    errorOrPayload?.error,
    errorOrPayload?.details,
    errorOrPayload?.payload?.message,
    errorOrPayload?.payload?.error,
    "Please try again.",
  ));
}

function getScannerBranding(device = {}) {
  const branding = device.branding || {};
  return {
    backgroundColor: pickFirst(branding.backgroundColor, device.backgroundColor, "#f6f8fc"),
    foregroundColor: pickFirst(branding.foregroundColor, device.foregroundColor, "#14213d"),
    labelColor: pickFirst(branding.labelColor, device.labelColor, "#5d6b82"),
    logoPath: pickFirst(device.logoPath, device.logoUrl, branding.logoPath, branding.logoUrl),
  };
}

function isProbablyNetworkError(error) {
  return !error?.status && /fetch|network|load failed|failed to fetch/i.test(String(error?.message || ""));
}

class ScannerRenderBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Scanner page render failed", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <ScannerFallbackScreen
          title="Scanner screen error"
          message="Reload this scanner screen. The device token was not changed."
        />
      );
    }

    return this.props.children;
  }
}

function ScannerFallbackScreen({ title, message }) {
  return (
    <main className="ps-brand-surface grid min-h-screen place-items-center bg-[var(--ps-cream)] px-5 py-8 text-[var(--ps-espresso)]">
      <section className="w-full max-w-3xl rounded-[2rem] bg-red-50 p-8 text-center shadow-[var(--ps-shadow)] ring-2 ring-red-200">
        <Brand />
        <div className="mx-auto mt-6 grid h-20 w-20 place-items-center rounded-full bg-white text-4xl font-black text-red-800 ring-1 ring-red-200">
          !
        </div>
        <h1 className="mt-6 text-[clamp(2.6rem,8vw,5.8rem)] font-black leading-none text-red-800">
          {title}
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-xl font-semibold leading-8 text-red-800">
          {message}
        </p>
      </section>
    </main>
  );
}

function CameraScannerModal({ isOpen, isProcessing, onClose, onDetected }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const zxingControlsRef = useRef(null);
  const frameRef = useRef(null);
  const closingRef = useRef(false);
  const onDetectedRef = useRef(onDetected);
  const [cameraStatus, setCameraStatus] = useState("starting");
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  function stopCamera() {
    closingRef.current = true;
    if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    zxingControlsRef.current?.stop?.();
    zxingControlsRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  useEffect(() => {
    if (!isOpen) return undefined;

    closingRef.current = false;
    function handleDetected(qrValue) {
      if (!qrValue || closingRef.current) return;
      setCameraStatus("detected");
      stopCamera();
      onDetectedRef.current(qrValue);
    }

    async function startNativeBarcodeDetector() {
      if (!("BarcodeDetector" in window)) return false;

      const supportedFormats = await window.BarcodeDetector.getSupportedFormats?.();
      if (Array.isArray(supportedFormats) && !supportedFormats.includes("qr_code")) return false;

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });

      if (closingRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return true;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraStatus("scanning");

      const scanFrame = async () => {
        if (closingRef.current || !videoRef.current) return;

        try {
          const codes = await detector.detect(videoRef.current);
          const qrValue = codes?.find((code) => code.rawValue)?.rawValue;
          if (qrValue) {
            handleDetected(qrValue);
            return;
          }
        } catch (scanError) {
          console.warn("Camera QR scan failed", scanError);
        }

        frameRef.current = window.requestAnimationFrame(scanFrame);
      };

      frameRef.current = window.requestAnimationFrame(scanFrame);
      return true;
    }

    async function startZxingScanner() {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const codeReader = new BrowserQRCodeReader();
      const controls = await codeReader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, error, controlsFromCallback) => {
          if (closingRef.current) return;
          if (controlsFromCallback && !zxingControlsRef.current) {
            zxingControlsRef.current = controlsFromCallback;
          }
          const qrValue = result?.getText?.();
          if (qrValue) handleDetected(qrValue);
          if (error && error.name && !/NotFoundException/i.test(error.name)) {
            console.warn("ZXing QR scan failed", error);
          }
        },
      );

      zxingControlsRef.current = controls;
      const stream = videoRef.current?.srcObject;
      if (stream?.getTracks) streamRef.current = stream;
      setCameraStatus("scanning");
    }

    async function startCamera() {
      if (!cameraContextAllowsScanning()) {
        setCameraStatus("unsupported");
        setCameraError("Camera scanning needs HTTPS. Use the counter scanner or manual code instead.");
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus("unsupported");
        setCameraError("Camera scanning is not available on this device. Use the counter scanner or manual code instead.");
        return;
      }

      try {
        const nativeStarted = await startNativeBarcodeDetector();
        if (!nativeStarted && !closingRef.current) await startZxingScanner();
      } catch (error) {
        console.warn("Camera unavailable", error);
        setCameraStatus("error");
        setCameraError(
          /permission|denied|notallowed/i.test(String(error?.name || error?.message || ""))
            ? "Camera unavailable / permission denied"
            : "Camera unavailable / permission denied",
        );
        stopCamera();
      }
    }

    startCamera();

    return stopCamera;
  }, [isOpen]);

  if (!isOpen) return null;

  const statusText =
    cameraStatus === "starting"
      ? "Starting camera..."
      : cameraStatus === "detected"
        ? "QR detected, processing..."
        : cameraStatus === "unsupported" || cameraStatus === "error"
          ? cameraError || "Camera unavailable / permission denied"
          : "Point at the customer’s Wallet QR code";

  return (
    <ScannerDialog open={isOpen} title="Scan with camera" titleId="scanner-camera-title" onClose={onClose} closeLabel="Stop camera" className="ps-scanner-camera-dialog">
      <div className="ps-scanner-camera-view">
        <video ref={videoRef} muted playsInline />
        {cameraStatus !== "scanning" && <p role="status">{statusText}</p>}
      </div>
      {cameraStatus === "scanning" && <p className="ps-scanner-camera-instruction">{statusText}</p>}
      {isProcessing || cameraStatus === "detected" ? <p role="status" className="ps-scanner-dialog-success">QR detected, processing...</p> : null}
    </ScannerDialog>
  );
}

function CustomerAdjustmentModal({
  isOpen,
  customerResult,
  isLoading,
  isSaving,
  error,
  success,
  authoritativeStamps,
  isReady,
  fallbackThreshold,
  timeContext,
  onChangeStamps,
  onChangeNote,
  onSave,
  onClose,
}) {
  const currentStamps = Number(getScanCurrentStamps(customerResult) ?? 0);
  const threshold = Number(getScanRewardThreshold(customerResult) ?? fallbackThreshold ?? 10);
  const maxStamps = Number.isFinite(threshold) && threshold >= 0 ? threshold : 10;
  const passSerial = getScanPassSerial(customerResult);
  const customerId = getScanCustomerId(customerResult);
  const identifierValue = maskScannerId(passSerial || customerId);
  const lastActivity = formatScannerDateTime(getScanLastActivity(customerResult), timeContext);

  if (!isOpen) return null;

  return (
    <ScannerDialog open={isOpen} returnFocusSelector=".ps-scanner-utilities > button" title="Correct balance" titleId="scanner-adjustment-title" onClose={onClose} dismissDisabled={isSaving}
      footer={<>
        <button type="submit" form="scanner-adjustment-form" aria-label="Save adjustment" disabled={isSaving || !isReady} className="ps-button-primary">{isSaving ? "Saving…" : "Save"}</button>
        <button type="button" onClick={onClose} disabled={isSaving} className="ps-button-secondary">Cancel</button>
      </>}>
      <p className="ps-scanner-dialog-customer">{getScanCustomerName(customerResult) || "Customer"}</p>
      {getScanCustomerEmail(customerResult) && <p className="ps-scanner-dialog-muted">{getScanCustomerEmail(customerResult)}</p>}
      <p className="ps-scanner-balance">Current balance <strong>{Number.isFinite(authoritativeStamps) ? authoritativeStamps : currentStamps} / {maxStamps} stamps</strong></p>
      {isLoading && <p role="status">Refreshing current balance…</p>}
      <form id="scanner-adjustment-form" onSubmit={onSave}>
        <label htmlFor="scanner-adjusted-count" className="ps-scanner-field-label">Set stamp count</label>
        <div className="ps-scanner-stepper">
          <button type="button" onClick={() => onChangeStamps(Math.max(0, currentStamps - 1))} disabled={isSaving || !isReady || currentStamps <= 0} aria-label="Remove one stamp">−</button>
          <input id="scanner-adjusted-count" type="text" inputMode="numeric" pattern="[0-9]*" value={currentStamps} onChange={(event) => onChangeStamps(event.target.value)} aria-label="Adjusted stamp count" disabled={isSaving || !isReady} />
          <button type="button" onClick={() => onChangeStamps(Math.min(maxStamps, currentStamps + 1))} disabled={isSaving || !isReady || currentStamps >= maxStamps} aria-label="Add one stamp">+</button>
        </div>
        <details className="ps-scanner-details">
          <summary>Details &amp; note</summary>
          {lastActivity && <p>Last activity {lastActivity}</p>}
          {identifierValue && <p>Reference {identifierValue}</p>}
          <label className="ps-scanner-field-label">Optional note<input onChange={(event) => onChangeNote(event.target.value)} className="ps-input" placeholder="Reason for correction" disabled={isSaving || !isReady} /></label>
          <p>Corrections are logged.</p>
        </details>
        {error && <p role="alert" className="ps-scanner-inline-error">{error}</p>}
        {success && <p role="status" className="ps-scanner-dialog-success">{success}</p>}
      </form>
    </ScannerDialog>
  );
}

function ScannerKioskPage() {
  const [counterPairing] = useState(() => createCounterPairingEntry(window));
  const deviceToken = counterPairing.isCounterBrowser ? "" : new URLSearchParams(window.location.search).get("deviceToken") || "";
  const [launchCredential] = useState(() => {
    const credential = new URLSearchParams(window.location.hash.slice(1)).get("launch") || "";
    if (credential) window.history.replaceState({}, "", `${window.location.pathname}${window.location.search}`);
    return credential;
  });
  const legacyExchangeRef = useRef(null);
  const inputRef = useRef(null);
  const manualInputRef = useRef(null);
  const manualCodeRef = useRef("");
  const readyTimerRef = useRef(null);
  const adjustmentLookupSequenceRef = useRef(0);
  const scannerBufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);
  const bufferTimerRef = useRef(null);
  const scanActionControllerRef = useRef(null);
  const redemptionActionControllerRef = useRef(null);
  const adjustmentActionControllerRef = useRef(null);
  const quickAddActionControllerRef = useRef(null);
  const scannerCaptureEnabledRef = useRef(true);
  const fullscreenRequestRef = useRef(false);
  const primaryRef = useRef(null);
  const keyboardNavigationRef = useRef(true);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  if (!scanActionControllerRef.current) {
    scanActionControllerRef.current = createScannerMutationActionController({ namespace: "scanner.scan" });
  }
  if (!redemptionActionControllerRef.current) {
    redemptionActionControllerRef.current = createScannerMutationActionController({ namespace: "scanner.redeem" });
  }
  if (!adjustmentActionControllerRef.current) {
    adjustmentActionControllerRef.current = createScannerMutationActionController({ namespace: "scanner.adjust" });
  }
  if (!quickAddActionControllerRef.current) {
    quickAddActionControllerRef.current = createScannerMutationActionController({ namespace: "scanner.adjust" });
  }
  const [device, setDevice] = useState(null);
  const [deviceError, setDeviceError] = useState("");
  const [counterReadyNotice, setCounterReadyNotice] = useState(null);
  const [scanValue, setScanValue] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [deviceLoadStatus, setDeviceLoadStatus] = useState("loading");
  const [scanStatus, setScanStatus] = useState("idle");
  const [scanResult, setScanResult] = useState(null);
  const [readyMessage, setReadyMessage] = useState("");
  const [recentActivity, setRecentActivity] = useState([]);
  const [activityLoadStatus, setActivityLoadStatus] = useState("loading");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [quickAddActivityId, setQuickAddActivityId] = useState("");
  const [quickAddError, setQuickAddError] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(
    document.fullscreenElement ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone,
  ));
  const [adjustment, setAdjustment] = useState({
    isOpen: false,
    result: null,
    isLoading: false,
    isReady: false,
    isSaving: false,
    error: "",
    success: "",
    note: "",
    authoritativeStamps: null,
  });

  const merchantName = getScannerMerchantName(device || {});
  const deviceName = getScannerDeviceName(device || {});
  const scannerDeviceStatus = pickFirst(device?.status, device?.state);
  const mode = pickFirst(device?.mode, device?.scannerMode);
  const cooldown = pickFirst(device?.cooldownSeconds, device?.stampCooldownSeconds);
  const rewardThreshold = pickFirst(device?.rewardThreshold, device?.threshold);
  const scannerBranding = getScannerBranding(device || {});
  const scannerTime = getScannerTimeContext(device || {});
  const rewardDecisionPending = scanStatus === "reward_ready";
  scannerCaptureEnabledRef.current = !isCameraOpen && !isManualOpen && !adjustment.isOpen && !isHelpOpen && !isToolsOpen;

  function focusScannerInput() {
    window.setTimeout(() => {
      if (!scannerCaptureEnabledRef.current) return;
      // Keep keyboard navigation intact; pointer-driven service actions return
      // to hardware capture so the next customer can scan without another tap.
      if (keyboardNavigationRef.current && document.activeElement?.closest("button,input,select,textarea,a,summary,dialog,[contenteditable]")) return;
      inputRef.current?.focus({ preventScroll: true });
      if (navigator.virtualKeyboard?.hide) {
        try {
          navigator.virtualKeyboard.hide();
        } catch (error) {
          void error;
        }
      }
    }, 40);
  }

  function enterScannerFullscreen() {
    if (document.fullscreenElement || fullscreenRequestRef.current || !document.documentElement.requestFullscreen) return;
    fullscreenRequestRef.current = true;
    Promise.resolve(document.documentElement.requestFullscreen({ navigationUI: "hide" }))
      .catch(() => document.documentElement.requestFullscreen?.())
      .catch(() => {})
      .finally(() => { fullscreenRequestRef.current = false; });
  }

  function clearGlobalScannerBuffer() {
    scannerBufferRef.current = "";
    lastKeyTimeRef.current = 0;
    window.clearTimeout(bufferTimerRef.current);
  }

  function updateManualCode(value) {
    manualCodeRef.current = value;
    setManualCode(value);
  }

  function clearManualAndScannerState() {
    updateManualCode("");
    setScanValue("");
    clearGlobalScannerBuffer();
  }

  function readCurrentManualValue() {
    const currentValue = manualInputRef.current?.value ?? manualCodeRef.current;
    updateManualCode(currentValue);
    return normalizeScannerScanValue(currentValue);
  }

  function scheduleReady(delay = 3600) {
    window.clearTimeout(readyTimerRef.current);
    readyTimerRef.current = window.setTimeout(() => {
      setScanStatus("idle");
      setScanResult(null);
      clearManualAndScannerState();
      setReadyMessage("");
      focusScannerInput();
    }, delay);
  }

  function clearPendingActionRequests() {
    scanActionControllerRef.current.clear();
    redemptionActionControllerRef.current.clear();
    adjustmentActionControllerRef.current.clear();
    quickAddActionControllerRef.current.clear();
  }

  function closeCamera() {
    scanActionControllerRef.current.clear();
    setIsCameraOpen(false);
    setScanStatus("idle");
    setScanResult(null);
    setReadyMessage("");
    clearManualAndScannerState();
    focusScannerInput();
  }

  async function loadDevice() {
    clearManualAndScannerState();
    setQuickAddError("");
    setDeviceLoadStatus("loading");
    setActivityLoadStatus("loading");
    setScanStatus("idle");
    setDeviceError("");

    try {
      // A valid legacy launch may replace an expired browser cookie. Exchange
      // it before checking that cookie, but never mix it with a pending QR setup.
      if (launchCredential) {
        if (!counterPairing.canExchangeLegacyLaunch) {
          const error = new Error("pairing_unavailable");
          error.code = "pairing_unavailable";
          throw error;
        }
        if (!legacyExchangeRef.current) {
          legacyExchangeRef.current = exchangeScannerLaunch(launchCredential).catch(error => {
            legacyExchangeRef.current = null;
            throw error;
          });
        }
        await legacyExchangeRef.current;
      }
      await counterPairing.prepare(async (attempt) => {
        const established = await scannerRequestJson("/api/merchant/scanner/pair", {method:"POST",body:JSON.stringify(attempt)});
        verifyCounterCookie(await fetchScannerDevice(""), established.device);
        return established;
      }, () => fetchScannerDevice(""));
      const payload = await fetchScannerDevice(deviceToken);
      setDevice(extractScannerDevice(payload));
      setCounterReadyNotice(counterSetupCompletion(extractScannerDevice(payload)));
      setDeviceLoadStatus("ready");
      setScanStatus("idle");
      setReadyMessage("");
      void loadRecentActivity();
    } catch (error) {
      const message = counterPairing.isCounterBrowser || (!deviceToken && [401,403,410].includes(error?.status))
        ? counterSetupMessage(error)
        : isProbablyNetworkError(error)
        ? "Could not connect to this scanner device."
        : getScanMessage(error);
      console.error("Scanner device fetch failed", {
        status: error?.status || "network",
        message,
        endpoint: "/api/merchant/scanner/device?credential=[redacted]",
      });
      setDeviceError(message);
      setDeviceLoadStatus("error");
      setScanStatus("idle");
    } finally {
      focusScannerInput();
    }
  }

  async function loadRecentActivity() {
    try {
      const payload = await fetchScannerActivity(deviceToken);
      setRecentActivity(normalizeScannerActivities(payload));
      setActivityLoadStatus("loaded");
      return true;
    } catch (error) {
      console.error("Scanner activity fetch failed", {
        status: error?.status || "network",
        endpoint: "/api/merchant/scanner/activity?credential=[redacted]",
      });
      setActivityLoadStatus("error");
      return false;
    }
  }

  function addFallbackActivity(type, result) {
    const fallback = createOptimisticScannerActivity(type, {
      customerId: pickFirst(result?.customerId, result?.customer?.id),
      customerName: getScanCustomerName(result),
      passSerialNumber: pickFirst(result?.passSerialNumber, result?.passSerial, result?.serialNumber),
      stampCount: getScanCurrentStamps(result),
    });
    setRecentActivity((current) => prependScannerActivity(current, fallback));
  }

  const onLoadDevice = useEffectEvent(loadDevice);

  useEffect(() => {
    onLoadDevice();
    return () => {
      window.clearTimeout(readyTimerRef.current);
      window.clearTimeout(bufferTimerRef.current);
    };
  }, [deviceToken, launchCredential, counterPairing]);

  useEffect(() => {
    focusScannerInput();
  }, [deviceLoadStatus, scanStatus, isProcessing]);

  useEffect(() => {
    function recoverScannerFocus() {
      if (document.visibilityState === "visible") focusScannerInput();
    }
    function updateFullscreenState() {
      setIsFullscreen(Boolean(
        document.fullscreenElement ||
        window.matchMedia?.("(display-mode: fullscreen)").matches ||
        window.matchMedia?.("(display-mode: standalone)").matches ||
        window.navigator.standalone,
      ));
      recoverScannerFocus();
    }
    function markKeyboardNavigation(event) { if (event.key === "Tab" || event.key === "Escape") keyboardNavigationRef.current = true; }
    function markPointerNavigation() { keyboardNavigationRef.current = false; }
    document.addEventListener("keydown", markKeyboardNavigation, true);
    document.addEventListener("pointerdown", markPointerNavigation, true);
    window.addEventListener("focus", recoverScannerFocus);
    window.addEventListener("pageshow", recoverScannerFocus);
    window.addEventListener("orientationchange", recoverScannerFocus);
    document.addEventListener("visibilitychange", recoverScannerFocus);
    document.addEventListener("fullscreenchange", updateFullscreenState);
    return () => {
      document.removeEventListener("keydown", markKeyboardNavigation, true);
      document.removeEventListener("pointerdown", markPointerNavigation, true);
      window.removeEventListener("focus", recoverScannerFocus);
      window.removeEventListener("pageshow", recoverScannerFocus);
      window.removeEventListener("orientationchange", recoverScannerFocus);
      document.removeEventListener("visibilitychange", recoverScannerFocus);
      document.removeEventListener("fullscreenchange", updateFullscreenState);
    };
  }, []);

  useEffect(() => {
    if (isManualOpen) window.setTimeout(() => manualInputRef.current?.focus({ preventScroll: true }), 40);
    else focusScannerInput();
  }, [isManualOpen]);

  async function handleScanSubmit(value = scanValue) {
    if (rewardDecisionPending) {
      clearGlobalScannerBuffer();
      return;
    }
    const trimmedValue = normalizeScannerScanValue(value);
    if (!trimmedValue) {
      setScanValue("");
      setReadyMessage("Enter or scan a pass code first.");
      if (deviceLoadStatus === "ready") setScanStatus("idle");
      focusScannerInput();
      return;
    }

    if (scanActionControllerRef.current.state().pending || isProcessing || deviceLoadStatus !== "ready") {
      focusScannerInput();
      return;
    }

    redemptionActionControllerRef.current.clear();
    adjustmentActionControllerRef.current.clear();
    window.clearTimeout(readyTimerRef.current);
    clearGlobalScannerBuffer();
    setIsProcessing(true);
    setScanValue("");
    updateManualCode("");
    setReadyMessage("");
    setQuickAddError("");
    setScanStatus("processing");

    try {
      const execution = await scanActionControllerRef.current.submit(trimmedValue, (requestId) =>
        submitScannerScan({ deviceToken, scanValue: trimmedValue, requestId }));
      if (!execution.accepted) return;
      const payload = execution.value;
      const nextStatus = getScanStatus(payload);
      setScanResult(payload);
      setScanStatus(nextStatus);
      if (nextStatus === "reward_ready") setIsManualOpen(false);
      if (nextStatus === "stamp_added" || nextStatus === "reward_ready") {
        notifyMerchantDataChanged({ source: "scanner", action: nextStatus });
      }
      if (nextStatus === "stamp_added" || nextStatus === "reward_ready") {
        if (!await loadRecentActivity() && nextStatus === "stamp_added") addFallbackActivity("stamp_added", payload);
      }
      if (nextStatus !== "reward_ready") scheduleReady(nextStatus === "stamp_added" ? 3200 : 5200);
    } catch (error) {
      const errorResult = { message: getScanMessage(error) };
      setScanResult(errorResult);
      setScanStatus("scan_error");
      scheduleReady(6200);
    } finally {
      setIsProcessing(false);
      focusScannerInput();
    }
  }

  const onBufferedScanSubmit = useEffectEvent(handleScanSubmit);

  useEffect(() => {
    const minScanLength = 8;
    const scannerKeyGapMs = 120;
    const scannerIdleSubmitMs = 220;

    function isProtectedTarget(target) {
      if (!(target instanceof Element)) return false;
      if (target === inputRef.current) return false;
      return Boolean(target.closest("input, textarea, select, button, a, summary, [contenteditable]"));
    }

    function submitBufferedScan() {
      const bufferedValue = normalizeScannerScanValue(scannerBufferRef.current);
      clearGlobalScannerBuffer();

      if (bufferedValue.length < minScanLength) {
        setReadyMessage("");
        return;
      }
      if (scanActionControllerRef.current.state().pending || isProcessing || deviceLoadStatus !== "ready") return;

      onBufferedScanSubmit(bufferedValue);
    }

    function handleGlobalScannerKeyDown(event) {
      if (scanStatus === "reward_ready") {
        clearGlobalScannerBuffer();
        return;
      }
      if (isCameraOpen || adjustment.isOpen || isHelpOpen) {
        clearGlobalScannerBuffer();
        return;
      }

      if (isProtectedTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "Enter") {
        if (scannerBufferRef.current) {
          event.preventDefault();
          submitBufferedScan();
        }
        return;
      }

      if (event.key.length !== 1) return;

      const now = Date.now();
      if (lastKeyTimeRef.current && now - lastKeyTimeRef.current > scannerKeyGapMs) {
        scannerBufferRef.current = "";
      }

      scannerBufferRef.current += event.key;
      lastKeyTimeRef.current = now;

      if (deviceLoadStatus === "ready" && !isProcessing) {
        setReadyMessage("Scan detected...");
      }

      window.clearTimeout(bufferTimerRef.current);
      bufferTimerRef.current = window.setTimeout(submitBufferedScan, scannerIdleSubmitMs);
    }

    document.addEventListener("keydown", handleGlobalScannerKeyDown);
    return () => {
      document.removeEventListener("keydown", handleGlobalScannerKeyDown);
      window.clearTimeout(bufferTimerRef.current);
    };
  }, [adjustment.isOpen, deviceLoadStatus, isCameraOpen, isHelpOpen, isProcessing, scanStatus]);

  function handleCameraDetected(decodedValue) {
    if (isProcessing || rewardDecisionPending) return;
    setIsCameraOpen(false);
    handleScanSubmit(decodedValue);
  }

  async function openAdjustment(sourceResult = scanResult, lookupValue = "") {
    if (rewardDecisionPending) return;
    const baseResult = sourceResult || (lookupValue ? { scanValue: lookupValue } : null);
    if (!baseResult && !lookupValue) {
      setReadyMessage("Scan or enter a pass code before adjusting stamps.");
      focusScannerInput();
      return;
    }

    window.clearTimeout(readyTimerRef.current);
    adjustmentActionControllerRef.current.clear();
    const lookupSequence = adjustmentLookupSequenceRef.current + 1;
    adjustmentLookupSequenceRef.current = lookupSequence;
    setAdjustment({
      isOpen: true,
      result: baseResult,
      isLoading: true,
      isReady: false,
      isSaving: false,
      error: "",
      success: "",
      note: "",
      authoritativeStamps: null,
    });

    try {
      const lookupIdentifier = normalizeScannerScanValue(getScannerLookupIdentifier({
        ...baseResult,
        passSerial: getScanPassSerial(baseResult),
        customerId: getScanCustomerId(baseResult),
      }, lookupValue));
      const payload = await lookupScannerPass({ deviceToken, scanValue: lookupIdentifier, scanResult: baseResult });
      const customerPass = getSuccessfulCustomerPass(payload);
      if (!customerPass) throw new Error("Customer lookup failed.");
      if (adjustmentLookupSequenceRef.current !== lookupSequence) return;
      setAdjustment((current) => ({
        ...current,
        result: customerPass,
        authoritativeStamps: Number(getScanCurrentStamps(customerPass) ?? 0),
        isLoading: false,
        isReady: true,
        error: "",
      }));
    } catch (error) {
      if (adjustmentLookupSequenceRef.current !== lookupSequence) return;
      setAdjustment((current) => ({
        ...current,
        isLoading: false,
        isReady: false,
        error: getScanMessage(error) || "Customer lookup is not available.",
      }));
    }
  }

  async function addQuickExtraStamp(item) {
    if (rewardDecisionPending) return;
    const targetStamps = getQuickExtraStampTarget(item, rewardThreshold);
    if (targetStamps === null || quickAddActionControllerRef.current.state().pending) return;
    const sourceResult = {
      customerId: item.customerId,
      customerName: item.customerName,
      passSerialNumber: item.passSerialNumber,
      currentStamps: item.stampCount,
      rewardThreshold,
    };
    const actionKey = JSON.stringify([item.passSerialNumber, targetStamps, "quick-extra-stamp"]);
    setQuickAddActivityId(item.id);
    setQuickAddError("");
    window.clearTimeout(readyTimerRef.current);
    try {
      const execution = await quickAddActionControllerRef.current.submit(actionKey, (requestId) =>
        adjustScannerStamps({
          deviceToken,
          scanResult: sourceResult,
          stamps: targetStamps,
          note: "Extra qualifying item",
          requestId,
        }));
      if (!execution.accepted) return;
      const payload = execution.value;
      const mergedResult = {
        ...sourceResult,
        ...(payload || {}),
        currentStamps: targetStamps,
        stamps: targetStamps,
        stampCount: targetStamps,
      };
      setScanResult(mergedResult);
      setScanStatus(payload?.rewardReady ? "reward_ready" : "stamp_added");
      if (!await loadRecentActivity()) addFallbackActivity("stamps_adjusted", mergedResult);
      notifyMerchantDataChanged({ source: "scanner", action: "stamp_adjusted" });
      if (!payload?.rewardReady) scheduleReady(3600);
    } catch (error) {
      setQuickAddError(getScanMessage(error));
    } finally {
      setQuickAddActivityId("");
      focusScannerInput();
    }
  }

  async function handleManualLookup() {
    if (rewardDecisionPending) return;
    const trimmedValue = readCurrentManualValue();
    if (!trimmedValue || isProcessing || deviceLoadStatus !== "ready") {
      setReadyMessage("Enter a pass code before looking up a customer.");
      clearManualAndScannerState();
      focusScannerInput();
      return;
    }

    clearManualAndScannerState();
    await openAdjustment({ scanValue: trimmedValue }, trimmedValue);
  }

  function handleManualSubmit() {
    if (rewardDecisionPending) return;
    const currentValue = readCurrentManualValue();
    clearManualAndScannerState();
    handleScanSubmit(currentValue);
  }

  function handleManualInput(event) {
    updateManualCode(event.currentTarget.value);
  }

  function handleManualPaste(event) {
    event.preventDefault();
    const input = event.currentTarget;
    const nextValue = applyManualPaste(
      input.value,
      event.clipboardData.getData("text"),
      input.selectionStart,
      input.selectionEnd,
    );
    input.value = nextValue;
    updateManualCode(nextValue);
  }

  function closeAdjustment() {
    adjustmentLookupSequenceRef.current += 1;
    adjustmentActionControllerRef.current.clear();
    setAdjustment((current) => ({ ...current, isOpen: false, isLoading: false, isReady: false, error: "", success: "", note: "", authoritativeStamps: null }));
    setScanStatus("idle");
    setScanResult(null);
    setReadyMessage("");
    clearManualAndScannerState();
    focusScannerInput();
  }

  function toggleManualEntry() {
    if (rewardDecisionPending) return;
    const wasOpen = isManualOpen;
    setIsManualOpen((current) => !current);
    if (wasOpen) {
      scanActionControllerRef.current.clear();
      clearManualAndScannerState();
      focusScannerInput();
    } else {
      inputRef.current?.blur();
    }
  }

  function updateAdjustmentStamps(nextValue) {
    adjustmentActionControllerRef.current.clear();
    setAdjustment((current) => {
      const threshold = Number(getScanRewardThreshold(current.result) ?? rewardThreshold ?? 10);
      const maxStamps = Number.isFinite(threshold) && threshold >= 0 ? threshold : 10;
      const numericValue = Number(nextValue);
      const safeValue = Number.isFinite(numericValue) ? Math.min(maxStamps, Math.max(0, numericValue)) : 0;
      return {
        ...current,
        result: {
          ...(current.result || {}),
          currentStamps: safeValue,
          stamps: safeValue,
          stampCount: safeValue,
        },
        error: "",
        success: "",
      };
    });
  }

  async function saveAdjustment(event) {
    event.preventDefault();
    if (!adjustment.isReady || adjustment.isLoading || adjustmentActionControllerRef.current.state().pending) return;
    const currentStamps = Number(getScanCurrentStamps(adjustment.result));
    const threshold = Number(getScanRewardThreshold(adjustment.result) ?? rewardThreshold ?? 10);
    const maxStamps = Number.isFinite(threshold) && threshold >= 0 ? threshold : 10;

    if (!Number.isInteger(currentStamps) || currentStamps < 0 || currentStamps > maxStamps) {
      setAdjustment((current) => ({
        ...current,
        error: `Enter a stamp count from 0 to ${maxStamps}.`,
        success: "",
      }));
      return;
    }

    const passBody = buildScannerPassBody(adjustment.result);
    if (!passBody.customerId && !passBody.passSerial && !passBody.passSerialNumber && !passBody.serialNumber) {
      setAdjustment((current) => ({
        ...current,
        error: "Customer/pass identifier is missing. Please scan or look up the Wallet pass again.",
        success: "",
      }));
      return;
    }

    const adjustmentKey = JSON.stringify([
      passBody.customerId || passBody.passSerial || passBody.passSerialNumber || passBody.serialNumber,
      currentStamps,
      adjustment.note,
    ]);
    setAdjustment((current) => ({ ...current, isSaving: true, error: "", success: "" }));

    try {
      const execution = await adjustmentActionControllerRef.current.submit(adjustmentKey, (requestId) =>
        adjustScannerStamps({
          deviceToken,
          scanResult: adjustment.result,
          stamps: currentStamps,
          note: adjustment.note,
          requestId,
        }));
      if (!execution.accepted) return;
      const payload = execution.value;
      const mergedResult = {
        ...(adjustment.result || {}),
        ...(payload || {}),
        currentStamps,
        stamps: currentStamps,
        stampCount: currentStamps,
        rewardThreshold: maxStamps,
      };

      setScanResult(mergedResult);
      setScanStatus(payload?.rewardReady ? "reward_ready" : "stamp_added");
      setAdjustment((current) => ({
        ...current,
        isOpen: !payload?.rewardReady,
        result: mergedResult,
        authoritativeStamps: currentStamps,
        isSaving: false,
        success: "Stamp count updated",
      }));
      if (!await loadRecentActivity()) addFallbackActivity("stamps_adjusted", mergedResult);
      notifyMerchantDataChanged({ source: "scanner", action: "stamp_adjusted" });
      if (!payload?.rewardReady) scheduleReady(3600);
    } catch (error) {
      setAdjustment((current) => ({
        ...current,
        isSaving: false,
        error: getScanMessage(error),
        success: "",
      }));
    } finally {
      focusScannerInput();
    }
  }

  async function handleBirthdayPurchase() {
    if (!scanResult || isProcessing || redemptionActionControllerRef.current.state().pending) return;
    const purchase = scanResult;
    const key = JSON.stringify({ action: "birthday_purchase", pass: purchase.passSerial, event: purchase.eventId, year: purchase.birthdayRewardYear });
    setIsProcessing(true);
    setQuickAddError("");
    try {
      const execution = await redemptionActionControllerRef.current.submit(key, requestId =>
        submitScannerScan({ deviceToken, scanValue: purchase.passSerial, requestId, birthdayPurchase: purchase }));
      if (!execution.accepted) return;
      const payload = execution.value;
      setScanResult(payload);
      setScanStatus("stamp_added");
      if (!await loadRecentActivity()) addFallbackActivity("stamp_added", payload);
      notifyMerchantDataChanged({ source: "scanner", action: "stamp_added" });
      scheduleReady(3200);
    } catch (error) {
      // Keep the confirmation and action key so an uncertain response can be retried.
      setQuickAddError(getScanMessage(error));
    } finally {
      setIsProcessing(false);
      focusScannerInput();
    }
  }

  async function handleRedeemReward() {
    if (!scanResult || redemptionActionControllerRef.current.state().pending || isProcessing) return;
    const redemptionKey = JSON.stringify(buildScannerPassBody(scanResult));
    setIsProcessing(true);

    try {
      const execution = await redemptionActionControllerRef.current.submit(redemptionKey, (requestId) =>
        redeemScannerReward({ deviceToken, scanResult, requestId }));
      if (!execution.accepted) return;
      const payload = execution.value;
      setScanResult(payload);
      setScanStatus("reward_redeemed");
      if (!await loadRecentActivity()) addFallbackActivity(payload?.rewardType === "birthday" ? "birthday_reward_redeemed" : "reward_redeemed", payload);
      notifyMerchantDataChanged({ source: "scanner", action: "reward_redeemed" });
      scheduleReady(3600);
    } catch (error) {
      setScanResult({ message: getScanMessage(error) });
      setScanStatus("scan_error");
      scheduleReady(6200);
    } finally {
      setIsProcessing(false);
      focusScannerInput();
    }
  }

  async function handleUndoStamp() {
    if (!scanResult || isProcessing) return;
    setIsProcessing(true);

    try {
      const payload = await undoScannerStamp({ deviceToken, scanResult });
      setScanResult(payload);
      setScanStatus("undo_success");
      if (!await loadRecentActivity()) addFallbackActivity("stamp_undone", payload);
      notifyMerchantDataChanged({ source: "scanner", action: "undo_success" });
      scheduleReady(3200);
    } catch (error) {
      setScanResult({ message: getScanMessage(error) });
      setScanStatus("scan_error");
      scheduleReady(6200);
    } finally {
      setIsProcessing(false);
      focusScannerInput();
    }
  }

  const displayStatus = deviceLoadStatus === "ready"
    ? scanStatus === "idle" ? "ready" : scanStatus
    : deviceLoadStatus;

  useEffect(() => {
    if (scanStatus === "idle" || isHelpOpen || adjustment.isOpen) return;
    const bounds = primaryRef.current?.getBoundingClientRect();
    if (bounds && (bounds.top < 0 || bounds.top > window.innerHeight / 2)) {
      primaryRef.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [scanStatus, isHelpOpen, adjustment.isOpen]);

  const statusContent = {
    loading: {
      tone: "neutral",
      icon: "PS",
      title: "Connecting scanner...",
      body: "",
    },
    ready: {
      tone: "ready",
      icon: "⌁",
      title: "Ready to scan",
      body: readyMessage || "Scan the customer’s Wallet QR code.",
    },
    processing: {
      tone: "neutral",
      icon: "...",
      title: "Processing scan",
      body: "Checking this customer’s card…",
    },
    stamp_added: {
      tone: "success",
      icon: "✓",
      title: "Stamp added",
      body: "Ready for the next customer.",
    },
    already_stamped_recently: {
      tone: "warning",
      icon: "!",
      title: "Already stamped",
      body: getCooldownText(scanResult) || "Please wait before stamping this card again.",
    },
    reward_ready: {
      tone: "reward",
      icon: "★",
      title: scanResult?.rewardType === "birthday" ? "Birthday reward ready" : "Reward ready",
      body: pickFirst(scanResult?.rewardText, scanResult?.reward?.text, "This customer has earned a reward."),
    },
    reward_redeemed: {
      tone: "success",
      icon: "✓",
      title: scanResult?.rewardType === "birthday" ? "Birthday reward redeemed" : "Reward redeemed",
      body: scanResult?.rewardType === "birthday" ? "Normal stamps unchanged. Scan again for the next action." : "Ready for the next customer.",
    },
    undo_success: {
      tone: "success",
      icon: "↶",
      title: "Stamp undone",
      body: "Latest stamp reversed.",
    },
    scan_error: {
      tone: "error",
      icon: "!",
      title: "Could not process scan",
      body: getScanMessage(scanResult),
    },
    error: {
      tone: "error",
      icon: "!",
      title: "Could not connect to this scanner device.",
      body: deviceError || "Ask the business owner to set up this counter again.",
    },
    missing_token: {
      tone: "error",
      icon: "!",
      title: "This counter needs to be set up.",
      body: "Ask the business owner to create a new setup link from Counter setup.",
    },
  }[displayStatus] || {};

  const toneClass =
    statusContent.tone === "success"
      ? "bg-[#e7f7f3] text-[#0f6f5f] ring-emerald-200"
      : statusContent.tone === "warning"
        ? "bg-amber-50 text-amber-900 ring-amber-200"
        : statusContent.tone === "reward"
          ? "bg-[#fff7d7] text-[#5d4215] ring-[#eecf70]"
          : statusContent.tone === "error"
            ? "bg-red-50 text-red-800 ring-red-200"
            : "bg-white/78 text-[var(--ps-espresso)] ring-[var(--ps-border)]";

  function renderActivity(item, index) {
    const timestamp = formatScannerTimestamp(item.createdAt, scannerTime);
    return (
      <div key={item.id || `scan-activity-${index}`} className={`ps-scanner-activity-row ${index === 0 ? "ps-scanner-latest" : ""}`}>
        <div className="ps-scanner-activity-main">
          {index === 0 && <span className="ps-scanner-latest-label">Latest transaction</span>}
          <p className="ps-scanner-event-summary"><strong>{item.customerName || "Customer"}</strong><span>{getScannerActivitySummary(item.type, item.stampCount)}</span></p>
          <time dateTime={timestamp.iso}>{timestamp.text}</time>
        </div>
        {index === 0 && getQuickExtraStampTarget(item, rewardThreshold) !== null && item.passSerialNumber ? (
          <button type="button" onClick={() => addQuickExtraStamp(item)} disabled={Boolean(quickAddActivityId) || isProcessing || rewardDecisionPending} className="ps-scanner-row-action ps-button-secondary">
            {quickAddActivityId === item.id ? "Adding…" : "+1 qualifying item"}
          </button>
        ) : null}
        <details className="ps-scanner-details ps-scanner-receipt-details">
          <summary>Transaction details</summary>
          <p>{timestamp.full}</p>
          {item.passSerialNumber && <button type="button" onClick={() => openAdjustment({ customerId: item.customerId, customerName: item.customerName, passSerialNumber: item.passSerialNumber, currentStamps: item.stampCount })} disabled={Boolean(quickAddActivityId) || isProcessing || rewardDecisionPending} className="ps-button-secondary">Correct balance</button>}
        </details>
      </div>
    );
  }

  return (
    <main
      className="ps-brand-surface ps-scanner-kiosk"
      style={{
        backgroundColor: scannerBranding.backgroundColor,
        color: scannerBranding.foregroundColor,
      }}
      onClick={(event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("button,input,select,textarea,a,summary")) return;
        focusScannerInput();
      }}
    >
      <div
        ref={inputRef}
        tabIndex="-1"
        inputMode="none"
        virtualkeyboardpolicy="manual"
        aria-hidden="true"
        className="ps-scanner-capture fixed left-0 top-0 h-px w-px overflow-hidden opacity-0 outline-none"
      />

      {isCameraOpen ? (
        <CameraScannerModal
          isOpen
          isProcessing={isProcessing}
          onClose={closeCamera}
          onDetected={handleCameraDetected}
        />
      ) : null}

      <CustomerAdjustmentModal
        isOpen={adjustment.isOpen}
        customerResult={adjustment.result}
        isLoading={adjustment.isLoading}
        isReady={adjustment.isReady}
        isSaving={adjustment.isSaving}
        error={adjustment.error}
        success={adjustment.success}
        authoritativeStamps={adjustment.authoritativeStamps}
        fallbackThreshold={rewardThreshold}
        timeContext={scannerTime}
        onChangeStamps={updateAdjustmentStamps}
        onChangeNote={(note) => {
          adjustmentActionControllerRef.current.clear();
          setAdjustment((current) => ({ ...current, note }));
        }}
        onSave={saveAdjustment}
        onClose={closeAdjustment}
      />

      <ScannerDialog open={isToolsOpen} title="Scanner tools" titleId="scanner-tools-title" onClose={() => setIsToolsOpen(false)}>
        <div className="ps-scanner-tools-list">
          {!isFullscreen && document.documentElement.requestFullscreen ? <button type="button" onClick={(event) => { event.currentTarget.closest("dialog")?.close(); setIsToolsOpen(false); enterScannerFullscreen(); }}>Enter fullscreen</button> : null}
          {isFullscreen && document.fullscreenElement ? <button type="button" onClick={(event) => { event.currentTarget.closest("dialog")?.close(); setIsToolsOpen(false); document.exitFullscreen?.().catch(() => {}); }}>Exit fullscreen</button> : null}
          <button type="button" aria-haspopup="dialog" onClick={() => { setIsToolsOpen(false); setIsHelpOpen(true); }}>Help / setup</button>
        </div>
        <p className="ps-scanner-dialog-muted">{deviceName}</p>
      </ScannerDialog>
      <ScannerHelpDialog open={isHelpOpen} onClose={() => setIsHelpOpen(false)}>
        <AsyncContent label="Loading scanner guide…"><ScannerReopenHelp configured={deviceLoadStatus === "ready"} /></AsyncContent>
        <dl className="ps-scanner-device-details">
          <div><dt>Counter</dt><dd>{deviceName}</dd></div>
          <div><dt>Device status</dt><dd>{scannerDeviceStatus ? toTitle(scannerDeviceStatus) : "Not connected"}</dd></div>
          <div><dt>Scan mode</dt><dd>{mode ? toTitle(mode) : "—"}</dd></div>
          <div><dt>Stamp cooldown</dt><dd>{cooldown ?? "—"} seconds</dd></div>
          <div><dt>Reward threshold</dt><dd>{rewardThreshold ?? "—"} stamps</dd></div>
        </dl>
      </ScannerHelpDialog>
      <div className="ps-scanner-shell">
        <header className="ps-scanner-header">
          <div className="ps-scanner-identity">
            {scannerBranding.logoPath ? <img src={scannerBranding.logoPath} alt="" /> : <span className="mk-brand-mark ps-scanner-brand" aria-hidden="true">P<span /></span>}
            <div><p className="ps-scanner-wordmark">PocketStamp Scanner</p><h1>{merchantName}</h1></div>
          </div>
          <div className="ps-scanner-connection" data-connected={deviceLoadStatus === "ready"}>
            <strong><span aria-hidden="true">{deviceLoadStatus === "ready" ? "●" : "○"}</span> {deviceLoadStatus === "ready" ? "Connected" : "Not connected"}</strong>
          </div>
          <nav className="ps-scanner-header-actions" aria-label="Scanner tools">
            <button type="button" aria-haspopup="dialog" onClick={(event) => { event.currentTarget.focus(); clearGlobalScannerBuffer(); setIsToolsOpen(true); }}>Tools</button>
          </nav>
        </header>

        {counterReadyNotice && deviceLoadStatus === "ready" && <section className="rounded-3xl border border-[var(--ps-border)] bg-white p-6 text-[var(--ps-espresso)]" role="status" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--ps-blue)]">Counter ready</p>
          <h2 className="mt-2 text-2xl font-semibold">{counterReadyNotice.deviceName || deviceName} is ready.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed">Staff can now use PocketStamp Scanner on this device without access to your owner account. Your owner dashboard is signed out on this browser.</p>
          <button className="ps-button-primary mt-5" onClick={() => {dismissCounterSetupCompletion();setCounterReadyNotice(null);focusScannerInput();}}>Open PocketStamp Scanner</button>
        </section>}

        <div className="ps-scanner-workspace">
        <section ref={primaryRef} className={`ps-scanner-primary ${toneClass}`} data-state={displayStatus} aria-label="Scanner workspace" aria-busy={isProcessing}>
          <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {isProcessing && rewardDecisionPending ? "Redeeming reward" : statusContent.title}{displayStatus !== "ready" ? `. ${statusContent.body}` : ""}{scanResult && displayStatus !== "processing" ? `. ${getScanCustomerName(scanResult) || ""}. ${getScanStamps(scanResult) !== undefined ? `${getScanStamps(scanResult)} stamps.` : ""}` : ""}
          </div>
          <div className="ps-scanner-primary-inner">
            <div className="ps-scanner-status-icon" aria-hidden="true">
              {displayStatus === "ready" ? <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M16 5H8a3 3 0 0 0-3 3v8m27-11h8a3 3 0 0 1 3 3v8M5 32v8a3 3 0 0 0 3 3h8m27-11v8a3 3 0 0 1-3 3h-8"/><path d="M14 14h7v7h-7zm13 0h7v7h-7zm-13 13h7v7h-7zm13 0v7h7v-7z"/></svg> : statusContent.icon}
            </div>
            <h2 className="ps-scanner-status-title">{statusContent.title}</h2>
            {scanResult && ["stamp_added", "reward_ready", "already_stamped_recently", "reward_redeemed", "undo_success"].includes(displayStatus) && <div className="ps-scanner-result-detail">
              <p className="ps-scanner-customer">{getScanCustomerName(scanResult) || "Customer"}</p>
              {getScanCurrentStamps(scanResult) !== undefined && <p className="ps-scanner-count"><strong>{getScanCurrentStamps(scanResult)}</strong><span> / {getScanRewardThreshold(scanResult) ?? rewardThreshold ?? "?"} stamps</span></p>}
            </div>}
            {statusContent.body && <p className="ps-scanner-status-body">{statusContent.body}</p>}
            {displayStatus === "reward_ready" && <p className="ps-scanner-confirmation">Redeem only when the customer claims their reward.</p>}
            <div className="ps-scanner-actions mt-9 flex flex-wrap justify-center gap-3">
              {deviceLoadStatus === "ready" ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.currentTarget.focus();
                    window.clearTimeout(readyTimerRef.current);
                    scanActionControllerRef.current.clear();
                    clearManualAndScannerState();
                    inputRef.current?.blur();
                    setIsCameraOpen(true);
                  }}
                  disabled={isProcessing || rewardDecisionPending}
                  className="ps-scanner-camera ps-button-primary bg-[var(--ps-espresso)] text-lg disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Scan with camera
                </button>
              ) : null}
              {["stamp_added", "already_stamped_recently", "reward_redeemed"].includes(displayStatus) && scanResult ? (
                <button
                  type="button"
                  onClick={() => openAdjustment(scanResult)}
                  disabled={isProcessing}
                  className="ps-button-secondary bg-white text-lg disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Correct balance
                </button>
              ) : null}
              {displayStatus === "stamp_added" ? (
                <button
                  type="button"
                  onClick={handleUndoStamp}
                  disabled={isProcessing}
                  className="ps-button-secondary bg-white text-lg disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Undo last stamp
                </button>
              ) : null}
              {displayStatus === "reward_ready" ? (
                <>
                  {scanResult?.rewardType === "birthday" ? <p className="w-full text-center text-sm">Redeeming the birthday reward keeps earned stamps.{scanResult.normalRewardReady ? " Their normal reward is also ready. Scan again after birthday redemption to redeem it separately." : ""}</p> : null}
                  <button
                    type="button"
                    onClick={handleRedeemReward}
                    disabled={isProcessing}
                    className="ps-button-primary bg-[var(--ps-espresso)] text-lg disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isProcessing ? "Processing…" : scanResult?.rewardType === "birthday" ? "Redeem birthday reward" : "Redeem reward"}
                  </button>
                  {scanResult?.rewardType === "birthday" ? <button type="button" onClick={handleBirthdayPurchase} disabled={isProcessing}
                    className="ps-button-secondary bg-white text-lg disabled:cursor-not-allowed disabled:opacity-60">
                    Add stamp &amp; keep birthday reward
                  </button> : null}
                  <button
                    type="button"
                    onClick={() => {
                      redemptionActionControllerRef.current.clear();
                      setScanStatus("idle");
                      setScanResult(null);
                      clearManualAndScannerState();
                      focusScannerInput();
                    }}
                    disabled={isProcessing}
                    className="ps-button-secondary bg-white text-lg"
                  >
                    {scanResult?.rewardType === "birthday" ? "Cancel" : "Keep reward"}
                  </button>
                </>
              ) : null}
              {displayStatus === "scan_error" || displayStatus === "error" ? (
                <>
                  <button type="button" onClick={loadDevice} className="ps-button-secondary bg-white text-lg">
                    Reconnect scanner
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearPendingActionRequests();
                      if (deviceLoadStatus === "ready") {
                        setScanStatus("idle");
                      } else {
                        loadDevice();
                      }
                      setScanResult(null);
                      clearManualAndScannerState();
                      focusScannerInput();
                    }}
                    className="ps-button-secondary bg-white text-lg"
                  >
                    Back to ready
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {recentActivity[0] && <div className="ps-scanner-latest-wrap">{renderActivity(recentActivity[0], 0)}</div>}
          {quickAddError && <p className="ps-scanner-inline-error" role="alert">{quickAddError}</p>}
          <section className="ps-scanner-utilities">
            <button
              type="button"
              onClick={toggleManualEntry}
              aria-expanded={isManualOpen}
              aria-controls="scanner-manual-form"
              disabled={rewardDecisionPending}
              className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold uppercase text-[var(--ps-muted)]"
            >
              <span>Enter card code</span>
              <span className="text-lg">{isManualOpen ? "-" : "+"}</span>
            </button>
            {isManualOpen ? (
              <form
                id="scanner-manual-form"
                className="mt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleManualSubmit();
                }}
              >
                <label className="block">
                  <span className="sr-only">Manual pass code</span>
                  <input
                    ref={manualInputRef}
                    value={manualCode}
                    onChange={handleManualInput}
                    onPaste={handleManualPaste}
                    className="ps-input bg-white"
                    placeholder="Paste or type a pass code"
                    disabled={isProcessing || rewardDecisionPending}
                  />
                </label>
                <div className="mt-3 grid gap-2">
                  <button type="submit" disabled={isProcessing || rewardDecisionPending} className="ps-button-secondary w-full bg-white disabled:cursor-not-allowed disabled:opacity-60">
                    Submit scan
                  </button>
                  <button
                    type="button"
                    onClick={handleManualLookup}
                    disabled={isProcessing || adjustment.isLoading || rewardDecisionPending}
                    className="ps-button-secondary w-full bg-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Look up customer
                  </button>
                </div>
              </form>
            ) : null}
          </section>
        </section>
        <aside className="ps-scanner-activity" aria-label="Recent activity">
          {recentActivity.length > 1 && <button type="button" className="ps-scanner-history-toggle" aria-expanded={isHistoryExpanded} aria-controls="scanner-recent-history" onClick={() => setIsHistoryExpanded(value => !value)}>{isHistoryExpanded ? "Hide earlier transactions" : `Earlier transactions (${recentActivity.length - 1})`}<span aria-hidden="true">{isHistoryExpanded ? "−" : "+"}</span></button>}
          <div className="ps-scanner-activity-list" id="scanner-recent-history" hidden={!isHistoryExpanded}>
            {isHistoryExpanded && recentActivity.slice(1, 5).map((item, index) => renderActivity(item, index + 1))}
          </div>
          {!recentActivity.length && <p className="ps-scanner-history-empty">{activityLoadStatus === "loading" ? "Loading activity…" : activityLoadStatus === "loaded" ? "No transactions yet." : ""}</p>}
          {activityLoadStatus === "error" && <div className="ps-scanner-inline-error" role="status"><p>Recent activity couldn’t refresh. {recentActivity.length ? "Showing the last available activity." : "Scan results still appear above."}</p><button type="button" onClick={loadRecentActivity}>Retry activity</button></div>}
        </aside>
        </div>
      </div>
    </main>
  );
}

export default function App() {
  return <AsyncContent><AppRoutes /></AsyncContent>;
}

function AppRoutes() {
  useEffect(() => installCounterHandoffListener(window), []);
  const [pathname, setPathname] = useState(window.location.pathname);
  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  const navigate = (nextPath, { replace = false } = {}) => {
    window.history[replace ? "replaceState" : "pushState"](null, "", nextPath);
    setPathname(window.location.pathname);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  if (pathname.replace(/\/$/, "") === "/assisted") return <Suspense fallback={<BrandedState title="Opening your prepared café…" />}><AssistedOwner /></Suspense>;
  if (pathname === "/get-started" || pathname.startsWith("/get-started/") || pathname.startsWith("/onboarding/")) return <Suspense fallback={<BrandedState title="Opening your PocketStamp…" />}><OnboardingApp pathname={pathname} /></Suspense>;

  if (pathname === "/pricing" || pathname === "/pricing/") return <PricingPage />;

  if (pathname === "/dashboard-demo" || pathname === "/dashboard-demo/" || pathname.startsWith("/dashboard-demo/")) {
    return <MerchantDashboardDemo />;
  }

  if (pathname === demoJoinUrl) {
    return <DemoJoinPage />;
  }

  if (pathname === demoSuccessUrl) {
    return <DemoSuccessPage />;
  }

  if (pathname === contactUrl || pathname === `${contactUrl}/`) {
    return <ContactPage />;
  }

  if (pathname === privacyPolicyUrl || pathname === `${privacyPolicyUrl}/`) {
    return <PublicLegalPage type="privacy" />;
  }

  if (pathname === loyaltyTermsUrl || pathname === `${loyaltyTermsUrl}/`) {
    return <PublicLegalPage type="terms" />;
  }

  if (pathname === "/download" || pathname === "/download/") {
    return <RetiredDownloadRedirect />;
  }

  if (isMerchantSetupPath(pathname)) {
    return <MerchantSetup tokenStorageKey={TOKEN_STORAGE_KEY} />;
  }

  if (isMerchantForgotPasswordPath(pathname)) return <MerchantForgotPassword />;
  if (isMerchantResetPasswordPath(pathname)) return <MerchantResetPassword />;

  if (isMerchantScannerPath(pathname)) {
    return (
      <ScannerRenderBoundary>
        <ScannerKioskPage />
      </ScannerRenderBoundary>
    );
  }

  if (pathname.startsWith("/merchant")) {
    const merchantPage = resolveMerchantManagementPage(pathname);
    if (!merchantPage) {
      return (
        <BrandedState kind="error" title="Page not found" action={<a href="/merchant" className="ps-button-primary mt-6">Return to Overview</a>}>
          This merchant page does not exist.
        </BrandedState>
      );
    }
    return (
      <MerchantPortalShell
        DashboardComponent={MerchantDashboard}
        tokenStorageKey={TOKEN_STORAGE_KEY}
        page={merchantPage}
      />
    );
  }

  if (pathname === "/admin/set-password") {
    return <AdminSetPasswordPage onNavigate={navigate} />;
  }

  if (pathname.startsWith("/admin")) {
    return <AdminPortal path={pathname} onNavigate={navigate} />;
  }

  return <MarketingHomepage />;
}
