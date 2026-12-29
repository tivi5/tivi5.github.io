// DOM contract test (not a browser/visual test). No external player or network is launched.
import assert from 'node:assert/strict';
import {mount} from '../live-lab.js';
import {mountLiveControl} from '../studio/live-control.js';
import {readState,STATE_KEY} from '../live-engine.mjs';
class N extends EventTarget{
 constructor(tag='div'){super();this.tagName=tag.toUpperCase();this.dataset={};this.style={setProperty(){}};this.childNodes=[];this.hidden=false;this.textContent='';this.value='';this.attrs={};this.isConnected=true;this.classList={contains:()=>true,toggle(){},add(){},remove(){}}}
 append(...n){this.childNodes.push(...n);for(const x of n)if(x&&typeof x==='object')x.parent=this}
 replaceChildren(...n){this.childNodes=[];this.append(...n)}
 remove(){if(this.parent)this.parent.childNodes=this.parent.childNodes.filter(x=>x!==this);this.isConnected=false}
 setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]}removeAttribute(k){delete this.attrs[k]}
 querySelector(q){return (this.q??={})[q]??=((q==='img')?new N('img'):new N())}
 get firstChild(){return this.childNodes[0]}get scrollHeight(){return 1}
 scrollIntoView(){} animate(){} getBoundingClientRect(){return {width:640,height:360}} pause(){this.paused=true} play(){this.paused=false;return Promise.resolve()}
}
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
globalThis.window=new EventTarget();globalThis.location={origin:'https://tivi5.github.io'};globalThis.document=new EventTarget();document.hidden=false;document.head=new N();document.createElement=t=>new N(t);document.querySelector=()=>null;
globalThis.matchMedia=()=>({matches:true});globalThis.MutationObserver=class{observe(){}};globalThis.ResizeObserver=class{observe(){}};
globalThis.setInterval=()=>1;globalThis.clearInterval=()=>{};globalThis.fetch=async()=>({ok:true,json:async()=>({schema:1,events:[],headlines:[],status:'test'})});
window.TIVI5_LIVE_EDITION=()=>({date:'2026-12-29',stories:Array.from({length:5},(_,i)=>({title:'Carte '+i,fact:'Fait de test',why:'Contexte de test',cat:'info',sources:[['Source','https://example.test']]}))});
const page=new N();mount(page);assert.equal(page.dataset.mounted,'true');assert.ok(page.querySelector('.live-now').textContent);page.querySelector('.live-demo').onclick();assert.equal(page.querySelector('.live-control-status').textContent,'Simulation 6 h');page.querySelector('.live-play').onclick();assert.equal(page.querySelector('.live-paused').hidden,false);page.querySelector('.live-return').onclick();assert.equal(page.querySelector('.live-paused').hidden,true);
const parent=new N();mountLiveControl(parent,()=>true);const nodes=n=>[n,...n.childNodes.flatMap(nodes)];const find=(label)=>nodes(parent).find(n=>n.textContent===label&&n.tagName==='BUTTON');
find('Journal').onclick();assert.equal(readState().mode,'auto');find('Confirmer').onclick();assert.equal(readState().mode,'journal');find('Automatique').onclick();find('Annuler').onclick();assert.equal(readState().mode,'journal');find('Automatique').onclick();find('Confirmer').onclick();assert.equal(readState().mode,'auto');assert.ok(store.has(STATE_KEY));
find('Veille').onclick();
assert.equal(nodes(parent).find(n=>n.className==='lc-root').dataset.tab,'watch');
assert.equal(nodes(parent).find(n=>n.className==='lc-panel lc-watch-panel').hidden,false);
assert.ok(nodes(parent).find(n=>n.textContent==='Signaux vérifiés'));
find('Réglages').onclick();assert.equal(nodes(parent).find(n=>n.className==='lc-panel lc-watch-panel').hidden,true);
find('Milo').onclick();assert.equal(nodes(parent).find(n=>n.className==='lc-root').dataset.tab,'assistant');
console.log('PASS V174 : navigation Milo, veille et réglages (DOM simulé).');
console.log('PASS : montage DOM simulé, simulation, pause/reprise et confirmation Studio.');

const {writeState,parisClock}=await import('../live-engine.mjs');
const realNow=Date.now;Date.now=()=>Date.parse('2026-12-29T15:00:00+01:00');
const liveEvent={id:'manual-abcdefghijk',title:'Direct simulé',source:'Source test',url:'https://youtu.be/abcdefghijk',start:Date.now()-60000,end:Date.now()+3600000};
let callbacks,playerCount=0;window.YT={Player:class{constructor(slot,opts){callbacks=opts.events;playerCount++;}destroy(){} mute(){} playVideo(){}}};
writeState({kind:'schedule',event:liveEvent});
const fresh=new N();mount(fresh);
assert.equal(fresh.querySelector('.live-consent').hidden,false);assert.equal(playerCount,0);
fresh.querySelector('.live-consent').onclick();await Promise.resolve();await Promise.resolve();
assert.ok(playerCount>=1,'the scheduled event must initiate the player without editorial confirmation');
assert.equal(fresh.querySelector('.live-now').textContent,'Le journal · en attente du flux');
callbacks.onStateChange({data:1});assert.equal(fresh.querySelector('.live-now').textContent,'Direct simulé');
assert.equal(fresh.querySelector('.live-overlay-host').hidden,false,'original graphics stay visible');
assert.equal(fresh.querySelector('.live-scene').hidden,true,'journal never overlays playing direct');
const beforeResume=playerCount;document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));
assert.equal(playerCount,beforeResume,'same player after background/foreground');
writeState({kind:'confirmLive',id:liveEvent.id});assert.equal(fresh.querySelector('.live-now').textContent,'Direct simulé');
callbacks.onStateChange({data:0});assert.notEqual(fresh.querySelector('.live-now').textContent,'Direct simulé');assert.equal(fresh.querySelector('.live-scene').hidden,false,'journal restored when direct ends');
assert.ok(!fresh.innerHTML.includes('live-river-track'),'duplicate river removed');
Date.now=realNow;
console.log('PASS V159 : lecteur simulé, consentement, bascule effective, fin de flux, habillage original.');

