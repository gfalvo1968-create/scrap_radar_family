'use strict';
// This page uses only the bundled synthetic fixture. It never reads the store.
const B=require('../battery_sense.js');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderDemo() {
  const lots=B.fixture, totals=B.totals(lots);
  const groups=B.breakdown(lots).map(g=>
    '<li>'+escape(g.chemistry)+' · '+g.lots+' lots · '+g.items+' items</li>').join('');
  const rows=lots.map(l=>'<article><h3>'+escape(l.id+' · '+l.name)+'</h3><p>'+
    escape(l.count+' items · '+(l.mass==null?'Weight unknown':l.mass+' '+l.unit)+' · '+l.chemistry)+
    '</p><p class="badge">'+escape(B.safety(l))+' · '+escape(B.quoteState(l))+'</p></article>').join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Battery Sense sample workspace</title>'+
    '<link rel="stylesheet" href="/console.css"></head><body><main>'+
    '<a class="demo-link" href="/">Back to sign in</a><header class="radar-heading">'+
    '<div class="opening-radar" aria-hidden="true"><span class="radar-sweep"></span><span class="radar-center"></span></div>'+
    '<div><p class="brand">Scrap Radar Family</p><h1>Battery Sense sample workspace</h1></div></header>'+
    '<p>Read-only demonstration. All lots and prices below are synthetic examples.</p>'+
    '<section><h2>Inventory overview</h2><p>'+totals.lots+' lots · '+totals.items+' items · '+
    totals.review+' need review · '+totals.missingMass+' missing weight</p></section>'+
    '<section><h2>Chemistry breakdown</h2><ul>'+groups+'</ul></section>'+
    '<section><h2>Sample lots and safety status</h2>'+rows+'</section>'+
    '<p><a class="demo-link" href="/reference">Battery types, recycling locations and safety guide</a></p>'+
    '<p>Sign in to access your own inventory. Qualified clearance requires a separately authorized reviewer and multifactor verification.</p>'+
    '<a class="demo-link" href="/">Go to sign in</a></main></body></html>';
}
module.exports={renderDemo};
