'use strict';
const { DatabaseSync } = require('node:sqlite');
const { createHash, randomUUID } = require('node:crypto');
const B = require('../battery_sense.js');
const hash = s => createHash('sha256').update(s).digest('hex');
function fail(status, message) { throw Object.assign(Error(message), { status }); }
function uuid(s) { return typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s); }
function requireId(s) { if (!uuid(s)) fail(400,'Invalid account ID.'); return s.toLowerCase(); }
function short(s, max) { return typeof s === 'string' && s.trim().length > 0 && s.length <= max; }
function openStore(path) {
  if (!path || path === ':memory:') throw Error('A persistent database file is required.');
  process.umask(0o077);
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS lots(owner TEXT NOT NULL,id TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(owner,id));
    CREATE TABLE IF NOT EXISTS grants(owner TEXT NOT NULL,reviewer TEXT NOT NULL,state TEXT NOT NULL,PRIMARY KEY(owner,reviewer));
    CREATE TABLE IF NOT EXISTS audit(seq INTEGER PRIMARY KEY, event TEXT NOT NULL, previous TEXT NOT NULL, digest TEXT NOT NULL UNIQUE);
    CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'audit is append only'); END;
    CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'audit is append only'); END;`);
  const tx = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  const getLot = (owner,id) => {
    const row = db.prepare('SELECT state FROM lots WHERE owner=? AND id=?').get(owner,id);
    return row ? JSON.parse(row.state) : null;
  };
  const getGrant = (owner,reviewer) => {
    const row = db.prepare('SELECT state FROM grants WHERE owner=? AND reviewer=?').get(owner,reviewer);
    return row ? JSON.parse(row.state) : null;
  };
  function append(event) {
    const last = db.prepare('SELECT seq,digest FROM audit ORDER BY seq DESC LIMIT 1').get();
    const seq = last ? last.seq + 1 : 1, previous = last ? last.digest : '0'.repeat(64);
    const body = JSON.stringify({...event,at:new Date().toISOString(),eventId:randomUUID()});
    const digest = hash(JSON.stringify([seq,previous,body]));
    db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(seq,body,previous,digest);
    return {seq,digest};
  }
  function verifyAudit() {
    let previous = '0'.repeat(64), seq = 0;
    const lotStates = new Map(), grantStates = new Map();
    for (const row of db.prepare('SELECT * FROM audit ORDER BY seq').iterate()) {
      if (row.seq !== ++seq || row.previous !== previous || row.digest !== hash(JSON.stringify([row.seq,row.previous,row.event])))
        throw Error('Audit chain integrity failure.');
      previous = row.digest;
      const e = JSON.parse(row.event);
      if (e.kind === 'intake' || e.kind === 'clearance') lotStates.set(JSON.stringify([e.owner,e.lot.id]),JSON.stringify(e.lot));
      else if (e.kind === 'grant') grantStates.set(JSON.stringify([e.owner,e.grant.reviewer]),JSON.stringify(e.grant));
      else throw Error('Unknown audit event.');
    }
    for (const row of db.prepare('SELECT * FROM lots').iterate()) {
      const key = JSON.stringify([row.owner,row.id]);
      if (lotStates.get(key) !== row.state) throw Error('Lot audit mismatch.');
      lotStates.delete(key);
    }
    for (const row of db.prepare('SELECT * FROM grants').iterate()) {
      const key = JSON.stringify([row.owner,row.reviewer]);
      if (grantStates.get(key) !== row.state) throw Error('Grant audit mismatch.');
      grantStates.delete(key);
    }
    if (lotStates.size || grantStates.size) throw Error('Missing audited state.');
    return {events:seq,head:previous};
  }
  try { db.exec('BEGIN'); verifyAudit(); db.exec('COMMIT'); } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} db.close(); throw e; }
  function putLot(owner,lot) {
    db.prepare('INSERT INTO lots VALUES(?,?,?) ON CONFLICT(owner,id) DO UPDATE SET state=excluded.state')
      .run(owner,lot.id,JSON.stringify(lot));
  }
  function activeGrant(owner,reviewer) {
    const g = getGrant(owner,reviewer);
    return g && !g.revoked && Date.parse(g.expiresAt) > Date.now() ? g : null;
  }
  function workspaces(actor) {
    actor = requireId(actor);
    const owners = [actor];
    for (const row of db.prepare('SELECT owner FROM grants WHERE reviewer=?').all(actor))
      if (activeGrant(row.owner,actor) && !owners.includes(row.owner)) owners.push(row.owner);
    return owners;
  }
  function list(actor,owner) {
    actor = requireId(actor); owner = requireId(owner);
    if (actor !== owner && !activeGrant(owner,actor)) fail(403,'Workspace access denied.');
    return db.prepare('SELECT state FROM lots WHERE owner=? ORDER BY id').all(owner).map(r => JSON.parse(r.state));
  }
  function intake(actor,owner,input,expectedRevision) {
    actor = requireId(actor); owner = requireId(owner);
    if (actor !== owner) fail(403,'Only the owner can edit intake.');
    if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400,'Invalid intake.');
    if (typeof input.date === 'string' && input.date > new Date().toISOString().slice(0,10)) fail(400,'Observation date cannot be in the future.');
    return tx(() => {
      const lots = db.prepare('SELECT state FROM lots WHERE owner=?').all(owner).map(r => JSON.parse(r.state));
      const old = lots.find(l => l.id === input.id);
      if ((old ? old.revision : 0) !== expectedRevision) fail(409,'Lot changed. Reload before editing.');
      const result = B.upsertLot(lots,input,old ? old.id : null);
      if (result.errors.length) fail(400,result.errors.join(' '));
      const lot = result.lots.find(l => l.id === input.id);
      if (!lot) fail(400,'Use the exact lot ID.');
      putLot(owner,lot);
      append({kind:'intake',owner,actor,lot});
      return lot;
    });
  }
  function clear(actor,owner,id,revision,reason,evidence) {
    actor = requireId(actor); owner = requireId(owner);
    if (!short(id,40) || !short(reason,2000) || !short(evidence,2000)) fail(400,'Reason and evidence are required.');
    if (actor === owner) fail(403,'An independent qualified reviewer is required.');
    return tx(() => {
      const grant = activeGrant(owner,actor);
      if (!grant) fail(403,'No active qualified-review authorization.');
      const lot = getLot(owner,id);
      if (!lot || lot.revision !== revision) fail(409,'Lot changed or is unavailable. Reload before review.');
      if (!lot.hold || B.rawSafety(lot) !== 'Routine review') fail(409,'Active conditions prevent clearance.');
      if (!grant.scopes.includes(lot.hold.level)) fail(403,'Reviewer qualification does not cover this hold.');
      const review = {reviewId:randomUUID(),reviewer:actor,qualification:grant.qualification,
        grantId:grant.grantId,reviewedAt:new Date().toISOString(),revision,
        snapshot:B.reviewSnapshot(lot),reason:reason.trim(),evidence:evidence.trim(),disposition:'clear'};
      const updated = {...lot,revision:lot.revision+1,hold:null,reviews:[...(lot.reviews || []),review]};
      putLot(owner,updated);
      append({kind:'clearance',owner,actor,lot:updated,review});
      return updated;
    });
  }
  // Operator-only CLI path. Never exposed by HTTP.
  function setGrant(owner,reviewer,qualification,scopes,expiresAt,revoked=false) {
    owner = requireId(owner); reviewer = requireId(reviewer);
    if (owner === reviewer || !short(qualification,500) || !Array.isArray(scopes) || !scopes.length ||
      scopes.some(s => !['Review','Emergency'].includes(s)) || typeof expiresAt !== 'string' ||
      !Number.isFinite(Date.parse(expiresAt)) || new Date(expiresAt).toISOString() !== expiresAt)
      fail(400,'Invalid qualification grant. Use canonical UTC expiry and explicit scopes.');
    return tx(() => {
      const grant = {grantId:randomUUID(),reviewer,qualification,scopes:[...new Set(scopes)],expiresAt,revoked:revoked === true};
      db.prepare('INSERT INTO grants VALUES(?,?,?) ON CONFLICT(owner,reviewer) DO UPDATE SET state=excluded.state')
        .run(owner,reviewer,JSON.stringify(grant));
      append({kind:'grant',owner,actor:'local-operator',grant});
      return grant;
    });
  }
  return {workspaces,list,intake,clear,setGrant,verifyAudit,close:()=>db.close()};
}
module.exports = {openStore,uuid};
