'use strict';
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createServer}=require('../battery_review/server.cjs');
(async()=>{
 const pro=randomUUID(),free=randomUUID();
 const server=createServer({store:{},origin:'https://example.com',proAccounts:[pro],
  auth:{user:async token=>({id:token==='pro'?pro:free})}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  assert.equal((await fetch(base+'/professional')).status,200);
  assert.equal((await fetch(base+'/api/professional/guide')).status,401);
  assert.equal((await fetch(base+'/api/professional/guide',{headers:{Authorization:'Bearer free'}})).status,403);
  const res=await fetch(base+'/api/professional/guide',{headers:{Authorization:'Bearer pro'}});
  assert.equal(res.status,200);const {lessons}=await res.json();assert.equal(lessons.length,4);
  assert.equal((await fetch(base+'/battery_review/pro-guide.cjs')).status,404);
  assert.equal((await fetch(base+'/find')).status,200);
 }finally{await new Promise(r=>server.close(r));}
 console.log('Professional guide access checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
