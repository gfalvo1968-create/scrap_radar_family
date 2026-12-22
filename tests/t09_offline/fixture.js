var API='https://offline.invalid';
window.__t09FetchAttempts=[];
Object.defineProperty(window,'fetch',{configurable:false,writable:false,value:async function(url,opts){
 const method=String((opts&&opts.method)||'GET').toUpperCase();
 window.__t09FetchAttempts.push({url:String(url),method});
 if(String(url)===API+'/market-intelligence'&&method==='GET')return {ok:true,json:async()=>({status:'unavailable',metals:{}})};
 throw Error('Offline T09 blocked fetch: '+method);
}});
const jpeg=i=>{const c=document.createElement('canvas');c.width=640;c.height=420;const x=c.getContext('2d');
x.fillStyle='#143e32';x.fillRect(0,0,640,420);
for(let n=0;n<9;n++){x.fillStyle=n%2?'#181c1c':'#bdac65';x.fillRect(40+(n%3)*190,45+Math.floor(n/3)*110,130,65);}
x.strokeStyle='#78bda5';x.lineWidth=3;for(let n=0;n<5;n++){x.beginPath();x.moveTo(20,105+n*50);x.lineTo(620,105+n*50);x.stroke();}
x.fillStyle='white';x.font='bold 28px Arial';x.fillText('SYNTHETIC PHOTO '+i,35,400);return c.toDataURL('image/jpeg',.75)};
const views=Array.from({length:6},(_,i)=>{const ref=i===2||i===5;
return {view_number:i+1,board_blueprint:{available:!ref,delivery_mode:ref?'inline_reference_no_store':undefined,image_url:jpeg(i+1),marker_count:ref?0:1,board_region_guard:{active:true},message:ref?'Outline withheld for safe reference.':undefined,coordinate_space:{kind:'source_image_pixels',width:640,height:420,preview_width:640,preview_height:420},component_index:ref?[]:[{number:i+1,label:'Synthetic region '+(i+1),detector_label:i===0?'Plated contact / keypad pad':'IC-like package',box:{x:40,y:45,w:130,h:65}}]}}});

