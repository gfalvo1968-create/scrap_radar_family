'use strict';
const el=id=>document.getElementById(id);
const types=['Alkaline','Lead-acid','Lithium-ion','Primary lithium','NiCd','NiMH','Button cell','Other documented'];
let token='',editing=null;
for(const type of types){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=type;l.append(c,document.createTextNode(' '+type));el('types').append(l);}
const status=s=>el('marketStatus').textContent=s;
const money=c=>(c/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
async function api(path,data){
 const r=await fetch(path,{method:data===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});
 const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed.');return j;
}
const guard=fn=>async e=>{e.preventDefault();try{await fn(e);}catch(err){status(err.message);}};
function reset(){editing=null;el('listing').reset();}
el('newListing').onclick=reset;
function card(parent,title,description){const a=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=title;p.textContent=description;a.append(h,p);parent.append(a);return a;}
async function mine(){
 const {listings}=await api('/api/market/mine');el('mine').replaceChildren();
 for(const x of listings){const a=card(el('mine'),x.business,x.status+' · '+x.zip+' · '+money(x.feeCents)+' / '+x.unit);
 const b=document.createElement('button');b.textContent='Edit submission';b.onclick=()=>{reset();editing={id:x.id,revision:x.revision};const f=el('listing').elements;for(const k of ['business','contact','zip','condition','unit'])f[k].value=x[k];f.fee.value=(x.feeCents/100).toFixed(2);f.consent.checked=x.publicContactConsent;for(const c of el('types').querySelectorAll('input'))c.checked=x.types.includes(c.value);el('listing').scrollIntoView();};a.append(b);}
}
el('search').onsubmit=guard(async e=>{
 const zip=e.target.elements.zip.value;const {listings}=await api('/api/market/public?zip='+encodeURIComponent(zip));const out=el('results');out.replaceChildren();
 if(!listings.length){out.textContent='No approved marketplace listings for this ZIP yet. Try the external recycling directory.';return;}
 for(const x of listings){const a=card(out,x.business,x.types.join(', ')+' · '+x.condition+' · '+money(x.feeCents)+' / '+x.unit);
 const p=document.createElement('p');p.textContent='Business contact: '+x.contact;a.append(p);}
});
el('marketLogin').onsubmit=guard(async e=>{
 const f=e.target.elements;const r=await api('/api/login',{email:f.email.value,password:f.password.value});token=r.access_token;f.password.value='';
 try{await mine();}catch(err){token='';throw err;}
 el('marketLogin').hidden=true;el('provider').hidden=false;status('Signed in.');
});
el('signout').onclick=()=>{token='';reset();el('mine').replaceChildren();el('provider').hidden=true;el('marketLogin').hidden=false;status('Signed out.');};
el('listing').onsubmit=guard(async e=>{
 const f=e.target.elements,feeCents=Math.round(Number(f.fee.value)*100);
 const input={business:f.business.value,contact:f.contact.value,zip:f.zip.value,condition:f.condition.value,unit:f.unit.value,feeCents,types:[...el('types').querySelectorAll('input:checked')].map(c=>c.value),publicContactConsent:f.consent.checked};
 await api('/api/market/save',{id:editing?.id||null,revision:editing?.revision||0,input});reset();await mine();status('Submitted for operator review. No payment taken.');
});
