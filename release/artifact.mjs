import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {sha,digest,inventory,sourceInventory,readPolicy,readBuildInput,syntheticInput,configurationFor,outsideSource} from './production-build.mjs';
export function verifyArtifact(root,dist) {
  const bytes=fs.readFileSync(path.join(dist,'release-build.json')),manifest=JSON.parse(bytes);
  assert.equal(manifest.schemaVersion,2,'Missing/unsupported provenance');assert.equal(manifest.mode,'production');
  assert.deepEqual(manifest.policy,readPolicy(root),'Artifact policy differs');
  assert.ok(['production','contract-test'].includes(manifest.purpose),'Unknown artifact purpose');
  const input=manifest.purpose==='contract-test'?syntheticInput(root):readBuildInput(root);
  assert.equal(input.purpose,manifest.purpose,'Input/artifact purpose mismatch');
  assert.equal(manifest.configurationSha256,digest(configurationFor(root,input)),'Artifact configuration differs');
  const files=inventory(dist,name=>name==='release-build.json');assert.deepEqual(manifest.files,files,'Compiled bytes changed');assert.equal(manifest.artifactSha256,digest(files));
  assert.deepEqual(manifest.sourceFiles,sourceInventory(root),'Source changed after build');assert.equal(manifest.sourceSha256,digest(manifest.sourceFiles));
  if(manifest.purpose==='production') {
    const receipt=JSON.parse(fs.readFileSync(outsideSource(root,process.env.POCKETSTAMP_BUILD_RECEIPT,'Private build receipt')));
    assert.equal(receipt.purpose,'production');assert.equal(receipt.inputSha256,sha(fs.readFileSync(process.env.POCKETSTAMP_RELEASE_INPUT)),'Private release input changed after build');
    assert.equal(receipt.acceptedBaselineSha256,digest(input.baseline),'Accepted baseline changed after build');
    assert.equal(receipt.manifestSha256,sha(bytes),'Private receipt does not attest this artifact');
    for(const key of ['sourceSha256','artifactSha256','configurationSha256'])assert.equal(receipt[key],manifest[key]);
  }
  const html=fs.readFileSync(path.join(dist,'index.html'),'utf8'),entry=/src="(\/assets\/index-[^"]+\.js)"/.exec(html)?.[1];
  assert.ok(entry,'Production entry missing');assert.ok(fs.readFileSync(path.join(dist,entry),'utf8').includes('/merchant/poster-studio'),'Production entry does not register Poster Studio');return manifest;
}
