// Diagnostic/candidate transport only. Credentials and receipts are never logged.
export const VERSION = 'pocketstamp.frontend-identity.v1';
const canonical = value => JSON.stringify(value, Object.keys(value).sort());
const bytes = value => new TextEncoder().encode(value);
const hex = value => Array.from(new Uint8Array(value), n => n.toString(16).padStart(2, '0')).join('');
const classify = (value, expected, alias) => value === null ? 'ABSENT' : !value || value.length > 256 || /[\s,]/.test(value) ? 'INVALID' : value === expected ? 'EXPECTED_DEPLOYMENT' : value === alias ? 'ALIAS' : 'OTHER';
let logWindow=0,logCount=0;
function log(record){const now=Date.now();if(now-logWindow>=60000){logWindow=now;logCount=0;}if(logCount++<24)console.info('POCKETSTAMP_FRONTEND_IDENTITY',JSON.stringify(record));}
export async function attachIdentity(request, headers, env, origin, token){
 const url=env.VERCEL_URL, deployment=env.VERCEL_DEPLOYMENT_ID;
 const originEqual=new URL(request.url).origin===origin;
 const validUrl=typeof url==='string'&&/^[a-z0-9-]{1,63}\.vercel\.app$/.test(url);
 const validDeployment=typeof deployment==='string'&&/^dpl_[A-Za-z0-9]{4,76}$/.test(deployment);
 const tokenValid=/^[A-Za-z0-9_-]{43,128}$/.test(token||'');
 const incoming=classify(request.headers.get('x-vercel-deployment-url'),url,new URL(origin).hostname);
 const event={version:1,phase:'middleware',originEqual,requestOrigin:originEqual?'EXPECTED_ALIAS':new URL(request.url).origin==='https://'+url?'DEPLOYMENT_URL':'OTHER',validUrl,validDeployment,tokenValid,incoming};
 const encoded=request.headers.get('x-pocketstamp-proof-challenge'),auth=request.headers.get('x-pocketstamp-proof-authorization');
 if(!originEqual||!validUrl||!validDeployment||!tokenValid||typeof encoded!=='string'||encoded.length>3500||!/^[A-Za-z0-9_-]+$/.test(encoded)||!/^[a-f0-9]{64}$/.test(auth||'')){log({...event,receiptCreated:false,reason:'INPUT_OR_RUNTIME'});return;}
 try{
  const c=JSON.parse(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')));
  const key=await crypto.subtle.importKey('raw',bytes(token),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const signature=Uint8Array.from(auth.match(/../g),s=>parseInt(s,16));
  const authenticated=await crypto.subtle.verify('HMAC',key,signature,bytes('pocketstamp.proxy-proof.v1\0request\0'+canonical(c)));
  const bound=authenticated&&c.frontendDeployment===deployment&&c.frontendUrl===url&&c.origin===origin&&c.version==='pocketstamp.proxy-proof.v1'&&Number.isSafeInteger(c.issuedAt)&&Number.isSafeInteger(c.expiresAt)&&c.issuedAt<=Date.now()&&Date.now()<c.expiresAt&&c.expiresAt-c.issuedAt<=45000;
  if(!bound){log({...event,receiptCreated:false,reason:'CHALLENGE_BINDING',challengeAuthenticated:authenticated,expectedDeploymentEqual:c.frontendDeployment===deployment,expectedUrlEqual:c.frontendUrl===url});return;}
  // This retains the previous tested setter while measuring its actual transport.
  headers.set('x-vercel-deployment-url',url);
  const p={version:VERSION,deployment,url,origin,challengeSha256:hex(await crypto.subtle.digest('SHA-256',bytes(encoded))),incoming,outgoing:classify(headers.get('x-vercel-deployment-url'),url,new URL(origin).hostname)};
  const proof=hex(await crypto.subtle.sign('HMAC',key,bytes(VERSION+'\0'+canonical(p))));
  headers.set('x-pocketstamp-frontend-proof',btoa(canonical(p)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_'));
  headers.set('x-pocketstamp-frontend-authorization',proof);
  log({...event,receiptCreated:true,outgoing:p.outgoing});
 }catch{log({...event,receiptCreated:false,reason:'ENCODING_OR_CRYPTO'});}
}
