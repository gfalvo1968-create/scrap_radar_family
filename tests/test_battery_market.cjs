'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {openMarket}=require('../battery_review/market.cjs');
const {createServer}=require('../battery_review/server.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'market-test-')), file=path.join(dir,'market.sqlite');
 const owner=randomUUID(),other=randomUUID(),input={business:'Test recycler',contact:'test@example.com',zip:'02701',types:['Lithium-ion'],condition:'Intact only',unit:'item',feeCents:0,publicContactConsent:true};
 let m=openMarket(file);
 const server=createServer({store:{},market:m,auth:{user:async token=>({id:token==='owner'?owner:other})},origin:'https://example.com'});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  for(const patch of [{zip:2701},{zip:'1234'},{contact:'a@b@c.com'},{feeCents:-1},{feeCents:NaN},{types:[]},{publicContactConsent:false}])
   assert.throws(()=>m.save(owner,null,0,{...input,...patch}));
  const a=m.save(owner,null,0,input);
  assert.equal(m.publicList('02701').length,0);
  assert.throws(()=>m.save(other,a.id,a.revision,input),e=>e.status===403);
  assert.throws(()=>m.save(owner,a.id,0,input),e=>e.status===409);
  const approved=m.review(a.id,a.revision,'Private verification record',true);
  const pub=m.publicList('02701')[0];assert.equal(pub.feeCents,0);assert.ok(!('review'in pub)&&!('owner'in pub));
  assert.equal(m.publicList('90001').length,0);
  assert.throws(()=>m.review(a.id,a.revision,'Replay',true));
  m.save(owner,a.id,approved.revision,{...input,feeCents:125});
  assert.equal(m.publicList('02701').length,0);
  const base='http://127.0.0.1:'+server.address().port;
  assert.equal((await fetch(base+'/market')).status,200);
  assert.equal((await fetch(base+'/api/market/public?zip=bad')).status,400);
  assert.equal((await fetch(base+'/api/market/mine')).status,401);
  const post=(url,origin)=>fetch(base+url,{method:'POST',headers:{Origin:origin,Authorization:'Bearer owner','Content-Type':'application/json'},body:'{}'});
  assert.equal((await post('/api/market/save','https://evil.example')).status,403);
  assert.equal((await post('/api/market/review','https://example.com')).status,404);
  m.close();m=openMarket(file);assert.equal(m.mine(owner)[0].status,'pending');
 }finally{await new Promise(r=>server.close(r));m.close();fs.rmSync(dir,{recursive:true,force:true});}
 console.log('Battery marketplace checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
