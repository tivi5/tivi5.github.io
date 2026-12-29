import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const reader=fs.readFileSync('index.html','utf8'),studio=fs.readFileSync('studio/index.html','utf8');
const readFn=reader.match(/const isSpecialEdition=e=>[^;]+;/)[0];
const readColors=reader.match(/const colors=\{politique:[^;]+;/)[0];
const readTheme=reader.match(/const specialTheme=\(\)=>[^;]+;/)[0];
const readAccent=reader.match(/const editionAccent=cat=>[^;]+;/)[0];
const rctx={document:{body:{classList:{contains:()=>false}}},editorialSpecial:false};
vm.runInNewContext(readFn+readColors+readTheme+readAccent+';globalThis.helpers={isSpecialEdition,editionAccent}',rctx);
const r=rctx.helpers;
for(const edition of [{special:true},{kind:'special'},{label:'édition spéciale · Cuba'}])assert.equal(r.isSpecialEdition(edition),true);
assert.equal(r.isSpecialEdition({label:'édition du matin'}),false);
assert.equal(r.editionAccent('info'),'#4197fb');assert.equal(r.editionAccent('politique'),'#ff6b00');
rctx.editorialSpecial=true;
for(const cat of ['info','politique','sport','special'])assert.equal(r.editionAccent(cat),'#ff005c');
assert.match(reader,/sealed-card \$\{s.cat\}/);assert.match(reader,/revealed-category">\$\{story.cat\}/);
assert.match(reader,/--accent:\$\{editionAccent\(s.cat\)\}/);
assert.match(reader,/activeEdition.special=next.special/);assert.match(reader,/e.special\?'#ff005c'/);
const fakeCanvas=()=>{const calls=[];const gradient={addColorStop:(at,col)=>calls.push(['gradient',col])};const ctx=new Proxy({calls,measureText:s=>({width:String(s).length*20}),fillText:(s,x,y)=>calls.push(['text',s,x,y]),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get(o,k){return k in o?o[k]:(()=>{})},set(o,k,v){o[k]=v;if(k==='fillStyle')calls.push(['fill',v]);return true}});return {getContext:()=>ctx,ctx}};
const source=studio.slice(studio.indexOf('const W=1080,H=1920'),studio.indexOf('function saveBlob(blob,name)'));
const sandbox={document:{createElement:()=>fakeCanvas()}};vm.runInNewContext(source+';globalThis.theme={isSpecialEdition,prepareCard,render,renderFixed}',sandbox);
const {isSpecialEdition,prepareCard,render,renderFixed}=sandbox.theme;
const catalog=JSON.parse(fs.readFileSync('editions-v164.js','utf8').split(/=(.*)/s)[1].trim().replace(/;$/,''));
const normal={stories:[{cat:'info',title:'Un titre'},{cat:'politique',title:'Un autre titre'},{cat:'sport',title:'Un titre sport'},{cat:'info',title:'Une nouvelle'},{cat:'politique',title:'Un titre politique'}]};
const edition=catalog.editions.find(e=>isSpecialEdition(e))||{...normal,special:true};
const original=JSON.stringify(edition.stories);
const cards=edition.stories.map((story,i)=>prepareCard(story,i,null,isSpecialEdition(edition)));
assert.equal(JSON.stringify(edition.stories),original);
for(const [i,card] of cards.entries()){assert.equal(card.accent,'#ff005c');assert.equal(card.editionSpecial,true);assert.ok(card.ctx.calls.some(c=>c[0]==='text'&&c[1]===edition.stories[i].cat));}
for(const mode of ['story','post']){const c=fakeCanvas().ctx;renderFixed(c,cards,mode,'2026-12-29');assert.ok(c.calls.some(x=>x[0]==='text'&&x[1]==='édition spéciale.'));assert.ok(c.calls.some(x=>x[0]==='fill'&&x[1]==='#ff005c'));}
for(const time of [1,5,13]){const c=fakeCanvas().ctx;render(c,time,cards);assert.ok(c.calls.some(x=>x[0]==='text'&&(time===1?x[1]==='spéciale.':x[1]==='ÉDITION SPÉCIALE')));}
const regular=normal.stories.map((story,i)=>prepareCard(story,i,null,false));
assert.deepEqual(regular.map(c=>c.accent),['#4197fb','#ff6b00','#ffc700','#4197fb','#ff6b00']);
const regularContext=fakeCanvas().ctx;renderFixed(regularContext,regular,'story','2026-12-30');assert.ok(regularContext.calls.some(x=>x[0]==='text'&&x[1]==='5 essentiels.'));assert.ok(!regularContext.calls.some(x=>x[0]==='text'&&x[1]==='édition spéciale.'));
assert.match(studio,/prepareCard\(s,i,images\[i\],isSpecialEdition\(edition\)\)/);
assert.match(studio,/nativeStory\(canvas,cards,/);assert.match(studio,/encodeStory\(cards,encoderConfig,/);
console.log('PASS V168: categories unchanged, all special cards fuchsia, reader/archives and both story formats, ordinary editions unchanged.');
