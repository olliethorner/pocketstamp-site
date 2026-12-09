import { PDFDocument, rgb, BlendMode } from "pdf-lib";
export async function pdfFor(s){const {width:W,height:H}=s;const pdf=await PDFDocument.create();pdf.setTitle(s.f.name+' loyalty poster');pdf.setSubject(s.f.count+' stamps. '+s.f.reward);pdf.setProducer('PocketStamp Poster Studio');const p=pdf.addPage([W,H]),color=h=>{const c=h.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)/255);return rgb(...c);};
 for(const i of s.items){const style={color:i.color?color(i.color):undefined,borderColor:i.stroke?color(i.stroke):undefined,borderWidth:i.stroke?.65:0};
  if(i.kind==='rect')p.drawRectangle({x:i.x,y:H-i.y-i.h,width:i.w,height:i.h,...style});
  else if(i.kind==='circle')p.drawEllipse({x:i.x,y:H-i.y,xScale:i.r,yScale:i.r,...style});
  else if(i.kind==='path')p.drawSvgPath(i.d,{x:0,y:H,color:color(i.color)});
  else p.drawImage(await pdf.embedPng(i.src),{x:i.x,y:H-i.y-i.h,width:i.w,height:i.h,blendMode:i.multiply?BlendMode.Multiply:BlendMode.Normal});
 }return new Blob([await pdf.save()],{type:'application/pdf'});
}
