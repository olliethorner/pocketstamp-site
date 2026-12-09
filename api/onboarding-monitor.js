import { timingSafeEqual } from 'node:crypto';
import { runMonitor } from '../src/server/onboardingMonitor.js';
export const config = { maxDuration: 90 };
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const expected = process.env.CRON_SECRET ? `Bearer ${process.env.CRON_SECRET}` : '';
  const actual = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  if (!expected || expected.length < 39 || Buffer.byteLength(actual) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) return res.status(401).json({ ok: false });
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ ok: false }); }
  try {
    const result = await runMonitor();
    console.info(JSON.stringify({ event: 'onboarding_readiness_monitor', ...result }));
    return res.status(result.healthy && result.monitorWorking ? 200 : 503).json(result);
  } catch {
    console.error(JSON.stringify({ event: 'onboarding_readiness_monitor_failed' }));
    return res.status(503).json({ healthy: false, alerted: false });
  }
}
