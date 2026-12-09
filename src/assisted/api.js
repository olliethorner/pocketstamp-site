export const assistedEnabled = import.meta.env?.VITE_ASSISTED_ONBOARDING_ENABLED === 'true';
export const messages = {
 validation_error: 'Check the café details, URL, reward threshold and colour values before saving.',
 disabled: 'Assisted onboarding is not available yet.', forbidden: 'This preparation is not available to your account.',
 not_found: 'This preparation could not be found.', invitation_unavailable: 'This invitation is expired, replaced, already claimed, or belongs to another email address. Sign in with the invited email, or ask PocketStamp for a new invitation.',
 existing_draft: 'Your account already has a saved setup. Contact PocketStamp before continuing; it has not been overwritten.',
 identity_conflict: 'This identity already has a merchant relationship. Contact PocketStamp to review it.',
 not_eligible: 'This account already has a merchant relationship. Contact PocketStamp before continuing.',
 verified_identity_required: 'Verify your email before continuing.', revision_conflict: 'This preparation changed. Reload it before editing again.',
 locked: 'This preparation has been claimed. The owner must review the saved setup.', slug_unavailable: 'That café URL is already reserved. Choose another.',
 incomplete: 'Complete the required fields and upload a logo before inviting the owner.', rate_limited: 'Please wait a minute before trying again.',
 invalid_image: 'Choose a valid PNG, JPEG or WebP logo.', payload_too_large: 'Choose a logo smaller than 4 MB.',
 unsupported_media_type: 'Choose a PNG, JPEG or WebP image. SVG, GIF and HEIC are not supported.',
 mime_mismatch: 'The image contents do not match its file type. Export it as PNG, JPEG or WebP and try again.',
 animated_image: 'Choose a still image. Animated logos are not supported.',
 image_dimensions: 'This image has unsupported dimensions. Export a smaller image and try again.',
 processing_timeout: 'The logo took too long to process. Try a smaller image.',
 processor_busy: 'Logo processing is busy. Please retry shortly.',
};
export const messageFor = error => messages[error?.code] || 'We could not complete this request. Your saved preparation is safe. Refresh its status before retrying.';
export function createAssistedApi({ token, admin = false, fetchImpl = fetch }) {
 const base = admin ? '/api/admin/assisted-onboarding' : '/api/assisted-onboarding';
 async function request(path = '', { method='GET', body, file, revision }={}) {
  const response=await fetchImpl(base+path,{method,headers:{Authorization:`Bearer ${await token()}`,...(body?{'Content-Type':'application/json'}:{}),...(file?{'Content-Type':file.type,'X-Preparation-Revision':String(revision)}:{})},body:file||(body?JSON.stringify(body):undefined),credentials:'omit',cache:'no-store',redirect:'error'});
  if(!response.ok){let result;try{result=await response.json();}catch{/* An unreadable response is unavailable, never a successful write. */}throw {code:result?.result||'unavailable'};}
  return path.endsWith('/logo')&&method==='GET'?response.blob():response.json();
 }
 return {request};
}
