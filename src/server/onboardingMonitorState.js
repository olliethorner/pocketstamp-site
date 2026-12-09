const origin = 'https://cvuwiublamyuxrolkojs.supabase.co';
export function createMonitorState({ env = process.env, fetchImpl = fetch } = {}) {
  const key = env.ONBOARDING_MONITOR_SUPABASE_ANON_KEY;
  const secret = env.ONBOARDING_MONITOR_STATE_SECRET;
  let publicKey = false;
  try { const claims = JSON.parse(Buffer.from((key || '').split('.')[1], 'base64url')); publicKey = claims.role === 'anon' && claims.ref === 'cvuwiublamyuxrolkojs'; } catch { /* Fail closed; never forward an administrative key. */ }
  async function rpc(name, args = {}) {
    if (!publicKey || !/^[a-f0-9]{64}$/.test(secret || '')) throw Error('monitor_state_not_configured');
    const response = await fetchImpl(`${origin}/rest/v1/rpc/pocketstamp_monitor_${name}_v1`, {
      method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(6000),
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: secret, ...args }),
    });
    if (!response.ok) throw Error('monitor_state_unavailable');
    return response.json();
  }
  return {
    snapshot: () => rpc('snapshot'),
    observe: ({ at, failed, confirmed, allHealthy }) => rpc('observe', { p_observed_at: at, p_failed: failed, p_confirmed: confirmed, p_all_healthy: allHealthy }),
    freeze: (notification, payload) => rpc('freeze', { p_id: notification.id, p_lease: notification.leaseId, p_payload: payload }),
    acknowledge: (notification, providerId) => rpc('ack', { p_id: notification.id, p_lease: notification.leaseId, p_provider_id: providerId }),
  };
}
