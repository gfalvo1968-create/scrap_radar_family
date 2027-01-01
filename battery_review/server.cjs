'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {openStore,uuid} = require('./store.cjs');
const {renderDemo} = require('./demo.cjs');
const {renderReference} = require('./reference.cjs');
const {renderFinder} = require('./finder.cjs');
const {openMarket} = require('./market.cjs');
const {lessons} = require('./pro-guide.cjs');

function createServer({store,auth,origin,market=null,proAccounts=[]}) {
  const expectedOrigin = new URL(origin).origin;
  const attempts = new Map();
  const files = {'/':['console.html','text/html; charset=utf-8'],
    '/professional':['professional.html','text/html; charset=utf-8'],
    '/professional.js':['professional.js','text/javascript; charset=utf-8'],
    '/market':['market.html','text/html; charset=utf-8'],
    '/market.js':['market.js','text/javascript; charset=utf-8'],
    '/console.js':['console.js','text/javascript; charset=utf-8'],
    '/console.css':['console.css','text/css; charset=utf-8']};
  const error = (status,message) => { throw Object.assign(Error(message),{status}); };
  function respond(res,status,data,type='application/json; charset=utf-8') {
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});
    res.end(type.startsWith('application/json') ? JSON.stringify(data) : data);
  }
  async function body(req) {
    if (!(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) error(415,'JSON required.');
    let size=0, chunks=[];
    for await (const chunk of req) {
      size+=chunk.length;
      if (size>32768) error(413,'Request too large.');
      chunks.push(chunk);
    }
    try {
      const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!value || typeof value !== 'object' || Array.isArray(value)) error(400,'Invalid JSON object.');
      return value;
    } catch (_) { error(400,'Invalid JSON.'); }
  }
  const server=http.createServer(async (req,res) => {
    try {
      const url=new URL(req.url,expectedOrigin);
      if (req.method==='GET' && url.pathname==='/find')
        return respond(res,200,renderFinder(url.searchParams),'text/html; charset=utf-8');
      if (req.method==='GET' && url.pathname==='/reference')
        return respond(res,200,renderReference(),'text/html; charset=utf-8');
      if (req.method==='GET' && url.pathname==='/demo')
        return respond(res,200,renderDemo(),'text/html; charset=utf-8');
      if (req.method==='GET' && files[url.pathname]) {
        const [file,type]=files[url.pathname];
        return respond(res,200,fs.readFileSync(path.join(__dirname,file)),type);
      }
      if (req.method==='GET' && url.pathname==='/api/market/public') {
        if (!market) error(503,'Marketplace unavailable.');
        return respond(res,200,{listings:market.publicList(url.searchParams.get('zip'))});
      }
      if (!url.pathname.startsWith('/api/')) error(404,'Not found.');
      if (req.method==='POST' && req.headers.origin !== expectedOrigin) error(403,'Origin denied.');
      if (req.method==='POST' && url.pathname==='/api/login') {
        const ip=req.socket.remoteAddress || 'unknown', now=Date.now();
        for (const [key,entry] of attempts) if (now-entry.start>60000) attempts.delete(key);
        if (!attempts.has(ip) && attempts.size>1000) error(429,'Try again later.');
        const entry=attempts.get(ip) || {start:now,count:0};
        attempts.set(ip,entry);
        if (++entry.count>10) error(429,'Try again later.');
        const data=await body(req);
        if (typeof data.email!=='string' || data.email.length>254 || typeof data.password!=='string' || data.password.length>1024)
          error(400,'Email and password required.');
        const token=await auth.login(data.email,data.password);
        return respond(res,200,{access_token:token});
      }
      const match=/^Bearer ([A-Za-z0-9._-]+)$/.exec(req.headers.authorization || '');
      if (!match || match[1].length>8192) error(401,'Sign in required.');
      const identity=await auth.user(match[1]);
      const actor=identity.id;
      if (!uuid(actor)) error(401,'Invalid session.');
      if (req.method==='GET' && url.pathname==='/api/professional/guide') {
        if (!proAccounts.includes(actor)) error(403,'Professional access has not been granted. Free safety guidance remains available.');
        return respond(res,200,{lessons});
      }
      if (url.pathname.startsWith('/api/market/')) {
        if (!market) error(503,'Marketplace unavailable.');
        if (req.method==='GET' && url.pathname==='/api/market/mine') return respond(res,200,{listings:market.mine(actor)});
        if (req.method==='POST' && url.pathname==='/api/market/save') {
          const d=await body(req);
          return respond(res,200,{listing:market.save(actor,d.id,d.revision,d.input)});
        }
        error(404,'Not found.');
      }
      if (req.method==='POST' && url.pathname==='/api/mfa') {
        const d=await body(req);
        if (!uuid(d.factorId) || typeof d.code!=='string' || !/^\d{6}$/.test(d.code) || !(identity.factors || []).includes(d.factorId)) error(400,'Verified TOTP factor and six-digit code required.');
        return respond(res,200,{access_token:await auth.mfa(match[1],d.factorId,d.code)});
      }
      if (req.method==='GET' && url.pathname==='/api/workspaces') return respond(res,200,{owners:store.workspaces(actor),actor,aal:identity.aal,factors:identity.factors || []});
      if (req.method==='GET' && url.pathname==='/api/lots') return respond(res,200,{lots:store.list(actor,url.searchParams.get('owner'))});
      if (req.method==='POST' && url.pathname==='/api/intake') {
        const d=await body(req);
        return respond(res,200,{lot:store.intake(actor,d.owner,d.input,d.revision)});
      }
      if (req.method==='POST' && url.pathname==='/api/clear') {
        if (identity.aal!=='aal2') error(403,'Multifactor authentication is required for clearance.');
        const d=await body(req);
        return respond(res,200,{lot:store.clear(actor,d.owner,d.id,d.revision,d.reason,d.evidence)});
      }
      error(404,'Not found.');
    } catch (e) {
      if (!res.headersSent && !res.destroyed) respond(res,e.status || 500,{error:e.status ? e.message : 'Service unavailable.'});
    }
  });
  server.requestTimeout=15000;
  return server;
}
function supabaseAuth(base,key) {
  const url=new URL(base);
  if (url.protocol!=='https:' || url.username || url.password || url.search || url.hash || !key)
    throw Error('A trusted HTTPS Supabase URL and public anon key are required.');
  const root=url.origin;
  async function request(endpoint,headers,body) {
    let response;
    try {
      response=await fetch(root+endpoint,{method:body ? 'POST':'GET',redirect:'error',
        headers:{apikey:key,'Content-Type':'application/json',...headers},
        ...(body ? {body:JSON.stringify(body)} : {}),signal:AbortSignal.timeout(10000)});
    } catch (_) { throw Object.assign(Error('Authentication service unavailable.'),{status:503}); }
    if (!response.ok) throw Object.assign(Error('Authentication failed.'),{status:401});
    return response.json();
  }
  return {
    async login(email,password) {
      const data=await request('/auth/v1/token?grant_type=password',{}, {email,password});
      if (!data.access_token) throw Object.assign(Error('Authentication failed.'),{status:401});
      return data.access_token;
    },
    async user(token) {
      const data=await request('/auth/v1/user',{Authorization:'Bearer '+token});
      if (!data.email_confirmed_at || !uuid(data.id)) throw Object.assign(Error('Verified account required.'),{status:401});
      let claims;
      try { claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8')); } catch (_) { throw Object.assign(Error('Invalid session.'),{status:401}); }
      // The token has already been validated by the configured Auth service.
      if (claims.sub!==data.id) throw Object.assign(Error('Invalid session.'),{status:401});
      return {id:data.id.toLowerCase(),aal:claims.aal,factors:(data.factors || []).filter(f=>f.factor_type==='totp' && f.status==='verified').map(f=>f.id)};
    },
    async mfa(token,factorId,code) {
      const headers={Authorization:'Bearer '+token};
      const challenge=await request('/auth/v1/factors/'+factorId+'/challenge',headers,{});
      const result=await request('/auth/v1/factors/'+factorId+'/verify',headers,{challenge_id:challenge.id,code});
      if (!result.access_token) throw Object.assign(Error('Multifactor verification failed.'),{status:401});
      return result.access_token;
    }
  };
}
if (require.main===module) {
  const dbPath=process.env.BATTERY_REVIEW_DB, origin=process.env.BATTERY_REVIEW_ORIGIN;
  if (!dbPath || !path.isAbsolute(dbPath) || !origin || new URL(origin).protocol!=='https:')
    throw Error('Configure an absolute persistent database path and HTTPS public origin.');
  const auth=supabaseAuth(process.env.SUPABASE_URL,process.env.SUPABASE_ANON_KEY);
  const store=openStore(dbPath);
  const market=openMarket(dbPath+'.market.sqlite');
  const proAccounts=(process.env.BATTERY_PRO_ACCOUNTS || '').split(',').map(s=>s.trim().toLowerCase()).filter(uuid);
  createServer({store,auth,origin,market,proAccounts}).listen(Number(process.env.PORT || 8080),'0.0.0.0');
}
module.exports={createServer,supabaseAuth};
