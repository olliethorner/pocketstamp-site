import { useEffect, useState, useSyncExternalStore } from "react";
import { createCommercialStore } from "./commercialState.js";
import { CommercialBilling, CommercialDecision } from "./CommercialReview.jsx";
import { Check, ArrowUpRight } from "lucide-react";
import {
  includedFeatures,
} from "../marketing/pricingContent.js";
import TaxLocation from "./TaxLocation.jsx";
import ExperienceReview from "./ExperienceReview.jsx";
import CafeLogo from "./CafeLogo.jsx";
import CustomerJourneyPreview from "./CustomerJourneyPreview.jsx";
import { themeContent } from "./onboardingContent.js";
import { industryFor, returnFrequency } from "./industryReminders.js";
export default function OnboardingReviewStep({
  saved,
  experience,
  logo,
  syncing,
  onSurface,
  draft,
  edit,
  onEdit,
  errors,
  ready,
  commercialApi,
  billingApi,
  coordinator,
  onBusy,
}) {
  const [commercialStore] = useState(() => createCommercialStore({ api: commercialApi, write: fn => coordinator.write(fn) }));
  const commercial = useSyncExternalStore(commercialStore.subscribe, commercialStore.getSnapshot);
  useEffect(() => {
    void commercialStore.start({ id: saved.id, draftRevision: saved.revision, experienceRevision: experience.revision, cadence: saved.billingCadence });
    return () => commercialStore.stop();
  }, [commercialStore, saved.id, saved.revision, experience.revision, saved.billingCadence]);
  useEffect(() => { commercialStore.update({ id: saved.id, draftRevision: saved.revision, experienceRevision: experience.revision, cadence: saved.billingCadence, ready }); }, [commercialStore, saved.id, saved.revision, experience.revision, saved.billingCadence, ready]);
  useEffect(() => { onBusy(["preparing", "checking"].includes(commercial.status)); return () => onBusy(false); }, [commercial.status, onBusy]);
  return (
    <>
      {(saved.cafeLocation || saved.birthdayRewardsEnabled) && <p className="ob-notice">{saved.cafeLocation ? "Business location saved for nearby Wallet relevance. " : ""}{saved.birthdayRewardsEnabled ? (saved.industryCategory ? "Birthday rewards enabled using your programme reward, separate from normal stamps." : "Original free coffee birthday offer enabled — separate from the normal stamp reward.") : ""}</p>}
      {syncing && (
        <p className="ob-notice" role="status">
          Saving your latest changes. The previews below show your last
          confirmed setup.
        </p>
      )}
      {!experience.logoAssetId && saved.state === "review_ready" && (
        <section className="ob-readiness-action">
          <div>
            <h2>Add your business logo to finish your PocketStamp.</h2>
            <p>
              Your design is saved. One logo brings all three parts together.
            </p>
          </div>
          <button
            type="button"
            className="ob-button"
            onClick={() => onSurface("wallet")}
          >
            Add logo
          </button>
        </section>
      )}
      {experience.logoAssetId && logo.status === "error" && (
        <section className="ob-notice" role="alert">
          <p>
            We couldn’t confirm your logo. Return to Your experience to load it
            again.
          </p>
          <button
            type="button"
            className="ob-text-button"
            onClick={() => onSurface("wallet")}
          >
            Check logo
          </button>
        </section>
      )}
      {saved.state !== "review_ready" && (
        <section className="ob-readiness-action">
          <div>
            <h2>A few details will finish your PocketStamp.</h2>
            <p>
              {!saved.cafeName
                ? "Add your business name."
                : saved.reminderContractVersion === 1 && !saved.industryCategory
                  ? "Choose your business type."
                : !saved.rewardThreshold || !saved.rewardText
                  ? "Choose the reward your customers will earn."
                  : "Choose your billing preference below."}
            </p>
          </div>
          {(!saved.cafeName || (saved.reminderContractVersion === 1 && !saved.industryCategory) || !saved.rewardThreshold || !saved.rewardText) && (
            <button
              type="button"
              className="ob-button"
              onClick={() => onEdit(!saved.cafeName || (saved.reminderContractVersion === 1 && !saved.industryCategory) ? "cafe" : "loyalty")}
            >
              {!saved.cafeName || (saved.reminderContractVersion === 1 && !saved.industryCategory) ? "Edit business" : "Edit reward"}
            </button>
          )}
        </section>
      )}
      <ExperienceReview
        draft={saved}
        experience={experience}
        logo={logo}
        onEdit={onSurface}
      />
      <div className="ob-review-grid ob-review-summary">
        <div>
          <div className="ob-review-details">
            <div>
              <CafeLogo
                draft={saved}
                logo={logo}
                className="ob-review-cafe-logo"
              />
              <span className="ob-eyebrow">Your business</span>
              <h2>{saved.cafeName || "Add your business name"}</h2>
              {saved.industryCategory && <p>{industryFor(saved.industryCategory)?.label} · {returnFrequency(saved.industryCategory,saved.expectedReturnDays)}</p>}
              <button
                type="button"
                className="ob-text-button"
                onClick={() => onEdit("cafe")}
              >
                Edit business <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
            <div>
              <span className="ob-eyebrow">Your reward</span>
              <p>
                Collect <strong>{saved.rewardThreshold || "…"} stamps</strong>{" "}
                to earn <strong>{saved.rewardText || "your reward"}</strong>.
              </p>
              <button
                type="button"
                className="ob-text-button"
                onClick={() => onEdit("loyalty")}
              >
                Edit reward <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
            <div>
              <span className="ob-eyebrow">Your style</span>
              <p>
                {
                  themeContent.find(
                    ([id]) => id === saved.brandingThemeMode,
                  )?.[1]
                }
              </p>
              <button
                type="button"
                className="ob-text-button"
                onClick={() => onEdit("branding")}
              >
                Edit design <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
          {commercial.data?.pricing.some(p=>p.taxTreatment==='stripe_tax') && <TaxLocation draft={draft} edit={edit} disabled={['preparing','checking'].includes(commercial.status)} />}
          <CommercialBilling state={commercial} draft={draft} saved={saved} edit={edit} errors={errors} />
        </div>
        <aside className="ob-review-brand-summary">
          <CafeLogo draft={saved} logo={logo} className="ob-upload-logo" />
          <h2>{saved.cafeName || "Your business"}</h2>
          <p>One business. One logo. A lovely reason to return.</p>
          <span className="ob-provider-note">
            Apple Wallet + Google Wallet supported.
          </span>
        </aside>
      </div>
      <section className="ob-included">
        <h2>Everything your loyalty needs.</h2>
        <div>
          {includedFeatures.slice(0, 5).map(([title, copy]) => (
            <article key={title}>
              <Check size={18} aria-hidden="true" />
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <CustomerJourneyPreview draft={saved} summary />
      <CommercialDecision billingApi={billingApi} state={commercial} store={commercialStore} ready={ready} />
    </>
  );
}
