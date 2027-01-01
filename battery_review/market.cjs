'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {uuid}=require('./store.cjs');
const TYPES=['Alkaline','Lead-acid','Lithium-ion','Primary lithium','NiCd','NiMH','Button cell','Other documented'];
const CONDITIONS=['Intact only','Specialist review required'];
const PREVIEW_FEE_CENTS=100;
function fail(status,message){throw Object.assign(Error(message),{status});}
const clean=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=n;
function validate(x){
 if(!x||typeof x!=='object'||!clean(x.business,100)||!clean(x.contact,254)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.contact.trim())||
 (typeof x.zip!=='string'||!/^\d{5}$/.test(x.zip))||!Array.isArray(x.types)||!x.types.length||x.types.some(t=>!TYPES.includes(t))||
 !CONDITIONS.includes(x.condition)||!['item','lb'].includes(x.unit)||typeof x.feeCents!=='number'||
 !Number.isSafeInteger(x.feeCents)||x.feeCents<0||x.feeCents>1000000||x.publicContactConsent!==true)
  fail(400,'Enter a business contact, ZIP, battery types, fee and public contact consent.');
 return {business:x.business.trim(),contact:x.contact.trim(),zip:x.zip,types:[...new Set(x.types)],condition:x.condition,unit:x.unit,feeCents:x.feeCents,publicContactConsent:true};
}
function openMarket(file){
 const db=new DatabaseSync(file);
 db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY,owner TEXT NOT NULL,data TEXT NOT NULL,status TEXT NOT NULL,revision INTEGER NOT NULL,review TEXT);
 CREATE TABLE IF NOT EXISTS market_audit(seq INTEGER PRIMARY KEY,event TEXT NOT NULL);
 CREATE TRIGGER IF NOT EXISTS market_audit_no_update BEFORE UPDATE ON market_audit BEGIN SELECT RAISE(ABORT,'append only'); END;
 CREATE TRIGGER IF NOT EXISTS market_audit_no_delete BEFORE DELETE ON market_audit BEGIN SELECT RAISE(ABORT,'append only'); END;`);
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}};
 const audit=e=>db.prepare('INSERT INTO market_audit(event) VALUES(?)').run(JSON.stringify({...e,at:new Date().toISOString()}));
 const decode=r=>r?{id:r.id,owner:r.owner,...JSON.parse(r.data),status:r.status,revision:r.revision,review:r.review?JSON.parse(r.review):null}:null;
 const get=id=>decode(db.prepare('SELECT * FROM listings WHERE id=?').get(id));
 function mine(owner){if(!uuid(owner))fail(401,'Sign in required.');return db.prepare('SELECT * FROM listings WHERE owner=?').all(owner).map(decode);}
 function save(owner,id,revision,input){
  if(!uuid(owner))fail(401,'Sign in required.');
  if(id!==null && id!==undefined && !uuid(id))fail(400,'Invalid listing ID.');
  if(!Number.isSafeInteger(revision)||revision<0)fail(400,'Invalid revision.');
  const data=validate(input);
  return tx(()=>{
   const old=id?get(id):null;
   if(id&&(!old||old.owner!==owner))fail(403,'Listing unavailable.');
   if((old?old.revision:0)!==revision)fail(409,'Listing changed. Reload before editing.');
   const nextId=old?old.id:randomUUID(),nextRevision=revision+1;
   db.prepare(`INSERT INTO listings VALUES(?,?,?,'pending',?,NULL) ON CONFLICT(id) DO UPDATE SET data=excluded.data,status='pending',revision=excluded.revision,review=NULL`)
   .run(nextId,owner,JSON.stringify(data),nextRevision);
   audit({kind:'submitted',id:nextId,owner,revision:nextRevision});
   return get(nextId);
  });
 }
 function review(id,revision,evidence,approve){
  if(!clean(evidence,1000)||typeof approve!=='boolean')fail(400,'Documented operator review is required.');
  return tx(()=>{
   const old=get(id);if(!old||old.revision!==revision)fail(409,'Listing changed or unavailable.');
   const status=approve?'approved':'rejected';
   const record={evidence:evidence.trim(),at:new Date().toISOString()};
   db.prepare('UPDATE listings SET status=?,review=?,revision=revision+1 WHERE id=?').run(status,JSON.stringify(record),id);
   audit({kind:status,id,revision:revision+1,review:record});return get(id);
  });
 }
 function publicList(zip){
  if(typeof zip!=='string'||!/^\d{5}$/.test(zip))fail(400,'Enter a five-digit ZIP.');
  return db.prepare("SELECT * FROM listings WHERE status='approved'").all().map(decode).filter(x=>x.zip===zip).map(x=>({
   id:x.id,business:x.business,contact:x.contact,zip:x.zip,types:x.types,condition:x.condition,unit:x.unit,feeCents:x.feeCents
  }));
 }
 return {mine,save,review,publicList,close:()=>db.close()};
}
module.exports={openMarket,TYPES,CONDITIONS,PREVIEW_FEE_CENTS,validate};
