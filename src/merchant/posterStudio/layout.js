import { create, registerFormat } from "fontkit/core";
import { TTFFont } from "fontkit/formats/TTFFont";
import qrcode from "qrcode-generator";
import { validateInput } from "./input.js";
import { paletteFor, readability, contrast } from "./palettes.js";
import { validateCopy, defaultCopy, isHex, COLOUR_ROLES } from "./customisation.js";
import font0 from "./fonts/LBPoster-Cormorant-Roman-500.ttf?url";
import font1 from "./fonts/LBPoster-Cormorant-Italic-500.ttf?url";
import font2 from "./fonts/LBPoster-SourceSans3-Roman-400.ttf?url";
import font3 from "./fonts/LBPoster-SourceSans3-Roman-600.ttf?url";
import font4 from "./fonts/Manrope-450.ttf?url";
import font5 from "./fonts/Manrope-650.ttf?url";
registerFormat(TTFFont);
let fonts=[], loading;
export function loadFonts(){
 if(!loading) loading=Promise.all([font0,font1,font2,font3,font4,font5].map(async url=>{
  const response=await fetch(url,{credentials:"omit"});if(!response.ok)throw Error("Poster fonts could not load. Please retry.");
  return create(new Uint8Array(await response.arrayBuffer()));
 })).then(value=>{fonts=value;});
 return loading;
}
import { W,H } from "./dimensions.js";
export { W,H } from "./dimensions.js";
const mm=x=>x*72/25.4,n=x=>Number(x.toFixed(4));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shapeCache=new Map();
function shape(text,font,size,tracking=0){const key=font+"|"+text;let r=shapeCache.get(key);if(!r){r=fonts[font].layout(text);shapeCache.set(key,r)}const scale=size/fonts[font].unitsPerEm;return {r,scale,width:r.positions.reduce((s,p)=>s+p.xAdvance*scale+tracking,0)-tracking};}
function wrap(text,font,size,max,tracking=0){
 const lines=[];
 for(const paragraph of text.split('\n')){
  // Keep explicit newlines; word-wrap at spaces and split only oversized words.
  let line='';for(const token of paragraph.match(/\S+| +/gu)||[]){
   if(shape(line+token,font,size,tracking).width<=max){line+=token;continue;}
   if(line.trim())lines.push(line.trimEnd());line='';
   if(!token.trim())continue;
   for(const c of Array.from(token)){if(line&&shape(line+c,font,size,tracking).width>max){lines.push(line);line='';}line+=c;}
  }
  lines.push(line.trimEnd());
 }
 return lines;
}
function textBlock(scene,text,font,size,min,box,color,tracking=0){
 let lines;for(;size>=min;size-=.5){lines=wrap(text,font,size,box.w,tracking);if(lines.length*size*1.15<=box.h&&lines.every(l=>shape(l,font,size,tracking).width<=box.w))break;}
 if(size<min)throw Error('This text cannot fit at a readable size. Shorten the headline or use fewer lines. Your programme has not changed.');
 const ascent=fonts[font].ascent/fonts[font].unitsPerEm*size, start=box.y+ascent;
 const audit={text,size,lines,box,paths:[]};
 lines.forEach((line,i)=>{const {r,scale,width}=shape(line,font,size,tracking);let x=box.x+(box.w-width)/2;const baseline=start+i*size*1.15;
  r.glyphs.forEach((g,j)=>{if(g.id===0)throw Error('A character is not supported by this template font. Use Latin letters, numbers and common punctuation, then try again.');const p=r.positions[j],gx=x+p.xOffset*scale,gy=baseline-p.yOffset*scale;
   const d=g.path.commands.map(cmd=>({moveTo:'M',lineTo:'L',quadraticCurveTo:'Q',bezierCurveTo:'C',closePath:'Z'}[cmd.command])+cmd.args.map((v,k)=>n(k%2?gy-v*scale:gx+v*scale)).join(' ')).join(' ');
   if(d){scene.items.push({kind:'path',d,color});const b=g.bbox;audit.paths.push({left:gx+b.minX*scale,right:gx+b.maxX*scale,top:gy-b.maxY*scale,bottom:gy-b.minY*scale});}x+=p.xAdvance*scale+tracking;
  });
 });scene.text.push(audit);
}
export function sceneFor(input,template,palette,headline,logo,custom){
 const f={...input,logo:logo?.src||null,logoWidth:logo?.width||0,logoHeight:logo?.height||0,wide:!!logo?.wide,tile:logo?.pale?"#302b28":null,multiply:false};
 shapeCache.clear();validateInput(f);if(!['bakery','blend'].includes(template))throw Error('Unsupported visual option');
 const legacy=custom?null:paletteFor(input,palette,template);
 const base=custom?.colors||{paper:legacy.paper,main:legacy.ink,reward:legacy.accent,secondary:legacy.ink,accent:legacy.accent,border:legacy.border};
 for(const role of Object.keys(COLOUR_ROLES))if(!isHex(base[role]))throw Error(`${COLOUR_ROLES[role]} needs a six-digit HEX colour, such as #243649.`);
 // Use a visible backing for dark transparent logos on dark paper, just as pale
 // logos already use a dark backing. User-selected poster colours remain intact.
 if(f.logo && !f.tile && logo?.transparent && (logo.analysis?.colors||[]).some(c=>contrast(c,base.paper)<2))f.tile='#fffdf7';
 const copy=validateCopy(custom?.copy||{...defaultCopy(input),...(headline==='visits'?{main:'A little reward awaits.'}:{})});
 const issues=readability(base);
 const s={items:[],text:[],f,template,palette,headline,copy,colors:base,issues,width:W,height:H},blend=template==='blend';
 const rect=(x,y,w,h,color,stroke)=>s.items.push({kind:'rect',x:mm(x),y:mm(y),w:mm(w),h:mm(h),color,stroke});
 rect(0,0,210,297,blend?'#ffffff':base.paper);if(blend)rect(7,7,196,283,base.paper);
 const inset=blend?12:9;rect(inset,inset,210-2*inset,297-2*inset,null,base.border);
 const circle=(x,y,r,color,stroke)=>s.items.push({kind:'circle',x:mm(x),y:mm(y),r:mm(r),color,stroke});
 if(f.logo){const maxW=f.wide?114:31,maxH=f.wide?14:31,scale=Math.min(mm(maxW)/f.logoWidth,mm(maxH)/f.logoHeight),w=f.logoWidth*scale,h=f.logoHeight*scale;
  if(f.tile){if(f.wide)rect(45,26,120,20,f.tile);else circle(105,37.5,17.5,f.tile);}
  s.items.push({kind:'image',src:f.logo,x:(W-w)/2,y:mm(f.wide?36:37.5)-h/2,w,h,multiply:!!f.multiply});
 }else{circle(105,37.5,17.5,null,base.border);textBlock(s,f.name.split(/\s+/u).slice(0,2).map(x=>Array.from(x)[0]).join(''),0,30,30,{x:mm(88),y:mm(30),w:mm(34),h:mm(15)},base.secondary);}
 const box=(y,h,x=18,w=174)=>({x:mm(x),y:mm(y),w:mm(w),h:mm(h)}),body=blend?4:2,bold=blend?5:3;
 textBlock(s,f.name.toUpperCase()+' LOYALTY',bold,10.5,9,box(62,12),base.secondary,1.1);
 textBlock(s,copy.main,0,blend?48:53,28,box(76,25,14,182),base.main,-.6);
 const long=copy.reward.length>80||copy.reward.includes('\n')||s.text.at(-1).lines.length>1;
 textBlock(s,copy.reward,1,blend?48:53,18,box(long?103:100,long?40:26),base.reward);
 rect(95,long?145:126,20,.25,base.accent);
 textBlock(s,'Scan to join',bold,13.5,13.5,box(long?149:140,9),base.secondary);
 const qr=qrcode(0,'H');qr.addData(f.url,'Byte');qr.make();const count=qr.getModuleCount(),quiet=4,size=blend?64:70,x=(210-size)/2,y=long?161:154,unit=mm(size)/(count+quiet*2);
 rect(x,y,size,size,'#ffffff');let d='';for(let row=0;row<count;row++)for(let col=0;col<count;col++)if(qr.isDark(row,col)){const px=mm(x)+(col+quiet)*unit,py=mm(y)+(row+quiet)*unit;d+=`M${n(px)} ${n(py)}h${n(unit)}v${n(unit)}h-${n(unit)}Z`;}
 s.items.push({kind:'path',d,color:'#000000',qr:true});s.qr={url:f.url,modules:count,quietModules:quiet,sideMm:size,moduleMm:size/(count+quiet*2),ecc:'H'};
 textBlock(s,'Your loyalty card, right in your phone.',body,12,12,box(blend?231:236,8),base.secondary);
 // Generic truthful copy: current dashboard branding DTO does not prove Wallet platform availability.
 textBlock(s,'A little thank you for coming back.',body,10.5,10.5,box(blend?241:245,8),base.secondary);
 textBlock(s,f.url.replace('https://',''),body,9.5,9.5,box(blend?255:257,17),base.secondary);
 textBlock(s,'POWERED BY POCKETSTAMP',body,7.5,7.5,box(blend?273:278,7),base.secondary,1.7);
 for(const block of s.text)for(const b of block.paths)if(b.left<block.box.x-2||b.right>block.box.x+block.box.w+2||b.top<block.box.y-2||b.bottom>block.box.y+block.box.h+2)throw Error('A text block exceeds its safe print area.');
 return s;
}
export function svgFor(s){return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.f.name+' loyalty poster: '+s.copy.main+' '+s.copy.reward)}"><title>${esc(s.f.name+' — '+s.copy.main+' '+s.copy.reward)}</title>${s.items.map(i=>i.kind==='rect'?`<rect x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" fill="${i.color||'none'}" stroke="${i.stroke||'none'}" stroke-width=".65"/>`:i.kind==='circle'?`<circle cx="${i.x}" cy="${i.y}" r="${i.r}" fill="${i.color||'none'}" stroke="${i.stroke||'none'}" stroke-width=".65"/>`:i.kind==='image'?`<image href="${i.src}" x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" style="mix-blend-mode:${i.multiply?'multiply':'normal'}"/>`:`<path d="${i.d}" fill="${i.color}"/>`).join('')}</svg>`;}
