import { SALES_EMAIL } from "../contactEmails.js";

export const salesHref = `mailto:${SALES_EMAIL}?subject=PocketStamp enquiry`;
// Building a card is anonymous; account and purchase gates remain in onboarding.
export const signupCta = { href: "/get-started", label: "Get started" };
export const pilotHref = `mailto:${SALES_EMAIL}?subject=PocketStamp business pilot`;

// Existing homepage content; birthday availability follows MerchantMarketing.
export const reminders = [
  ["Halfway", "You’re halfway to your reward."],
  ["Almost there", "Only one stamp away from your reward."],
  ["Reward ready", "Your reward is ready."],
  ["Birthday", "Happy Birthday! Today’s reward: Free coffee"],
  ["Win-back", "We miss you — pop back in soon."],
];

export const setupSteps = [
  [
    "Make it yours",
    "Add your logo, choose your colours and set a reward. Preview your card before creating an account.",
  ],
  [
    "Get your business ready",
    "Your dashboard, Join QR and printable assets are prepared after purchase. Software Scanner is included: use a phone, tablet or computer you already have.",
  ],
  [
    "Welcome them back",
    "Customers scan at the till to collect stamps. Wallet reminders and scheduled updates help bring them back.",
  ],
];

// Answers sourced from the existing homepage and the current merchant UI.
export const faqs = [
  ["Which businesses is PocketStamp for?", "Independent cafés, smoothie and juice bars, dessert shops and takeaways where customers return to a physical counter. Choose a reward you can honour and explain which purchases earn stamps. Staff scan the Wallet card separately from payment; delivery orders and POS purchases are not imported."],
  [
    "Do customers need to download an app?",
    "No separate loyalty app is required. Customers scan your Join QR, enter their name and email, verify with an email code, and save their branded card to Apple Wallet or Google Wallet.",
  ],
  [
    "How do customers collect stamps?",
    "Customers scan their Wallet loyalty card at the till. PocketStamp records the visit and updates their loyalty progress. When a reward is ready, staff can redeem it.",
  ],
  [
    "Can I keep my existing till?",
    "Yes. Your till stays unchanged. Software Scanner is included with PocketStamp: use a phone, tablet or computer you already have, with its camera in a supported browser.",
  ],
  [
    "What reminders can PocketStamp send?",
    "PocketStamp supports halfway, almost-there, reward-ready and win-back reminders. Birthday reminders are available when birthday rewards are enabled for your loyalty programme. The reminder experience shown here is in Apple Wallet.",
  ],
  [
    "Can I send my own updates?",
    "You can write a short message and choose when it should go out. Promotional campaigns are available for Apple Wallet customers where the feature is enabled. Your dashboard shows campaign history and successful delivery counts.",
  ],
  [
    "What does getting started involve?",
    "Start building your business’s card without an account. Save your setup, verify your email and choose a subscription. Your dashboard, Join QR and assets are prepared automatically.",
  ],
];
