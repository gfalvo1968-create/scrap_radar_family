'use strict';
const $=id=>document.getElementById(id);
$('subscribe').onclick=()=>{
  const details=$('subscriptionDetails');
  details.hidden=!details.hidden;
  $('subscribe').setAttribute('aria-expanded',String(!details.hidden));
};
let token='',actor='',selected=null,editingRevision=0,aal='';
const hazards=['Hot','Swollen','Leaking','Damaged','Punctured','Exposed terminals','Recalled','Hissing / venting','Smoke / fire / rapid heating','Mixed chemistry'];
for (const h of hazards) {
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.value=h;label.append(input,document.createTextNode(' '+h));$('hazards').append(label);
}
function showStatus(s){$('status').textContent=s;}
async function api(url,data) {
  const res=await fetch(url,{method:data===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});
  const result=await res.json();if(!res.ok) throw Error(result.error || 'Request failed.');return result;
}
function guard(fn){return async e=>{if(e)e.preventDefault();try{await fn(e);}catch(err){showStatus(err.message);}};}
function reset(){ $('intake').reset();$('intake').elements.id.readOnly=false;editingRevision=0; }
$('reset').onclick=reset;
async function refresh(){
  const owner=$('owners').value;
  const {lots}=await api('/api/lots?owner='+encodeURIComponent(owner));
  $('lots').replaceChildren();$('review').hidden=true;selected=null;reset();
  $('intake').hidden=owner!==actor;
  if(!lots.length){$('lots').textContent='No saved lots.';return;}
  for(const lot of lots){
    const article=document.createElement('article'),title=document.createElement('h3'),detail=document.createElement('p');
    title.textContent=lot.id+' · '+lot.name;
    detail.textContent=lot.count+' items · '+(lot.mass==null?'Weight unknown':lot.mass+' '+lot.unit)+' · '+lot.chemistry+' · '+lot.condition+' · '+(lot.hold?lot.hold.level+' hold':'No recorded hold')+' · revision '+lot.revision;
    article.append(title,detail);
    if(owner===actor){
      const b=document.createElement('button');b.textContent='Edit intake';b.onclick=()=>{
        reset();const f=$('intake').elements;
        for(const k of ['id','name','count','mass','unit','chemistry','application','condition','evidence','date']) f[k].value=lot[k]??'';
        f.id.readOnly=true;f.documented.checked=lot.chemistry!=='Unknown';
        for(const el of $('hazards').querySelectorAll('input')) el.checked=(lot.hazards||[]).includes(el.value);
        editingRevision=lot.revision;$('intake').scrollIntoView();
      };article.append(b);
    } else if(lot.hold) {
      const b=document.createElement('button');b.textContent='Review hold';b.onclick=()=>{
        if(aal!=='aal2'){showStatus('Verify your sign-in before recording clearance.');return;}
        selected={owner,id:lot.id,revision:lot.revision};$('review').reset();
        $('reviewEvidence').textContent=JSON.stringify(lot,null,2);
        $('reviewLot').textContent=lot.id+' · '+lot.hold.level+' · revision '+lot.revision;
        $('review').hidden=false;$('review').scrollIntoView();
      };article.append(b);
    }
    $('lots').append(article);
  }
}
$('login').onsubmit=guard(async e=>{
  const f=e.target.elements;const r=await api('/api/login',{email:f.email.value,password:f.password.value});
  token=r.access_token;f.password.value='';
  const w=await api('/api/workspaces');actor=w.actor;setMfa(w);
  $('owners').replaceChildren();
  for(const id of w.owners){const o=document.createElement('option');o.value=id;o.textContent=id===actor?'My inventory':'Review '+id;$('owners').append(o);}
  $('login').hidden=true;$('workspace').hidden=false;await refresh();showStatus('Signed in.');
});
$('logout').onclick=()=>{token='';actor='';aal='';selected=null;$('workspace').hidden=true;$('login').hidden=false;$('lots').replaceChildren();showStatus('Signed out.');};
$('owners').onchange=guard(refresh);$('refresh').onclick=guard(refresh);
$('intake').onsubmit=guard(async e=>{
  const f=e.target.elements;
  const input={id:f.id.value.trim(),name:f.name.value,count:Number(f.count.value),mass:f.mass.value===''?null:Number(f.mass.value),unit:f.unit.value,chemistry:f.chemistry.value,documented:f.documented.checked,application:f.application.value,condition:f.condition.value,evidence:f.evidence.value,date:f.date.value,hazards:[...$('hazards').querySelectorAll('input:checked')].map(x=>x.value)};
  await api('/api/intake',{owner:actor,input,revision:editingRevision});await refresh();showStatus('Intake saved.');
});
$('review').onsubmit=guard(async e=>{
  if(!selected) throw Error('Select a held lot.');
  await api('/api/clear',{...selected,reason:e.target.elements.reason.value,evidence:e.target.elements.evidence.value});
  await refresh();showStatus('Qualified clearance recorded.');
});

function setMfa(w){
  aal=w.aal;
  const select=$('mfa').elements.factor;select.replaceChildren();
  for(const id of w.factors){const o=document.createElement('option');o.value=id;o.textContent='Authenticator '+id.slice(0,8);select.append(o);}
  $('mfa').hidden=aal==='aal2' || !w.factors.length;
}
$('mfa').onsubmit=guard(async e=>{
  const f=e.target.elements;
  const r=await api('/api/mfa',{factorId:f.factor.value,code:f.code.value});
  token=r.access_token;f.code.value='';
  setMfa(await api('/api/workspaces'));await refresh();showStatus('Multifactor verification complete.');
});
