/* Device-local prototype journal. Browser storage is not a trusted audit service. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./battery_sense.js'));
  else root.BatterySenseStore = factory(root.BatterySense);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(B) {
  'use strict';
  const KEY = 'srf.batterySense.journal.v1';
  // IDs match the Scrap Radar Pricebook. No price is inferred from this mapping.
  const materialIds = Object.freeze({'Lead-acid':'lead_acid_battery','Lithium-ion':'lithium_battery','NiMH':'nimh_battery'});
  function materialFor(lot) { return Object.prototype.hasOwnProperty.call(materialIds,lot.chemistry) ? materialIds[lot.chemistry] : null; }
  const units = ['lb','kg','g','oz','item'];
  const maxEvents = 10000;
  function fail(message) { throw Error(message); }
  function validDate(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
      Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
  }
  function quote(input) {
    if (!input || !['planning','buyer-reported'].includes(input.kind) ||
      typeof input.rate !== 'number' || !Number.isFinite(input.rate) || Math.abs(input.rate) > 1000000 ||
      !units.includes(input.unit) || !validDate(input.date) ||
      typeof input.source !== 'string' || !input.source.trim() || input.source.length > 200 ||
      typeof input.cost !== 'number' || !Number.isFinite(input.cost) || input.cost < 0 || input.cost > 1000000000 ||
      (input.kind === 'buyer-reported' && input.confirmed !== true)) fail('Enter a dated source, valid rate, unit and nonnegative total costs. Confirm buyer-reported terms.');
    return {kind:input.kind,rate:input.rate,unit:input.unit,date:input.date,source:input.source.trim(),cost:input.cost,confirmed:input.kind === 'buyer-reported'};
  }
  function quoteValue(lot) {
    if (B.safety(lot) !== 'Routine review') return {state:'Safety hold',net:null};
    if (!lot.quote) return {state:'Unpriced',net:null};
    const q = quote(lot.quote);
    const lb = B.pounds(lot.mass,lot.unit);
    const qty = q.unit === 'item' ? lot.count : lb === null ? null : lb / B.pounds(1,q.unit);
    if (qty === null) return {state:'Weight needed',net:null};
    const net = qty * q.rate - q.cost;
    if (!Number.isFinite(net)) fail('Quote total exceeds supported limits.');
    return {state:q.kind === 'planning' ? 'Planning estimate' : 'Buyer quote (user-reported)',net:net};
  }
  async function replay(data, verify) {
    if (!data || data.version !== 1 || !Array.isArray(data.events) || data.events.length > maxEvents) fail('Unsupported or invalid journal.');
    let lots = [];
    for (const e of data.events) {
      if (!e || typeof e !== 'object') fail('Invalid journal event.');
      if (e.type === 'intake') {
        if (!e.input || (e.editingId !== null && typeof e.editingId !== 'string')) fail('Invalid intake event.');
        const result = B.upsertLot(lots,e.input,e.editingId);
        if (result.errors.length) fail('Invalid saved intake: '+result.errors.join(' '));
        // Intake edits invalidate prior quotes so changed quantities cannot silently reuse terms.
        lots = result.lots;
      } else if (e.type === 'quote') {
        const index = lots.findIndex(l => l.id === e.id);
        if (index < 0) fail('Quote lot not found.');
        if (B.safety(lots[index]) !== 'Routine review') fail('Safety hold prevents pricing.');
        const q = quote(e.quote);
        const updated = {...lots[index],quote:q};
        quoteValue(updated);
        lots[index] = updated;
      } else if (e.type === 'clearance') {
        const index = lots.findIndex(l => l.id === e.id);
        if (index < 0) fail('Review lot not found.');
        lots[index] = await (verify || B.verifyQualifiedReview)(lots[index],e.record);
      } else fail('Unknown journal event.');
    }
    return lots;
  }
  function read(storage) {
    const raw = storage.getItem(KEY);
    if (raw === null) return {version:1,events:[]};
    if (raw.length > 10000000) fail('Saved journal exceeds the supported size.');
    return JSON.parse(raw);
  }
  async function append(data,event,storage,verify) {
    const next = {version:1,events:data.events.concat([event])};
    const lots = await replay(next,verify);
    const serialized = JSON.stringify(next);
    if (serialized.length > 10000000) fail('Journal exceeds the supported size.');
    if (storage) {
      // Reject a stale tab instead of overwriting another tab's work.
      if (JSON.stringify(read(storage)) !== JSON.stringify(data)) fail('Saved inventory changed in another tab. Reload before editing.');
      storage.setItem(KEY,serialized);
    }
    return {data:next,lots:lots};
  }
  function csvCell(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    let s = value == null ? '' : String(value);
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s)) s = "'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }
  function csv(lots) {
    const rows = [['Lot ID','Type','Count','Lot weight','Weight unit','Chemistry','Condition','Application','Hazards','Safety','Evidence','Intake date','Quote state','Rate','Rate unit','Quote date','Quote source','Total costs USD','Net USD']];
    lots.forEach(l => {
      const state = quoteValue(l);
      const q = state.net === null ? null : l.quote;
      rows.push([l.id,l.name,l.count,l.mass,l.unit,l.chemistry,l.condition,l.application,(l.hazards||[]).join('; '),B.safety(l),l.evidence,l.date,state.state,q&&q.rate,q&&q.unit,q&&q.date,q&&q.source,q&&q.cost,state.net]);
    });
    return rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  }
  return {KEY,units,materialFor,quote,quoteValue,replay,read,append,csvCell,csv};
});
