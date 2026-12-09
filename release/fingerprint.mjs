// GET-only hosting reads; no project identities, domains or credentials in source.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha,digest} from './production-build.mjs';
export function hostingClient(hosting) {
  assert.ok(hosting.projectId&&hosting.teamId&&hosting.origins?.length,'Private hosting selectors required');
  const token=process.env.VERCEL_TOKEN||JSON.parse(fs.readFileSync(path.join(os.homedir(),'Library/Application Support/com.vercel.cli/auth.json'))).token;
  assert.ok(token,'Read-capable hosting authentication required');
  return async endpoint=>{
    const response=await fetch(`https://api.vercel.com${endpoint}${endpoint.includes('?')?'&':'?'}teamId=${encodeURIComponent(hosting.teamId)}`,{method:'GET',headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(30000)});
    assert.equal(response.status,200,'Read-only hosting request failed');return response.json();
  };
}
export async function fingerprint(hosting) {
  const get=hostingClient(hosting),project=await get(`/v9/projects/${hosting.projectId}`),aliases={};
  for(const origin of hosting.origins){const u=new URL(origin);assert.equal(u.protocol,'https:');const value=await get(`/v4/aliases/${u.hostname}`);aliases[u.hostname]={id:value.deployment?.id||value.deploymentId,url:value.deployment?.url};assert.ok(aliases[u.hostname].id,'Alias deployment missing');}
  const response=await fetch(new URL('/merchant/poster-studio',hosting.origins[0]),{signal:AbortSignal.timeout(30000)});assert.equal(response.status,200);
  const settings=Object.fromEntries(['framework','buildCommand','installCommand','outputDirectory','rootDirectory','nodeVersion'].map(key=>[key,project[key]??null]));
  const environment=(project.env||[]).map(({key,target,type,id,updatedAt,createdAt})=>({key,target,type,id,updatedAt,createdAt})).sort((a,b)=>a.key.localeCompare(b.key));
  return {schemaVersion:1,at:new Date().toISOString(),projectId:hosting.projectId,target:project.targets?.production?.id,aliases,settings,cron:project.crons,gitDeploymentCreation:project.gitProviderOptions?.createDeployments,environmentMetadataSha256:digest(environment),entrySha256:sha(Buffer.from(await response.arrayBuffer())),entryStatus:response.status};
}
