import { useEffect, useState } from "react";
import { CommercialRetry } from "./CommercialReview.jsx";
import OnboardingLayout from "./OnboardingLayout.jsx";
import { adoptAnonymous } from "./anonymousAdoption.js";
import { createOnboardingApi } from "./onboardingApi.js";
import { createExperienceApi } from "./experienceApi.js";
import { createSaveCoordinator } from "./saveCoordinator.js";

export default function AnonymousAdoption({
  session,
  auth,
  commercialApi,
  signOut,
  children,
}) {
  const [state, setState] = useState({ status: "loading" }),
    [attempt, setAttempt] = useState(0);
  const [coordinator] = useState(() => createSaveCoordinator());
  useEffect(() => {
    let active = true;
    const accessToken = (refreshed) => auth.token(refreshed, session.user.id);
    const run = () =>
      adoptAnonymous({
        owner: session.user.id,
        draftApi: createOnboardingApi({ accessToken }),
        experienceApi: createExperienceApi({ accessToken }),
        commercialApi,
        write: (fn) => coordinator.write(fn),
      });
    // Same-origin tabs serialize adoption; backend revisions/ownership and upload
    // idempotency remain authoritative if a browser does not support Web Locks.
    const pending = navigator.locks
      ? navigator.locks.request("pocketstamp-anonymous-adoption", run)
      : run();
    pending
      .then((result) => {
        if (active)
          setState({
            status: result.conflict ? "conflict" : "ready",
            ...result,
          });
      })
      .catch((error) => {
        if (active)
          setState({
            status: ["adoption_conflict", "local_conflict"].includes(
              error.code || error.message,
            )
              ? "conflict"
              : "error",
            error: error.code || error.message,
            retryAt: error.retryAfter
              ? Date.now() + error.retryAfter * 1000
              : 0,
          });
      });
    return () => {
      active = false;
    };
  }, [attempt, auth, commercialApi, coordinator, session.user.id]);
  if (state.status === "ready") return children(state.step || null);
  return (
    <OnboardingLayout onSignOut={signOut}>
      {state.status === "loading" ? (
        <p className="ob-loading" role="status">
          Saving your PocketStamp to your account…
        </p>
      ) : (
        <section className="ob-error-banner" role="alert">
          <h1>
            {state.status === "conflict"
              ? "Your account already has a saved setup."
              : "Your setup is still safe in this browser."}
          </h1>
          <p>
            {state.error === "local_upgrade_blocked"
              ? "Another PocketStamp tab is using the older browser setup. Save or copy any unsaved edits in your other PocketStamp tabs, then close them and check again here. Your saved setup has not been changed. Do not clear site data."
              : state.status === "conflict"
                ? "We haven’t replaced it with your browser setup. Continue with your saved account, or sign out to return to the card you’ve just built."
                : "We couldn’t finish saving it to your account. Try again to continue from the last saved step."}
          </p>
          <div className="ob-recovery-actions">
            <div className="ob-recovery-buttons">
              {state.status === "error" && (
                <CommercialRetry
                  className="ob-button"
                  retryAt={state.retryAt}
                  onRetry={() => {
                    setState({ status: "loading" });
                    setAttempt((n) => n + 1);
                  }}
                />
              )}
              <button
                className={state.status === "error" ? "ob-button ob-button-secondary" : "ob-button"}
                onClick={() => setState({ status: "ready" })}
              >
                Continue with saved account
              </button>
            </div>
            <div className="ob-recovery-links">
              <button className="ob-text-button" onClick={signOut}>
                Return to browser setup
              </button>
              {state.error === "not_eligible" && (
                <a className="ob-text-button" href="/merchant">Open merchant sign in</a>
              )}
            </div>
          </div>
        </section>
      )}
    </OnboardingLayout>
  );
}
