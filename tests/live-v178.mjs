import assert from 'node:assert/strict';
import {chooseProgramme,defaultState,applyCommand,cleanFeed,freshHeadlines,riverItems,programmeRows} from '../live-engine.mjs';
import {showSlot,SHOWS} from '../live/programmes.mjs';
import {musicCue} from '../live/antenna-audio.mjs';
const date='2026-12-30',t=s=>Date.parse(date+'T'+s+'+01:00'),state=defaultState(),none={headlines:[],events:[]};
const p=s=>chooseProgramme(t(s),state,none);
for(const [time,show] of [['06:00:00','morning'],['08:59:59','morning'],['12:00:00','essential'],['16:59:59','essential'],['21:00:00','carrefour'],['23:59:59','carrefour']])assert.equal(p(time).show,show);
for(const time of ['09:00:00','11:59:59','17:00:00','20:59:59'])assert.equal(p(time).show,'');
assert.equal(p('00:00:00').id,'night');
for(const [show,hour] of [['morning',6],['essential',12],['carrefour',21]]){
 const names=new Set(),formats=new Set();
 for(let sec=0;sec<3600;sec++){
  const slot=showSlot(show,hour,Math.floor(sec/60),sec%60);
  assert.ok(slot&&slot.duration>slot.elapsed&&slot.elapsed>=0);names.add(slot.name);formats.add(slot.format);
 }
 assert.ok(names.size>=10);assert.ok(formats.size>=6);
}
assert.equal(musicCue(p('06:00:00'),null,t('06:00:00')).file,'political-30.mp3');
assert.equal(musicCue(p('12:00:00'),null,t('12:00:00')).file,'political-30.mp3');
assert.equal(musicCue(p('21:00:00'),null,t('21:00:00')).file,'political-30.mp3');
const now=t('14:00:00'),headline=(title,published,source='Source')=>({title,published,source,url:'https://example.org/'+encodeURIComponent(title)});
const f={headlines:[headline('Old',now-13*3600e3),headline('Recent',now-60000),headline('Recent',now-120000,'Other'),headline('Future',now+300000)]};
assert.deepEqual(freshHeadlines(f,now).map(x=>x.title),['Recent']);
assert.match(riverItems(now,state,f)[0].source,/13:59/);
const event={id:'yt-abcdefghijk',url:'https://www.youtube.com/watch?v=abcdefghijk',title:'Direct officiel',source:'Nations unies',channelId:'UC5O114-PQNYkurlTg6hekZw',start:now-60000,end:now+60000,status:'confirmed',checked:now,origin:'scanner',editorial:{action:'keep',at:now,reason:'Routine'}};
const f2=cleanFeed({events:[event]});assert.notEqual(chooseProgramme(now,state,f2).id,'direct');
const approved=applyCommand(state,{kind:'officialSource',channelId:event.channelId,enabled:true});
assert.equal(chooseProgramme(now,approved,f2).id,'direct');
assert.notEqual(chooseProgramme(now,{...approved,autoLive:false},f2).id,'direct');
assert.equal(chooseProgramme(now,{...approved,mode:'journal'},f2).id,'journal');
assert.equal(chooseProgramme(now,applyCommand(approved,{kind:'special',title:'Test'}),f2).id,'special');
assert.ok(programmeRows(now,state,none).length>=5);
console.log('PASS V178: show boundaries, full-hour continuity, distinct formats, audio, freshness, deduplication and authorised direct priority.');
