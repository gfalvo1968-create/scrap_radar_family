'use strict';
// Educational reference only. No access to inventory, pricing or clearance.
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
function renderReference(){
 const cards=catalog.map(([name,kind,materials,route])=>'<details class="ref-card"><summary>'+esc(name)+'</summary><p><b>Type</b> '+esc(kind)+'</p><p><b>Potential materials</b> '+esc(materials)+'</p><p><b>Handoff</b> '+esc(route)+'</p>'+warn('Keep cells sealed. Materials and value vary. Never assume a pack is lithium-ion.')+'</details>').join('');
 const workflow=steps.map(([title,body,warning],i)=>'<article><h3>'+String(i+1)+'. '+esc(title)+'</h3><p>'+esc(body)+'</p>'+warn(warning)+'</article>').join('');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Battery recycling guide</title><link rel="stylesheet" href="/console.css"></head><body><main>'+
 '<a class="demo-link" href="/">Back to Battery Sense</a><h1>Battery recycling guide</h1>'+
 warn('Batteries can cause fire, toxic exposure and electric shock even when apparently dead. Do not open cells or packs for material recovery.')+
 '<section><h2>Find a recycling destination</h2><p><a class="demo-link" href="/find">Search by US ZIP code and battery type</a></p><ul>'+
 '<li><a href="https://locations.call2recycle.org/">The Battery Network collection locator</a> · Check accepted types. Damaged batteries need special arrangements.</li>'+
 '<li><a href="https://www.deq.nc.gov/batteries">North Carolina DEQ battery guidance</a> · Local government and retailer options.</li>'+
 '<li><a href="https://bladennc.govoffice3.com/?SEC=CFB9A971-5D15-46D3-B5A3-8D036B06D8EC">Bladen County solid waste directory</a> · Bladenboro collection site listed at 46 Webb Faulk Rd. Battery acceptance is unconfirmed. Contact the county first.</li>'+
 '<li><a href="https://www.epa.gov/recycle/used-household-batteries">EPA used household batteries</a> · Guidance by battery type.</li></ul>'+
 '<p>North Carolina bans landfill disposal of lithium-ion batteries effective December 1, 2026. <a href="https://www.deq.nc.gov/north-carolina-landfill-disposal-bans">State guidance</a></p></section>'+
 '<section><h2>Recycling by state</h2><p>Choose a state to see official guidance. Confirm acceptance and fees before traveling.</p>'+
 '<nav aria-label="State recycling guidance"><a class="demo-link" href="#nc">North Carolina</a> · <a class="demo-link" href="#pa">Pennsylvania</a> · <a class="demo-link" href="#ca">California</a></nav>'+
 '<article id="nc"><h3>North Carolina</h3><p>Rechargeable lithium-ion batteries are banned from landfill disposal. Check local government collection options or a participating battery retailer.</p>'+
 '<p><a href="https://www.deq.nc.gov/batteries">NC DEQ battery guidance</a> · <a href="https://www.deq.nc.gov/north-carolina-landfill-disposal-bans">Disposal bans</a></p>'+
 warn('Confirm the site accepts the specific chemistry and condition.')+'</article>'+
 '<article id="pa"><h3>Pennsylvania</h3><p>Use the county recycling coordinator for local collection events and drop-off options. Household hazardous waste events may accept some batteries. Call ahead about chemistry and fees.</p>'+
 '<p>PA DEP recycling hotline <a href="tel:8003464242">800-346-4242</a>.</p>'+
 '<p><a href="https://www.pa.gov/agencies/dep/programs-and-services/waste-programs/recycling-in-pennsylvania/public-recycling-resources/county-recycling-coordinators">County recycling coordinators</a> · <a href="https://www.pa.gov/agencies/dep/programs-and-services/waste-programs/recycling-in-pennsylvania/public-recycling-resources/household-battery-recycling">PA DEP battery guidance</a></p>'+
 warn('Household sites may refuse commercial loads or damaged batteries.')+'</article>'+
 '<article id="ca"><h3>California</h3><p>California prohibits batteries in household trash and ordinary recycling bins. Use an authorized battery collection or household hazardous waste program. Automotive lead-acid batteries have separate rules.</p>'+
 '<p><a href="https://dtsc.ca.gov/universalwaste/universal-waste-for-residents-batteries/">DTSC battery guidance</a> · <a href="https://calrecycle.ca.gov/Recycle/">CalRecycle local recycling map</a> · <a href="https://calrecycle.ca.gov/homehazwaste/">Household hazardous waste</a></p>'+
 warn('Business waste and large or damaged packs require confirmation with an authorized facility.')+'</article></section>'+
 '<section><h2>Battery types and valuable materials</h2><p>Common and specialist chemistries are listed below. This is not an exhaustive list. Check the label and manufacturer documentation. No recovery yield or buyer price is assumed.</p>'+cards+'</section>'+
 '<section><h2>What is inside a battery</h2><ul>'+
 '<li><b>Positive and negative electrodes</b> store and release energy. Their chemistry determines which materials may be recoverable.</li>'+
 '<li><b>Electrolyte and separator</b> enable ion movement and keep electrodes apart. Electrolytes can be corrosive or flammable.</li>'+
 '<li><b>Current collectors and terminals</b> conduct electricity. Copper, aluminum or steel may be present.</li>'+
 '<li><b>Case, insulation and pack electronics</b> may include steel, plastics, wiring and a battery management board. Contents vary by design.</li></ul>'+
 warn('Internal parts can remain energized or chemically hazardous. Use manufacturer documents for identification without opening the battery.')+
 '<p>Material presence does not guarantee a payout. Recycling costs, contamination, quantities and buyer terms affect the net value.</p></section>'+
 '<section><h2>Shapes and applications</h2><p>Examples include AA, AAA, C, D, 9V, coin and button cells, cylindrical cells, pouch and prismatic cells, tool packs, vehicle starter batteries, e-bike packs, EV packs and stationary storage. Shape and application alone cannot establish chemistry.</p></section>'+
 '<section><h2>Safe intake and recycling handoff</h2>'+workflow+'</section>'+
 '<section><h2>What happens at a qualified recycling facility</h2>'+
 '<p>Facilities use chemistry-specific processes. At a high level, they assess and sort batteries, manage stored energy and hazards using controlled equipment, separate material streams, and send those streams for refining or approved treatment. Some lithium-ion processes produce an intermediate called black mass. Its value depends on chemistry and processing costs.</p>'+
 warn('Industrial processing requires trained staff and engineered controls. Do not attempt crushing, chemical extraction, heating or electrolyte removal at home.')+
 '<p><a href="https://www.epa.gov/hw/lithium-ion-battery-recycling">EPA recycling overview</a></p></section>'+
 '<a class="demo-link" href="/">Back to Battery Sense</a></main></body></html>';
}
module.exports={renderReference,catalog};
