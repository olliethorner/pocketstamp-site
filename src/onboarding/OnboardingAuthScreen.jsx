import { PUBLIC_LAUNCH_PREVIEW } from "../publicLaunchPreview.js";
import { useEffect, useState } from "react";
import { ArrowRight, Mail, Eye, EyeOff } from "lucide-react";
import { authMessage } from "./onboardingAuth.js";
import WalletPreview from "./WalletPreview.jsx";
const example = {
  cafeName: "Your business",
  rewardThreshold: 9,
  rewardText: "Your reward",
  brandingThemeMode: "premium_dark",
  brandingAccentColor: "#2f6df6",
  brandingLogoTileEnabled: true,
};
export default function OnboardingAuthScreen({
  auth,
  initialMessage,
  reset = false,
  onComplete,
  saveSetup = false, initialMode = "signin", initialEmail = "",
  previewDraft, previewLogo, onAuthState,
}) {
  const [mode, setMode] = useState(reset ? "reset" : initialMode),
    [email, setEmail] = useState(initialEmail),
    [password, setPassword] = useState(""),
    [verificationCode, setVerificationCode] = useState(""),
    [resendAt, setResendAt] = useState(0),
    [now, setNow] = useState(Date.now),
    [showPassword, setShowPassword] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(initialMessage || ""),
    [error, setError] = useState(false),
    [signupPaused, setSignupPaused] = useState(false);
  const signupBlocked = mode === "signup" && (!auth?.signupEnabled || signupPaused);
  const resendWait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  function startResendWait() {
    const current = Date.now();
    setNow(current);
    setResendAt(current + 60000);
  }
  useEffect(() => {
    if (!resendAt) return;
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, [resendAt]);
  async function submit(event) {
    event.preventDefault();
    if (busy || signupBlocked) return;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      if (["signup", "signin", "verify"].includes(mode)) await onAuthState?.({ mode, email: email.trim() });
      const result = await (mode === "signup"
        ? auth.signUp(email, password)
        : mode === "forgot"
          ? auth.recover(email)
          : mode === "reset"
            ? auth.updatePassword(password)
            : mode === "verify"
              ? auth.verifyEmail(email, verificationCode)
              : auth.signIn(email, password));
      if (result.error) {
        setMessage(authMessage(result.error));
        setError(true);
        if (result.error.code === "signup_disabled") setSignupPaused(true);
        if (["over_email_send_rate_limit", "over_request_rate_limit"].includes(result.error.code)) startResendWait();
        if (result.error.code === "email_not_confirmed") { setMode("verify"); await onAuthState?.({ mode: "verify", email: email.trim() }); }
      } else if (mode === "signup") {
        if (result.data?.session) { setPassword(""); onComplete?.(); return; }
        await onAuthState?.({ mode: "verify", email: email.trim() });
        setMode("verify");
        setPassword("");
        setVerificationCode("");
        startResendWait();
        setMessage("We’ve sent your verification code. Check your inbox and spam folder.");
      } else if (mode === "forgot")
        setMessage(
          "If we can send a reset link to that address, it will be in your inbox shortly. Open it in this browser to choose your new password.",
        );
      else {
        setPassword("");
        setVerificationCode("");
        onComplete?.();
      }
    } catch {
      setError(true);
      setMessage("We couldn’t connect. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function resendCode() {
    if (busy || resendWait > 0) return;
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const result = await auth.resend(email);
      if (result.error) {
        setError(true);
        setMessage(authMessage(result.error));
        if (["over_email_send_rate_limit", "over_request_rate_limit"].includes(result.error.code)) startResendWait();
      } else {
        setVerificationCode("");
        startResendWait();
        setMessage("New code sent. Use the code in the latest email.");
      }
    } catch {
      setError(true);
      setMessage("We couldn’t connect. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function switchMode(next) {
    if (busy) return;
    try { if (["signin", "signup", "verify"].includes(next)) await onAuthState?.({ mode: next, email: email.trim() }); }
    catch { setError(true); setMessage("Your browser couldn’t save this change. Please try again."); return; }
    if (next === "signup") setSignupPaused(false);
    setMode(next);
    setPassword("");
    setVerificationCode("");
    setMessage("");
    setError(false);
  }
  const titles = {
    signin: "Build something your regulars will love.",
    signup: "Your business. Your PocketStamp.",
    forgot: "Let’s get you back in.",
    reset: "A fresh start for your password.",
    verify: "Verify your email",
  };
  return (
    <div className="ob-auth-grid">
      <div className="ob-auth-content">
        {!(saveSetup && mode === "signup") && <><span className="ob-eyebrow">Build your PocketStamp</span>
        {saveSetup ? <h2 tabIndex="-1">{mode === "signup" ? "Keep everything you’ve made." : titles[mode]}</h2> : <h1 tabIndex="-1">{titles[mode]}</h1>}
        <p className="ob-auth-intro">
          {mode === "signin"
            ? "Sign in to create your business’s loyalty card, or pick up exactly where you left off."
            : mode === "signup"
              ? (saveSetup ? "Create an account to save your business’s card and continue to Review." : "Create your account to make a little loyalty your own.")
              : mode === "verify"
                ? "Find the code in your email, then enter it here to continue. Keep this tab open — your setup is saved here."
                : mode === "forgot"
                  ? "Enter the email you used to create your account. Open the reset link in this browser."
                : "Your saved business setup will be waiting for you."}
        </p></>}
        {!auth ? (
          <div className="ob-notice" role="alert">
            Sign-in isn’t available in this environment yet. Please try again
            later.
          </div>
        ) : (
          <form onSubmit={submit}>
            {signupBlocked && <div className="ob-notice" role="status">
              <p>Account creation is currently paused. You can still sign in with an existing account.</p>
              {saveSetup && <p>Your PocketStamp is kept in this browser.</p>}
            </div>}
            {mode !== "reset" && (
              <div className="ob-field">
                <label htmlFor="ob-email">Email address</label>
                <input
                  id="ob-email"
                  type="email"
                  autoComplete="email"
                  required
                  readOnly={mode === "verify"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourcafe.com"
                  maxLength={254}
                />
              </div>
            )}
            {mode === "verify" && <div className="ob-field">
              <label htmlFor="ob-verification-code">Verification code</label>
              <input
                id="ob-verification-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                autoCapitalize="none"
                spellCheck={false}
                pattern="[0-9]{6,10}"
                title="Enter the 6–10 digit code from your email."
                minLength={6}
                maxLength={32}
                required
                value={verificationCode}
                onChange={event => setVerificationCode(event.target.value.replace(/[\s-]/g, ""))}
                aria-describedby="ob-verification-hint"
              />
              <p id="ob-verification-hint" className="ob-field-hint">Enter the numbers from your latest PocketStamp email.</p>
            </div>}
            {["signin", "signup", "reset"].includes(mode) && (
              <div className="ob-field">
                <label htmlFor="ob-password">
                  {mode === "reset" ? "New password" : "Password"}
                </label>
                <div className="ob-password">
                  <input
                    id="ob-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    minLength={mode === "signin" ? 1 : 8}
                    required
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff size={19} aria-hidden="true" />
                    ) : (
                      <Eye size={19} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}
            {mode === "signin" && (
              <button
                type="button"
                className="ob-text-button ob-forgot"
                onClick={() => switchMode("forgot")}
              >
                Forgot password?
              </button>
            )}
            {message && (
              <p
                className={error ? "ob-auth-error" : "ob-notice"}
                role={error ? "alert" : "status"}
              >
                {mode === "verify" && <Mail size={18} aria-hidden="true" />}
                {message}
              </p>
            )}
            <p className="ob-field-hint">Read our <a href={previewDraft?.operatingCountry === "US" ? "/legal/us/privacy" : "/legal/privacy"} target="_blank" rel="noopener noreferrer">Privacy Notice</a> for how we handle account information.</p>
            <button
              type="submit"
              className="ob-button ob-auth-submit"
              disabled={busy || signupBlocked}
            >
              {busy
                ? "One moment…"
                : {
                    signin: "Sign in and continue",
                    signup: saveSetup ? "Create account & continue" : "Create account",
                    forgot: "Send reset link",
                    reset: "Save new password",
                    verify: "Verify email & continue",
                  }[mode]}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            {mode === "verify" && <>
              <p className="ob-auth-switch"><button type="button" className="ob-text-button" disabled={busy || resendWait > 0} onClick={resendCode}>{resendWait > 0 ? `Send a new code in ${resendWait}s` : "Send a new code"}</button></p>
              <p className="ob-field-hint">If an earlier email only has a link, request a new code above or use the link and sign in.</p>
              <p className="ob-auth-switch"><button type="button" className="ob-text-button" disabled={busy} onClick={() => switchMode("signin")}>Already verified? Sign in</button>{auth.signupEnabled && <button type="button" className="ob-text-button" disabled={busy} onClick={() => switchMode("signup")}>Change email address</button>}</p>
            </>}
            {mode === "signin" ? (
              auth.signupEnabled && !signupPaused && (
                <p className="ob-auth-switch">
                  New to PocketStamp?{" "}
                  <button
                    type="button"
                    className="ob-text-button"
                    onClick={() => switchMode("signup")}
                  >
                    Create an account
                  </button>
                </p>
              )
            ) : mode !== "verify" && (
              <p className="ob-auth-switch">
                <button
                  type="button"
                  className="ob-text-button"
                  onClick={() => switchMode("signin")}
                >
                  {saveSetup && mode === "signup" ? "Already have an account? Sign in" : "Back to sign in"}
                </button>
              </p>
            )}
          </form>
        )}
        <p className="ob-private-note">
          {PUBLIC_LAUNCH_PREVIEW ? "Use your designated PocketStamp preview login. Public account creation is not open." : "A private space for your business’s next chapter."}
        </p>
      </div>
      <div className="ob-auth-visual">
        <span className="ob-auth-visual-label">
          The start of something lovely.
        </span>
        <WalletPreview draft={previewDraft || example} logo={previewLogo} progress={previewDraft ? 0 : 6} />
        <p>Your name. Your colours. Your reward.</p>
      </div>
    </div>
  );
}
