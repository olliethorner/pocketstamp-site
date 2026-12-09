import { createBillingApi } from "./billingApi.js";
import { createCommercialApi } from "./commercialApi.js";
import AnonymousBuilder from "./AnonymousBuilder.jsx";
import AnonymousAdoption from "./AnonymousAdoption.jsx";
import PurchaseEntry from "./PurchaseEntry.jsx";
import { useEffect, useState, useSyncExternalStore } from "react";
import OnboardingLayout from "./OnboardingLayout.jsx";
import OnboardingAuthScreen from "./OnboardingAuthScreen.jsx";
import OnboardingCafeStep from "./OnboardingCafeStep.jsx";
import OnboardingRewardStep from "./OnboardingRewardStep.jsx";
import OnboardingExperienceStep from "./OnboardingExperienceStep.jsx";
import { createExperienceApi } from "./experienceApi.js";
import { createExperienceStore } from "./experienceState.js";
import { createUploadRecovery } from "./uploadRecovery.js";
import { createSaveCoordinator } from "./saveCoordinator.js";
import {
  fields as experienceFields,
  labels as experienceLabels,
} from "./experienceContract.js";
import OnboardingReviewStep from "./OnboardingReviewStep.jsx";
import ConflictRecovery from "./ConflictRecovery.jsx";
import { authMessage } from "./onboardingAuth.js";
import { getSharedOnboardingAuth } from "./sharedOnboardingAuth.js";
import { createOnboardingApi } from "./onboardingApi.js";
import { createDraftStore } from "./onboardingState.js";
import { createRecoveryJournal } from "./onboardingRecovery.js";
import { steps, stepErrors, labels } from "./onboardingContract.js";
import { errorContent } from "./onboardingContent.js";
import "./onboarding.css";
import "./purchase.css";

const auth = getSharedOnboardingAuth();

function OwnerBuilder({ session, signOut, pathname }) {
  const [commercialApi] = useState(() => createCommercialApi({ accessToken: refreshed => auth.token(refreshed, session.user.id) }));
  const [billingApi] = useState(() => createBillingApi({ accessToken: refreshed => auth.token(refreshed, session.user.id) }));
  if (pathname === "/onboarding/assisted-review") return <PurchaseEntry key={pathname} api={commercialApi} billingApi={billingApi} pathname={pathname} signOut={signOut}>{() => <DraftBuilder session={session} signOut={signOut} commercialApi={commercialApi} billingApi={billingApi} initialStep="review" assistedReview />}</PurchaseEntry>;
  return <PurchaseEntry key={pathname} api={commercialApi} billingApi={billingApi} pathname={pathname} signOut={signOut}>{initialStep => <AnonymousAdoption session={session} auth={auth} commercialApi={commercialApi} signOut={signOut}>{adoptedStep => <DraftBuilder session={session} signOut={signOut} commercialApi={commercialApi} billingApi={billingApi} initialStep={adoptedStep || initialStep} />}</AnonymousAdoption>}</PurchaseEntry>;
}

