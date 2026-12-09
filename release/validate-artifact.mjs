// Run only compiled files on an ephemeral task-owned loopback static server.
// Every other request is fulfilled locally or aborted. No production requests.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium, webkit, expect } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import {merchants,dashboardFixture,logoBytes} from './synthetic-fixtures.mjs';
import { verifyArtifact } from './artifact.mjs';
import { serveCompiled } from './static-server.mjs';
import { sha, digest } from './production-build.mjs';
const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.resolve(process.argv[2] || path.join(root, 'dist'));
const out = path.resolve(process.argv[3] || path.join(root, 'release-results'));
const engine = process.argv[4] || 'chromium';
if (!['chromium', 'webkit'].includes(engine)) throw new Error('Choose chromium or webkit');
const manifest = verifyArtifact(root, dist);
const fixtures=merchants,base=dashboardFixture();
const capabilities = JSON.parse(fs.readFileSync(new URL('./capabilities.json', import.meta.url)));
const policies = JSON.parse(fs.readFileSync(path.join(root,'src/onboarding/industryReminderPolicies.json'))).industries;
const server = await serveCompiled(dist),origin=server.origin;
for (const folder of ['', 'screenshots', 'exports']) fs.mkdirSync(path.join(out,folder), {recursive:true});
const report = {schemaVersion:1,startedAt:new Date().toISOString(),engine,artifactSha256:manifest.artifactSha256,sourceSha256:manifest.sourceSha256,configurationSha256:manifest.configurationSha256,cases:[],exports:[],requests:[],errors:[],unexpectedRequests:[]};
const receiptPath=path.join(out,'validation.json');
// Invalidate any older receipt before this run; a failed rerun cannot authorize packaging.
fs.rmSync(receiptPath,{force:true});
function instrument() {
  const Original=window.Worker,create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL),urls=new Set();
  window.__studioQA={workers:0,urls:0,renders:0};
  window.Worker=class extends Original {
    constructor(...args){super(...args);window.__studioQA.workers++;const post=this.postMessage.bind(this);this.postMessage=(message,...rest)=>{if(message.type==='render'){window.__studioQA.renders++;window.__studioInput=message;}return post(message,...rest);};this.addEventListener('message',event=>{if(event.data.result?.svg)window.__studioScene=event.data.result;});let ended=false;const stop=this.terminate.bind(this);this.terminate=()=>{if(!ended){ended=true;window.__studioQA.workers--;}stop();};}
  };
  URL.createObjectURL=blob=>{const url=create(blob);urls.add(url);window.__studioQA.urls=urls.size;return url;};
  URL.revokeObjectURL=url=>{urls.delete(url);window.__studioQA.urls=urls.size;revoke(url);};
}
async function session(browser,fixture,{mobile=false,role='owner',unauthenticated=false,invalid=null,locationScoped=false}={}) {
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true,serviceWorkers:'block'});
  const id=`poster-studio-contract-${fixture.id}`,joinUrl=`https://www.getpocketstamp.com/join/${id}`;
  const api=structuredClone(base),merchant=api['/api/auth/me'].merchantContext;
  Object.assign(merchant,{merchantId:id,merchantName:fixture.name,role,locationId:locationScoped?'synthetic-location':null,industry:fixture.industry});
  const activation=api['/api/merchant/activation'].activation;
  Object.assign(activation,{merchantId:id,activeOwner:true,joinUrl,assets:[{id:'synthetic-poster',state:'ready',type:'poster_pdf'}]});
  const logoUrl=`https://cvuwiublamyuxrolkojs.supabase.co/storage/v1/object/public/merchant-assets/${id}/logo.png`;
  activation.walletPreview={cafeName:fixture.name,reward:fixture.reward,threshold:fixture.count,backgroundColor:fixture.paper,foregroundColor:fixture.ink,logoUrl};
  api['/api/merchant/customer-setup/retention'].settings.reminderProfile={industry:fixture.industry,expectedReturnDays:policies[fixture.industry].expectedReturnDays};
  api['/api/merchant/customer-setup/retention'].settings.programReward=fixture.reward;
  const birthdayEnabled=['test-cafe','food'].includes(fixture.id);
  merchant.birthdayRewardsEnabled=birthdayEnabled;
  Object.assign(api['/api/merchant/customer-setup/retention'].settings,{
    birthdayRewardsEnabled:birthdayEnabled,birthdayRewardUsesProgramReward:fixture.id==='food',
    birthdayRewardDescription:fixture.id==='food'?fixture.reward:'Free coffee',
  });
  if(invalid==='merchant')activation.merchantId='different-merchant';
  if(invalid==='owner')activation.activeOwner=false;
  if(invalid==='destination')activation.joinUrl='https://untrusted.invalid/join/review';
  await context.addInitScript(instrument);
  if(!unauthenticated)await context.addInitScript(()=>localStorage.setItem('pocketstampMerchantAccessToken',JSON.stringify({accessToken:'synthetic-contract-only',expiresAt:Date.now()+3600000})));
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url()),method=request.method();
    report.requests.push({fixture:fixture.id,role,path:url.pathname,method});
    const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-credentials':'true'};
    if(method==='OPTIONS')return route.fulfill({status:204,headers});
    if(method==='GET'&&api[url.pathname])return route.fulfill({headers,json:api[url.pathname]});
    if(method==='POST'&&url.pathname==='/api/merchant/activation/launch-kit/access')return route.fulfill({headers,json:{activation}});
    if(method==='POST'&&url.pathname==='/api/auth/logout')return route.fulfill({headers,json:{ok:true}});
    if(request.url()===logoUrl)return route.fulfill({headers,contentType:'image/png',body:logoBytes(fixture.id)});
    // Only GETs to this exact ephemeral static server may leave interception.
    // WebKit needs a real document response for Blob image/download semantics.
    if(method==='GET'&&url.origin===origin&&!url.pathname.startsWith('/api/'))return route.continue();
    report.unexpectedRequests.push({path:url.pathname,method});await route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',error=>report.errors.push(error.message));
  return {context,page,api,joinUrl};
}
async function ready(page) {
  await expect(page.locator('.studio-artwork svg')).toBeVisible({timeout:30000});
  await expect(page.getByRole('button',{name:/Prepare PDF/})).toBeEnabled();
}
async function nav(page,label,mobile=false){if(mobile)await page.getByRole('button',{name:'Menu',exact:true}).click();await page.getByRole('link',{name:label,exact:true}).filter({visible:true}).first().click();}
async function screenshot(page,name){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(out,'screenshots',name+'.png'),fullPage:true});}
async function download(page,format,name,joinUrl) {
  await page.getByRole('button',{name:new RegExp('Prepare '+format.toUpperCase())}).click();
  await expect(page.locator('.studio-save')).toBeVisible({timeout:30000});
  const pending=page.waitForEvent('download');await page.locator('.studio-save').click();const file=await pending;
  const destination=path.join(out,'exports',name+'.'+format);await file.saveAs(destination);
  const bytes=fs.readFileSync(destination),record={file:path.relative(out,destination),format,bytes:bytes.length,sha256:sha(bytes),expectedJoinUrl:joinUrl};
  assert.ok(bytes.length>10000&&bytes.length<10*1024*1024);
  if(format==='pdf'){
    const pdf=await PDFDocument.load(bytes);assert.equal(pdf.getPageCount(),1);const {width,height}=pdf.getPage(0).getSize();assert.ok(Math.abs(width-595.2756)<.1&&Math.abs(height-841.8898)<.1);Object.assign(record,{pages:1,widthPt:width,heightPt:height});
  } else {
    assert.equal(bytes.readUInt32BE(16),2480);assert.equal(bytes.readUInt32BE(20),3508);
    let offset=8,dpi=null;while(offset<bytes.length){const length=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8);if(type==='pHYs'){assert.equal(bytes[offset+16],1);dpi=Math.round(bytes.readUInt32BE(offset+8)*.0254);}offset+=length+12;}
    assert.equal(dpi,300);
    await page.addScriptTag({path:path.join(root,'node_modules/@zxing/library/umd/index.min.js')});
    const decoded=await page.evaluate(async base64=>{
      const image=new Image();image.src='data:image/png;base64,'+base64;await image.decode();
      // Decode the complete exported page, at normal viewing scales. Logos/text
      // can produce false finder candidates at full 300-DPI resolution.
      for(const scale of [1,.75,.5,.35]){try{
        const canvas=document.createElement('canvas');canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        const scaled=new Image();scaled.src=canvas.toDataURL();await scaled.decode();
        return {url:(await new window.ZXing.BrowserQRCodeReader().decodeFromImageElement(scaled)).getText(),scale};
      }catch{/* Try the next whole-page scale; never synthesize or crop a QR. */}}
      throw new Error('Exported page QR was not readable at any whole-page scale');
    },bytes.toString('base64'));
    assert.equal(decoded.url,joinUrl);Object.assign(record,{width:2480,height:3508,dpi,decodedJoinUrl:decoded.url,decodeScale:decoded.scale});
  }
  report.exports.push(record);return record;
}
async function check(name,fn){await fn();report.cases.push({name,passed:true});console.log('PASS',name);}
let browser;
try {
  browser=await ({chromium,webkit}[engine]).launch();report.browserVersion=browser.version();
  for(const fixture of fixtures){
    const {context,page,api,joinUrl}=await session(browser,fixture);
    try{
      await check(`${fixture.id}: owner navigation and direct route`,async()=>{
        await page.goto(origin+'/merchant');await expect(page.getByRole('heading',{name:'Overview',exact:true,level:1})).toBeVisible();
        await expect(page.getByRole('link',{name:'Poster Studio',exact:true})).toBeVisible();
        assert.equal(report.requests.some(r=>r.fixture===fixture.id&&/MerchantPosterStudio|export.worker|\.ttf$/.test(r.path)),false,'Studio must stay lazy on overview');
        if(fixture.id==='test-bakery')await screenshot(page,'desktop-dashboard');
        await nav(page,'Poster Studio');await ready(page);await page.goto(origin+'/merchant/poster-studio');await ready(page);
      });
      for(const template of ['bakery','blend'])await check(`${fixture.id}: ${template} preview and PDF/PNG downloads`,async()=>{
        await page.getByRole('button',{name:template==='bakery'?/Bakery editorial/:/Café editorial/}).click();await ready(page);
        await expect(page.locator('#studio-main')).toHaveValue(`Collect ${fixture.count} stamps.`);await expect(page.locator('#studio-reward')).toHaveValue(fixture.reward);
        const scene=await page.evaluate(()=>window.__studioScene);assert.deepEqual(scene.issues,[]);assert.ok(scene.text.some(t=>t.text.includes(fixture.reward)));assert.ok((await page.locator('.studio-artwork svg path').count())>20,'Fonts must render as vector paths');assert.ok(await page.locator('.studio-artwork svg image').count(),'Merchant logo must render');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
        for(const format of ['pdf','png'])await download(page,format,`${fixture.id}-${template}`,joinUrl);
        if(['test-bakery','test-cafe'].includes(fixture.id))await screenshot(page,`desktop-${fixture.id}-${template}`);
      });
      await check(`${fixture.id}: palettes, custom copy/colours, refresh and revisit`,async()=>{
        for(let i=0;i<3;i++){await page.locator('.studio-palettes button').nth(i).click();await ready(page);}
        await page.locator('#studio-main').fill('A little reward awaits.');await ready(page);
        await page.locator('#studio-reward').fill('Thank you for coming back.');await ready(page);
        await page.getByText('Customise colours',{exact:true}).click();await page.locator('#studio-hex-main').fill('#203040');await ready(page);
        assert.equal((await page.evaluate(()=>window.__studioScene)).colors.main,'#203040');
        for(const [key,value] of Object.entries({paper:'#fffdf6',reward:'#45352f',secondary:'#343b30',accent:'#57493e',border:'#999180'})){await page.locator(`#studio-hex-${key}`).fill(value);await ready(page);assert.equal((await page.evaluate(()=>window.__studioScene)).colors[key],value);}
        assert.equal(await page.locator('.studio-save').count(),0);
        await expect(page.locator('.studio-terms')).toContainText(fixture.reward);
        if(fixture.id==='test-bakery'){await screenshot(page,'desktop-customisation');for(const format of ['pdf','png'])await download(page,format,'test-bakery-customised',joinUrl);}
        await page.locator('#studio-hex-main').fill(await page.locator('#studio-hex-paper').inputValue());await expect(page.getByRole('button',{name:/Prepare PDF/})).toBeDisabled();
        await page.getByRole('button',{name:'Reset design',exact:true}).click();await ready(page);
        await download(page,'pdf',`${fixture.id}-refresh-before`,joinUrl);
        api['/api/merchant/activation'].activation.walletPreview.reward='A special thank-you';
        await page.getByRole('button',{name:'Refresh',exact:true}).first().click();await expect(page.locator('#studio-reward')).toHaveValue('A special thank-you');await ready(page);assert.equal(await page.locator('.studio-save').count(),0);
        api['/api/merchant/activation'].activation.walletPreview.reward=fixture.reward;
        await page.reload();await ready(page);await expect(page.locator('#studio-reward')).toHaveValue(fixture.reward);
        await nav(page,'Overview');await expect(page.getByRole('heading',{name:'Overview',exact:true,level:1})).toBeVisible();assert.deepEqual(await page.evaluate(()=>({workers:window.__studioQA.workers,urls:window.__studioQA.urls})),{workers:0,urls:0});
        await nav(page,'Poster Studio');await ready(page);await expect(page.locator('#studio-main')).toHaveValue(`Collect ${fixture.count} stamps.`);
      });
      await check(`${fixture.id}: retained dashboard capability checklist`,async()=>{
        for(const capability of capabilities){
          await nav(page,capability.label);await expect(page.getByRole('heading',{name:capability.heading,exact:true,level:1})).toBeVisible();
          if(capability.id==='customers')await expect(page.getByRole('searchbox',{name:'Search customers'})).toBeVisible();
          if(capability.id==='marketing'){await expect(page.getByRole('heading',{name:'Promotional messages',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Schedule message',exact:true})).toBeVisible();await page.getByRole('button',{name:'View delivery details'}).click();await expect(page.getByRole('heading',{name:'Delivery details',exact:true})).toBeVisible();
            await page.getByText('Preview reminder examples',{exact:true}).click();
            await page.getByRole('group',{name:'Reminder examples'}).getByRole('button',{name:/Birthday/}).click();
            await expect(page.locator('.ps-visual-reminder-result')).toContainText('Redeem your birthday reward by 14 December 2026.');
            if(fixture.id==='test-bakery')await expect(page.locator('.ps-visual-reminder-result')).toContainText('When birthday rewards are enabled');
          }
          if(capability.id==='launch-kit'){await expect(page.locator('.md-launch-wallet strong')).toHaveText(fixture.name);await expect(page.getByRole('button',{name:'Download poster PDF',exact:true})).toBeVisible();}
          if(capability.id==='counter')await expect(page.getByText('No counter devices yet. Set up a device above and it will appear here.')).toBeVisible();
          if(capability.id==='loyalty-settings'){
            await expect(page.getByText(policies[fixture.industry].label,{exact:true})).toBeVisible();
            const birthday=page.getByRole('region',{name:'Birthday rewards',exact:true});
            await expect(birthday).toContainText('Earned stamps stay unchanged.');
            await expect(birthday).toContainText('valid for seven calendar days, including the birthday');
            await expect(birthday).toContainText('Previously issued rewards keep their original expiry.');
            const enabled=['test-cafe','food'].includes(fixture.id);
            await expect(birthday.getByRole('switch',{name:'Birthday rewards'})).toHaveAttribute('aria-checked',String(enabled));
            await expect(birthday).toContainText(enabled?(fixture.id==='food'?fixture.reward:'Free coffee'):fixture.reward);
            if(fixture.id==='test-cafe')await expect(birthday).toContainText('Already-issued rewards keep their original benefit.');
            await screenshot(page,`birthday-settings-${fixture.id}`);
          }
          if(capability.id==='account'){await expect(page.getByRole('heading',{name:'Subscription',exact:true})).toBeVisible();await page.getByRole('button',{name:'Cancel subscription',exact:true}).click();await expect(page.getByRole('group',{name:'Confirm cancellation'})).toBeVisible();await page.getByRole('button',{name:'Keep subscription',exact:true}).click();}
        }
      });
    }finally{await context.close();}
  }
  for(const fixture of fixtures){
    const {context,page,joinUrl}=await session(browser,fixture,{mobile:true});
    try{await check(`${fixture.id}: mobile navigation, builder and exports`,async()=>{
      await page.goto(origin+'/merchant');await expect(page.getByRole('heading',{name:'Overview',exact:true,level:1})).toBeVisible();await page.getByRole('button',{name:'Menu',exact:true}).click();await expect(page.getByRole('link',{name:'Poster Studio',exact:true}).filter({visible:true})).toBeVisible();if(fixture.id==='test-bakery')await screenshot(page,'mobile-navigation');await page.getByRole('link',{name:'Poster Studio',exact:true}).filter({visible:true}).click();await ready(page);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      await screenshot(page,`mobile-${fixture.id}`);
      for(const template of ['bakery','blend']){await page.getByRole('button',{name:template==='bakery'?/Bakery editorial/:/Café editorial/}).click();await ready(page);for(const format of ['pdf','png'])await download(page,format,`mobile-${fixture.id}-${template}`,joinUrl);}
    });}finally{await context.close();}
  }
  for(const options of [{role:'staff'},{unauthenticated:true},{invalid:'merchant'},{invalid:'owner'},{invalid:'destination'}]){
    const {context,page}=await session(browser,fixtures[0],options);
    try{await check(`access boundary ${JSON.stringify(options)}`,async()=>{
      await page.goto(origin+'/merchant/poster-studio');
      if(options.unauthenticated)await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
      else await expect(page.getByText(options.role==='staff'?'Poster Studio is unavailable for this account.':options.invalid==='destination'?'Your join link is unavailable. Please try again from your dashboard.':'We couldn’t load your current programme. Use the dashboard refresh to try again.')).toBeVisible();
      assert.equal(await page.locator('.studio-artwork').count(),0);
      if(options.role==='staff'||options.unauthenticated)assert.equal(await page.getByRole('link',{name:'Poster Studio',exact:true}).count(),0);
    });}finally{await context.close();}
  }
  {
    const {context,page,api}=await session(browser,fixtures[0],{locationScoped:true});
    try{
      await check('location-scoped owner retains Studio with restricted campaign management',async()=>{await page.goto(origin+'/merchant/poster-studio');await ready(page);await nav(page,'Marketing');await expect(page.getByText('Message history is available below. Campaign management is restricted for this account or location.')).toBeVisible();assert.equal(await page.getByRole('button',{name:'Schedule message',exact:true}).count(),0);});
      await check('scanner route, connected workspace and help remain available',async()=>{
        api['/api/merchant/scanner/device']={device:{id:'synthetic-scanner',merchantName:fixtures[0].name,deviceName:'Example counter',status:'active',mode:'stamp',rewardThreshold:9}};
        api['/api/merchant/scanner/activity']={activity:[]};
        await page.goto(origin+'/merchant/scanner');await expect(page.getByRole('heading',{name:fixtures[0].name,exact:true,level:1})).toBeVisible();await expect(page.getByRole('button',{name:'Scan with camera',exact:true})).toBeVisible();await page.getByRole('button',{name:'Tools',exact:true}).click();await page.getByRole('button',{name:'Help / setup',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await screenshot(page,'scanner-help');
      });
    }finally{await context.close();}
  }
  const fonts=[...new Set(report.requests.filter(item=>item.path.endsWith('.ttf')).map(item=>item.path))];assert.equal(fonts.length,6,'All six retained font binaries must load');report.loadedFonts=fonts;
  assert.deepEqual(report.errors,[],'Uncaught browser errors');assert.deepEqual(report.unexpectedRequests,[],'Unmodelled network requests');
  verifyArtifact(root,dist);report.passed=true;
}catch(error){report.passed=false;report.failure=error.stack;console.error(error);process.exitCode=1;}
finally{
  await browser?.close();await server.close();report.finishedAt=new Date().toISOString();
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');
  if(report.passed)fs.writeFileSync(receiptPath,JSON.stringify({schemaVersion:1,passed:true,engine,artifactSha256:manifest.artifactSha256,sourceSha256:manifest.sourceSha256,configurationSha256:manifest.configurationSha256,resultsSha256:sha(fs.readFileSync(path.join(out,'results.json'))),exportsSha256:digest(report.exports),finishedAt:report.finishedAt},null,2)+'\n');
}
