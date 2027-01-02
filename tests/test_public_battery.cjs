'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {createPublicServer}=require('../battery_public/server.cjs');
const {findLinks}=require('../battery_public/finder.cjs');

test('ZIP validation and search mapping preserve leading zeros',()=>{
 const links=findLinks('02108','Lithium-ion');
 assert.equal(new URL(links.earth).searchParams.get('where'),'02108');
 assert.equal(new URL(links.earth).searchParams.get('what'),'Lithium-ion Batteries');
 for(const zip of ['','2108','021080','12a45','12345-6789','<script>']) assert.equal(findLinks(zip,'Alkaline'),null);
 for(const type of ['unknown','__proto__','constructor','<script>']) assert.equal(findLinks('10001',type),null);
 assert.equal(new URL(findLinks('10001','Unknown / mixed').earth).searchParams.get('what'),'Batteries');
});

test('public HTTP surface is read-only and renders safely',async t=>{
 const server=createPublicServer();
 server.listen(0,'127.0.0.1'); await once(server,'listening');
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 for(const route of ['/','/reference','/find','/style.css']){
  const r=await fetch(base+route); assert.equal(r.status,200,route);
  assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);
 }
 const ok=await (await fetch(base+'/find?zip=02108&type=Lithium-ion')).text();
 assert.match(ok,/where=02108/); assert.match(ok,/Search Earth911 near 02108/);
 const unknown=await (await fetch(base+'/find?zip=90210&type=Unknown+%2F+mixed')).text();
 assert.match(unknown,/what=Batteries/);
 const bad=await (await fetch(base+'/find?zip=%3Cscript%3E&type=constructor')).text();
 assert.match(bad,/role="alert"/); assert.doesNotMatch(bad,/<script>/);
 const guide=await (await fetch(base+'/reference')).text();
 assert.match(guide,/SEVERE WARNING/); assert.match(guide,/Do not puncture/);
 assert.match(guide,/Unknown \/ mixed pack/);
 const head=await fetch(base+'/find',{method:'HEAD'}); assert.equal(head.status,200); assert.equal(await head.text(),'');
 for(const method of ['POST','PUT','PATCH','DELETE']) assert.equal((await fetch(base+'/find',{method})).status,405);
 for(const route of ['/inventory','/clearance','/pricing','/checkout','/marketplace','/api/inventory']) assert.equal((await fetch(base+route)).status,404,route);
});
