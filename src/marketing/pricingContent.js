import { marketFor } from "../markets/market.js";
// Approved commercial offer. PocketStamp is not currently VAT registered.
// Approved to launch without a VAT qualifier; keep public wording central here.
export const vatQualifier = "";
export const pricing = Object.freeze({
  monthly: marketFor("GB").monthlyAmount / 100,
  annual: marketFor("GB").annualAmount / 100,
});
export const pounds = (amount) => `£${amount}`;
export const annualSaving = pricing.monthly * 12 - pricing.annual;

export const includedFeatures = [
  [
    "Digital loyalty",
    "Your branded loyalty card in Apple Wallet or Google Wallet, with digital stamps, reward progress and redemption.",
  ],
  [
    "Customer reminders",
    "Halfway, almost-there, reward-ready and win-back reminders where supported. Birthday rewards when enabled for your programme.",
  ],
  [
    "Marketing tools",
    "Schedule promotional messages, review campaign history and see delivery counts. Promotional campaigns are available for Apple Wallet customers where enabled.",
  ],
  [
    "Merchant dashboard",
    "View loyalty customers, stamp progress, rewards and recent activity.",
  ],
  [
    "Software Scanner included",
    "Use a phone, tablet or computer you already have to scan Wallet cards, collect stamps and confirm reward redemption. Use its camera in a supported browser.",
  ],
  [
    "Getting started",
    "Your business branding, Wallet card, join page and Join QR, with help configuring your dashboard and scanner workflow.",
  ],
];

export const pricingFaqs = [
  [
    "Can I pay monthly?",
    `Yes. PocketStamp costs ${pounds(pricing.monthly)} per month per location, with every software feature included.`,
  ],
  [
    "What happens if I pay annually?",
    `Pay ${pounds(pricing.annual)} per location for 12 months, giving you one month free compared with paying monthly for a year.`,
  ],
  [
    "Are all software features included?",
    "Yes. Your subscription includes the complete PocketStamp product, including marketing, reminders and your dashboard. Feature availability depends on supported Wallet capabilities and your business’s configuration.",
  ],
  [
    "What do I need to scan loyalty cards?",
    "Use a phone, tablet or computer you already have, with its camera in a supported browser. Software Scanner is included with your subscription.",
  ],
  [
    "Does PocketStamp support both Wallets?",
    "Yes. Customers can add their loyalty card to Apple Wallet or Google Wallet. Reminder and campaign availability and notification behaviour vary by provider and configuration.",
  ],
  [
    "Can I keep my existing till?",
    "Yes. Your till stays unchanged. Scan Wallet cards separately from payment using a phone, tablet or computer you already have, with its camera in a supported browser.",
  ],
];

export function marketPricing(country) {
  const market = marketFor(country);
  if (!market) throw Error("Unsupported market");
  const monthly = market.monthlyAmount / 100, annual = market.annualAmount / 100;
  const money = amount => new Intl.NumberFormat(market.locale, {style:"currency",currency:market.currency,maximumFractionDigits:0}).format(amount);
  return { country, monthly, annual, annualSaving: monthly * 12 - annual, money,
    faqs: country === "GB" ? pricingFaqs : [
      ["What does PocketStamp cost in the United States?", `${money(monthly)} per month or ${money(annual)} per year per location. Prices exclude applicable sales tax, shown before payment. No setup fee and no trial.`],
      ["What does annual billing save?", `Save ${money(monthly * 12 - annual)} compared with twelve monthly payments—effectively one month free.`],
      pricingFaqs[3],
      pricingFaqs[4],
    ] };
}
