import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
export async function serveCompiled(dist) {
  const server=http.createServer((request,response)=>{
    const pathname=new URL(request.url,'http://localhost').pathname;
    if(request.method!=='GET'||pathname.startsWith('/api/')){response.writeHead(403);response.end();return;}
    let file;
    try{file=path.resolve(dist,'.'+decodeURIComponent(pathname));}catch{response.writeHead(400);response.end();return;}
    if(file!==dist&&!file.startsWith(dist+path.sep)){response.writeHead(403);response.end();return;}
    if(!fs.existsSync(file)||!fs.statSync(file).isFile()){
      if(path.extname(pathname)){response.writeHead(404);response.end();return;}
      file=path.join(dist,'index.html');
    }
    const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
    response.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});response.end(fs.readFileSync(file));
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {origin:`http://127.0.0.1:${server.address().port}`,close:()=>new Promise(resolve=>server.close(resolve))};
}
