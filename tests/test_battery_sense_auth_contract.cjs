'use strict';
const assert = require('node:assert/strict');
const {supabaseAuth} = require('../battery_review/server.cjs');
const user = '11111111-1111-4111-8111-111111111111';
const factor = '22222222-2222-4222-8222-222222222222';
const jwt = (sub,aal) => 'header.' + Buffer.from(JSON.stringify({sub,aal})).toString('base64url') + '.signature';
const originalFetch = globalThis.fetch;
let confirmed = true, accepted = true, calls = [];
globalThis.fetch = async (url, options) => {
  const endpoint = new URL(url).pathname;
  calls.push({endpoint,options});
  assert.equal(options.headers.apikey,'synthetic-public-key');
  assert.equal(options.redirect,'error');
  let body;
  if (endpoint === '/auth/v1/token') body = {access_token:jwt(user,'aal1')};
  else if (endpoint === '/auth/v1/user') {
    if (!accepted) return new Response('{}',{status:401});
    body = {id:user,email_confirmed_at:confirmed ? '2026-01-01T00:00:00Z' : null,
      factors:[{id:factor,factor_type:'totp',status:'verified'},
        {id:'unverified',factor_type:'totp',status:'unverified'}]};
  } else if (endpoint === '/auth/v1/factors/'+factor+'/challenge') body = {id:'challenge-id'};
  else if (endpoint === '/auth/v1/factors/'+factor+'/verify') {
    assert.deepEqual(JSON.parse(options.body),{challenge_id:'challenge-id',code:'123456'});
    body = {access_token:jwt(user,'aal2')};
  } else throw Error('Unexpected endpoint');
  return new Response(JSON.stringify(body),{status:200});
};
(async () => {
  try {
    const auth = supabaseAuth('https://example.test','synthetic-public-key');
    const token = await auth.login('synthetic@example.test','synthetic-password');
    assert.deepEqual(await auth.user(token),{id:user,aal:'aal1',factors:[factor]});
    const elevated = await auth.mfa(token,factor,'123456');
    assert.equal((await auth.user(elevated)).aal,'aal2');
    assert.equal(calls[0].options.method,'POST');
    assert.equal(calls[1].options.headers.Authorization,'Bearer '+token);
    await assert.rejects(()=>auth.user(jwt('33333333-3333-4333-8333-333333333333','aal2')),e=>e.status===401);
    confirmed = false;
    await assert.rejects(()=>auth.user(token),e=>e.status===401);
    confirmed = true; accepted = false;
    await assert.rejects(()=>auth.user(token),e=>e.status===401);
    console.log('Synthetic Supabase authentication contract checks passed');
  } finally { globalThis.fetch = originalFetch; }
})().catch(e=>{console.error(e);process.exitCode=1;});
