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
  const factors = {lb:1, kg:1 / 0.45359237, g:0.001 / 0.45359237, oz:1 / 16};
  function pounds(mass, unit) {
    return typeof mass === 'number' && Number.isFinite(mass) && mass >= 0 && Object.prototype.hasOwnProperty.call(factors, unit) ? mass * factors[unit] : null;
  }
  function chemistryOf(label, documented) {
    const known = ['Lead-acid','Lithium-ion','NiMH','Alkaline','Other documented'];
    return documented === true && known.includes(label) ? label : 'Unknown';
  }
  function safety(lot) {
    if (['Smoke / fire / rapid heating'].includes(lot.condition)) return 'Emergency';
    if (lot.condition !== 'No issue reported' || lot.chemistry === 'Unknown' || pounds(lot.mass,lot.unit) === null) return 'Review';
    return 'Routine review';
  }
  function quoteState(lot) {
    if (safety(lot) !== 'Routine review') return 'Safety hold';
    return lot.quote && typeof lot.quote.rate === 'number' && Number.isFinite(lot.quote.rate) && lot.quote.date ? 'Planning rate' : 'Unpriced';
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
    if (!Number.isSafeInteger(input.count) || input.count < 1) errors.push('Enter a positive whole item count.');
    if (input.mass !== null && (!Number.isFinite(input.mass) || input.mass <= 0 || !Object.prototype.hasOwnProperty.call(factors,input.unit))) errors.push('Enter a positive weight with a valid unit, or leave weight blank.');
    if (!conditions.includes(input.condition)) errors.push('Select a condition.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '') || !Number.isFinite(Date.parse(input.date)) || new Date(input.date).toISOString().slice(0,10) !== input.date) errors.push('Enter a valid date.');
    const chemistry = chemistryOf(input.chemistry,input.documented === true && !!evidence);
    if (input.chemistry !== 'Unknown' && chemistry === 'Unknown') errors.push('Document the chemistry evidence or select Unknown.');
    if (evidence.length > 1000) errors.push('Evidence notes must be 1,000 characters or fewer.');
    return {errors:errors,lot:{id:id,name:name,count:input.count,mass:input.mass,unit:input.unit,chemistry:chemistry,condition:input.condition,evidence:evidence || 'No evidence recorded',date:input.date,quote:null}};
  }
  function upsertLot(lots, input, editingId) {
    const result = validateLot(input);
    if (lots.some(function(l) { return l.id.toLowerCase() === result.lot.id.toLowerCase() && l.id !== editingId; }) || fixture.some(function(l) { return l.id.toLowerCase() === result.lot.id.toLowerCase(); })) result.errors.push('That lot ID already exists or is reserved for the sample.');
    if (editingId && (result.lot.id !== editingId || !lots.some(function(l) { return l.id === editingId; }))) result.errors.push('The lot being edited was not found or its ID changed.');
    if (result.errors.length) return {errors:result.errors,lots:lots};
    const next = editingId ? lots.map(function(l) { return l.id === editingId ? result.lot : l; }) : lots.concat([result.lot]);
    return {errors:[],lots:next};
  }
  function mount(doc) {
    const by = function(id) { return doc.getElementById(id); };
    let sample = false;
    let session = [];
    let editingId = null;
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
        if (session.includes(l)) { const edit = node('button','Edit lot'); edit.type = 'button'; edit.addEventListener('click',function() { startEdit(l); }); name.append(edit); }
        row.append(name,node('td',l.chemistry),node('td',String(l.count)),
          node('td',pounds(l.mass,l.unit) === null ? 'Unknown' : pounds(l.mass,l.unit).toFixed(2)+' lb'));
        const status = node('td'); const s = safety(l);
        status.append(node('span',s,'badge '+(s === 'Routine review' ? 'ok' : 'hold')));
        status.append(node('small',l.condition)); row.append(status);
        const q = node('td'); const state = quoteState(l);
        q.append(node('strong',state));
        if (state === 'Planning rate') {
          const rate = l.quote.rate;
          q.append(node('small',(rate > 0 ? '+' : '')+'$'+rate.toFixed(2)+'/lb · '+l.quote.date));
        }
        row.append(q); Array.from(row.children).forEach(function(cell,i) { cell.setAttribute('data-label',['Lot','Chemistry','Items','Weight','Safety','Quote'][i]); }); by('rows').append(row);
      });
      by('empty').hidden = visible.length !== 0;
      by('empty').textContent = all.length ? 'No lots match these filters.' : 'No inventory yet. Load the synthetic sample to explore.';
      by('mode').textContent = sample ? 'Synthetic sample + session inventory' : 'Session inventory · sample hidden';
      by('sample').setAttribute('aria-pressed',String(sample));
      by('blank').setAttribute('aria-pressed',String(!sample));
      by('reviewCount').textContent = String(t.review);
      by('queue').replaceChildren();
      all.filter(function(l) { return safety(l) !== 'Routine review'; }).forEach(function(l) {
        const item = node('li',l.id+' · '+l.name+' — '+l.condition+' · '+safety(l));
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
    const form = by('intakeForm');
    function startEdit(l) {
      editingId = l.id;
      ['id','name','count','mass','unit','chemistry','condition','evidence','date'].forEach(function(k) {
        form.elements[k].value = l[k] === null ? '' : String(l[k] || '');
      });
      form.elements.id.readOnly = true;
      form.elements.documented.checked = l.chemistry !== 'Unknown';
      by('intakeStatus').textContent = 'Editing '+l.id;
      by('intake').scrollIntoView({block:'start'});
    }
    function resetForm() {
      editingId = null; form.reset(); form.elements.id.readOnly = false;
    }
    form.addEventListener('submit',function(event) {
      event.preventDefault();
      const v = function(k) { return form.elements[k].value.trim(); };
      const input = {id:v('id'),name:v('name'),count:v('count') === '' ? NaN : Number(v('count')),
        mass:v('mass') === '' ? null : Number(v('mass')),unit:v('unit'),chemistry:v('chemistry'),
        condition:v('condition'),evidence:v('evidence'),date:v('date'),documented:form.elements.documented.checked};
      const result = upsertLot(session,input,editingId);
      if (result.errors.length) { by('intakeStatus').textContent = result.errors.join(' '); return; }
      session = result.lots;
      by('intakeStatus').textContent = editingId ? 'Lot updated in this session.' : 'Lot added to this session.';
      resetForm(); render();
    });
    by('cancelEdit').addEventListener('click',function() { resetForm(); by('intakeStatus').textContent = 'Form cleared.'; });
    by('sample').addEventListener('click',function() { setMode(true); });
    by('blank').addEventListener('click',function() { setMode(false); });
    render();
  }
  return {breakdown:breakdown,validateLot:validateLot,upsertLot:upsertLot,fixture:fixture,pounds:pounds,chemistryOf:chemistryOf,safety:safety,quoteState:quoteState,totals:totals,filter:filter,mount:mount};
});
