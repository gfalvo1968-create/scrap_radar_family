'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {home,renderReference}=require('./reference.cjs');
const {renderFinder}=require('./finder.cjs');
const css=fs.readFileSync(path.join(__dirname,'style.css'),'utf8');
function createPublicServer() {
 return http.createServer((req,res)=>{
  const headers={'Content-Security-Policy':"default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
  function send(status,body,type='text/html; charset=utf-8'){
   res.writeHead(status,{...headers,'Content-Type':type,'Content-Length':Buffer.byteLength(body)});
   res.end(req.method==='HEAD'?undefined:body);
  }
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');return send(405,'Method not allowed.','text/plain; charset=utf-8');}
  if(!req.url || req.url.length>2048)return send(414,'Request too long.','text/plain; charset=utf-8');
  let url;
  try {url=new URL(req.url,'http://localhost');} catch {return send(400,'Invalid request.','text/plain; charset=utf-8');}
  if(url.pathname==='/')return send(200,home());
  if(url.pathname==='/reference')return send(200,renderReference());
  if(url.pathname==='/find')return send(200,renderFinder(url.searchParams));
  if(url.pathname==='/style.css')return send(200,css,'text/css; charset=utf-8');
  return send(404,'Not found.','text/plain; charset=utf-8');
 });
}
if(require.main===module)createPublicServer().listen(Number(process.env.PORT)||8080,'0.0.0.0');
module.exports={createPublicServer};
