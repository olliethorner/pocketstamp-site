import { headlines } from "./experienceContract.js";
import { labels } from "./onboardingContract.js";
import { themeContent } from "./onboardingContent.js";
function display(field, value) {
  if (field === "posterHeadlineId")
    return headlines[value]?.join(" ") || "Poster headline";
  if (field === "joinLogoPresentation")
    return value === "tile" ? "On a tile" : "Plain";
  if (field === "logoAssetId") return value === null ? "No logo" : "Business logo";
  if (value === null) return "Automatic / not set";
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (field === "brandingThemeMode")
    return themeContent.find(([id]) => id === value)?.[1] || "Style";
  if (field === "resumeStep")
    return {
      cafe: "Your business",
      loyalty: "Your reward",
      branding: "Your experience",
      review: "Review",
    }[value];
  return String(value);
}
export default function ConflictRecovery({
  conflicts,
  resolve,
  labelMap = labels,
}) {
  if (!Object.keys(conflicts).length) return null;
  return (
    <section className="ob-conflict" role="alert" aria-label="Resolve changes">
      <h2>Your setup changed in another tab.</h2>
      <p>
        We’ve loaded the latest saved version and kept your edits. Choose which
        details you’d like to keep.
      </p>
      {Object.entries(conflicts).map(([field, values]) => (
        <fieldset key={field}>
          <legend>{labelMap[field]}</legend>
          <div>
            {[
              ["mine", "Keep my edit", values.mine],
              ["latest", "Use saved version", values.latest],
            ].map(([choice, label, value]) => (
              <button
                type="button"
                key={choice}
                onClick={() => resolve(field, choice)}
              >
                <strong>{label}</strong>
                <span>{display(field, value)}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </section>
  );
}
