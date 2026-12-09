PocketStamp frontend release contract

Public source contains the application, five required browser-policy values and
permanent synthetic regression inputs. It contains no environment files, real
merchant review assets, client key literals, deployment identities or private
release evidence. Never commit private input, receipt, baseline or result files.

The five versioned policy values in browser-policy.json are intentional product
requirements: Poster Studio, assisted onboarding and public signup enabled;
preview disabled; Stripe mode live. A conflicting inherited value fails closed.
Three public client bindings (backend origin, Supabase origin, Supabase anon key)
come from the established build environment or a protected file outside source.
They are necessarily present in the shipped browser code, but need not be in Git.
Never substitute a service-role key or server credential for the public anon key.
Existing application URL/origin allowlists remain application source.

Self-contained public regression workflow, with no private files or provider auth:
  npm ci
  npm run test:release-contract
  npm run build:contract
  npm run test:release-negative
  node release/validate-artifact.mjs dist release-results chromium
  node release/validate-artifact.mjs dist release-results-webkit webkit
The contract build uses deliberately invalid synthetic Auth credentials and
reserved .invalid API origins. Browser requests use local fixtures/interception;
only the new loopback static server receives network GETs. Both production and
contract builds enable exactly the same versioned feature policy. Contract-test
artifacts are marked distinctly and the production packager refuses them.

synthetic-fixtures.mjs generates fictional identities, metrics and five geometric
PNG marks in memory. Square/wide, opaque/transparent logos, five merchant programmes
and all four industries retain the original test matrix. No downloaded logos or
private review captures are needed. Both templates/formats, customisation,
contrast blocking, refresh/invalidation/cleanup, mobile and authentication/merchant/
location boundaries are exercised. Birthday settings cover on/off, legacy benefit,
seven calendar days, earned stamps and issued expiry; reminder preview retains the
explicit deadline. These UI tests do not claim real provider delivery or native
hardware/Wallet device acceptance. Preserve additional private isolated runtime
and independent PDF/PNG QR evidence when qualifying a production release.

Production preparation (private files must be outside the checkout):
1. Independently reconcile the latest accepted source, deployment, API/worker/DB
   state and birthday-aware rollback. Obtain private hosting selectors and source
   acceptance: {target, acceptedSourceArchiveSha256, acceptedAt}. Hosting selectors
   contain {projectId, teamId, origins}. Credentials stay in the existing provider
   CLI login or VERCEL_TOKEN, never in the selectors or public source.
2. Capture a fresh private input, using the existing three VITE_ bindings in the
   shell or an optional protected JSON file containing only those three values:
   node release/capture-input.mjs /private/hosting.json /private/acceptance.json /private/input.json [/private/bindings.json]
   This performs GET-only hosting reads. No variable/key/permission change occurs.
   Verify the binding values/fingerprint against accepted production evidence.
3. Set POCKETSTAMP_RELEASE_INPUT to that absolute input path and
   POCKETSTAMP_BUILD_RECEIPT to an absolute output path outside source; then run:
   npm run test:release-contract
   npm run build
   npm run test:release-negative
   node release/validate-artifact.mjs dist /private/chromium-results chromium
   node release/validate-artifact.mjs dist /private/webkit-results webkit
   Keep these two environment selectors for all artifact checks and packaging.
4. Capture current production again and package both successful engine receipts:
   node release/preflight.mjs /private/input.json /private/current.json
   npm run release:package -- /private/chromium-results /private/webkit-results /private/current.json /private/package

Build inputs pin the exact public source fingerprint, approved configuration and
accepted baseline. The private receipt binds the input/baseline to the actual
public manifest and compiled bytes. Changing source, flags, configuration,
baseline, receipt, compiled output or exports invalidates release checks. The
public dist/release-build.json contains only source/output/configuration hashes,
capability/policy declarations and artifact purpose; no bindings or baseline data.
Missing production inputs cannot silently fall back to machine-local .env files.
Keep the input, receipt and current fingerprint private; source/dist archives omit
private inputs. Receipt hashes are local evidence, not an administrator-proof
signature or authentication of a human's approval.

Publication must audit every outgoing commit with publication-check.mjs using
its real public base, not just the final tree. Do not delete a prohibited file in
a later commit and then publish its earlier contents. Do not rewrite existing
public history. Review new binary product assets separately. CI runs the public
synthetic pipeline with read-only repository permissions, pinned actions, no
persisted checkout credential, no provider secret and no deployment command.
Keep automatic provider Git deployments disabled. Require the reviewed publication,
build, both-browser and artifact evidence before any manual release. Administrators
can still bypass controls; no source guard can eliminate that authority.

Deployment needs separate explicit approval. Stage the exact validated full
frontend hosting package without assigning production domains. Retain accepted
functions/middleware/routing/runtime/cron bytes; never replace it with static-only
hosting. Verify fetched staged bytes and actual provider routing independently,
then recheck accepted-source and production fingerprints immediately before
promotion. Different bytes or an intervening release require reconciliation,
rebuild, full validation and renewed approval. Never fall back to an old dist just
because another source build differs. Observe public/owner UI, key service health,
merchant preservation, birthday settings/expiry/earned balances and natural
reminder/campaign cycles without synthetic production customer activity.

Rollback must restore the immediately preceding accepted birthday-aware frontend,
including both aliases and cron ownership. Never select a historical Studio-only
or pre-birthday release. No database, worker, Wallet issuer, queue, configuration
or subscription rollback is part of a frontend-only restoration. If another
release intervened, stop and reconcile its accepted predecessor first.
