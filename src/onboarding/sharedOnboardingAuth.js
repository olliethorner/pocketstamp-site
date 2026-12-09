import { createOnboardingAuth } from './onboardingAuth.js';
let shared;
export function getSharedOnboardingAuth() {
  shared ??= createOnboardingAuth({
    url: import.meta.env.VITE_SUPABASE_URL,
    key: import.meta.env.VITE_SUPABASE_ANON_KEY,
  });
  return shared;
}
