// Generated package-local catalog; edit backend/data and run tools/sync_policy.py.
import catalog from './industryReminderPolicies.json' with {type:'json'};
export const industries = Object.entries(catalog.industries).map(([id,profile])=>({id,...profile}));
export const returnIntervals = catalog.intervals;
export const industryFor = id => industries.find(profile=>profile.id===id);
export function returnFrequency(industry, days) {
  const profile=industryFor(industry);
  if (!profile) return null;
  if (!profile.configurable) return profile.expectedReturnDays===3 ? 'Every three days' : 'Once a week';
  return returnIntervals.find(option=>option.days===(days??30))?.label || null;
}
