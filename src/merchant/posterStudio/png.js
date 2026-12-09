function crc32(data){let c=0xffffffff;for(const b of data){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){const r=new Uint8Array(data.length+12),v=new DataView(r.buffer);v.setUint32(0,data.length);r.set(new TextEncoder().encode(name),4);r.set(data,8);v.setUint32(r.length-4,crc32(r.subarray(4,r.length-4)));return r;}
export async function withDpi(blob){const b=new Uint8Array(await blob.arrayBuffer()),v=new DataView(b.buffer),parts=[b.slice(0,8)],phys=new Uint8Array(9),pv=new DataView(phys.buffer);pv.setUint32(0,11811);pv.setUint32(4,11811);phys[8]=1;for(let at=8;at<b.length;){const len=v.getUint32(at),type=new TextDecoder().decode(b.subarray(at+4,at+8));if(type!=='pHYs')parts.push(b.slice(at,at+12+len));if(type==='IHDR')parts.push(chunk('pHYs',phys));at+=len+12;}return new Blob(parts,{type:'image/png'});}

// Shared scene paths, drawn at the final pixel grid. No DOM screenshot or SVG decoder.
export async function drawPng(scene,canvas,decodeImage){
 canvas.width=2480;canvas.height=3508;
 const ctx=canvas.getContext("2d",{alpha:false,colorSpace:"srgb"});
 if(!ctx)throw Error("Image export is unavailable in this browser.");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,2480,3508);ctx.scale(2480/scene.width,3508/scene.height);
 try{for(const item of scene.items){
  ctx.save();ctx.fillStyle=item.color||"transparent";ctx.strokeStyle=item.stroke||"transparent";ctx.lineWidth=.65;
  if(item.kind==="rect"){if(item.color)ctx.fillRect(item.x,item.y,item.w,item.h);if(item.stroke)ctx.strokeRect(item.x,item.y,item.w,item.h);}
  else if(item.kind==="circle"){ctx.beginPath();ctx.arc(item.x,item.y,item.r,0,Math.PI*2);if(item.color)ctx.fill();if(item.stroke)ctx.stroke();}
  else if(item.kind==="path")ctx.fill(new Path2D(item.d));
  else{const image=await decodeImage(item.src);try{ctx.globalCompositeOperation=item.multiply?"multiply":"source-over";ctx.drawImage(image,item.x,item.y,item.w,item.h);}finally{image.close?.();}}
  ctx.restore();
 }
 const blob=canvas.convertToBlob?await canvas.convertToBlob({type:"image/png"}):await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("PNG export failed.")),"image/png"));
 return await withDpi(blob);
 }finally{canvas.width=canvas.height=1;}
}
