const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('board_case_tray.js','utf8');
let requests=0;
const ctx={document:{readyState:'loading',addEventListener(){},getElementById(){return null}},window:{dispatchEvent(){}},fetch(){requests++;throw Error('Unexpected network request')}};
vm.createContext(ctx);
vm.runInContext(src.replace(/\}\)\(\);\s*$/, 'globalThis.t={comparisonMetrics,comparisonPairs,comparisonText,selectedComparison,setCaseMaterialBlueprints,clearCaseInspectionEvidence,setFiles:f=>{caseFiles=f.slice()}};})();'),ctx);
const t=ctx.t,files=Array.from({length:6},()=>({name:'same.jpg',size:100}));
const m={status:'overlapping_view_candidate',independent_physical_identity_verified:false,mutual_matches:80,geometric_inliers:60,inlier_fraction:.75,inlier_spread:[.4,.3]};
const pair={views:[1,6],...m,sift_registration:{status:'inconclusive',independent_physical_identity_verified:false,mutual_matches:12}};
const p={status:'success',mode:'same_board_multi_photo',views:files.map((_,i)=>({view_number:i+1})),combined:{photo_overlap_diagnostics:{status:'diagnostic_only',independent_physical_identity_verified:false,pairs:[pair]}}};
const before=JSON.stringify(p);
t.setFiles(files);assert.equal(t.selectedComparison(0,5).metrics,null);assert.equal(t.selectedComparison(0,0),null);
t.setCaseMaterialBlueprints(p,files);
const selected=t.selectedComparison(5,0);
assert.equal(selected.left,files[5]);assert.equal(selected.right,files[0]);assert.equal(selected.metrics.orb.geometric_inliers,60);
assert.match(t.comparisonText(selected.metrics.orb,'ORB'),/Possible visual overlap.*geometric inliers 60/);
assert.equal(t.selectedComparison(0,1).metrics,null);
assert.equal(JSON.stringify(p),before);
for(const patch of [{independent_physical_identity_verified:true},{mutual_matches:'80'},{geometric_inliers:81},{inlier_fraction:NaN},{inlier_spread:[.2,2]},{status:'<script>'},{inlier_spread:null}])assert.equal(t.comparisonMetrics({...m,...patch}),null);
const root=p.combined.photo_overlap_diagnostics;
for(const bad of [[pair,pair],[{...pair,views:[6,1]}],[{...pair,views:[1,7]}],[{...pair,independent_physical_identity_verified:true}]]){
  assert.equal(t.comparisonPairs({...p,combined:{photo_overlap_diagnostics:{...root,pairs:bad}}},files).pairs.size,0);
}
assert.equal(t.comparisonPairs({...p,combined:{photo_overlap_diagnostics:{...root,independent_physical_identity_verified:true}}},files),null);
t.setFiles([files[0],files[1],files[2],files[3],files[4],{name:'same.jpg',size:100}]);assert.equal(t.selectedComparison(0,5).metrics,null);
t.setFiles(files);t.clearCaseInspectionEvidence();assert.equal(t.selectedComparison(0,5).metrics,null);
assert.equal(requests,0);
console.log('PASS: exact-file photo pairing, validated ORB/SIFT evidence, invalid or absent metrics withheld, no network, no payload mutation');
