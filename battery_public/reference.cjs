'use strict';
// Adapted from PR #66 battery_review/reference.cjs.
const catalog=[
 ['Alkaline','Single-use','Zinc, manganese compounds, steel','Battery collection program that accepts alkaline'],
 ['Zinc-carbon / zinc chloride','Single-use','Zinc, manganese compounds, steel','Collection program accepting primary batteries'],
 ['Primary lithium manganese dioxide','Single-use','Lithium compounds, manganese, steel','Specialist primary lithium collection'],
 ['Primary lithium iron disulfide','Single-use','Lithium compounds, iron, sulfur compounds','Specialist primary lithium collection'],
 ['Primary lithium thionyl chloride','Single-use industrial','Lithium and reactive electrolyte','Specialist hazardous battery contractor'],
 ['Silver oxide','Single-use button','Silver compounds, zinc','Button-cell specialist'],
 ['Zinc-air','Usually single-use button','Zinc, carbon','Button-cell collection program'],
 ['Mercury oxide','Legacy primary','Mercury compounds, zinc','Hazardous waste specialist'],
 ['Lead-acid flooded','Rechargeable','Lead, lead compounds, sulfuric acid, plastic','Battery retailer or lead-acid recycler'],
 ['Lead-acid AGM / VRLA','Rechargeable','Lead, sulfuric acid held in mat, plastic','Lead-acid recycler'],
 ['Lead-acid gel','Rechargeable','Lead, gelled acid, plastic','Lead-acid recycler'],
 ['Nickel-cadmium (NiCd)','Rechargeable','Nickel, cadmium, steel','Specialist rechargeable battery recycler'],
 ['Nickel-metal hydride (NiMH)','Rechargeable','Nickel, rare-earth alloy, steel','Rechargeable battery recycler'],
 ['Lithium-ion NMC','Rechargeable','Lithium, nickel, manganese, cobalt, copper, aluminum, graphite','Lithium-ion specialist'],
 ['Lithium-ion NCA','Rechargeable','Lithium, nickel, cobalt, aluminum, copper, graphite','Lithium-ion specialist'],
 ['Lithium iron phosphate (LFP)','Rechargeable lithium-ion','Lithium, iron phosphate, copper, aluminum, graphite','Lithium-ion specialist accepting LFP'],
 ['Lithium-ion LCO','Rechargeable','Lithium, cobalt, copper, aluminum, graphite','Lithium-ion specialist'],
 ['Lithium manganese oxide (LMO)','Rechargeable lithium-ion','Lithium, manganese, copper, aluminum, graphite','Lithium-ion specialist'],
 ['Lithium titanate (LTO)','Rechargeable lithium-ion','Lithium, titanium compounds, copper or aluminum','Lithium-ion specialist accepting LTO'],
 ['Lithium polymer / pouch','Construction often lithium-ion','Varies by documented chemistry; commonly copper, aluminum, lithium compounds','Confirm chemistry with manufacturer and specialist'],
 ['Sodium-ion','Rechargeable','Sodium compounds, carbon, iron or other cathode materials','Specialist accepting sodium-ion'],
 ['Nickel-zinc','Rechargeable','Nickel compounds, zinc','Specialist accepting nickel-zinc'],
 ['Rechargeable alkaline','Rechargeable','Zinc, manganese compounds','Specialist accepting rechargeable alkaline'],
 ['Silver-zinc','Rechargeable','Silver compounds, zinc','Specialist accepting silver-zinc'],
 ['Flow batteries','Stationary industrial','Varies, often vanadium electrolyte and polymer','System installer or industrial specialist'],
 ['Solid-state / emerging chemistry','Varies','Materials depend on manufacturer design','Manufacturer or specialist'],
 ['Unknown / mixed pack','Unknown','Cannot determine from shape or pack label alone','Identify from manufacturer documentation; specialist if unknown']
];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const warn=s=>'<p class="severe"><strong>⚠ SEVERE WARNING</strong> '+esc(s)+'</p>';
const steps=[
 ['Identify without opening','Record the manufacturer, model, visible chemistry label, quantity and condition from a safe distance. Photograph labels only if safe.','Do not puncture, cut, crush or open a cell or pack. A pack shape does not establish chemistry.'],
 ['Check for danger','Look for visible swelling, leakage, heat, smoke or damage without touching. Record the hazard and stop routine handling if present.','For smoke, fire, hissing or rapid heating, move away, keep others away and call emergency services from safety. Do not move the battery.'],
 ['Choose a receiving facility','Contact a battery recycler or manufacturer. Confirm chemistry, condition, quantity, fees, commercial eligibility and acceptance before travel.','Damaged, defective or recalled batteries need specialist instructions. Ordinary collection boxes may not accept them.'],
 ['Arrange safe handoff','For intact consumer batteries, follow the receiving program and manufacturer guidance on terminal protection and separate packaging. For large packs arrange qualified collection.','Do not ship or transport damaged batteries without specialist direction. High-voltage packs can remain energized.'],
 ['Document the result','Record the receiving facility, date, weight, receipt and any actual charge or payment. Retain the safety hold until qualified review.','A valuable material or positive quote never overrides a safety hold.']
];
function page(title,body) {
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><link rel="stylesheet" href="/style.css"></head><body><main><header><a href="/">Battery Sense</a> · <a href="/reference">Safety guide</a> · <a href="/find">ZIP finder</a></header>'+body+'</main></body></html>';
}
function renderReference() {
 const cards=catalog.map(([name,kind,materials,route])=>'<details><summary>'+esc(name)+'</summary><p><b>Type</b> '+esc(kind)+'</p><p><b>Potential materials</b> '+esc(materials)+'</p><p><b>Handoff</b> '+esc(route)+'</p>'+warn('Keep cells sealed. Materials and value vary. Never assume a pack is lithium-ion.')+'</details>').join('');
 const workflow=steps.map(([title,body,warning],i)=>'<article><h3>'+String(i+1)+'. '+esc(title)+'</h3><p>'+esc(body)+'</p>'+warn(warning)+'</article>').join('');
 return page('Battery recycling guide','<h1>Battery recycling guide</h1>'+warn('Batteries can cause fire, toxic exposure and electric shock even when apparently dead. Do not open cells or packs.')+
 '<p><a href="/find">Find recycling options by US ZIP</a></p><p>Confirm acceptance and fees with the receiving facility before traveling.</p>'+
 '<section><h2>Battery types and potential materials</h2><p>Check manufacturer documentation. Shape alone cannot establish chemistry. Material presence does not guarantee payment.</p>'+cards+'</section>'+
 '<section><h2>What is inside a battery</h2><p>Electrodes and electrolyte store and transfer energy. Separators keep electrodes apart. Terminals, current collectors, cases and electronics vary by design. Use documentation to identify parts without opening the battery.</p></section>'+
 '<section><h2>Safe recycling handoff</h2>'+workflow+'</section>'+
 '<section><h2>Further guidance</h2><ul><li><a href="https://www.epa.gov/recycle/used-household-batteries">EPA household batteries</a></li><li><a href="https://www.epa.gov/hw/lithium-ion-battery-recycling">EPA lithium-ion recycling</a></li></ul></section>');
}
function home() {
 return page('Battery Sense · Free safety guide','<h1>Battery Sense</h1>'+warn('For smoke, fire, hissing or rapid heating, move away and call emergency services from safety. Do not move the battery.')+
 '<p>Free battery safety information and recycling search. No account or subscription needed.</p><p><a href="/reference">Read the battery safety guide</a></p><p><a href="/find">Find recycling options by ZIP</a></p>');
}
module.exports={page,renderReference,home,catalog};
