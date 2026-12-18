const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const cases = [
 ['board_case_tray.js','bp','API'],
 ['board_sense_stageing.html','b','(w.API||STAGING_API)']
];
for (const [file, variable, prefix] of cases) {
 const source=fs.readFileSync(file,'utf8');
 const start=source.indexOf('(/^data:image');
 assert.ok(start>=0,file);
 const end=source.indexOf("Date.now())",start)+"Date.now())".length;
 const expression=source.slice(start,end);
 const run=(url)=>vm.runInNewContext(expression,{[variable]:{image_url:url},API:'https://example.test',w:{API:'https://example.test'},STAGING_API:'https://example.test',Date:{now:()=>123}});
 assert.equal(run('data:image/jpeg;base64,YQ=='),'data:image/jpeg;base64,YQ==');
 assert.equal(run('/blueprints/example.png'),'https://example.test/blueprints/example.png?t=123');
 console.log(file+' passed');
}


const page=fs.readFileSync('board_sense.html','utf8');
const a=page.indexOf('function blueprintImageSource('),b=page.indexOf('function renderPackageLeads(',a);
assert.ok(a>=0&&b>a);
const ctx={API:'https://example.test',Date:{now:()=>123}};
vm.runInNewContext(page.slice(a,b),ctx);
assert.equal(ctx.blueprintImageSource('data:image/jpeg;base64,YQ=='),'data:image/jpeg;base64,YQ==');
assert.equal(ctx.blueprintImageSource('/blueprints/example.png'),'https://example.test/blueprints/example.png?t=123');
for(const bad of ['//other.invalid/a','/../bad','https://other.invalid/x','data:image/svg+xml;base64,YQ=='])assert.equal(ctx.blueprintImageSource(bad),'');
console.log('board_sense.html safe inline JPEG and same-origin path passed');
