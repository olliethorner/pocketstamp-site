import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fingerprint} from './fingerprint.mjs';
export function reconcile(baseline,current,now=Date.now()) {
  const age=now-Date.parse(current.at);assert.ok(age>=0&&age<5*60*1000,'Fresh production fingerprint (under five minutes old) required');
  for(const key of ['projectId','target','aliases','settings','cron','gitDeploymentCreation','environmentMetadataSha256','entrySha256','entryStatus'])assert.deepEqual(current[key],baseline[key],`Production baseline changed (${key}); reconcile, rebuild and revalidate.`);return true;
}
if(process.argv[1]===new URL(import.meta.url).pathname){
  if(!process.argv[3])throw new Error('Usage: preflight.mjs private-input.json private-current.json');
  const input=JSON.parse(fs.readFileSync(process.argv[2]));assert.equal(input.purpose,'production');
  const current=await fingerprint(input.hosting);fs.writeFileSync(process.argv[3],JSON.stringify(current,null,2)+'\n',{mode:0o600});reconcile(input.baseline,current);console.log('Production still matches the private accepted baseline.');
}
