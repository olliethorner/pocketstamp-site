import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
import {verifyArtifact} from './artifact.mjs';import {inventory,digest,sha} from './production-build.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),dist=path.join(root,'dist'),good=verifyArtifact(root,dist),temporary=fs.mkdtempSync(path.join(os.tmpdir(),'pocketstamp-negative-')),checks=[];
const originalReceipt=process.env.POCKETSTAMP_BUILD_RECEIPT,originalInput=process.env.POCKETSTAMP_RELEASE_INPUT;
function reject(name,change,pattern){const folder=path.join(temporary,name);fs.cpSync(dist,folder,{recursive:true});change(folder);assert.throws(()=>verifyArtifact(root,folder),pattern);checks.push({name,rejected:true});}
try{
  reject('missing-provenance',folder=>fs.unlinkSync(path.join(folder,'release-build.json')),/ENOENT/);
  reject('changed-compiled-bytes',folder=>fs.appendFileSync(path.join(folder,'index.html'),'<!-- changed -->'),/Compiled bytes changed/);
  reject('disabled-policy',folder=>{const m=structuredClone(good);m.policy.VITE_POSTER_STUDIO_ENABLED='false';fs.writeFileSync(path.join(folder,'release-build.json'),JSON.stringify(m));},/Artifact policy differs/);
  reject('incorrect-configuration',folder=>{const m={...good,configurationSha256:'different'};fs.writeFileSync(path.join(folder,'release-build.json'),JSON.stringify(m));},/Artifact configuration differs/);
  if(good.purpose==='production'){
    const input=JSON.parse(fs.readFileSync(originalInput));input.baseline.target='synthetic-changed-baseline';const file=path.join(temporary,'changed-input.json');fs.writeFileSync(file,JSON.stringify(input));process.env.POCKETSTAMP_RELEASE_INPUT=file;
    assert.throws(()=>verifyArtifact(root,dist),/Private release input changed/);checks.push({name:'substituted-private-baseline',rejected:true});process.env.POCKETSTAMP_RELEASE_INPUT=originalInput;
    const receipt=JSON.parse(fs.readFileSync(originalReceipt));receipt.acceptedBaselineSha256='different';const changed=path.join(temporary,'changed-receipt.json');fs.writeFileSync(changed,JSON.stringify(receipt));process.env.POCKETSTAMP_BUILD_RECEIPT=changed;
    assert.throws(()=>verifyArtifact(root,dist),/Accepted baseline changed/);checks.push({name:'substituted-baseline-receipt',rejected:true});process.env.POCKETSTAMP_BUILD_RECEIPT=originalReceipt;
  }
  reject('missing-studio-even-with-forged-provenance',folder=>{
    const html=fs.readFileSync(path.join(folder,'index.html'),'utf8'),entry=/src="(\/assets\/index-[^"]+\.js)"/.exec(html)[1],file=path.join(folder,entry);
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('/merchant/poster-studio','/merchant/disabled-studio'));
    const m=structuredClone(good);m.files=inventory(folder,name=>name==='release-build.json');m.artifactSha256=digest(m.files);const bytes=JSON.stringify(m);fs.writeFileSync(path.join(folder,'release-build.json'),bytes);
    if(originalReceipt){const receipt=JSON.parse(fs.readFileSync(originalReceipt));Object.assign(receipt,{manifestSha256:sha(bytes),artifactSha256:m.artifactSha256});const forged=path.join(temporary,'forged-receipt.json');fs.writeFileSync(forged,JSON.stringify(receipt));process.env.POCKETSTAMP_BUILD_RECEIPT=forged;}
  },/does not register Poster Studio/);
  if(originalReceipt)process.env.POCKETSTAMP_BUILD_RECEIPT=originalReceipt;
  let rejected=false;try{execFileSync(process.execPath,[path.join(root,'release/build.mjs'),...(good.purpose==='contract-test'?['--contract']:[])],{cwd:root,env:{...process.env,VITE_POSTER_STUDIO_ENABLED:'false'},stdio:'pipe'});}catch(error){assert.match(String(error.stdout)+String(error.stderr),/conflicts.*VITE_POSTER_STUDIO_ENABLED/);rejected=true;}
  assert.equal(rejected,true,'Real build must reject disabled Studio');checks.push({name:'real-build-disabled-studio',rejected:true});verifyArtifact(root,dist);console.log(JSON.stringify({passed:true,checks},null,2));
}finally{if(originalReceipt===undefined)delete process.env.POCKETSTAMP_BUILD_RECEIPT;else process.env.POCKETSTAMP_BUILD_RECEIPT=originalReceipt;if(originalInput===undefined)delete process.env.POCKETSTAMP_RELEASE_INPUT;else process.env.POCKETSTAMP_RELEASE_INPUT=originalInput;fs.rmSync(temporary,{recursive:true,force:true});}
