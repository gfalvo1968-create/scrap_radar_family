'use strict';
// Run only by a trusted operator with access to the service's database volume.
const {openStore}=require('./store.cjs');
const path=require('node:path');
const [owner,reviewer,qualification,scopes,expiresAt,action]=process.argv.slice(2);
if (!process.env.BATTERY_REVIEW_DB || !path.isAbsolute(process.env.BATTERY_REVIEW_DB) ||
    !['grant','revoke'].includes(action)) throw Error('See docs for operator grant arguments.');
const store=openStore(process.env.BATTERY_REVIEW_DB);
try {
  const grant=store.setGrant(owner,reviewer,qualification,scopes.split(','),expiresAt,action==='revoke');
  console.log('Recorded grant',grant.grantId);
} finally { store.close(); }
