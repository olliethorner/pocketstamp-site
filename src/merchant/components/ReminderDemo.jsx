import { useState } from "react";
import { ArrowRight, Cake, Clock, Coffee, Gift } from "lucide-react";
import { getReminderBehaviours } from "../utils/marketingPresentation.js";
import { MessagePreview } from "./VisualDemo.jsx";

const examples = [
  {
    label: "Halfway",
    trigger: "Halfway to a reward",
    message: "You’re halfway to your reward.",
    Icon: Coffee,
  },
  {
    label: "Almost there",
    trigger: "Close to the next reward",
    message: "Only one stamp away from your reward.",
    Icon: Coffee,
  },
  {
    label: "Reward ready",
    trigger: "A reward is available",
    message: "Your reward is ready.",
    Icon: Gift,
  },
  {
    label: "Birthday",
    trigger: "Their birthday comes around",
    message: "Happy Birthday! 🎉 Your birthday reward: Free coffee. Redeem your birthday reward by 14 December 2026.",
    Icon: Cake,
  },
  {
    label: "Win-back",
    trigger: "A while since their last visit",
    message: "We miss you — pop back in soon.",
    Icon: Clock,
  },
];

export default function ReminderDemo({ birthdayRewardsEnabled }) {
  const [selected, setSelected] = useState(0);
  const example = examples[selected];
  const birthdayUnavailable = selected === 3 && !birthdayRewardsEnabled;
  const behaviours = getReminderBehaviours(birthdayRewardsEnabled);
  return (
    <div className="ps-visual ps-visual-reminders">
      <div className="ps-visual-reminder-moments">
        <span className="ps-visual-eyebrow">Choose a customer moment</span>
        <div role="group" aria-label="Reminder examples">
          {examples.map(({ label, Icon }, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              <Icon size={18} aria-hidden="true" />
              <span>
                {label}
                {index === 3 && !birthdayRewardsEnabled && (
                  <small>When enabled</small>
                )}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <div className="ps-visual-reminder-result">
        <p className="ps-visual-trigger" role="status">
          <span>
            {birthdayUnavailable
              ? "When birthday rewards are enabled"
              : example.trigger}
          </span>
          <ArrowRight size={16} aria-hidden="true" />
          <strong>Example message</strong>
        </p>
        <MessagePreview message={example.message} />
        <p className="ps-visual-caption">
          {behaviours[selected][1]} Example wording; timing and appearance may
          vary.
        </p>
      </div>
    </div>
  );
}
