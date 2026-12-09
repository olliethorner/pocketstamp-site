import { createClient } from "@supabase/supabase-js";
import { isPublicSignupEnabled } from "./publicSignup.js";
export const authStorageKey = "pocketstamp.onboarding.auth.v1";
export function callbackUrl(origin, recovery = false) {
  const url = new URL(origin);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Invalid origin");
  return `${url.origin}/get-started/${recovery ? "reset-password" : "auth/callback"}`;
}
export function isControlledAuth(url, hostname) {
  try {
    return (
      ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(hostname)
    );
  } catch {
    return false;
  }
}
export function createOnboardingAuth({
  url,
  key,
  browserLocation = window.location,
  storage,
  clientFactory = createClient,
  callbackPath = "/get-started/auth/callback",
}) {
  if (!url || !key) return null;
  if (!["/get-started/auth/callback", "/assisted"].includes(callbackPath)) throw new Error("Invalid callback path");
  const verificationUrl = () => new URL(callbackPath, browserLocation.origin).href;
  const client = clientFactory(url, key, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: authStorageKey,
      ...(storage ? { storage } : {}),
    },
  });
  const signupEnabled = isControlledAuth(url, browserLocation.hostname)
    || isPublicSignupEnabled({ url, origin: browserLocation.origin });
  // Signup itself is the authority for availability. A separate public settings
  // request must not prevent an otherwise valid signup on private/restricted browsers.
  let initial;
  return {
    signupEnabled,
    // The dashboard handoff shares this SDK's storage, refresh lock and events.
    // Returning the current session avoids reusing initialize()'s cached result.
    session: () => client.auth.getSession(),
    initialize() {
      initial ||= (async () => {
        const params = new URLSearchParams(browserLocation.search);
        const code = params.get("code");
        const fragment = new URLSearchParams((browserLocation.hash || "").replace(/^#/, ""));
        let callback = false;
        if (
          [
            callbackPath,
            "/get-started/reset-password",
          ].includes(browserLocation.pathname.replace(/\/$/, ""))
        ) {
          callback = true;
          // Remove credentials/errors before any asynchronous work. Resent email
          // links may use an implicit response even though signup uses PKCE.
          window.history.replaceState(null, "", browserLocation.pathname);
          if (params.has("error") || fragment.has("error") || fragment.has("error_code"))
            throw new Error("verification_link");
          // Do not adopt a bearer session from a link into somebody else's saved
          // card. Password sign-in safely reconnects the verified owner instead.
          if (fragment.has("access_token") || fragment.has("refresh_token"))
            throw new Error("verification_signin_required");
          if (code) {
            const { error } = await client.auth.exchangeCodeForSession(code);
            if (error) throw new Error("verification_link");
          }
        }
        const { data, error } = await client.auth.getSession();
        if (error) throw new Error("unauthorized");
        if (callback && !data.session) throw new Error("verification_signin_required");
        return data.session;
      })();
      return initial;
    },
    subscribe(listener) {
      return client.auth.onAuthStateChange((_event, session) =>
        listener(session),
      ).data.subscription;
    },
    signIn: (email, password) =>
      client.auth.signInWithPassword({ email: email.trim(), password }),
    async signUp(email, password) {
      if (!signupEnabled)
        return Promise.resolve({ error: { code: "signup_disabled" } });
      return client.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: verificationUrl() },
      });
    },
    resend: (email) =>
      client.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: verificationUrl() },
      }),
    verifyEmail: (email, code) =>
      client.auth.verifyOtp({
        email: email.trim(),
        token: code.replace(/[\s-]/g, ""),
        type: "email",
      }),
    recover: (email) =>
      client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: callbackUrl(browserLocation.origin, true),
      }),
    updatePassword: (password) => client.auth.updateUser({ password }),
    signOut: () => client.auth.signOut({ scope: "local" }),
    async token(refresh = false, owner) {
      const { data, error } =
        await client.auth[refresh ? "refreshSession" : "getSession"]();
      if (error || !data.session || (owner && data.session.user.id !== owner))
        throw new Error("unauthorized");
      return data.session.access_token;
    },
  };
}
export function authMessage(error) {
  const code = error?.code || error?.message;
  if (code === "email_not_confirmed")
    return "Enter the verification code from your email to continue. You can request a new code below.";
  if (["otp_expired", "otp_disabled"].includes(code))
    return "That code is incorrect or has expired. Check the latest email, or send a new code.";
  if (["invalid_credentials", "invalid_grant"].includes(code))
    return "The email or password is incorrect. Try again, or reset your password.";
  if (code === "signup_availability_unavailable")
    return "We couldn’t check account availability. Please check again before continuing.";
  if (code === "signup_disabled")
    return "Account creation is not available here yet. You can sign in with an existing account.";
  if (code === "verification_signin_required")
    return "Sign in with the email and password you used to create your account. If your card is in another tab or private window, return there and choose ‘Already verified? Sign in’.";
  if (code === "recovery_link")
    return "This password reset link could not be completed here. Request a new link below, then open it in this same browser to choose your new password.";
  if (code === "verification_link")
    return "This link could not be completed. If you verified your email in another browser, sign in here to continue. You can also request a new link.";
  if (["over_email_send_rate_limit", "over_request_rate_limit"].includes(code))
    return "Please wait a little before trying again.";
  if (code === "weak_password")
    return "Choose a stronger password with at least 8 characters.";
  return "We couldn’t complete that request. Check your details and try again.";
}
