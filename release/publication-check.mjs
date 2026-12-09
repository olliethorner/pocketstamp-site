// Audit every newly reachable commit, not just the working tree. No remote writes.
import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';
const git=args=>execFileSync('git',args,{encoding:'utf8',maxBuffer:25*1024*1024});
const [base='origin/main',head='HEAD']=process.argv.slice(2);
const commits=git(['rev-list','--reverse',`${base}..${head}`]).trim().split('\n').filter(Boolean);
const findings=[],seen=new Set();
function inspect(file,bytes,commit){
  if(/(?:^|\/)\.env(?:\.|$)|(?:^|\/)(?:evidence|review|private|\.implementation|\.vercel)(?:\/|$)|(?:^|\/)accepted-baseline\.json$|\.(?:tar\.gz|bundle|pem|p12|p8)$/.test(file))findings.push({commit,file,rule:'private-or-environment-path'});
  if(seen.has(file+'\0'+bytes))return;seen.add(file+'\0'+bytes);
  const rules={privateKey:/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,privilegedToken:/(?:sk_live_|sk_test_|ghp_|github_pat_|xox[baprs]-)[A-Za-z0-9_-]{15,}/,awsKey:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,literalJwt:/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,internalDeployment:/\b(?:dpl|prj|team)_[A-Za-z0-9]{10,}\b/,privateHome:/\/Users\/[A-Za-z0-9_-]+\//,privateImplementation:/\.implementation\/[A-Za-z0-9]/};
  for(const [rule,pattern] of Object.entries(rules))if(pattern.test(bytes))findings.push({commit,file,rule});
}
for(const commit of commits){
  const files=git(['diff-tree','--root','--no-commit-id','--name-only','--diff-filter=AM','-r',commit]).trim().split('\n').filter(Boolean);
  for(const file of files)inspect(file,git(['show',`${commit}:${file}`]),commit);
}
// Also inspect the current committed snapshot when CI runs directly on main.
for(const file of git(['ls-tree','-r','--name-only',head]).trim().split('\n').filter(Boolean))inspect(file,git(['show',`${head}:${file}`]),head);
assert.deepEqual(findings,[],'Public history contains prohibited inputs (values intentionally omitted)');console.log(JSON.stringify({passed:true,commitsReviewed:commits.length,distinctFileVersions:seen.size,valuesPrinted:false}));
