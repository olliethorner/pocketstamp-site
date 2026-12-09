import { useEffect } from "react";
import { ArrowUpRight, Wallet, Plus } from "lucide-react";
import {
  Navigation,
  Footer,
  Button,
  SectionHeading,
  CheckList,
} from "./MarketingLayout.jsx";
import {
  HeroWalletVisual,
} from "./WalletVisuals.jsx";
import {
  DashboardVisual,
} from "./MerchantVisuals.jsx";
import { signupCta, salesHref, faqs } from "./marketingContent.js";
import { pricing, pounds, vatQualifier } from "./pricingContent.js";
import BrandShowcase from "./BrandShowcase.jsx";
import RemindersStory from "./RemindersStory.jsx";
import CampaignVisual from "./CampaignVisual.jsx";
import LocationAwareWalletStory from "./LocationAwareWalletStory.jsx";
import "./marketing.css";

export default function MarketingHomepage() {
  useEffect(() => {
    const title = "PocketStamp – Wallet Loyalty That Works Alongside Your POS";
    const description =
      "Loyalty in Apple Wallet and Google Wallet for cafés, juice bars, dessert shops and takeaways. Software Scanner included: use your phone, tablet or computer. No customer app required.";
    const canonicalUrl = "https://www.getpocketstamp.com/";
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", canonicalUrl);
    for (const [selector, content] of [
      ['meta[property="og:url"]', canonicalUrl],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', description],
      ['meta[name="twitter:title"]', title],
      ['meta[name="twitter:description"]', description],
    ])
      document.querySelector(selector)?.setAttribute("content", content);
    document.title =
      "PocketStamp – Wallet Loyalty That Works Alongside Your POS";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        "Loyalty in Apple Wallet and Google Wallet for cafés, juice bars, dessert shops and takeaways. Software Scanner included: use your phone, tablet or computer. No customer app required.",
      );
  }, []);

  return (
    <div className="mk-site">
      <Navigation />
      <main id="main-content">
        <section className="mk-hero">
          <div className="mk-container">
            <div className="mk-hero-copy">
              <p className="mk-eyebrow mk-eyebrow-pill">
                <span /> Wallet loyalty for repeat-visit independents
              </p>
              <h1>
                Digital loyalty,
                <br />
                <span>made simple.</span>
              </h1>
              <p className="mk-hero-intro">
                Give customers a branded loyalty card in Apple Wallet or Google
                Wallet.
              </p>
              <div className="mk-actions">
                <Button href={signupCta.href} arrow>
                  {signupCta.label}
                </Button>
              </div>
            </div>
            <HeroWalletVisual />
          </div>
        </section>
        <div className="mk-wallet-support">
          <div className="mk-container">
            <span>Built for the Wallet they already use.</span>
            <div>
              <span>
                <Wallet size={18} aria-hidden="true" /> Apple Wallet
              </span>
              <i aria-hidden="true" />
              <span>
                <Wallet size={18} aria-hidden="true" /> Google Wallet
              </span>
            </div>
          </div>
        </div>

        <section id="system" className="mk-section">
          <div className="mk-container">
            <div className="mk-brand-heading">
              <SectionHeading eyebrow="Your business. Your loyalty card." title="Build it your way." />
              <div>
                <p className="mk-lede">Upload your logo, choose your colours and reward, and watch your PocketStamp come together.</p>
                <div className="mk-build-cta"><Button href={signupCta.href} arrow>Build your PocketStamp</Button><small>Preview it before creating an account.</small></div>
              </div>
            </div>
            <BrandShowcase />
          </div>
        </section>

        <section id="retention" className="mk-section mk-tint">
          <div className="mk-container">
            <SectionHeading
              eyebrow="Automatic Wallet reminders"
              title="The right reminder. Automatically."
              centered
            >
              <p>
                Helpful reminders, triggered by customer progress and activity.
                PocketStamp handles the timing.
              </p>
            </SectionHeading>
            <RemindersStory />
          </div>
        </section>
        <section id="campaigns" className="mk-section">
          <div className="mk-container mk-split">
            <CampaignVisual />
            <div>
              <SectionHeading
                eyebrow="Campaigns"
                title="Reach your regulars whenever it matters."
              >
                <p>
                  For your own news, you’re in control. Write a message, choose
                  when it goes out and share offers, events or new arrivals
                  with your regulars through their Wallet card.
                </p>
              </SectionHeading>
              <CheckList
                items={[
                  "Schedule short promotional messages",
                  "Review your campaign history",
                  "See successful delivery counts",
                ]}
              />
              <p className="mk-provider-note">
                Promotional campaigns are available for Apple Wallet customers
                where this feature is enabled.
              </p>
            </div>
          </div>
        </section>

        <LocationAwareWalletStory />

        <section id="dashboard" className="mk-section mk-blue-tint">
          <div className="mk-container">
            <SectionHeading
              eyebrow="A clearer view of loyalty"
              title="See what paper cards never showed you."
              centered
            >
              <p>
                Your dashboard shows today’s joins, stamps, rewards, customer
                progress and scanner activity. Schedule Wallet updates, review
                campaign history and see successful delivery counts.
              </p>
            </SectionHeading>
            <DashboardVisual />
            <div className="mk-dashboard-link">
              <a href={signupCta.href} className="mk-text-link">
                Create your PocketStamp <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        </section>
        <section id="pilot" className="mk-section" aria-labelledby="homepage-pricing-title">
          <div className="mk-container">
            <div className="mk-offer">
              <div className="mk-offer-copy">
                <p className="mk-eyebrow">Simple business pricing</p>
                <h2 id="homepage-pricing-title">
                  Simple setup,
                  <br />
                  shaped around your business.
                </h2>
                <p>
                  Built for businesses that want to replace paper stamp cards without
                  asking customers to download another app.
                </p>
                <span className="mk-offer-platforms">
                  <Wallet size={17} /> Apple Wallet + Google Wallet
                </span>
              </div>
              <div className="mk-offer-package">
                <p className="mk-eyebrow">All software features included</p>
                <h3>
                  {pounds(pricing.monthly)}
                  <br />
                  <span>/month per location</span>
                </h3>
                <p>
                  Or {pounds(pricing.annual)}/year — one month free.
                  Every software feature included.
                </p>
                {vatQualifier && <p>{vatQualifier}</p>}
                <CheckList
                  items={[
                    "Branded Wallet card and join page",
                    "Join QR and scanner setup",
                    "Merchant dashboard",
                    "Wallet reminders and scheduled updates",
                  ]}
                />
                <Button href="/pricing" arrow>
                  View pricing
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="mk-section mk-tint">
          <div className="mk-container mk-faq-layout">
            <SectionHeading
              eyebrow="A few useful answers"
              title={
                <>
                  Good questions.
                  <br />
                  Simple answers.
                </>
              }
            >
              <p>From the first scan to the daily counter routine.</p>
              <a className="mk-text-link" href={salesHref}>
                Talk it through with us <ArrowUpRight size={16} />
              </a>
            </SectionHeading>
            <div className="mk-faq-list">
              {faqs.map(([question, answer]) => (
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
            <p className="mk-eyebrow">Ready when you are</p>
            <h2>
              Start bringing loyal customers
              <br />
              back this week.
            </h2>
            <p>
              Customers use Wallet. Staff keep using their till. PocketStamp
              handles loyalty — and gives customers timely reasons to return.
            </p>
            <Button href={signupCta.href} arrow>
              {signupCta.label}
            </Button>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
