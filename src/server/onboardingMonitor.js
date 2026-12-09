import { createMonitorState } from './onboardingMonitorState.js';
const backend = 'https://pocketstamp-wallet-backend-production.up.railway.app';
export const checks = Object.freeze([
  ['billing', '/api/health/billing'], ['provisioning', '/api/health/provisioning'],
  ['assets', '/health/provisioning-assets'], ['activation', '/api/health/provisioning-activation'],
]);
export const workers = Object.freeze({ billing: 120, provisioning: 300, asset_preparation: 300, generated_assets: 300, activation: 300, software_activation: 600, owner_activation_email: 180, retention: 180, operator_attention: 180, reminder_delivery: 1800, campaign_delivery: 1800 });
const queueNames = new Set(['billing','provisioning','asset_preparation','generated_assets','activation','owner_activation_email']);
const impact = Object.freeze({
  billing: ['Payment verification and checkout may be blocked.', 'Inspect billing worker logs and Stripe reconciliation; restart the worker only after checking its failure.'],
  provisioning: ['Paid businesses may not receive their account setup.', 'Inspect provisioning worker and overdue claims; retain existing purchases and retry the failed job.'],
  assets: ['Card assets or posters may not finish generating.', 'Inspect asset preparation and generated-asset worker logs and renderer readiness.'],
  asset_preparation: ['Paid card setup may wait for its logo and assets.', 'Inspect preparation worker, asset-run failures and storage readiness.'],
  generated_assets: ['Join posters may remain unavailable.', 'Inspect generated asset worker, renderer dependencies and failed rendering jobs.'],
  activation: ['Paid businesses may be unable to open their dashboard.', 'Inspect activation worker and issuer readiness; retain the existing purchase.'],
  software_activation: ['Software onboarding may remain pending.', 'Inspect software activation worker and its pending checks.'],
  owner_activation_email: ['Owners may not receive their ready or follow-up email.', 'Inspect owner activation email queue and email-provider delivery results.'],
  retention: ['Retention scheduling may stop advancing.', 'Inspect retention worker and its last successful poll.'],
  operator_attention: ['Operational issues may not be surfaced by the backend.', 'Inspect the operator attention worker and unresolved onboarding issues.'],
  reminder_delivery: ['Customer reminder delivery may be delayed.', 'Inspect reminder delivery worker and retry outcomes.'],
  campaign_delivery: ['Campaign delivery may be delayed.', 'Inspect campaign delivery worker and retry outcomes.'],
  database: ['The independent monitor cannot confirm durable worker or queue state.', 'Check Supabase availability and monitor RPC configuration, then inspect all readiness links.'],
  snapshot: ['Worker or queue health could not be verified.', 'Inspect Supabase monitor snapshot schema and worker observations.'],
});
function timestampFresh(value, limit, checkedAt) {
  const age = checkedAt - Date.parse(value);
  return Number.isFinite(age) && age >= -5000 && age < limit * 1000;
}
function fresh(o, limit, at) {
  return o?.observed === true && o.ready === true && o.status === 'healthy'
    && Number.isFinite(o.ageSeconds) && o.ageSeconds >= 0 && o.ageSeconds < limit
    && Number.isFinite(o.successAgeSeconds) && o.successAgeSeconds >= 0 && o.successAgeSeconds < limit
    && timestampFresh(o.lastObservedAt, limit, at) && timestampFresh(o.lastSuccessAt, limit, at);
}
export function healthy(name, value, at = Date.now()) {
  if (name === 'billing') return value?.billingExecutionAllowed === true && value.workerReady === true && value.freshClaimGuardReady === true && fresh(value.workerObservation, 120, at);
  if (name === 'assets') return value?.ready === true && fresh(value.workerObservations?.generated, 300, at) && fresh(value.workerObservations?.preparation, 300, at);
  if (name === 'provisioning' || name === 'activation') return value?.ready === true && fresh(value.workerObservation, 300, at);
  return false;
}
export async function probe(fetchImpl = fetch, now = Date.now) {
  return Object.fromEntries(await Promise.all(checks.map(async ([name, path]) => {
    try { const r = await fetchImpl(backend + path, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) }); return [name, r.ok && healthy(name, await r.json(), now())]; }
    catch { return [name, false]; }
  })));
}
export function snapshotFailures(snapshot, at = Date.now()) {
  if (!snapshot || !timestampFresh(snapshot.observedAt, 60, at) || !Array.isArray(snapshot.workers) || !Array.isArray(snapshot.queues) || snapshot.workers.length !== 11 || snapshot.queues.length !== 6) return ['monitor:snapshot'];
  const failures = [];
  for (const [name, limit] of Object.entries(workers)) {
    const matches = snapshot.workers.filter(row => row.name === name), row = matches[0];
    if (matches.length !== 1 || row.lastOutcome !== 'success' || !timestampFresh(row.lastObservedAt, limit, at) || !timestampFresh(row.lastSuccessAt, limit, at)) failures.push(`worker:${name}`);
  }
  const seen = new Set();
  for (const queue of snapshot.queues) {
    if (!queueNames.has(queue.name) || seen.has(queue.name) || ![queue.sampled,queue.overdue,queue.staleLeases,queue.needsAttention].every(n => Number.isInteger(n) && n >= 0 && n <= 501) || typeof queue.capped !== 'boolean') return ['monitor:snapshot'];
    seen.add(queue.name);
    if (queue.capped || queue.sampled > 500 || queue.overdue > 0 || queue.staleLeases > 0 || queue.needsAttention > 0) failures.push(`queue:${queue.name}`);
  }
  return failures;
}
async function sample(fetchImpl, state, now) {
  const [http, snapshot] = await Promise.all([probe(fetchImpl, now), state.snapshot().then(value => ({value})).catch(() => ({error:true}))]);
  return { failed: [...checks.filter(([name]) => !http[name]).map(([name]) => `http:${name}`), ...(snapshot.error ? ['monitor:database'] : snapshotFailures(snapshot.value, now()))], stateUnavailable: !!snapshot.error };
}
function recipient(env) {
  if (env.ONBOARDING_MONITOR_EMAIL !== 'support@getpocketstamp.com' || !env.RESEND_API_KEY) throw Error('notification_not_configured');
  return env.ONBOARDING_MONITOR_EMAIL;
}
export function notificationMessage(event, env, testId = null) {
  const to = recipient(env);
  if (testId) return { from: 'PocketStamp <hello@getpocketstamp.com>', to: [to], subject: '[TEST] PocketStamp independent monitoring alert', text: 'This is the ONE requested PocketStamp monitoring test. A simulated stale billing worker exercised the durable incident, notification lease, frozen payload and delivery path in an isolated local database.\n\nComponent: billing worker.\nCustomer impact in a real outage: checkout and payment verification could be blocked.\nOperator action: inspect the billing worker logs and reconciliation status.\n\nNo production outage, purchase, payment or customer record was created or changed. Please confirm this test email arrived.' };
  const recovery = event.kind === 'recovery';
  const lines = (event.failed || []).map(code => {
    const [source, name] = code.split(':'), [consequence, action] = impact[name] || impact.snapshot;
    return `Component: ${name} (${source === 'http' ? 'readiness endpoint' : source === 'queue' ? 'delayed or stuck queue' : source === 'worker' ? 'worker heartbeat/success' : 'monitor dependency'}).\nImpact: ${consequence}\nAction: ${action}`;
  });
  return { from: 'PocketStamp <hello@getpocketstamp.com>', to: [to],
    subject: recovery ? 'PocketStamp monitored services recovered' : event.kind === 'reminder' ? 'PocketStamp outage reminder — action still needed' : 'PocketStamp onboarding needs attention',
    text: `${recovery ? 'The monitored readiness endpoints, all 11 worker heartbeats/success timestamps and bounded onboarding queue checks passed two scheduled evaluations at least four minutes apart.' : 'The following failure was confirmed by repeated observations. Customers may need help completing the affected steps.'}\n\nIncident: ${event.incidentId}\nFirst observed: ${event.openedAt}\n${recovery ? 'Recovery confirmed' : 'Last observation'}: ${recovery ? event.closedAt : event.observedAt}\n${event.coalesced ? `Related observations coalesced: ${event.coalesced}.\n` : ''}\n${lines.join('\n\n')}\n\n${recovery ? 'No action is required for this recovered incident unless a customer remains blocked. This confirms the listed monitors, not every production feature or individual payment.' : 'Check the worker service logs and affected queues. This monitor does not restart services, change payments or alter customer records.'}\n\nReadiness links:\n${checks.map(([name,path]) => `${name}: ${backend}${path}`).join('\n')}`,
  };
}
async function send(payload, key, env, fetchImpl) {
  let response;
  try { response = await fetchImpl('https://api.resend.com/emails', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(payload) }); }
  catch { return { error: 'notification_unavailable' }; }
  if (!response.ok) return { error: 'notification_failed', providerStatus: response.status };
  try { const receipt = await response.json(); if (typeof receipt?.id === 'string' && /^[a-zA-Z0-9_-]{1,150}$/.test(receipt.id)) return { id: receipt.id }; } catch { /* An uncertain response must be retried with the same payload/key. */ }
  return { error: 'notification_response_invalid' };
}
async function fallback(env, fetchImpl, now, failed) {
  let to; try { to = recipient(env); } catch { return { healthy: false, alerted: false, monitorWorking: false, failed, reason: 'notification_not_configured' }; }
  const hour = new Date(Math.floor(now()/3600000)*3600000).toISOString();
  const payload = { from: 'PocketStamp <hello@getpocketstamp.com>', to: [to], subject: 'PocketStamp independent monitor needs attention', text: `The monitor could not confirm its durable Supabase state during the UTC hour starting ${hour}. Worker and queue health is unknown. This may affect checkout, setup, activation and notifications.\n\nAction: check Supabase availability, monitor RPC configuration and Railway service health. The independent dead-man heartbeat has stopped. No automatic recovery is claimed while durable state is unavailable.\n\n${checks.map(([name,path])=>`${name}: ${backend}${path}`).join('\n')}` };
  const receipt = await send(payload, `pocketstamp-monitor-state-unavailable-${hour}`, env, fetchImpl);
  return { healthy: false, alerted: !!receipt.id, monitorWorking: false, failed, reason: receipt.error || 'monitor_state_unavailable', fallback: true };
}
export function validHeartbeatUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && url.hostname === 'hc-ping.com' && !url.port && !url.username && !url.password && !url.search && !url.hash && /^\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\/?$/.test(url.pathname); } catch { return false; }
}
export async function runMonitor({ env = process.env, fetchImpl = fetch, state: providedState, read, pause = ms => new Promise(r=>setTimeout(r,ms)), now = Date.now, testId = null } = {}) {
  if (testId !== null && (typeof testId !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(testId) || providedState?.testOnly !== true)) throw Error('test_requires_isolated_state');
  const state = providedState || createMonitorState({env,fetchImpl});
  const readSample = read || (()=>sample(fetchImpl,state,now));
  const first = await readSample(); let second = first;
  if (first.failed.length) { await pause(10000); second = await readSample(); }
  if (second.stateUnavailable) return fallback(env,fetchImpl,now,second.failed);
  let status;
  try { status = await state.observe({ at: new Date(now()).toISOString(), failed: second.failed, confirmed: second.failed.filter(code=>first.failed.includes(code)), allHealthy: !first.failed.length && !second.failed.length }); }
  catch { return fallback(env,fetchImpl,now,second.failed); }
  if (!status || typeof status.incidentOpen !== 'boolean' || ![status.pending,status.pendingAgeSeconds,status.attention,status.blockingPending].every(n=>Number.isInteger(n)&&n>=0) || (status.notification && (!/^[a-f0-9-]{36}$/.test(status.notification.id || '') || !/^[a-f0-9-]{36}$/.test(status.notification.leaseId || '') || status.notification.key !== `pocketstamp-monitor-${status.notification.id}` || !status.notification.event))) return {healthy:false,alerted:false,monitorWorking:false,failed:second.failed,reason:'monitor_state_invalid'};
  let result = { healthy: second.failed.length === 0, alerted: false, monitorWorking: true, failed: second.failed, incidentOpen: status.incidentOpen, pending: status.pending, pendingAgeSeconds: status.pendingAgeSeconds, attention: status.attention, blockingPending: status.blockingPending };
  if (status.notification) {
    const notification = status.notification;
    try {
      recipient(env);
      const payload = await state.freeze(notification, notification.payload || notificationMessage(notification.event,env,testId));
      const receipt = await send(payload,testId ? `pocketstamp-monitor-test-${testId}` : notification.key,env,fetchImpl);
      if (!receipt.id) result = {...result,monitorWorking:false,reason:receipt.error,...(receipt.providerStatus ? {providerStatus:receipt.providerStatus} : {})};
      else {
        let ack;
        try { ack = await state.acknowledge(notification,receipt.id); if (ack?.acknowledged !== true || ![ack.pending,ack.attention,ack.blockingPending].every(n=>Number.isInteger(n)&&n>=0)) { ack=null; throw Error(); } }
        catch { result = {...result,monitorWorking:false,reason:'notification_acknowledgement_unknown'}; }
        if (ack?.acknowledged === true) result = {...result,alerted:true,pending:ack.pending,attention:ack.attention,blockingPending:ack.blockingPending,...(testId ? {providerId:receipt.id} : {})};
      }
    } catch { result = {...result,monitorWorking:false,reason:'notification_not_ready'}; }
  }
  // Normal hourly throttling is healthy. Uncertain delivery, expired retries
  // or a notification stalled beyond the hourly budget and grace stops the watchdog.
  if (result.blockingPending > 0 || result.attention > 0) result = {...result,monitorWorking:false,reason:result.reason || (result.attention > 0 ? 'notification_operator_attention' : 'notification_delivery_pending')};
  try { recipient(env); } catch { result = {...result,monitorWorking:false,reason:'notification_not_configured'}; }
  if (!testId && result.monitorWorking && !env.MONITOR_HEARTBEAT_URL) return {...result,monitorWorking:false,reason:'heartbeat_not_configured'};
  if (!testId && result.monitorWorking && env.MONITOR_HEARTBEAT_URL) {
    if (!validHeartbeatUrl(env.MONITOR_HEARTBEAT_URL)) return {...result,monitorWorking:false,reason:'heartbeat_configuration_invalid'};
    try { const r = await fetchImpl(env.MONITOR_HEARTBEAT_URL,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)}); if (!r.ok || (await r.text()).trim() !== 'OK') throw Error(); result.heartbeat = true; }
    catch { result = {...result,monitorWorking:false,heartbeat:false,reason:'heartbeat_unavailable'}; }
  }
  return result;
}
