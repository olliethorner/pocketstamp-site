import { useRef } from "react";
import { Wallet, Smartphone, ScanLine } from "lucide-react";
import OnboardingBrandingStep from "./OnboardingBrandingStep.jsx";
import LogoUpload from "./LogoUpload.jsx";
import ColourControl from "./ColourControl.jsx";
import JoinPagePreview from "./JoinPagePreview.jsx";
import PosterPreview from "./PosterPreview.jsx";
import CustomerJourneyPreview from "./CustomerJourneyPreview.jsx";
import { labels, headlines } from "./experienceContract.js";
import { joinContent, surfaceTheme } from "./experiencePresentation.js";
const surfaces = [
  ["wallet", "Wallet card", Wallet],
  ["join", "Join page", Smartphone],
  ["poster", "Business poster", ScanLine],
];
export default function OnboardingExperienceStep({
  draft,
  edit,
  errors,
  state,
  store,
  logo,
  surface,
  setSurface,
}) {
  return <ExperienceEditor draft={draft} edit={edit} errors={errors}
    experience={{...state.draft, ...state.local}} experienceErrors={state.errors}
    editExperience={store.edit} logo={logo} surface={surface} setSurface={setSurface}
    logoControl={<LogoUpload draft={draft} state={state} store={store} logo={logo} />} />;
}

// Shared editor view; no authentication, storage or API operations live here.
export function ExperienceEditor({draft, edit, errors, experience, experienceErrors,
  editExperience, logo, surface, setSurface, logoControl = null}) {
  const tabs = useRef([]);
  const theme = surfaceTheme(
    draft,
    experience,
    surface === "poster" ? "poster" : "join",
  );
  const control = (field, fallback) => (
    <ColourControl
      field={field}
      fallback={fallback}
      draft={experience}
      edit={editExperience}
      errors={experienceErrors}
      labelMap={labels}
    />
  );
  return (
    <>
      {logoControl}
      <div
        className="ob-surface-tabs"
        role="tablist"
        aria-label="Customer experience surfaces"
        onKeyDown={(e) => {
          const current = surfaces.findIndex(([id]) => id === surface);
          let next;
          if (e.key === "ArrowRight") next = (current + 1) % surfaces.length;
          if (e.key === "ArrowLeft") next = (current + surfaces.length - 1) % surfaces.length;
          if (e.key === "Home") next = 0;
          if (e.key === "End") next = surfaces.length - 1;
          if (next !== undefined) {
            e.preventDefault();
            setSurface(surfaces[next][0]);
            tabs.current[next]?.focus();
          }
        }}
      >
        {surfaces.map(([id, label, Icon], index) => (
          <button
            ref={(el) => {
              tabs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={surface === id}
            aria-controls={`ob-surface-${id}`}
            id={`ob-tab-${id}`}
            tabIndex={surface === id ? 0 : -1}
            key={id}
            onClick={() => setSurface(id)}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <section
        id={`ob-surface-${surface}`}
        role="tabpanel"
        aria-labelledby={`ob-tab-${surface}`}
        tabIndex={0}
      >
        {surface === "wallet" ? (
          <OnboardingBrandingStep
            draft={draft}
            edit={edit}
            errors={errors}
            logo={logo}
          />
        ) : (
          <div className="ob-editor-grid ob-experience-editor">
            <div className="ob-controls">
              <section className="ob-surface-controls">
                <h2>{surface === "join" ? "Page style" : "Poster style"}</h2>
                <p className="ob-field-hint">
                  {surface === "join"
                    ? "A warm welcome before their first stamp."
                    : "One lovely poster for your business counter."}
                </p>
                {control(`${surface}BackgroundColor`, theme.background)}
                {control(`${surface}AccentColor`, theme.accent)}
                <p className="ob-field-hint">
                  Automatic accent follows your signature colour. Choose a
                  colour here to make it your own.
                </p>
              </section>
              {surface === "join" ? (
                <>
                  <fieldset className="ob-surface-controls">
                    <legend>Logo presentation</legend>
                    <div className="ob-segmented">
                      {[
                        ["plain", "Plain"],
                        ["tile", "On a tile"],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={
                            experience.joinLogoPresentation === value
                          }
                          onClick={() =>
                            editExperience("joinLogoPresentation", value)
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <section className="ob-surface-controls">
                    <h2>Welcome message</h2>
                    <p className="ob-field-hint">
                      A little hello, in your business’s voice.
                    </p>
                    {[
                      ["joinHeading", "Heading", 72, joinContent.heading],
                      [
                        "joinSupportingText",
                        "Supporting text",
                        160,
                        "Make yourself at home. Your next reward starts here.",
                      ],
                    ].map(([field, label, limit, placeholder]) => (
                      <div className="ob-field" key={field}>
                        <label htmlFor={field}>{label}</label>
                        <input
                          id={field}
                          maxLength={limit}
                          placeholder={placeholder}
                          value={experience[field] ?? ""}
                          aria-invalid={!!experienceErrors[field]}
                          aria-describedby={`${field}-hint${experienceErrors[field] ? ` ${field}-error` : ""}`}
                          onChange={(e) =>
                            editExperience(field, e.target.value || null)
                          }
                        />
                        <p id={`${field}-hint`} className="ob-field-hint">
                          {field === "joinHeading"
                            ? "Leave blank to use the original welcome."
                            : "Optional. Your reward and customer choices appear separately."}
                        </p>
                        {experienceErrors[field] && (
                          <p className="ob-field-error" id={`${field}-error`}>
                            {experienceErrors[field]}
                          </p>
                        )}
                      </div>
                    ))}
                  </section>
                </>
              ) : (
                <fieldset className="ob-surface-controls ob-poster-headlines">
                  <legend>Your headline</legend>
                  {Object.entries(headlines).map(([id, lines]) => (
                    <label
                      key={id}
                      className={
                        experience.posterHeadlineId === id ? "is-selected" : ""
                      }
                    >
                      <input
                        type="radio"
                        name="posterHeadline"
                        checked={experience.posterHeadlineId === id}
                        onChange={() => editExperience("posterHeadlineId", id)}
                      />
                      <span>{lines.join(" ")}</span>
                    </label>
                  ))}
                  <p className="ob-field-hint">
                    The QR will be added when your PocketStamp goes live.
                  </p>
                </fieldset>
              )}
              {theme.adjusted && (
                <p className="ob-readability-note">
                  We’ve adjusted the preview accent so every detail stays easy
                  to read.
                </p>
              )}
            </div>
            <div className="ob-preview-stage ob-surface-preview">
              <div className="ob-preview-topline">
                <span>
                  {surface === "join"
                    ? "Their first hello."
                    : "From counter to customer."}
                </span>
                <span className="ob-preview-badge">Live preview</span>
              </div>
              {surface === "join" ? (
                <JoinPagePreview
                  draft={draft}
                  experience={experience}
                  logo={logo}
                />
              ) : (
                <PosterPreview
                  draft={draft}
                  experience={experience}
                  logo={logo}
                />
              )}
            </div>
          </div>
        )}
      </section>
      <CustomerJourneyPreview draft={draft} summary />
    </>
  );
}
