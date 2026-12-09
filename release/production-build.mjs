import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

export const bindingKeys = Object.freeze(['VITE_POCKETSTAMP_BACKEND_URL','VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY']);
const requiredPolicy = Object.freeze({VITE_ASSISTED_ONBOARDING_ENABLED:'true',VITE_POSTER_STUDIO_ENABLED:'true',VITE_PUBLIC_LAUNCH_PREVIEW:'false',VITE_PUBLIC_SIGNUP_ENABLED:'true',VITE_STRIPE_MODE:'live'});
export const requiredKeys = Object.freeze([...Object.keys(requiredPolicy),...bindingKeys].sort());
export const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export const digest = value => sha(JSON.stringify(value));
export function inventory(folder, excluded = () => false) {
  const found=[];
  function walk(dir,relative='') {
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      const name=relative?`${relative}/${entry.name}`:entry.name;
      if(excluded(name,entry))continue;
      if(entry.isSymbolicLink())throw new Error(`Release input contains a symlink: ${name}`);
      if(entry.isDirectory())walk(path.join(dir,entry.name),name);
      else if(entry.isFile())found.push([name,sha(fs.readFileSync(path.join(dir,entry.name)))]);
    }
  }
  walk(folder);return Object.fromEntries(found.sort(([a],[b])=>a.localeCompare(b,'en')));
}
export function sourceInventory(root) {
  return inventory(root,name=>/^(?:node_modules|\.git|\.vercel|dist(?:-[^/]+)?|release-results(?:-[^/]+)?|test-results|playwright-report)(?:\/|$)/.test(name)
    || /^\.env(?:\.|$)/.test(name) || name.endsWith('.log') || name.endsWith('.local') || name==='.DS_Store');
}
export function readPolicy(root) {
  const policy=JSON.parse(fs.readFileSync(path.join(root,'release/browser-policy.json')));
  assert.deepEqual(policy,requiredPolicy,'Required versioned browser policy changed');return policy;
}
export function outsideSource(root,file,label) {
  assert.ok(path.isAbsolute(file||''),`${label} requires an absolute path outside source`);
  const source=fs.realpathSync(root),resolved=fs.existsSync(file)?fs.realpathSync(file):path.join(fs.realpathSync(path.dirname(file)),path.basename(file));
  assert.ok(resolved!==source&&!resolved.startsWith(source+path.sep),`${label} must remain outside source`);return resolved;
}
export function validateProductionConfiguration(declared,resolved,purpose='production') {
  for(const key of requiredKeys){assert.equal(typeof declared[key],'string',`Missing ${key}`);assert.ok(declared[key],`Missing ${key}`);assert.equal(resolved[key],declared[key],`Production build value conflicts: ${key}`);}
  for(const [key,value] of Object.entries(requiredPolicy))assert.equal(declared[key],value,`Required feature policy: ${key}`);
  for(const key of Object.keys(resolved))if(key.startsWith('VITE_'))assert.ok(requiredKeys.includes(key),`Unexpected browser build value: ${key}`);
  const backend=new URL(declared.VITE_POCKETSTAMP_BACKEND_URL),auth=new URL(declared.VITE_SUPABASE_URL);
  for(const url of [backend,auth])assert.ok(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname==='/', 'Browser binding must be a plain HTTPS origin');
  if(purpose==='production')assert.ok(!backend.hostname.endsWith('.invalid')&&auth.hostname.endsWith('.supabase.co'),'Production requires real deployment bindings');
  else assert.ok(backend.hostname.endsWith('.invalid')&&auth.hostname.endsWith('.invalid'),'Contract tests require reserved synthetic origins');
  let claims;try{claims=JSON.parse(Buffer.from(declared.VITE_SUPABASE_ANON_KEY.split('.')[1],'base64url'));}catch{throw new Error('Malformed public browser Auth key');}
  assert.equal(claims.role,'anon','Browser key must have anon role');assert.equal(claims.ref,auth.hostname.split('.')[0],'Browser Auth key/project mismatch');
  return Object.fromEntries(requiredKeys.map(key=>[key,declared[key]]));
}
export function syntheticInput(root) {
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  return {schemaVersion:1,purpose:'contract-test',expectedSourceSha256:digest(sourceInventory(root)),bindings:{VITE_POCKETSTAMP_BACKEND_URL:'https://api.example.invalid',VITE_SUPABASE_URL:'https://synthetic.supabase.invalid',VITE_SUPABASE_ANON_KEY:[encode({alg:'none',typ:'JWT'}),encode({role:'anon',ref:'synthetic'}),'synthetic-invalid-signature'].join('.')}};
}
export function readBuildInput(root) {
  const file=process.env.POCKETSTAMP_RELEASE_INPUT;
  if(!file){assert.equal(process.env.POCKETSTAMP_CONTRACT_BUILD,'true','Production build requires an external POCKETSTAMP_RELEASE_INPUT');return syntheticInput(root);}
  assert.notEqual(process.env.POCKETSTAMP_CONTRACT_BUILD,'true','Contract and production inputs cannot be mixed');
  const input=JSON.parse(fs.readFileSync(outsideSource(root,file,'Release input')));
  assert.equal(input.schemaVersion,1);assert.equal(input.purpose,'production','External input must describe a production release');
  assert.equal(input.expectedSourceSha256,digest(sourceInventory(root)),'Release input source pin changed; reconcile and rebuild');
  assert.ok(input.baseline?.target&&input.baseline?.acceptedSourceArchiveSha256&&input.baseline?.aliases,'Accepted baseline/source required in private input');
  assert.match(input.expectedConfigurationSha256||'',/^[a-f0-9]{64}$/,'Approved configuration fingerprint required');return input;
}
export function configurationFor(root,input) {
  assert.deepEqual(Object.keys(input.bindings).sort(),[...bindingKeys].sort(),'Only the three public browser bindings may enter build inputs');
  const configuration=validateProductionConfiguration({...readPolicy(root),...input.bindings},{...readPolicy(root),...input.bindings},input.purpose);
  if(input.purpose==='production')assert.equal(digest(configuration),input.expectedConfigurationSha256,'Approved browser configuration differs');return configuration;
}
export function productionBuildGuard({command,mode,root,resolved}) {
  if(command!=='build')return null;
  assert.equal(mode,'production','Release builds require production mode');
  assert.ok(!fs.readdirSync(root).some(name=>/^\.env(?:\.|$)/.test(name)),'Release source must not contain environment files');
  const input=readBuildInput(root),configuration=configurationFor(root,input);
  validateProductionConfiguration(configuration,resolved,input.purpose);
  const receipt=input.purpose==='production'?outsideSource(root,process.env.POCKETSTAMP_BUILD_RECEIPT,'Private build receipt'):null;
  const inputSha=input.purpose==='production'?sha(fs.readFileSync(process.env.POCKETSTAMP_RELEASE_INPUT)):null;
  let output;
  return {name:'pocketstamp-production-release-contract',configResolved(config){output=path.resolve(config.root,config.build.outDir);},writeBundle(){
    if(!fs.existsSync(path.join(output,'index.html')))return;
    const files=inventory(output,name=>name==='release-build.json'),source=sourceInventory(root);
    const manifest={schemaVersion:2,mode,purpose:input.purpose,policy:readPolicy(root),configurationSha256:digest(configuration),sourceFiles:source,sourceSha256:digest(source),files,artifactSha256:digest(files),requiredCapabilities:['poster-studio','merchant-dashboard','birthday-controls']};
    const bytes=JSON.stringify(manifest,null,2)+'\n';fs.writeFileSync(path.join(output,'release-build.json'),bytes);
    if(receipt)fs.writeFileSync(receipt,JSON.stringify({schemaVersion:1,purpose:'production',inputSha256:inputSha,acceptedBaselineSha256:digest(input.baseline),manifestSha256:sha(bytes),artifactSha256:manifest.artifactSha256,sourceSha256:manifest.sourceSha256,configurationSha256:manifest.configurationSha256},null,2)+'\n',{mode:0o600});
  }};
}
