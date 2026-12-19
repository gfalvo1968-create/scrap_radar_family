// Offline real-render regression: no live API calls, no browser receipt, no detector changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements={};
function E(id){return elements[id]??={value:'',dataset:{},innerHTML:'',textContent:'',hidden:false,addEventListener(){},querySelector(){return null},insertAdjacentHTML(){}}}
let prints=0,fetches=0;
const context={API:'https://boardsensestaging-staging.up.railway.app',URL,window:{addEventListener(){},dispatchEvent(){},print(){prints++}},document:{getElementById:E,addEventListener(){}},localStorage:{getItem(){return null}},CustomEvent:function(){},fetch:async(url,options)=>{assert.match(url,/\/market-intelligence$/);assert.ok(!options?.method||options.method==='GET');fetches++;return {ok:true,json:async()=>({status:'unavailable',metals:{}})}}};
vm.createContext(context);
const dashboard=fs.readFileSync('board_sense.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(dashboard,context);
const report=fs.readFileSync('board_case_report.js','utf8');
vm.runInContext(report.replace(/\}\)\(\);\s*$/,'globalThis.audit={render,refreshTotals,refreshCategory};})();'),context);
const view=i=>({view_number:i,board_blueprint:{available:true,image_url:'data:image/jpeg;base64,YQ==',component_index:[]}});
const cases=[
 ['true',true,'YES'],['false',false,'NO'],['missing',undefined,'NOT PROVEN'],
 ['null',null,'NOT PROVEN'],['string false','false','NOT PROVEN'],['string true','true','NOT PROVEN'],
 ['zero',0,'NOT PROVEN'],['one',1,'NOT PROVEN'],['empty','', 'NOT PROVEN'],['object',{},'NOT PROVEN'],
 ['array',[],'NOT PROVEN']
];
for(const [name,value,status] of cases){
 const combined={board_type:'Synthetic UI fixture',grade:'MANUAL REVIEW',score:3,same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}};
 if(name!=='missing')combined.pay_dirt_ready=value;
 const expected='<b>Pay Dirt inspection eligible:</b> '+status;
 const dashboardHTML=context.renderRecovery(combined);
 assert.ok(dashboardHTML.includes(expected+'<'),name+' dashboard');
 context.audit.render({photo_count:6,views:Array.from({length:6},(_,i)=>view(i+1)),combined});
 const html=E('boardCaseReport').innerHTML;
 assert.ok(html.includes(expected+'</div>'),name+' printable report');
 assert.equal((html.match(/Pay Dirt inspection eligible:/g)||[]).length,1);
 assert.equal((html.match(/class="case-photo"/g)||[]).length,6);
 assert.match(html,/Grade MANUAL REVIEW/);
 E('case-print').onclick();
}
assert.equal(prints,cases.length);
assert.equal(fetches,cases.length);
assert.match(report,/@media print\{[\s\S]*?body \*\{visibility:hidden!important\}#boardCaseReport,#boardCaseReport \*\{visibility:visible!important\}/);
console.log('PASS: 11 strict Pay Dirt inputs render identical dashboard and printable report labels; six images, grade, print callback, and no live API calls.');

// Actual report renderer and shared refresh path, including missing and edited inputs.
const combined={board_type:'Synthetic value regression',grade:'MEDIUM',recovery_economics:{paths:[{path:'SELL WHOLE',status:'available',net_value:3},{path:'SELECTIVE HARVEST',status:'available',net_value:4}]}};
context.audit.render({photo_count:6,views:Array.from({length:6},(_,i)=>view(i+1)),combined});
assert.match(E('boardCaseReport').innerHTML,/id="case-sell-whole-value"/);
assert.match(E('boardCaseReport').innerHTML,/Separate entered-value comparison: \$3\.00/);
assert.match(E('boardCaseReport').innerHTML,/SELECTIVE HARVEST • ESTIMATED VALUE<\/b><br>Entered-value comparison: \$4\.00/);
function checkValue(w,p,expected,sell=expected){
 E('case-weight').value=w;E('case-price').value=p;context.audit.refreshTotals();
 assert.equal(E('case-value').textContent,expected);
 assert.equal(E('case-sell-whole-value').textContent,sell);
}
checkValue('','','Enter a board-grade price');
checkValue('','5','Enter board weight to calculate');
checkValue('453.592','5','$5.00','Estimated gross sale: $5.00 (not guaranteed)');
checkValue('453.592','10','$10.00','Estimated gross sale: $10.00 (not guaranteed)');
checkValue('907.18474','10','$20.00','Estimated gross sale: $20.00 (not guaranteed)');
checkValue('453.592','0','$0.00','Estimated gross sale: $0.00 (not guaranteed)');
checkValue('0','5','Enter board weight to calculate');
checkValue('-1','5','Enter board weight to calculate');
checkValue('453.592','-5','Enter a board-grade price');
checkValue('453.592','','Enter a board-grade price');
checkValue('1e308','1e308','Estimate out of range');
checkValue('453.592','5','$5.00','Estimated gross sale: $5.00 (not guaranteed)');
E('case-category').value='board_high';context.audit.refreshCategory();
assert.equal(E('case-sell-whole-value').textContent,'Enter a board-grade price');
assert.equal(fetches,cases.length+1);
console.log('PASS: Sell Whole mirrors the worksheet gross estimate, clears stale values, separates supplied net comparison, and leaves harvest economics unchanged.');

context.document.readyState='loading';
context.document.addEventListener=()=>{};
const tray=fs.readFileSync('board_case_tray.js','utf8');
vm.runInContext(tray.replace(/\}\)\(\);\s*$/, 'globalThis.identityHTML=threeAnswersHTML;})();'),context);
for(const [same,blocked,review,expected] of [[true,false,true,true],[false,false,true,false],[true,true,true,false],[true,false,false,false]]){
 const combined={board_type:'Dense Logic / Controller Board',grade:'MANUAL REVIEW',score:0,confidence:54,
  equipment_subtype:{inspection_only:review,subtype:'Possible expansion card'},
  same_board_verification:{same_board:same,block_reconciliation:blocked},
  three_answers:{identity:{answer:'Dense Logic / Controller Board',subtype:'Possible expansion card',confidence:54}}};
 const before=JSON.stringify(combined);
 context.audit.render({photo_count:2,views:[view(1),view(2)],combined});
 const html=E('boardCaseReport').innerHTML;
 assert.equal(html.includes('<h2>Possible expansion card (low confidence)</h2>'),expected);
 for(const content of [html,context.identityHTML(combined)]){
  assert.equal(content.includes('Possible expansion card'),expected);
  assert.equal(content.includes('Family confidence'),expected);
  assert.ok(content.includes('Dense Logic / Controller Board'));
  assert.ok(content.includes('MANUAL REVIEW'));
 }
 assert.equal(JSON.stringify(combined),before);
}
console.log('PASS tentative card heading, family confidence, unchanged payload and blocked-case fallback');
