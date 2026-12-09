// Capture only existing public browser bindings. All outputs remain private.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {bindingKeys,readPolicy,validateProductionConfiguration,sourceInventory,digest,outsideSource} from './production-build.mjs';
import {fingerprint} from './fingerprint.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const [hostingPath,acceptancePath,out,bindingsPath]=process.argv.slice(2);
if(!out)throw new Error('Usage: capture-input.mjs private-hosting.json private-accepted-source.json private-input.json [private-bindings.json]');
for(const [file,label] of [[hostingPath,'Hosting selectors'],[acceptancePath,'Acceptance record'],[out,'Release input']])outsideSource(root,file,label);
assert.ok(!fs.existsSync(out),'Refuse to replace a private input after validation');
const hosting=JSON.parse(fs.readFileSync(hostingPath)),acceptance=JSON.parse(fs.readFileSync(acceptancePath));
assert.match(acceptance.acceptedSourceArchiveSha256||'',/^[a-f0-9]{64}$/);assert.ok(acceptance.acceptedAt&&acceptance.target);
const baseline=await fingerprint(hosting);assert.equal(baseline.target,acceptance.target,'Accepted source/deployment changed');assert.equal(baseline.gitDeploymentCreation,'disabled','Keep automatic Git deployments disabled');
assert.ok(Object.values(baseline.aliases).every(v=>v.id===acceptance.target)&&baseline.cron.deploymentId===acceptance.target,'Production ownership differs');
Object.assign(baseline,acceptance);
let supplied=process.env;
if(bindingsPath){outsideSource(root,bindingsPath,'Public browser bindings');supplied=JSON.parse(fs.readFileSync(bindingsPath));}
const values=Object.fromEntries(bindingKeys.map(key=>[key,supplied[key]]));
const declared={...readPolicy(root),...values},configuration=validateProductionConfiguration(declared,declared);
const input={schemaVersion:1,purpose:'production',expectedSourceSha256:digest(sourceInventory(root)),expectedConfigurationSha256:digest(configuration),bindings:values,hosting,baseline};
fs.writeFileSync(out,JSON.stringify(input,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Private baseline captured read-only; browser bindings supplied by the existing environment/private binding file. No values printed or changed.');
