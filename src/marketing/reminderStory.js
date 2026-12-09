// Marketing fixtures copied from the production reminder templates. No services.
// Sources: backend server.js REMINDER_TRIGGER_MESSAGES; reminderProcessor.js.
export const REMINDER_DURATION = 24000;
export const REMINDER_MOMENTS = Object.freeze([
  { id: "halfway", label: "Halfway", description: "Five stamps. A little encouragement.",
    message: "You’re halfway to your reward.", start: 0, before: 4, stamps: 5,
    cause: "Halfway to a favourite.", detail: "Alex reaches 5 of 9 stamps.", timing: "Next morning · 7:30", icon: "progress" },
  { id: "almost_there", label: "Almost there", description: "One visit from a free coffee.",
    message: "Only one stamp away from your reward.", start: 4600, before: 7, stamps: 8,
    cause: "One more visit to go.", detail: "Alex reaches 8 of 9 stamps.", timing: "Next morning · 7:30", icon: "progress" },
  { id: "reward_ready", label: "Reward ready", description: "A reward worth coming back for.",
    message: "Your reward is ready.", start: 9200, before: 8, stamps: 9,
    cause: "Nine stamps. One lovely reward.", detail: "Alex completes the loyalty card.", timing: "Next morning · 7:30", icon: "gift" },
  { id: "birthday", label: "Birthday", description: "When enabled, with a birthday shared.",
    message: "Happy Birthday! 🎉 Your birthday reward: Free coffee. Redeem your birthday reward by 14 December 2026.", start: 13800, before: 9, stamps: 9,
    cause: "And on their birthday…", detail: "Birthday rewards enabled · Alex shared a birthday.", timing: "8 December · 9:00", icon: "birthday" },
  { id: "win_back", label: "Win-back", description: "A welcome back after 30 days away.",
    message: "We miss you — pop back in soon.", start: 18400, before: 3, stamps: 3,
    cause: "When it’s been a little while.", detail: "30 days since Alex’s last loyalty activity.", timing: "Next morning · 7:30", icon: "return" },
]);
export function reminderStoryFrame(elapsed, { reducedMotion = false, selected = null } = {}) {
  const t = ((elapsed % REMINDER_DURATION) + REMINDER_DURATION) % REMINDER_DURATION;
  const index = reducedMotion ? (selected ?? 2) : Math.max(0, REMINDER_MOMENTS.findLastIndex(moment => t >= moment.start));
  const moment = REMINDER_MOMENTS[index];
  const local = reducedMotion ? 2200 : t - moment.start;
  return {
    index, moment, stamps: local < 700 ? moment.before : moment.stamps,
    notification: reducedMotion || local >= 1800,
    timeCue: reducedMotion || local >= 1200,
    fading: !reducedMotion && t >= 23400,
  };
}
