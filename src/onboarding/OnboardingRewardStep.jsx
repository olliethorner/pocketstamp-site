import { useState } from "react";
import { Minus, Plus, Check } from "lucide-react";
import WalletPreview from "./WalletPreview.jsx";
export default function OnboardingRewardStep({ draft, edit, errors, logo }) {
  const [example, setExample] = useState("empty");
  const [rewardExample, setRewardExample] = useState("cafe");
  const suggestions = { cafe: [9, "Free coffee"], smoothie: [8, "Free regular smoothie"], dessert: [6, "Free regular scoop"], takeaway: [6, "Free side"], other: [10, "£5 reward"] };
  const total = draft.rewardThreshold ?? 9;
  const preview = {
    ...draft,
    rewardThreshold: total,
    rewardText: draft.rewardText || "Your reward",
  };
  return (
    <div className="ob-editor-grid">
      <div className="ob-controls">
        <div className="ob-field">
          <label htmlFor="rewardThreshold">
            How many stamps earn a reward?
          </label>
          <div className="ob-stepper">
            <button
              type="button"
              onClick={() => edit("rewardThreshold", Math.max(1, total - 1))}
              aria-label="Fewer stamps"
              disabled={total === 1}
            >
              <Minus aria-hidden="true" size={20} />
            </button>
            <input
              id="rewardThreshold"
              name="rewardThreshold"
              type="number"
              inputMode="numeric"
              min="1"
              max="20"
              value={draft.rewardThreshold ?? ""}
              placeholder="9"
              onChange={(e) =>
                edit(
                  "rewardThreshold",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
              aria-invalid={!!errors.rewardThreshold}
              aria-describedby={
                errors.rewardThreshold
                  ? "reward-threshold-help reward-threshold-error"
                  : "reward-threshold-help"
              }
            />
            <button
              type="button"
              onClick={() => edit("rewardThreshold", Math.min(20, total + 1))}
              aria-label="More stamps"
              disabled={total === 20}
            >
              <Plus aria-hidden="true" size={20} />
            </button>
          </div>
          <p className="ob-field-hint" id="reward-threshold-help">
            Choose 1–20 stamps. The reward is ready as soon as they reach this
            number.
          </p>
          {errors.rewardThreshold && (
            <p className="ob-field-error" id="reward-threshold-error">
              {errors.rewardThreshold}
            </p>
          )}
        </div>
        <div className="ob-field">
          <label htmlFor="rewardText">What do they get?</label>
          <input
            id="rewardText"
            name="rewardText"
            value={draft.rewardText ?? ""}
            onChange={(e) =>
              edit("rewardText", e.target.value === "" ? null : e.target.value)
            }
            maxLength={300}
            placeholder="e.g. Free regular smoothie"
            aria-invalid={!!errors.rewardText}
            aria-describedby={errors.rewardText ? "reward-error" : undefined}
          />
          {errors.rewardText && (
            <p className="ob-field-error" id="reward-error">
              {errors.rewardText}
            </p>
          )}
        </div>
        {(!draft.rewardThreshold || !draft.rewardText) && (
          <div className="ob-suggestion">
            <label htmlFor="reward-example">Choose an example, or write your own</label>
            <select id="reward-example" value={rewardExample} onChange={e => setRewardExample(e.target.value)}>
              <option value="cafe">Café · 9 stamps · Free coffee</option>
              <option value="smoothie">Smoothie / juice · 8 stamps · Free regular smoothie</option>
              <option value="dessert">Ice cream / dessert · 6 stamps · Free regular scoop</option>
              <option value="takeaway">Takeaway · 6 stamps · Free side</option>
              <option value="other">Other · 10 stamps · £5 reward (change currency if needed)</option>
            </select>
            <button
              type="button"
              className="ob-text-button"
              onClick={() => {
                if (draft.rewardThreshold === null) edit("rewardThreshold", suggestions[rewardExample][0]);
                if (!draft.rewardText) edit("rewardText", suggestions[rewardExample][1]);
              }}
            >
              <Check size={16} aria-hidden="true" /> Use this suggestion
            </button>
            <small>Examples aren’t saved until you choose them.</small>
          </div>
        )}
        <div className="ob-birthday-option">
          <h3>Birthday reward <small>Optional</small></h3>
          {draft.birthdayRewardsEnabled === true ? <>
            <p>{draft.industryCategory ? "This saved setup includes birthday rewards using your programme reward, separate from normal stamps." : "This saved setup includes the original free coffee birthday offer, separate from normal stamps. Keep it only if you intend to offer a free coffee."}</p>
            <button type="button" className="ob-text-button" onClick={() => edit("birthdayRewardsEnabled", false)}>{draft.industryCategory ? "Remove the birthday offer" : "Remove the free coffee birthday offer"}</button>
          </> : <p>After activation, enable birthday rewards in Loyalty settings to offer your configured reward on a customer’s birthday. Normal stamps stay unchanged. Customers can optionally share their birthday when joining.</p>}
        </div>
        <p className="ob-field-hint">Decide which purchases qualify and explain the rule to customers and staff. Stamps are added by staff scanning the card; PocketStamp does not check basket contents or import till purchases.</p>
        <div className="ob-reward-sentence">
          Collect <strong>{total} stamps</strong>. Reward: {" "}
          <strong>{preview.rewardText}</strong>.
        </div>
      </div>
      <div className="ob-preview-stage">
        <div className="ob-preview-topline">
          <span>Watch their progress</span>
        </div>
        <WalletPreview
          draft={preview}
          logo={logo}
          progress={
            example === "ready"
              ? total
              : example === "almost"
                ? Math.max(0, total - 1)
                : 0
          }
        />
        <div className="ob-segmented" aria-label="Example stamp progress">
          {[
            ["empty", "Empty"],
            ["almost", "Almost there"],
            ["ready", "Reward ready"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={example === id}
              onClick={() => setExample(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
