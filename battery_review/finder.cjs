'use strict';
const materials={
 'Unknown / mixed':'Batteries',
 'Alkaline':'Alkaline Batteries',
 'Zinc-carbon':'Zinc-carbon Batteries',
 'Primary lithium':'Lithium Batteries',
 'Lithium-ion':'Lithium-ion Batteries',
 'Lead-acid automotive':'Car Batteries',
 'Lead-acid non-automotive':'Lead-acid Batteries - Non-automotive',
 'NiCd':'Nickel-cadmium Batteries',
 'NiMH':'Nickel-metal Hydride Batteries',
 'Nickel-zinc':'Nickel-zinc Batteries',
 'Silver oxide':'Silver-oxide Batteries',
 'Zinc-air':'Zinc-air Batteries',
 'Button cell':'Button Cell Batteries',
 'Large EV / industrial':'Batteries'
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function findLinks(zip,type){
 if(typeof zip!=='string'||!/^\d{5}$/.test(zip)||!Object.hasOwn(materials,type)) return null;
 const params=new URLSearchParams({what:materials[type],where:zip,list_filter:'all'});
 return {earth:'https://search.earth911.com/?'+params.toString()};
}
function renderFinder(params){
 const zip=params.get('zip')||'', type=params.get('type')||'Unknown / mixed';
 const submitted=params.has('zip'), links=findLinks(zip,type);
 const options=Object.keys(materials).map(t=>'<option value="'+esc(t)+'"'+(t===type?' selected':'')+'>'+esc(t)+'</option>').join('');
 const result=submitted ? (links ?
 '<section><h2>Recycling search for '+esc(zip)+'</h2><p>Selected battery type · '+esc(type)+'</p>'+
 '<p><a class="demo-link" href="'+esc(links.earth)+'" target="_blank" rel="noopener noreferrer">Search Earth911 near '+esc(zip)+'</a></p>'+
 '<p>Earth911 opens in a new tab with your ZIP and material search. Listings and acceptance are maintained by the provider.</p>'+
 (type==='Large EV / industrial'?'<p>Search results are general leads only. Contact the manufacturer or an industrial battery specialist for large packs.</p>':'')+
 '</section>' : '<p role="alert" class="severe">Enter a five-digit ZIP code and choose a listed battery type.</p>') : '';
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<title>Battery recycling ZIP finder</title><link rel="stylesheet" href="/console.css"></head><body><main>'+
 '<a class="demo-link" href="/reference">Back to recycling guide</a><h1>Battery recycling ZIP finder</h1>'+
 '<p><strong>Free public access · No sign-in or subscription required.</strong></p>'+
 '<p>Search by five-digit ZIP code anywhere in the US. Include leading zeros. A ZIP can be entered even if no nearby collection site is listed.</p>'+
 '<form method="get" action="/find"><label>US ZIP code <input name="zip" type="text" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" value="'+esc(zip)+'" required></label>'+
 '<label>Battery type <select name="type">'+options+'</select></label><button>Find recycling options</button></form>'+
 result+'<p class="severe"><strong>⚠ SEVERE WARNING</strong> For smoke, hissing, fire or rapid heating, move away and call emergency services from safety. Do not transport damaged batteries without specialist guidance.</p>'+
 '<h2>Other collection resources</h2><ul><li><a href="https://locator.batterynetwork.org/" target="_blank" rel="noopener noreferrer">The Battery Network ZIP locator</a> · Enter your ZIP and select the battery type there.</li>'+
 '<li><a href="/reference">State guidance and battery reference</a></li></ul>'+
 '<p>Call the facility before traveling. Confirm chemistry, condition, quantity, fees and whether it accepts business material. Listings do not guarantee payment or acceptance.</p>'+
 '<p>This finder links to external directories. It does not maintain a verified nationwide list of facilities or validate USPS assignments.</p></main></body></html>';
}
module.exports={renderFinder,findLinks,materials};
