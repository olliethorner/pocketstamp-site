import { useEffect, useRef, useState } from "react";
import OnboardingLayout from "./OnboardingLayout.jsx";
import OnboardingCafeStep from "./OnboardingCafeStep.jsx";
import OnboardingRewardStep from "./OnboardingRewardStep.jsx";
import OnboardingBrandingStep from "./OnboardingBrandingStep.jsx";
import OnboardingExperienceStep from "./OnboardingExperienceStep.jsx";
import LogoUpload from "./LogoUpload.jsx";
import { stepErrors, validateChanges } from "./onboardingContract.js";
import { validateChanges as validateExperience } from "./experienceContract.js";
import { validateLogo } from "./experienceApi.js";
import {
  anonymousSteps,
  freshAnonymous,
  loadAnonymous,
  resumeAnonymous,
  saveAnonymous,
} from "./anonymousDraft.js";
import OnboardingAuthScreen from "./OnboardingAuthScreen.jsx";
const contents = [
  {
    id: "cafe",
    label: "Your business",
    eyebrow: "Build your PocketStamp",
    title: "Create your business loyalty card",
    description: "Let’s start with your business.",
  },
  {
    id: "loyalty",
    label: "Your reward",
    eyebrow: "Give them a reason to return",
    title: "Make their next visit worth looking forward to.",
    description: "A simple reward. A little thank you. More familiar faces.",
  },
  {
    id: "branding",
    label: "Make it yours",
    eyebrow: "Made for your business",
    title: "Make it unmistakably yours.",
    description: "Your logo. Your colours. Your PocketStamp.",
  },
  {
    id: "customer",
    label: "Customer experience",
    eyebrow: "Their first hello",
    title: "This is what your customers will see",
    description:
      "Your welcome is ready. Make it your own, or keep things simple.",
  },
  {
    id: "save",
    label: "Save",
    eyebrow: "Made by you",
    title: "Save your PocketStamp",
    description:
      "Create your account to save everything you’ve just made and continue to launch.",
  },
];
export default function AnonymousBuilder({
  auth,
  onSignIn,
  onComplete,
  initialMessage,
}) {
  const [entry, setEntry] = useState(null),
    [errors, setErrors] = useState({}),
    [error, setError] = useState(null),
    [resumeMessage, setResumeMessage] = useState(""),
    [readAttempt, setReadAttempt] = useState(0),
    [saveStatus, setSaveStatus] = useState("idle"),
    [busy, setBusy] = useState(false),
    [logoUrl, setLogoUrl] = useState(null),
    [uploadError, setUploadError] = useState(null),
    [surface, setSurface] = useState("join");
  const latest = useRef(null),
    pending = useRef(Promise.resolve()),
    revision = useRef(0),
    sequence = useRef(0);
  useEffect(() => {
    let active = true;
    void loadAnonymous()
      .then((value) => {
        if (active) {
          const data = value || freshAnonymous();
          if (!value && new URLSearchParams(window.location.search).get("country") === "US") {
            data.draft.operatingCountry = "US"; data.draft.locationTimezone = null;
          }
          latest.current = data;
          revision.current = data.revision;
          setEntry(data);
          setError(null);
          setSaveStatus(value ? "saved" : "idle");
        }
      })
      .catch((e) => {
        if (active) setError(e.message || "local_unavailable");
      });
    return () => {
      active = false;
    };
  }, [readAttempt]);
  const blob = entry?.logo;
  // Object URLs are external resources, acquired and revoked with the effect.
  useEffect(() => {
    if (!blob) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize a revoked external object URL.
      setLogoUrl(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    setLogoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  useEffect(() => {
    if (saveStatus !== "saving" && saveStatus !== "error") return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveStatus]);
  function update(change) {
    const next = { ...latest.current, ...change };
    latest.current = next;
    setEntry(next);
    const operation = ++sequence.current;
    setSaveStatus("saving");
    pending.current = pending.current
      .catch(() => {}) // A failed transaction must not poison later edits/retry.
      .then(async () => {
        const saved = await saveAnonymous({
          ...next,
          revision: revision.current,
        });
        revision.current = saved.revision;
        if (operation === sequence.current) {
          setError(null);
          setSaveStatus("saved");
        }
      })
      .catch((e) => {
        if (operation === sequence.current) {
          setError(e.message || "local_unavailable");
          setSaveStatus("error");
        }
        throw e;
      });
    void pending.current.catch(() => {});
    return pending.current;
  }
  const edit = (field, value) => {
    setErrors({});
    void update({ draft: { ...latest.current.draft, [field]: value } }).catch(
      () => {},
    );
  };
  const experienceEdit = (field, value) => {
    setErrors({});
    void update({
      experience: { ...latest.current.experience, [field]: value },
    }).catch(() => {});
  };
  async function upload(file) {
    setBusy(true);
    setUploadError(null);
    try {
      validateLogo(file);
      const image = await createImageBitmap(file);
      const valid =
        image.width > 0 &&
        image.height > 0 &&
        image.width * image.height <= 25000000;
      image.close();
      if (!valid) throw Object.assign(Error(), { code: "image_dimensions" });
      await update({ logo: file });
    } catch (e) {
      if (!e.message?.startsWith("local_")) setUploadError(e.code || "invalid_image");
    } finally {
      setBusy(false);
    }
  }
  async function move(next) {
    if (!entry || busy) return;
    const index = anonymousSteps.indexOf(next),
      current = anonymousSteps.indexOf(entry.step);
    if (index > current) {
      const missing = {
        ...validateChanges(entry.draft).errors,
        ...validateExperience(entry.experience).errors,
      };
      for (const step of anonymousSteps.slice(0, index))
        Object.assign(missing, stepErrors(step, entry.draft));
      if (Object.keys(missing).length) {
        setErrors(missing);
        return;
      }
    }
    setBusy(true);
    try {
      await update({ step: next });
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      /* Durable local error is displayed below. */
    } finally {
      setBusy(false);
    }
  }
  async function resumeSavedSetup() {
    if (busy) return;
    setBusy(true);
    try {
      const data = await resumeAnonymous();
      latest.current = data;
      revision.current = data.revision;
      setEntry(data);
      setError(null);
      setSaveStatus("saved");
      if (data.auth?.mode === "verify")
        setResumeMessage("Your setup is ready to continue. Send a new email code below, or sign in if you already verified.");
    } catch (e) {
      setError(e.message || "local_unavailable");
    } finally {
      setBusy(false);
    }
  }
  if (!entry && error) return <OnboardingLayout><section className="ob-error-banner" role="alert">
    <h2>{error === "local_expired" ? "Your saved setup is ready to resume." : "Your browser setup needs a check."}</h2>
    <p>{error === "local_upgrade_blocked"
      ? "Another PocketStamp tab is using the older browser setup. Save or copy any unsaved edits in your other PocketStamp tabs, then close them and retry here. Your saved setup has not been changed. Do not clear site data."
      : error === "local_expired"
        ? "We found your setup from more than seven days ago. Resume it to keep your business details, card design and progress."
      : ["local_invalid", "local_version"].includes(error)
        ? "The saved browser setup is incompatible or could not be read safely. It has been retained unchanged. Contact support before clearing site data."
        : "We couldn’t read your browser setup. Keep this page open and allow site storage, then retry. No saved setup has been replaced."}</p>
    {error === "local_expired"
      ? <button className="ob-button" disabled={busy} onClick={resumeSavedSetup}>{busy ? "Resuming your setup…" : "Resume saved setup"}</button>
      : <button className="ob-text-button" disabled={busy} onClick={() => { setError(null); setReadAttempt(n => n + 1); }}>Retry reading browser setup</button>}
  </section></OnboardingLayout>;
  if (!entry)
    return (
      <OnboardingLayout>
        <p role="status">Getting your card ready…</p>
      </OnboardingLayout>
    );
  const draft = entry.draft,
    logo = { status: logoUrl ? "ready" : "missing", url: logoUrl };
  const state = {
    draft: { ...entry.experience, logoAssetId: blob ? "local-preview" : null },
    local: {},
    errors,
    upload: { phase: busy ? "processing" : "idle", error: uploadError },
  };
  const store = {
    edit: experienceEdit,
    upload,
    remove: () => update({ logo: null }),
    retryUpload: () => {},
    refresh: async () => {},
    retryLogo: () => {},
  };
  return (
    <OnboardingLayout
      step={entry.step}
      contentItems={contents}
      localDraft
      onSignIn={async () => {
        if (busy) return;
        try {
          // Edits may arrive while an earlier write is waiting for storage.
          // Leave the editor only once the current queue has settled.
          let queued;
          do { queued = pending.current; await queued; } while (queued !== pending.current);
          onSignIn();
        }
        catch { /* The visible storage error keeps unsaved input on this page. */ }
      }}
      onStep={move}
      onContinue={() =>
        move(
          anonymousSteps[Math.min(anonymousSteps.indexOf(entry.step) + 1, 4)],
        )
      }
      busy={busy}
      blocked={!!error}
      state={{ draft, conflicts: {}, status: saveStatus }}
    >
      {initialMessage && entry.step !== "save" && (
        <p className="ob-notice" role="alert">
          {initialMessage}
        </p>
      )}
      <p className="ob-field-hint" role="status">
        {saveStatus === "saving" ? "Saving in this browser…" : saveStatus === "error"
          ? "Changes are not saved. Keep this page open."
          : saveStatus === "saved" ? "Saved in this browser, not yet to your account."
          : "Your setup will be kept in this browser until you save it to your account."}
      </p>
      {error && (
        <section className="ob-error-banner" role="alert">
          <h2>Your browser setup needs a check.</h2>
          <p>
            {error === "local_conflict"
              ? "This setup changed in another tab. Your edits are still on this page; the other tab’s saved copy has not been overwritten. Copy any unsaved changes before opening the latest saved setup."
              : error === "local_quota"
                ? "This browser has no room to save these changes. Keep this page open. Free space without clearing PocketStamp site data, then retry."
                : error === "local_invalid"
                  ? "These changes could not be stored in the browser draft format. Your edits are still on this page. Correct the fields before retrying."
                  : "Your browser couldn’t preserve these changes. Keep this page open and allow site storage, then retry."}
          </p>
          <button
            className="ob-text-button"
            disabled={saveStatus === "saving" || error === "local_conflict"}
            onClick={() => { void update({}).catch(() => {}); }}
          >
            Retry saving browser setup
          </button>
        </section>
      )}
      {Object.keys(errors).length > 0 && (
        <div className="ob-error-summary" role="alert">
          {Object.values(errors).map((text, index) => (
            <p key={index}>{text}</p>
          ))}
        </div>
      )}
      {entry.step === "cafe" && (
        <OnboardingCafeStep draft={draft} edit={edit} errors={errors} />
      )}
      {entry.step === "loyalty" && (
        <OnboardingRewardStep
          draft={draft}
          edit={edit}
          errors={errors}
          logo={logo}
        />
      )}
      {entry.step === "branding" && (
        <>
          <LogoUpload draft={draft} state={state} store={store} logo={logo} />
          <OnboardingBrandingStep
            draft={draft}
            edit={edit}
            errors={errors}
            logo={logo}
          />
        </>
      )}
      {entry.step === "customer" && (
        <OnboardingExperienceStep
          draft={draft}
          edit={edit}
          errors={errors}
          state={state}
          store={store}
          logo={logo}
          surface={surface}
          setSurface={setSurface}
        />
      )}
      {entry.step === "save" && (
        <>
          <button
            type="button"
            className="ob-text-button"
            disabled={busy || !!error}
            onClick={() => move("customer")}
          >
            Back to your customer experience
          </button>
          <OnboardingAuthScreen
            auth={auth}
            saveSetup
            initialMode={entry.auth?.mode || "signup"}
            initialEmail={entry.auth?.email || ""}
            initialMessage={resumeMessage || initialMessage}
            previewDraft={draft}
            previewLogo={logo}
            onAuthState={async (value) => {
              await update({ auth: value });
            }}
            onComplete={onComplete}
          />
        </>
      )}
    </OnboardingLayout>
  );
}
