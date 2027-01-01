/* Battery Sense SCR-2. Offline dashboard and synthetic fixture only. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    root.BatterySense = api;
    document.addEventListener('DOMContentLoaded', function() { api.mount(document); });
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const fixture = [
    {id:'L01', name:'Labeled sealed lead-acid', count:2, mass:10, unit:'lb', chemistry:'Lead-acid', condition:'No issue reported', evidence:'Label documented', quote:{rate:0.10,date:'2026-12-29',source:'Synthetic compatible planning rate'}},
    {id:'L02', name:'Documented laptop packs', count:4, mass:2, unit:'lb', chemistry:'Lithium-ion', condition:'No issue reported', evidence:'Label documented', quote:{rate:0,date:'2026-12-29',source:'Synthetic compatible planning rate'}},
    {id:'L03', name:'Swollen lithium-ion pack', count:1, mass:1, unit:'lb', chemistry:'Lithium-ion', condition:'Swollen', evidence:'Label documented', quote:null},
    {id:'L04', name:'Unlabeled AA cells', count:5, mass:0.5, unit:'lb', chemistry:'Unknown', condition:'Unknown', evidence:'No readable chemistry label', quote:null},
    {id:'L05', name:'Labeled NiMH cells', count:3, mass:0.3, unit:'kg', chemistry:'NiMH', condition:'No issue reported', evidence:'Label documented', quote:null},
    {id:'L06', name:'Embedded / large pack', count:1, mass:null, unit:'lb', chemistry:'Unknown', condition:'Review required', evidence:'Chemistry and mass unverified', quote:null}
  ];
  fixture.forEach(function(l) { l.application = l.id === 'L01' ? 'Automotive / UPS' : l.id === 'L06' ? 'Embedded' : 'Portable'; l.hazards = []; });
  const factors = {lb:1, kg:1 / 0.45359237, g:0.001 / 0.45359237, oz:1 / 16};
  function pounds(mass, unit) {
    if (typeof mass !== 'number' || !Number.isFinite(mass) || mass < 0 || !Object.prototype.hasOwnProperty.call(factors,unit)) return null;
    const converted = mass * factors[unit];
    return Number.isFinite(converted) ? converted : null;
  }
  function chemistryOf(label, documented) {
    const known = ['Lead-acid','Lithium-ion','NiMH','Alkaline','Primary lithium','NiCd','Zinc-carbon','Other documented','Mixed'];
    return documented === true && known.includes(label) ? label : 'Unknown';
  }
  const hazardNames = ['Hot','Swollen','Leaking','Damaged','Punctured','Exposed terminals','Recalled','Hissing / venting','Smoke / fire / rapid heating','Mixed chemistry'];
  const applications = ['Unknown','Portable','Automotive / UPS','Embedded','Industrial','EV / ESS high voltage','Other'];
  const emergencyFlags = ['Hissing / venting','Smoke / fire / rapid heating'];
  const routineChemistries = ['Lead-acid','Lithium-ion','NiMH','Alkaline'];
  function rawSafety(lot) {
    const flags = Array.isArray(lot.hazards) ? lot.hazards : [];
    if (emergencyFlags.includes(lot.condition) || flags.some(function(h) { return emergencyFlags.includes(h); })) return 'Emergency';
    if (lot.condition !== 'No issue reported' || flags.length ||
        !routineChemistries.includes(lot.chemistry) ||
        !['Portable','Automotive / UPS'].includes(lot.application) ||
        pounds(lot.mass,lot.unit) === null) return 'Review';
    return 'Routine review';
  }
  function safety(lot) {
    const current = rawSafety(lot);
    if (current === 'Emergency' || (lot.hold && lot.hold.level === 'Emergency')) return 'Emergency';
    if (current !== 'Routine review' || lot.hold) return 'Review';
    return 'Routine review';
  }
  function observation(lot, level) {
    return {level:level,condition:lot.condition,chemistry:lot.chemistry,application:lot.application,
      hazards:(lot.hazards || []).slice(),date:lot.date};
  }
  function carryHold(lot, previous) {
    const current = rawSafety(lot);
    const changedAfterReview = previous && !previous.hold && (previous.reviews || []).length &&
      materialSnapshot(previous) !== materialSnapshot(lot);
    let reopened = null;
    if (changedAfterReview) {
      // Preserve the original hold severity and observations after a material edit.
      let priorHold = null;
      try {
        const snapshot = JSON.parse(previous.reviews[previous.reviews.length - 1].snapshot);
        priorHold = snapshot[snapshot.length - 1];
      } catch (_) { /* Missing review evidence still requires review. */ }
      reopened = {level:priorHold && priorHold.level === 'Emergency' ? 'Emergency' : 'Review',
        events:(priorHold && Array.isArray(priorHold.events) ? priorHold.events.slice() : [])
          .concat([{...observation(lot,'Review'),reason:'Material change after clearance'}])};
    }
    const old = previous && (previous.hold || reopened || (rawSafety(previous) !== 'Routine review' ? {level:rawSafety(previous),events:[observation(previous,rawSafety(previous))]} : null));
    const level = (old && old.level === 'Emergency') || current === 'Emergency' ? 'Emergency' :
      old || current === 'Review' ? 'Review' : null;
    const events = old ? old.events.slice() : [];
    if (current !== 'Routine review') events.push(observation(lot,current));
    return {...lot,revision:previous ? previous.revision + 1 : 1,
      hold:level ? {level:level,events:events} : null,
      reviews:previous ? (previous.reviews || []).slice() : []};
  }
  // A production authority must provision trusted qualified-review signing keys.
  // Empty by design. No browser input can supply a trusted key.
  const trustedReviewKeys = Object.freeze({});
  function materialSnapshot(lot) {
    return JSON.stringify([lot.id,lot.name,lot.count,lot.mass,lot.unit,lot.chemistry,
      lot.condition,lot.application,lot.hazards || [],lot.evidence,lot.date]);
  }
  function reviewSnapshot(lot) {
    return JSON.stringify([lot.id,lot.revision,lot.name,lot.count,lot.mass,lot.unit,lot.chemistry,
      lot.condition,lot.application,lot.hazards || [],lot.evidence,lot.date,lot.hold]);
  }
  function reviewPayload(r) {
    return JSON.stringify([r.version,r.keyId,r.lotId,r.revision,r.snapshot,r.reviewer,
      r.qualification,r.reviewedAt,r.reason,r.evidence,r.disposition]);
  }
  function validReviewTimestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return false;
    const ms = Date.parse(value);
    if (!Number.isFinite(ms)) return false;
    const canonical = value.includes('.') ? value : value.slice(0,-1)+'.000Z';
    return new Date(ms).toISOString() === canonical;
  }
  function createReviewVerifier(keys) {
    return async function(lot, record) {
      if (!lot.hold || rawSafety(lot) !== 'Routine review' || !record || record.version !== 1 ||
          record.disposition !== 'clear' || record.lotId !== lot.id || record.revision !== lot.revision ||
          record.snapshot !== reviewSnapshot(lot)) throw Error('Review does not match the current lot or active conditions.');
      const fields = ['keyId','reviewer','qualification','reviewedAt','reason','evidence','signature'];
      if (fields.some(function(k) { return typeof record[k] !== 'string' || !record[k].trim() || record[k].length > 4000; }) ||
          !validReviewTimestamp(record.reviewedAt) || Date.parse(record.reviewedAt) > Date.now() ||
          (lot.hold.events || []).some(function(e) { return e.date && Date.parse(e.date) > Date.parse(record.reviewedAt); }))
        throw Error('Complete dated qualified-review evidence is required.');
      if (!Object.prototype.hasOwnProperty.call(keys,record.keyId)) throw Error('No trusted qualified-review authority is configured for this key.');
      try {
        const key = await crypto.subtle.importKey('jwk',keys[record.keyId],{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
        const signature = Uint8Array.from(atob(record.signature),function(c) { return c.charCodeAt(0); });
        const ok = await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,new TextEncoder().encode(reviewPayload(record)));
        if (!ok) throw Error('Invalid signature');
      } catch (_) { throw Error('Qualified-review signature could not be verified.'); }
      return {...lot,revision:lot.revision + 1,hold:null,reviews:(lot.reviews || []).concat([{...record}])};
    };
  }
  const verifyQualifiedReview = createReviewVerifier(trustedReviewKeys);
  function quoteState(lot) {
    if (safety(lot) !== 'Routine review') return 'Safety hold';
    const q = lot.quote;
    if (!q || typeof q.rate !== 'number' || !Number.isFinite(q.rate) || !q.date) return 'Unpriced';
    if (q.kind && q.unit !== 'item' && pounds(lot.mass,lot.unit) === null) return 'Weight needed';
    if (q.kind === 'buyer-reported') return 'Buyer quote (user-reported)';
    return 'Planning estimate';
  }
  function totals(lots) {
    return lots.reduce(function(t, l) {
      const weight = pounds(l.mass,l.unit);
      t.lots++; t.items += l.count;
      if (weight === null) t.missingMass++; else t.knownLb += weight;
      if (l.chemistry === 'Unknown') t.unknown++;
      if (safety(l) !== 'Routine review') t.review++;
      return t;
    }, {lots:0,items:0,knownLb:0,missingMass:0,unknown:0,review:0});
  }
  function breakdown(lots) {
    const groups = new Map();
    lots.forEach(function(l) {
      const key = l.chemistry || 'Unknown';
      const g = groups.get(key) || {chemistry:key,lots:0,items:0,knownLb:0,missingMass:0};
      const weight = pounds(l.mass,l.unit);
      g.lots++; g.items += l.count;
      if (weight === null) g.missingMass++; else g.knownLb += weight;
      groups.set(key,g);
    });
    return Array.from(groups.values()).sort(function(a,b) { return a.chemistry.localeCompare(b.chemistry); });
  }
  function filter(lots, f) {
    return lots.filter(function(l) {
      return (!f.chemistry || l.chemistry === f.chemistry) &&
        (!f.safety || safety(l) === f.safety) &&
        (!f.quote || quoteState(l) === f.quote);
    });
  }
  const conditions = ['No issue reported','Unknown','Hot','Swollen','Leaking','Damaged','Smoke / fire / rapid heating'];
  function validateLot(input) {
    const errors = [];
    const id = String(input.id || '').trim();
    const name = String(input.name || '').trim();
    const evidence = String(input.evidence || '').trim();
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) errors.push('Use a lot ID of 1–40 letters, numbers, underscores or hyphens.');
    if (!name || name.length > 100) errors.push('Enter a battery type up to 100 characters.');
    if (!Number.isSafeInteger(input.count) || input.count < 1 || input.count > 1000000) errors.push('Enter a positive whole item count.');
    if (!Object.prototype.hasOwnProperty.call(factors,input.unit) || (input.mass !== null && (!Number.isFinite(input.mass) || input.mass <= 0 || pounds(input.mass,input.unit) === null || pounds(input.mass,input.unit) > 1000000))) errors.push('Enter a positive weight with a valid unit, or leave weight blank.');
    if (!applications.includes(input.application)) errors.push('Select an application, including Unknown if needed.');
    if (!Array.isArray(input.hazards) || input.hazards.some(function(h) { return !hazardNames.includes(h); })) errors.push('Select supported hazard flags.');
    if (!conditions.includes(input.condition)) errors.push('Select a condition.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '') || !Number.isFinite(Date.parse(input.date)) || new Date(input.date).toISOString().slice(0,10) !== input.date) errors.push('Enter a valid date.');
    const chemistry = chemistryOf(input.chemistry,input.documented === true && !!evidence);
    if (input.chemistry !== 'Unknown' && chemistry === 'Unknown') errors.push('Document the chemistry evidence or select Unknown.');
    if (evidence.length > 1000) errors.push('Evidence notes must be 1,000 characters or fewer.');
    return {errors:errors,lot:{id:id,name:name,count:input.count,mass:input.mass,unit:input.unit,chemistry:chemistry,condition:input.condition,application:input.application,hazards:Array.isArray(input.hazards) ? Array.from(new Set(input.hazards)).sort() : [],evidence:evidence || 'No evidence recorded',date:input.date,quote:null}};
  }
  function upsertLot(lots, input, editingId) {
    const result = validateLot(input);
    if (lots.some(function(l) { return l.id.toLowerCase() === result.lot.id.toLowerCase() && l.id !== editingId; }) || fixture.some(function(l) { return l.id.toLowerCase() === result.lot.id.toLowerCase(); })) result.errors.push('That lot ID already exists or is reserved for the sample.');
    if (editingId && (result.lot.id !== editingId || !lots.some(function(l) { return l.id === editingId; }))) result.errors.push('The lot being edited was not found or its ID changed.');
    if (result.errors.length) return {errors:result.errors,lots:lots};
    const previous = editingId ? lots.find(function(l) { return l.id === editingId; }) : null;
    const updated = carryHold(result.lot,previous);
    const next = editingId ? lots.map(function(l) { return l.id === editingId ? updated : l; }) : lots.concat([updated]);
    const combined = fixture.concat(next);
    const totalCount = combined.reduce(function(n,l) { return n + l.count; },0);
    const totalMass = combined.reduce(function(n,l) { return n + (pounds(l.mass,l.unit) || 0); },0);
    if (!Number.isSafeInteger(totalCount) || totalCount > 1000000000 || !Number.isFinite(totalMass) || totalMass > 1000000000)
      return {errors:['Inventory totals exceed supported limits.'],lots:lots};
    return {errors:[],lots:next};
  }
  function mount(doc) {
    const by = function(id) { return doc.getElementById(id); };
    let sample = false;
    let session = [];
    let editingId = null;
    const store = typeof globalThis !== 'undefined' ? globalThis.BatterySenseStore : null;
    let journal = {version:1,events:[]}, storage = null, busy = !!store, blocked = false;
    async function commit(event) {
      if (!store || busy || blocked) throw Error('Inventory storage is unavailable. Reload to retry.');
      busy = true;
      try {
        const result = await store.append(journal,event,storage);
        journal = result.data; session = result.lots;
      } finally { busy = false; }
    }
    function node(tag, text, cls) {
      const e = doc.createElement(tag);
      if (text !== undefined) e.textContent = text;
      if (cls) e.className = cls;
      return e;
    }
    function render() {
      const all = (sample ? fixture : []).concat(session);
      const f = {chemistry:by('chemistry').value,safety:by('safety').value,quote:by('quote').value};
      const visible = filter(all,f);
      const t = totals(all);
      const metrics = [
        ['Lots',String(t.lots)],['Items',String(t.items)],['Known weight',t.knownLb.toFixed(2)+' lb'],
        ['Missing weight',String(t.missingMass)],['Unknown chemistry',String(t.unknown)],['Safety review',String(t.review)]
      ];
      by('metrics').replaceChildren();
      metrics.forEach(function(m) {
        const card = node('div',undefined,'metric');
        card.append(node('span',m[0]),node('strong',m[1])); by('metrics').append(card);
      });
      by('breakdown').replaceChildren();
      breakdown(all).forEach(function(g) {
        const card = node('div',undefined,'metric');
        card.append(node('span',g.chemistry),node('strong',g.items+' items'),
          node('small',g.lots+' lots · '+g.knownLb.toFixed(2)+' lb known'+(g.missingMass ? ' · '+g.missingMass+' missing weight' : '')));
        by('breakdown').append(card);
      });
      if (!all.length) by('breakdown').append(node('p','No chemistry records yet.','muted'));
      by('scope').textContent = 'Showing '+visible.length+' of '+all.length+' lots. Summary above covers all lots.';
      by('rows').replaceChildren();
      visible.forEach(function(l) {
        const row = node('tr');
        const name = node('td'); const details = node('details'); details.append(node('summary',l.id+' · '+l.name),node('small',l.evidence+' · '+(l.mass === null ? 'Mass not recorded' : l.mass+' '+l.unit+' recorded'))); name.append(details);
        if (store && store.materialFor(l)) name.append(node('small','Pricebook category: '+store.materialFor(l)));
        if (session.includes(l)) { const edit = node('button','Edit lot'); edit.type = 'button'; edit.addEventListener('click',function() { startEdit(l); }); name.append(edit); }
        row.append(name,node('td',l.chemistry),node('td',String(l.count)),
          node('td',pounds(l.mass,l.unit) === null ? 'Unknown' : pounds(l.mass,l.unit).toFixed(2)+' lb'));
        const status = node('td'); const s = safety(l);
        status.append(node('span',s,'badge '+(s === 'Routine review' ? 'ok' : 'hold')));
        status.append(node('small',l.condition+(l.hold ? ' · Recorded hold retained' : ''))); row.append(status);
        const q = node('td'); const state = store && l.quote && l.quote.kind ? store.quoteValue(l).state : quoteState(l);
        q.append(node('strong',state));
        if (store && l.quote && l.quote.kind && store.quoteValue(l).net !== null) {
          const v = store.quoteValue(l);
          q.append(node('small',v.net.toFixed(2)+' USD net · '+l.quote.date+' · '+l.quote.source));
        } else if (state === 'Planning estimate' && !l.quote.kind) {
          const rate = l.quote.rate;
          q.append(node('small',(rate > 0 ? '+' : '')+'$'+rate.toFixed(2)+'/lb · '+l.quote.date));
        }
        row.append(q); Array.from(row.children).forEach(function(cell,i) { cell.setAttribute('data-label',['Lot','Chemistry','Items','Weight','Safety','Quote'][i]); }); by('rows').append(row);
      });
      by('empty').hidden = visible.length !== 0;
      by('empty').textContent = all.length ? 'No lots match these filters.' : 'No inventory yet. Load the synthetic sample to explore.';
      by('mode').textContent = sample ? 'Synthetic sample + device inventory' : 'Device inventory · sample hidden';
      by('sample').setAttribute('aria-pressed',String(sample));
      by('blank').setAttribute('aria-pressed',String(!sample));
      by('reviewCount').textContent = String(t.review);
      by('queue').replaceChildren();
      all.filter(function(l) { return safety(l) !== 'Routine review'; }).forEach(function(l) {
        const item = node('li',l.id+' · '+l.name+' — '+l.condition+' · '+safety(l)+(l.hold ? ' · Qualified clearance required' : ''));
        if (session.includes(l) && l.hold) {
          const inspect = node('button','Review record'); inspect.type = 'button';
          inspect.addEventListener('click',function() {
            by('reviewSnapshot').value = reviewSnapshot(l);
            by('reviewStatus').textContent = 'Snapshot prepared for '+l.id+'. Hold remains active.';
            by('reviewForm').scrollIntoView({block:'start'});
          }); item.append(inspect);
        }
        if (l.hold) item.append(node('small','Recorded observations: '+l.hold.events.map(function(e) {
          return e.condition+' / '+(e.hazards || []).join(', ')+' ('+e.level+')';
        }).join(' · ')));
        by('queue').append(item);
      });
      if (!t.review) by('queue').append(node('li','No lots currently flagged.'));
    }
    ['chemistry','safety','quote'].forEach(function(id) { by(id).addEventListener('change',render); });
    by('reset').addEventListener('click',function() {
      ['chemistry','safety','quote'].forEach(function(id) { by(id).value = ''; }); render();
    });
    function setMode(value) {
      sample = value;
      ['chemistry','safety','quote'].forEach(function(id) { by(id).value = ''; }); render();
    }
    const reviewForm = by('reviewForm');
    reviewForm.addEventListener('submit',async function(event) {
      event.preventDefault();
      try {
        const record = JSON.parse(by('reviewRecord').value);
        const index = session.findIndex(function(l) { return l.id === record.lotId; });
        if (index < 0) throw Error('Session lot not found.');
        const original = session[index];
        const cleared = await verifyQualifiedReview(original,record);
        if (session[index] !== original) throw Error('Lot changed during review. Request a new signed review.');
        if (store) await commit({type:'clearance',id:record.lotId,record:record});
        else if (typeof window === 'undefined') session[index] = cleared;
        else throw Error('Storage module unavailable.');
        by('reviewStatus').textContent = 'Verified qualified review recorded.';
        by('reviewRecord').value = ''; render();
      } catch (error) { by('reviewStatus').textContent = 'Hold retained. '+error.message; }
    });
    const form = by('intakeForm');
    function startEdit(l) {
      editingId = l.id;
      ['id','name','count','mass','unit','chemistry','condition','evidence','date'].forEach(function(k) {
        form.elements[k].value = l[k] === null ? '' : String(l[k] || '');
      });
      form.elements.application.value = l.application || 'Unknown';
      hazardNames.forEach(function(h,i) { form.elements['hazard'+i].checked = (l.hazards || []).includes(h); });
      form.elements.id.readOnly = true;
      form.elements.documented.checked = l.chemistry !== 'Unknown';
      by('intakeStatus').textContent = 'Editing '+l.id;
      by('intake').scrollIntoView({block:'start'});
    }
    function resetForm() {
      editingId = null; form.reset(); form.elements.id.readOnly = false;
    }
    form.addEventListener('submit',async function(event) {
      event.preventDefault();
      const v = function(k) { return form.elements[k].value.trim(); };
      const input = {id:v('id'),name:v('name'),count:v('count') === '' ? NaN : Number(v('count')),
        mass:v('mass') === '' ? null : Number(v('mass')),unit:v('unit'),chemistry:v('chemistry'),
        condition:v('condition'),application:v('application'),hazards:hazardNames.filter(function(h,i) { return form.elements['hazard'+i].checked; }),evidence:v('evidence'),date:v('date'),documented:form.elements.documented.checked};
      const result = upsertLot(session,input,editingId);
      if (result.errors.length) { by('intakeStatus').textContent = result.errors.join(' '); return; }
      if (store) {
        try { await commit({type:'intake',input:input,editingId:editingId}); }
        catch (error) { by('intakeStatus').textContent = error.message; return; }
      } else {
        if (typeof window !== 'undefined') { by('intakeStatus').textContent = 'Storage module unavailable.'; return; }
        session = result.lots;
      }
      by('intakeStatus').textContent = editingId ? 'Lot updated.' : 'Lot added.';
      resetForm(); render();
    });
    by('cancelEdit').addEventListener('click',function() { resetForm(); by('intakeStatus').textContent = 'Form cleared.'; });
    by('sample').addEventListener('click',function() { setMode(true); });
    by('blank').addEventListener('click',function() { setMode(false); });
    if (store) {
      by('quoteForm').addEventListener('submit',async function(event) {
        event.preventDefault();
        const f = by('quoteForm').elements;
        try {
          const q = {kind:f.kind.value,rate:f.rate.value.trim() === '' ? NaN : Number(f.rate.value),unit:f.unit.value,
            date:f.date.value,source:f.source.value,cost:f.cost.value.trim() === '' ? NaN : Number(f.cost.value),confirmed:f.confirmed.checked};
          await commit({type:'quote',id:f.lotId.value.trim(),quote:q});
          by('quoteStatus').textContent = 'Quote recorded.'; render();
        } catch (error) { by('quoteStatus').textContent = error.message; }
      });
      by('exportCsv').addEventListener('click',function() {
        const blob = new Blob([store.csv(session)],{type:'text/csv;charset=utf-8'});
        const url = URL.createObjectURL(blob), link = doc.createElement('a');
        link.href = url; link.download = 'battery-sense-inventory.csv'; link.click();
        setTimeout(function() { URL.revokeObjectURL(url); },1000);
      });
      (async function() {
        try {
          storage = window.localStorage;
          journal = store.read(storage);
          session = await store.replay(journal);
          by('storageStatus').textContent = 'Device-local inventory loaded. Keep a separate backup.';
        } catch (error) {
          blocked = true;
          by('storageStatus').textContent = 'Storage blocked. Existing data was preserved. '+error.message;
        } finally { busy = false; render(); }
      })();
    } else if (typeof window !== 'undefined') {
      by('storageStatus').textContent = 'Storage module unavailable. Editing is blocked.';
    }
    render();
  }
  return {rawSafety:rawSafety,reviewSnapshot:reviewSnapshot,reviewPayload:reviewPayload,createReviewVerifier:createReviewVerifier,verifyQualifiedReview:verifyQualifiedReview,hazardNames:hazardNames,breakdown:breakdown,validateLot:validateLot,upsertLot:upsertLot,fixture:fixture,pounds:pounds,chemistryOf:chemistryOf,safety:safety,quoteState:quoteState,totals:totals,filter:filter,mount:mount};
});
