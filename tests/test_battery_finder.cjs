'use strict';
const assert=require('node:assert/strict');
const {findLinks,renderFinder,materials}=require('../battery_review/finder.cjs');
const {createServer}=require('../battery_review/server.cjs');
(async()=>{
 for(const zip of ['02701','28320','18701','90001','99501','96813','00901','99999']){
  for(const type of Object.keys(materials)){
   const url=new URL(findLinks(zip,type).earth);
   assert.equal(url.searchParams.get('where'),zip);
   assert.equal(url.searchParams.get('what'),materials[type]);
  }
 }
 for(const zip of ['1234','123456','<script>','12e45','']) assert.equal(findLinks(zip,'Lithium-ion'),null);
 assert.equal(findLinks('90001','__proto__'),null);
 assert.ok(!renderFinder(new URLSearchParams({zip:'<script>alert(1)</script>'})).includes('<script>'));
 const server=createServer({store:new Proxy({},{get(){throw Error('Unexpected private store access')}}),auth:{},origin:'http://localhost'});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const base='http://127.0.0.1:'+server.address().port;
 let res=await fetch(base+'/find?zip=02701&type=Lithium-ion');assert.equal(res.status,200);
 let html=await res.text();assert.match(html,/Recycling search for 02701/);assert.match(html,/where=02701/);
 assert.match(await (await fetch(base+'/reference')).text(),/href="\/find"/);
 assert.equal((await fetch(base+'/api/lots')).status,401);
 }finally{await new Promise(r=>server.close(r));}
 console.log('Battery ZIP finder checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
