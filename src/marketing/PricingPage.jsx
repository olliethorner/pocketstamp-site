import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Wallet,
  Bell,
  Send,
  LayoutDashboard,
  ScanLine,
  Sparkles,
  Plus,
} from "lucide-react";
import {
  Navigation,
  Footer,
  Button,
  SectionHeading,
  CheckList,
} from "./MarketingLayout.jsx";
import { signupCta, salesHref } from "./marketingContent.js";
import {
  pricing as gbPricing,
  marketPricing,
  vatQualifier,
  includedFeatures,
} from "./pricingContent.js";
import "./marketing.css";

const featureIcons = [Wallet, Bell, Send, LayoutDashboard, ScanLine, Sparkles];

export default function PricingPage() {
  const [country, setCountry] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("country") === "US" ? "US" : "GB");
  const offer = marketPricing(country), pricing = { ...gbPricing, monthly: offer.monthly, annual: offer.annual };
  const pounds = offer.money, annualSaving = offer.annualSaving, pricingFaqs = offer.faqs;
  const startHref = country === "GB" ? signupCta.href : "/get-started?country=US";
  useEffect(() => {
    const offer = marketPricing(country);
    const title = country === "GB" ? `PocketStamp Pricing | ${offer.money(offer.monthly)}/month per location` : `PocketStamp US Pricing | ${offer.money(offer.monthly)}/month per location`;
    const description = country === "US" ? `PocketStamp software: ${offer.money(offer.monthly)}/month or ${offer.money(offer.annual)}/year per location — one month free, plus applicable sales tax. No setup fee or trial. Software Scanner included.` :
      `Every PocketStamp feature for ${offer.money(offer.monthly)}/month or ${offer.money(offer.annual)}/year per location — one month free. Scan Wallet cards using a phone, tablet or computer you already have.`;
    const canonical = "https://www.getpocketstamp.com/pricing";
    document.title = title;
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", canonical);
    for (const [selector, value] of [
      ['meta[name="description"]', description],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', description],
      ['meta[property="og:url"]', canonical],
      ['meta[name="twitter:title"]', title],
      ['meta[name="twitter:description"]', description],
    ])
      document.querySelector(selector)?.setAttribute("content", value);
  }, [country]);

  return (
    <div className="mk-site mk-pricing">
      <Navigation currentPage="pricing" />
      <main id="main-content">
        <section className="mk-pricing-intro">
          <div className="mk-container">
            <p className="mk-eyebrow mk-eyebrow-pill">
              <span /> Simple business loyalty
            </p>
            <label className="mk-market-selector">Pricing for <select value={country} onChange={event => setCountry(event.target.value)} aria-label="Pricing country"><option value="GB">United Kingdom · GBP</option><option value="US">United States · USD</option></select></label>
            {country === "US" && <p role="status">US prices exclude applicable sales tax. Your tax and total are shown before payment.</p>}
            <h1>
              Simple pricing.
              <br />
              <span>Everything included.</span>
            </h1>
            <p>
              One complete loyalty platform for your business.
              <br className="mk-pricing-desktop-break" /> All features included. Pay monthly or yearly.
            </p>
          </div>
        </section>

        <section
          className="mk-pricing-plans"
          aria-label="PocketStamp subscription"
        >
          <div className="mk-container">
            <div className="mk-price-grid mk-price-grid-single">
              <article
                className="mk-price-card mk-price-recommended"
                aria-labelledby="software-plan"
              >
                <div className="mk-plan-top">
                  <span className="mk-plan-icon">
                    <Wallet size={23} aria-hidden="true" />
                  </span>
                </div>
                <h2 id="software-plan">PocketStamp</h2>
                <p className="mk-plan-description">
                  The complete software. Made for your business.
                </p>
                <div className="mk-price">
                  <strong>{pounds(pricing.monthly)}</strong>
                  <span>/month</span>
                </div>
                <p className="mk-price-basis">
                  per location · Billed monthly{country === "US" ? " · plus applicable sales tax" : vatQualifier && ` · ${vatQualifier}`}
                </p>
                <p className="mk-plan-promise">
                  Every software feature included.
                </p>
                <CheckList
                  items={[
                    "Your branded Apple Wallet + Google Wallet card",
                    "Stamps, rewards and merchant tools",
                    "Reminders and campaigns where supported",
                    "Software Scanner included — use your phone, tablet or computer",
                  ]}
                />
                <div className="mk-plan-annual">
                  <span>Pay annually, get one month free</span>
                  <p>
                    <strong>{pounds(pricing.annual)}/year per location</strong>{" "}

                  </p>
                  <small>
                    Billed annually. Save {pounds(annualSaving)}.
                  </small>
                </div>
                <Button href={startHref} arrow>
                  {signupCta.label}
                </Button>
              </article>
            </div>
          </div>
        </section>

        <section className="mk-section mk-tint" id="included">
          <div className="mk-container">
            <SectionHeading
              eyebrow="Everything included"
              title="One product. Every feature."
              centered
            >
              <p>
                Every software feature is included. No feature
                tiers.
                <br className="mk-pricing-desktop-break" /> No extra software
                charge to unlock marketing tools.
              </p>
            </SectionHeading>
            <div className="mk-included-grid">
              {includedFeatures.map(([title, body], index) => {
                const Icon = featureIcons[index];
                return (
                  <div className="mk-included-feature" key={title}>
                    <span className="mk-feature-icon">
                      <Icon size={23} aria-hidden="true" />
                    </span>
                    <h3>{title}</h3>
                    <p>{body}</p>
                  </div>
                );
              })}
            </div>
            <p className="mk-pricing-provider-note">
              Reminder availability and notification behaviour depend on the
              Wallet provider and your business’s configuration.
            </p>
          </div>
        </section>

        <section className="mk-annual-section" aria-labelledby="annual-title">
          <div className="mk-container mk-annual-callout">
            <div>
              <p className="mk-eyebrow">Annual billing</p>
              <h2 id="annual-title">Pay yearly. Get a month on us.</h2>
              <p>
                12 months of PocketStamp software for {pounds(pricing.annual)}{" "}
                per location.
                <br />
                Save {pounds(annualSaving)} compared with twelve monthly
                payments.
              </p>
              {vatQualifier && <p className="mk-annual-only">{vatQualifier}</p>}
            </div>
            <div className="mk-annual-figure">
              <span>12 months. Pay for 11.</span>
              <strong>{pounds(pricing.annual)}</strong>
              <span>/ year per location</span>
            </div>
          </div>
        </section>

        <section className="mk-section" id="pricing-faq">
          <div className="mk-container mk-faq-layout">
            <SectionHeading
              eyebrow="A few useful answers"
              title="Clear before you start."
            >
              <p>Everything you need to know about your subscription.</p>
              <a href={salesHref} className="mk-text-link">
                Talk it through with us{" "}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </SectionHeading>
            <div className="mk-faq-list">
              {pricingFaqs.map(([question, answer]) => (
                <details key={question}>
                  <summary>
                    {question}
                    <Plus size={19} aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="mk-final">
          <div className="mk-container">
            <p className="mk-eyebrow">Your next regular starts here</p>
            <h2>
              Ready to bring your
              <br />
              customers back?
            </h2>
            <p>See how PocketStamp fits your business.</p>
            <Button href={startHref} arrow>
              {signupCta.label}
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
