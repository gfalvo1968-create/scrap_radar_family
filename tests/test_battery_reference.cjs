'use strict';
const assert=require('node:assert/strict');
const {renderReference,catalog}=require('../battery_review/reference.cjs');
const {createServer}=require('../battery_review/server.cjs');
(async()=>{
 const html=renderReference();
 assert.equal(new Set(catalog.map(x=>x[0])).size,catalog.length);
 for(const row of catalog){assert.equal(row.length,4);assert.ok(html.includes(row[0].replaceAll('&','&amp;')));}
 for(const term of ['SEVERE WARNING','Unknown / mixed pack','Lithium iron phosphate','Lead-acid','Bladen County','December 1, 2026','What is inside a battery','Pennsylvania','California','800-346-4242','Emergency']) assert.ok(html.toLowerCase().includes(term.toLowerCase()),term);
 const server=createServer({store:new Proxy({},{get(){throw Error('Store must not be accessed')}}),auth:{},origin:'http://localhost'});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const res=await fetch(base+'/reference');assert.equal(res.status,200);assert.match(await res.text(),/Battery recycling guide/);
  assert.equal((await fetch(base+'/api/lots')).status,401);
  assert.match(await (await fetch(base+'/')).text(),/href="\/reference"/);
  assert.match(await (await fetch(base+'/demo')).text(),/href="\/reference"/);
 }finally{await new Promise(r=>server.close(r));}
 console.log('Battery reference and access checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
