import { RotateCcw } from "lucide-react";
import { labels } from "./onboardingContract.js";
import { parseCssColor } from "./onboardingPreviewTheme.js";
function hex(value) {
  return (
    "#" +
    (parseCssColor(value) || [47, 109, 246])
      .map((v) => Math.round(v).toString(16).padStart(2, "0"))
      .join("")
  );
}
export default function ColourControl({
  field,
  draft,
  edit,
  errors,
  fallback,
  labelMap = labels,
}) {
  const value = draft[field];
  return (
    <div className="ob-colour-field">
      <label htmlFor={field}>
        {labelMap[field]}
        <small>{value === null ? "Automatic" : "Your colour"}</small>
      </label>
      <div className="ob-colour-inputs">
        <input
          type="color"
          aria-label={`${labelMap[field]} picker`}
          value={/^#[a-f\d]{6}$/i.test(value || "") ? value : hex(fallback)}
          onChange={(e) => edit(field, e.target.value)}
        />
        <input
          id={field}
          aria-label={labelMap[field]}
          type="text"
          spellCheck="false"
          aria-invalid={!!errors[field]}
          aria-describedby={errors[field] ? `${field}-error` : undefined}
          value={value ?? ""}
          placeholder={hex(fallback)}
          maxLength={7}
          onChange={(e) =>
            edit(field, e.target.value === "" ? null : e.target.value)
          }
        />
        <button
          type="button"
          className="ob-icon-button"
          title="Use automatic colour"
          aria-label={`Reset ${labelMap[field].toLowerCase()} to automatic`}
          onClick={() => edit(field, null)}
          disabled={value === null}
        >
          <RotateCcw size={15} aria-hidden="true" />
        </button>
      </div>
      {errors[field] && (
        <p className="ob-field-error" id={`${field}-error`}>
          {errors[field]}
        </p>
      )}
    </div>
  );
}
