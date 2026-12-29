import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const startup=html.slice(html.indexOf('let startupSettling=false'),html.indexOf('window.addEventListener(\'tivi5-hub-ready\',()=>{startupHubReady'));
const doc={documentElement:{dataset:{readerLoading:'yes'}},getElementById:()=>null};
const window={TIVI5_HUB_UI:{},TIVI5_SERIES_STATE:{verified:true,ready:false}};
const nodes={dailyHub:{hidden:false},reading:{hidden:true}};
let hubChecks=0;
const ctx=vm.createContext({window,document:doc,location:{pathname:'/'},requested:false,waitMode:'night',$:id=>nodes[id],hubCheck:()=>hubChecks++,requestAnimationFrame:fn=>fn(),setTimeout:()=>{},console});
vm.runInContext(startup,ctx);
const finish=()=>vm.runInContext('finishStartup()',ctx);
await finish();assert.equal(doc.documentElement.dataset.readerLoading,'yes');
window.TIVI5_WEATHER_BOOT_READY=true;await finish();assert.equal(doc.documentElement.dataset.readerLoading,'yes');
window.TIVI5_SERIES_STATE.ready=true;await finish();assert.equal(doc.documentElement.dataset.readerLoading,'yes');
window.TIVI5_BREAKING_READY=true;await finish();assert.equal(doc.documentElement.dataset.readerLoading,undefined);assert.equal(hubChecks,1);

// Live handoff: the old floor stays visible but inert until the collapse finishes.
const src=readFileSync(new URL('../daily-hub.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('const hubSwitches=new Map()'),src.indexOf("window.addEventListener('tivi5-breaking-state',syncAlert)"));
let motions=[];
function element(hidden,height){return {hidden,inert:hidden,classList:{add(){},remove(){}},getBoundingClientRect(){return {height:this.hidden?0:height}},animate(frames){let resolve;const a={frames,finished:new Promise(r=>resolve=r),end:()=>resolve(),cancel(){}};motions.push(a);return a}}}
const floor=element(false,160),slot=element(true,180),home={},card={hidden:true,dataset:{display:'full'},parentElement:home};
floor.before=n=>n.nextElementSibling=floor;slot.append=n=>n.parentElement=slot;home.prepend=n=>n.parentElement=home;
const hctx=vm.createContext({document:{querySelector:()=>card,documentElement:{dataset:{}}},hub:{hidden:false},floors:[{},floor],alertSlot:slot,$:()=>home,lastAlert:null,editing:false,matchMedia:()=>({matches:false}),getComputedStyle:()=>({marginBottom:'14px'})});
vm.runInContext(code,hctx);const sync=()=>vm.runInContext('syncAlert()',hctx);
sync();card.hidden=false;sync();assert.equal(floor.hidden,false);assert.equal(floor.inert,true);assert.equal(slot.hidden,false);assert.equal(motions.length,2);
sync();assert.equal(motions.length,2);
motions.forEach(a=>a.end());await Promise.resolve();assert.equal(floor.hidden,true);
card.dataset.display='compact';sync();assert.equal(floor.hidden,false);assert.equal(floor.inert,false);
motions.forEach(a=>a.end());await Promise.resolve();assert.equal(floor.hidden,false);
card.hidden=true;sync();motions.forEach(a=>a.end());await Promise.resolve();assert.equal(slot.hidden,true);assert.equal(card.parentElement,home);
const breaking=readFileSync(new URL('../breaking-news.js',import.meta.url),'utf8');
assert.match(breaking,/cover\.append\(photoFigure,top,hero\)/);
assert.doesNotMatch(breaking,/cover-ratio|check\.naturalWidth\/check\.naturalHeight/);
assert.match(breaking,/\.breaking-cover\[data-photo="true"\]\{background:#a50048;color:#fff\}/);
assert.match(breaking,/\.breaking-photo-figure\{position:absolute;inset:0/);
assert.match(breaking,/\.breaking-photo-figure img\{display:block;width:100%;height:100%;object-fit:cover/);
assert.match(breaking,/\.breaking-cover\[data-photo="true"\] \.breaking-hero\{text-shadow:[^}]+\}/);
assert.match(breaking,/width:48%;height:100%;object-fit:cover/);
assert.match(breaking,/presentationReady\|\|!illustrationReady/);
console.log('PASS V163: night readiness gate, animated floor handoff, compact restoration, content-sized cover and optional alert readiness.');
