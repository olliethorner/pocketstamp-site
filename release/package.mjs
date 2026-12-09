// Local packaging only; no publication or deployment command.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
import {verifyArtifact} from './artifact.mjs';import {readBuildInput,sha,outsideSource} from './production-build.mjs';import {reconcile} from './preflight.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const [chromeDir,webkitDir,currentFile,outputDir]=process.argv.slice(2);
if(!outputDir)throw new Error('Usage: package.mjs chromium-results webkit-results private-current.json output-outside-source');
const manifest=verifyArtifact(root,path.join(root,'dist'));assert.equal(manifest.purpose,'production','Contract-test artifacts cannot be released');
const input=readBuildInput(root);assert.equal(input.purpose,'production');
for(const [engine,resultDir] of [['chromium',chromeDir],['webkit',webkitDir]]){
  const receipt=JSON.parse(fs.readFileSync(path.join(resultDir,'validation.json'))),results=JSON.parse(fs.readFileSync(path.join(resultDir,'results.json')));
  assert.equal(receipt.passed,true);assert.equal(results.passed,true);assert.equal(receipt.engine,engine);
  for(const key of ['artifactSha256','sourceSha256','configurationSha256'])assert.equal(receipt[key],manifest[key]);
  assert.equal(receipt.resultsSha256,sha(fs.readFileSync(path.join(resultDir,'results.json'))));
  for(const item of results.exports)assert.equal(sha(fs.readFileSync(path.join(resultDir,item.file))),item.sha256,'Saved export changed');
}
reconcile(input.baseline,JSON.parse(fs.readFileSync(currentFile)));
const out=path.resolve(outputDir);outsideSource(root,out,'Release package');fs.mkdirSync(out,{recursive:true});
const list=path.join(out,'source-files.txt');fs.writeFileSync(list,Object.keys(manifest.sourceFiles).join('\n')+'\n');
execFileSync('tar',['-czf',path.join(out,'frontend-source.tar.gz'),'-C',root,'-T',list]);execFileSync('tar',['-czf',path.join(out,'frontend-dist.tar.gz'),'-C',path.join(root,'dist'),'.']);
fs.copyFileSync(process.env.POCKETSTAMP_BUILD_RECEIPT,path.join(out,'private-build-receipt.json'));
fs.writeFileSync(path.join(out,'private-proposal.json'),JSON.stringify({status:'prepared-awaiting-explicit-approval',frontendOnly:true,artifactSha256:manifest.artifactSha256,sourceSha256:manifest.sourceSha256,configurationSha256:manifest.configurationSha256,rollbackDeployment:input.baseline.target,archives:Object.fromEntries(['frontend-source.tar.gz','frontend-dist.tar.gz'].map(file=>[file,sha(fs.readFileSync(path.join(out,file)))]))},null,2)+'\n',{mode:0o600});
console.log('Local review package prepared. No publication, merge or deployment occurred.');
