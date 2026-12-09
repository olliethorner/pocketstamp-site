export const PALETTES = Object.freeze({
  rose: { paper: "#fbf7f0", ink: "#332b28", accent: "#80534f", border: "#b89592" },
  olive: { paper: "#f6f2e8", ink: "#263c2d", accent: "#805133", border: "#a8b29d" },
  mist: { paper: "#eef2f6", ink: "#243649", accent: "#4e5367", border: "#929ba8" },
});
export function luminance(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) throw new Error("Unsupported colour.");
  const c = hex.match(/[0-9a-f]{2}/gi).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
}
export const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
export function paletteFor(input, choice, template) {
  if (choice === "brand") {
    if (input.paper && input.ink && contrast(input.paper, input.ink) >= 4.5)
      return { paper: input.paper, ink: input.ink, accent: input.ink, border: input.ink };
    return PALETTES[template === "blend" ? "olive" : "rose"];
  }
  if (!Object.hasOwn(PALETTES, choice)) throw new Error("Choose one of the available palettes.");
  return PALETTES[choice];
}

// Deterministic bounded histogram. Ignore transparency and near-white image backgrounds;
// retain sufficiently sized accent regions without letting single noisy pixels dominate.
const rgb = h => h.slice(1).match(/../g).map(v=>parseInt(v,16));
const hex = c => "#"+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
const mix = (a,b,t) => hex(rgb(a).map((v,i)=>v*(1-t)+rgb(b)[i]*t));
export function analysePixels(pixels) {
 if(pixels.length>128*128*4) throw Error("Logo sample exceeds its analysis limit.");
 const bins=new Map();let sum=0,weight=0,transparent=false;
 for(let i=0;i<pixels.length;i+=4){const a=pixels[i+3]/255;if(a<1)transparent=true;if(a<.5)continue;
  const c=[pixels[i],pixels[i+1],pixels[i+2]];sum+=(c[0]+c[1]+c[2])/3*a;weight+=a;
  if(Math.min(...c)>235)continue;
  const key=c.map(v=>Math.floor(v/24)).join(',');const b=bins.get(key)||{n:0,c:[0,0,0]};b.n+=a;c.forEach((v,j)=>b.c[j]+=v*a);bins.set(key,b);
 }
 const ranked=[...bins.entries()].map(([key,b])=>({key,n:b.n,color:hex(b.c.map(v=>v/b.n))})).filter(b=>b.n>=Math.max(2,weight*.003)).sort((a,b)=>b.n-a.n||a.key.localeCompare(b.key));
 const colors=[];for(const b of ranked){if(colors.every(h=>Math.hypot(...rgb(h).map((v,i)=>v-rgb(b.color)[i]))>48))colors.push(b.color);if(colors.length===5)break;}
 return {colors,pale:weight>0&&sum/weight>180,transparent,sampledPixels:pixels.length/4};
}
function readable(color,paper,ratio){
 if(contrast(color,paper)>=ratio)return color;
 const end=contrast('#171719',paper)>contrast('#ffffff',paper)?'#171719':'#ffffff';
 for(let i=1;i<=20;i++){const c=mix(color,end,i/20);if(contrast(c,paper)>=ratio)return c;}
 return end;
}
export function suggestPalettes(input,analysis){
 const valid=h=>/^#[0-9a-f]{6}$/i.test(h||'');
 const extracted=analysis?.colors?.filter(valid)||[];
 const brand=[input.ink,input.paper].filter(valid);
 const colors=extracted.length?extracted:brand.length?brand:['#433d45','#b2a496'];
 const dominant=colors[0],accent=colors.find(c=>c!==dominant)||mix(dominant,'#bba88c',.4);
 const dark=mix(dominant,'#171719',.70),cream=mix(accent,'#fffdf7',.94),soft=mix(accent,'#fffdf7',.82);
 return [{id:'light',name:'Light & elegant',paper:cream},{id:'rich',name:'Rich & distinctive',paper:dark},{id:'soft',name:'Soft & contemporary',paper:soft}].map((p,i)=>({...p,colors:{paper:p.paper,main:readable(i===1?cream:dominant,p.paper,4.5),reward:readable(i===1?soft:accent,p.paper,4.5),secondary:readable(i===1?cream:dark,p.paper,7),accent:readable(accent,p.paper,2),border:mix(p.paper,i===1?cream:dominant,.45)},source:extracted.length?'logo':brand.length?'brand':'neutral'}));
}
export function readability(colors){
 const labels={main:'Main headline',reward:'Reward headline',secondary:'Secondary text'};
 return Object.entries(labels).map(([role,label])=>({role,label,ratio:contrast(colors[role],colors.paper),minimum:role==='secondary'?4.5:3})).filter(x=>x.ratio<x.minimum);
}
