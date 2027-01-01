'use strict';
// Trusted server operator only. Never expose this command through HTTP.
const {openMarket}=require('./market.cjs');
const [id,revision,decision,evidence,attestation]=process.argv.slice(2);
if(!process.env.BATTERY_REVIEW_DB || !id || !/^\d+$/.test(revision||'') ||
 !['approve','reject'].includes(decision) || !evidence ||
 (decision==='approve' && attestation!=='authorization-and-downstream-verified')) {
 console.error('Usage: market-review.cjs ID REVISION approve|reject EVIDENCE [authorization-and-downstream-verified]');process.exit(1);
}
process.umask(0o077);
const market=openMarket(process.env.BATTERY_REVIEW_DB+'.market.sqlite');
try{const result=market.review(id,Number(revision),evidence,decision==='approve');console.log(result.id,result.status,'revision',result.revision);}
finally{market.close();}