function DraftBuilder({ session, signOut, commercialApi, billingApi, initialStep, assistedReview = false }) {
  const [coordinator] = useState(() => createSaveCoordinator());
  const [store] = useState(() =>
    createDraftStore({
      api: (() => {
        const api = createOnboardingApi({
          accessToken: (refreshed) => auth.token(refreshed, session.user.id),
        });
        return {
          ...api,
          create: () => coordinator.write(api.create),
          patch: (...args) => coordinator.write(() => api.patch(...args)),
        };
      })(),
      recovery: createRecoveryJournal({ owner: session.user.id }),
    }),
  );
  const [experienceStore] = useState(() =>
    createExperienceStore({
      api: createExperienceApi({
        accessToken: (refreshed) => auth.token(refreshed, session.user.id),
      }),
      coordinator,
      recovery: createRecoveryJournal({
        owner: session.user.id,
        fields: experienceFields,
        namespace: "experience",
      }),
      uploadRecovery: createUploadRecovery({ owner: session.user.id }),
    }),
  );
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const experience = useSyncExternalStore(
    experienceStore.subscribe,
    experienceStore.getSnapshot,
  );
  const [surface, setSurface] = useState("wallet");
  const coherent = experience.coherent;
  const logo = { ...experience.logo, onError: experienceStore.imageFailed };
  const combinedError =
    state.error ||
    experience.error ||
    (["unauthorized", "not_eligible", "verified_identity_required"].includes(
      experience.upload.error,
    )
      ? experience.upload.error
      : null);
  const saveState = {
    ...state,
    conflicts: { ...state.conflicts, ...experience.conflicts },
    status: [state.status, experience.status].includes("error")
      ? "error"
      : [state.status, experience.status].includes("conflict")
        ? "conflict"
        : [state.status, experience.status].includes("saving")
          ? "saving"
          : [state.status, experience.status].includes("dirty")
            ? "dirty"
            : [state.status, experience.status].includes("loading")
              ? "loading"
              : "saved",
  };
  const pending =
    Object.keys(state.local).length + Object.keys(experience.local).length;
  const uploading = ["uploading", "processing", "selection"].includes(
    experience.upload.phase,
  );
  const [selectedStep, setStep] = useState(initialStep),
    [requiredErrors, setRequiredErrors] = useState({}),
    [busy, setBusy] = useState(false),
    [signOutPrompt, setSignOutPrompt] = useState(false);
  const step = selectedStep || state.draft?.resumeStep || "cafe";
  const draft = state.draft ? { ...state.draft, ...state.local } : null;
  const accessBlocked = ["not_eligible", "verified_identity_required"].includes(
    combinedError,
  );
  const errors = { ...requiredErrors, ...state.errors, ...experience.errors };
  const ready =
    coherent?.snapshot.experienceReady === true &&
    saveState.status === "saved" &&
    !pending &&
    !combinedError &&
    coherent.snapshot.draftRevision === state.draft?.revision &&
    coherent.snapshot.experienceRevision === experience.draft?.revision &&
    logo.status === "ready" &&
    logo.id === coherent.snapshot.selectedAssetId &&
    logo.sha256 === coherent.snapshot.selectedAssetSha256;
  useEffect(() => {
    coordinator.start();
    let active = true;
    void store.start().then(() => {
      const id = store.getSnapshot().draft?.id;
      if (active && id) void experienceStore.start(id);
    });
    return () => {
      active = false;
      store.stop();
      experienceStore.stop();
      coordinator.stop();
    };
  }, [store, experienceStore, coordinator]);
  useEffect(() => {
    if (state.draft && !experience.draft && experience.status === "loading")
      void experienceStore.start(state.draft.id);
  }, [state.draft, experience.draft, experience.status, experienceStore]);
  useEffect(() => {
    if (
      saveState.status !== "saved" ||
      !state.draft ||
      !experience.draft ||
      !coherent
    )
      return;
    const timer = setTimeout(() => {
      if (coherent.snapshot.draftRevision < state.draft.revision)
        void experienceStore.refresh();
      else if (coherent.snapshot.draftRevision > state.draft.revision)
        void store.refresh();
    }, 350);
    return () => clearTimeout(timer);
  }, [
    state.draft,
    experience.draft,
    coherent,
    saveState.status,
    experienceStore,
    store,
  ]);
  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState === "hidden" || Date.now() - last < 5000)
        return;
      last = Date.now();
      void store.refresh().then(() => experienceStore.refresh());
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [store, experienceStore]);
  const hasDraft = !!state.draft;
  useEffect(() => {
    if (hasDraft)
      document.getElementById("ob-title")?.focus({ preventScroll: true });
  }, [step, hasDraft]);
  useEffect(() => {
    if (!pending && !uploading) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending, uploading]);
  const edit = (field, value) => {
    setRequiredErrors((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
    store.edit(field, value);
  };
  async function changeStep(next, validate = false) {
    if (busy || !draft) return;
    const missing = validate ? stepErrors(step, draft) : {};
    setRequiredErrors(missing);
    if (
      Object.keys(missing).length ||
      Object.keys(state.errors).length ||
      Object.keys(experience.errors).length
    ) {
      const field = Object.keys(experience.errors)[0];
      if (field) {
        setStep("branding");
        setSurface(field.startsWith("poster") ? "poster" : "join");
      }
      requestAnimationFrame(() =>
        (
          document.querySelector('.ob-app [aria-invalid="true"]') ||
          document.querySelector(".ob-error-summary")
        )?.focus(),
      );
      return;
    }
    setBusy(true);
    try {
      if (next !== state.draft.resumeStep) store.edit("resumeStep", next);
      if ((await store.flush()) && (await experienceStore.flush())) {
        setStep(next);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    } finally {
      setBusy(false);
    }
  }
  async function leave(discard = false) {
    if (!discard && (pending || uploading)) {
      setSignOutPrompt(true);
      return;
    }
    store.stop();
    experienceStore.stop();
    coordinator.stop();
    try {
      await signOut();
      store.clearRecovery();
      experienceStore.clearRecovery();
    } catch {
      coordinator.start();
      void store.start().then(() => experienceStore.start(state.draft.id));
    }
  }
  if (combinedError === "unauthorized")
    return (
      <OnboardingLayout onSignOut={() => leave()}>
        <OnboardingAuthScreen
          auth={auth}
          initialMessage={errorContent.unauthorized}
          onComplete={() => {
            void store.retry();
            void experienceStore.retry();
          }}
        />
      </OnboardingLayout>
    );
  return (
    <OnboardingLayout
      step={state.draft && !accessBlocked ? step : null}
      state={saveState}
      ready={ready}
      busy={busy}
      onStep={(next) => changeStep(next)}
      onContinue={() =>
        changeStep(steps[Math.min(steps.indexOf(step) + 1, 3)], true)
      }
      onSignOut={() => leave()}
    >
      {signOutPrompt && (
        <section className="ob-notice ob-leave-notice" role="alert">
          <h2>You have unsaved changes.</h2>
          <p>Stay here to save them, or discard them and sign out.</p>
          <button
            type="button"
            className="ob-button"
            onClick={() => setSignOutPrompt(false)}
          >
            Stay and save
          </button>
          <button
            type="button"
            className="ob-text-button"
            onClick={() => leave(true)}
          >
            Discard changes and sign out
          </button>
        </section>
      )}
      {state.status === "loading" && (
        <div className="ob-loading" role="status">
          <span className="ob-small-brand">P.</span>
          <h1>Getting your business’s setup ready…</h1>
        </div>
      )}
      {combinedError && (
        <section className="ob-error-banner" role="alert">
          <h2>
            {combinedError === "not_eligible"
              ? "You’re already part of PocketStamp."
              : "Let’s get you back on track."}
          </h2>
          <p>{errorContent[combinedError] || errorContent.unavailable}</p>
          {combinedError === "not_eligible" ? (
            <div>
              <a className="ob-button" href="/merchant">
                Go to merchant sign in
              </a>
              <a href="mailto:support@getpocketstamp.com">Contact us</a>
            </div>
          ) : (
            <button
              type="button"
              className="ob-text-button"
              onClick={() => {
                void store.retry();
                void experienceStore.retry();
              }}
            >
              Try again
            </button>
          )}
        </section>
      )}
      {state.recoveryNotice && (
        <p className="ob-notice" role="status">
          {state.recoveryNotice}
        </p>
      )}
      <ConflictRecovery conflicts={state.conflicts} resolve={store.resolve} />
      <ConflictRecovery
        conflicts={experience.conflicts}
        resolve={experienceStore.resolve}
        labelMap={experienceLabels}
      />
      {experience.recoveryNotice && (
        <p className="ob-notice" role="status">
          {experience.recoveryNotice}
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <div className="ob-error-summary" role="alert" tabIndex="-1">
          <strong>A few details need a check.</strong>
          <ul>
            {Object.entries(errors).map(([field, message]) => (
              <li key={field}>
                {labels[field] || experienceLabels[field] || "Setup"}: {message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {draft && !accessBlocked && (
        <div aria-busy={state.status === "saving"}>
          {step === "cafe" && (
            <OnboardingCafeStep draft={draft} edit={edit} errors={errors} />
          )}
          {step === "loyalty" && (
            <OnboardingRewardStep
              draft={draft}
              edit={edit}
              errors={errors}
              logo={logo}
            />
          )}
          {step === "branding" &&
            (experience.draft ? (
              <OnboardingExperienceStep
                draft={draft}
                edit={edit}
                errors={errors}
                state={experience}
                store={experienceStore}
                logo={logo}
                surface={surface}
                setSurface={setSurface}
              />
            ) : (
              <p role="status">Loading your experience…</p>
            ))}
          {step === "review" && assistedReview && <p><a href="/legal/privacy" target="_blank" rel="noopener noreferrer">Read the Privacy Notice</a></p>}
          {step === "review" && coherent && (
            <OnboardingReviewStep
              saved={coherent.draft}
              experience={coherent.experience}
              logo={logo}
              syncing={
                saveState.status !== "saved" ||
                coherent.snapshot.draftRevision !== state.draft.revision
              }
              onSurface={(next) => {
                setSurface(next);
                void changeStep("branding");
              }}
              draft={draft}
              edit={edit}
              onEdit={(next) => changeStep(next)}
              errors={errors}
              ready={ready}
              billingApi={billingApi}
              commercialApi={commercialApi}
              coordinator={coordinator}
              onBusy={setBusy}
            />
          )}
        </div>
      )}
    </OnboardingLayout>
  );
}

function IdentityEntry({ pathname }) {
  const [session, setSession] = useState(null),
    [loaded, setLoaded] = useState(!auth),
    [signIn, setSignIn] = useState(pathname.replace(/\/$/, "") === "/get-started/auth/callback"),
    [message, setMessage] = useState(""),
    [resetFailed, setResetFailed] = useState(false),
    [reset, setReset] = useState(
      pathname.replace(/\/$/, "") === "/get-started/reset-password",
    );
  useEffect(() => {
    const title = document.title;
    document.title = "Build your PocketStamp";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex,nofollow";
    document.head.append(robots);
    if (!auth)
      return () => {
        document.title = title;
        robots.remove();
      };
    let active = true, notifications = 0;
    const subscription = auth.subscribe((next) => {
      notifications++;
      if (active) setSession(next);
    });
    auth
      .initialize()
      .then((next) => {
        if (active) {
          // An auth event received while initialization was pending is newer.
          if (notifications === 0) setSession(next);
          setLoaded(true);
        }
      })
      .catch((error) => {
        if (active) {
          setMessage(authMessage(reset ? { code: "recovery_link" } : error));
          if (reset) setResetFailed(true);
          setLoaded(true);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
      document.title = title;
      robots.remove();
    };
  }, []);
  if (!loaded)
    return (
      <OnboardingLayout>
        <div className="ob-loading" role="status">
          Opening your private setup…
        </div>
      </OnboardingLayout>
    );
  if (session?.user?.email_confirmed_at && !reset)
    return (
      <OwnerBuilder
        key={session.user.id}
        session={session}
        pathname={pathname}
        signOut={async () => {
          const result = await auth.signOut();
          if (result.error) throw result.error;
          setSession(null);
          setSignIn(false);
        }}
      />
    );
  if (!reset && !signIn && !session) return <AnonymousBuilder auth={auth} initialMessage={message} onSignIn={() => setSignIn(true)} onComplete={() => { window.history.replaceState(null, "", "/get-started"); }} />;
  return (
    <OnboardingLayout>
      {!reset && <button className="ob-text-button" type="button" onClick={() => setSignIn(false)}>Back to your card</button>}
      <OnboardingAuthScreen
        auth={auth}
        initialMode={resetFailed ? "forgot" : session ? "verify" : "signin"}
        initialEmail={session?.user?.email || ""}
        initialMessage={message}
        reset={reset && !!session && !resetFailed}
        onComplete={() => {
          setReset(false);
          setResetFailed(false);
          window.history.replaceState(null, "", "/get-started");
        }}
      />
    </OnboardingLayout>
  );
}
export default function OnboardingApp({ pathname = window.location.pathname }) {
  if (
    ![
      "/get-started",
      "/get-started/auth/callback",
      "/get-started/reset-password",
    ].includes(pathname.replace(/\/$/, "")) && !/^\/onboarding\/(review|assisted-review|purchases\/[^/]+\/payment)\/?$/.test(pathname)
  )
    return (
      <OnboardingLayout>
        <h1>This page isn’t part of your setup.</h1>
        <a href="/get-started">Return to your PocketStamp</a>
      </OnboardingLayout>
    );
  return <IdentityEntry pathname={pathname} />;
}
