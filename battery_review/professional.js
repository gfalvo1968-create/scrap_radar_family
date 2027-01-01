'use strict';
const el=id=>document.getElementById(id);
let token='';
async function api(path,body){
 const r=await fetch(path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed.');return data;
}
el('proLogin').onsubmit=async e=>{
 e.preventDefault();const f=e.target.elements;
 try{
  const login=await api('/api/login',{email:f.email.value,password:f.password.value});token=login.access_token;f.password.value='';
  const {lessons}=await api('/api/professional/guide');el('lessons').replaceChildren();
  for(const lesson of lessons){
   const a=document.createElement('article'),h=document.createElement('h2'),ul=document.createElement('ul');h.textContent=lesson.title;
   for(const step of lesson.steps){const li=document.createElement('li');li.textContent=step;ul.append(li);}
   a.append(h,ul);el('lessons').append(a);
  }
  el('proLogin').hidden=true;el('proLogout').hidden=false;el('proStatus').textContent='Professional guide opened.';
 }catch(err){token='';el('proStatus').textContent=err.message;}
};
el('proLogout').onclick=()=>{token='';el('lessons').replaceChildren();el('proLogout').hidden=true;el('proLogin').hidden=false;el('proStatus').textContent='Signed out.';};
