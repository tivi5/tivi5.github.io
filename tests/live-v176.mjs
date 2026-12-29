import assert from 'node:assert/strict';
import {chooseProgramme,defaultState} from '../live-engine.mjs';
import {musicCue,createAntennaAudio} from '../live/antenna-audio.mjs';
const t=s=>Date.parse('2026-12-29T'+s+'+01:00'),empty={schema:1,events:[],headlines:[]};
const state=defaultState();
const pick=(time,s=state)=>chooseProgramme(t(time),s,empty);
assert.equal(pick('14:06:39').id,'journal');assert.equal(pick('14:06:40').id,'promo');assert.equal(pick('14:07:00').id,'headlines');
assert.equal(pick('14:19:40').id,'promo');assert.equal(pick('14:20:00').id,'agenda');assert.equal(pick('14:28:30').duration,90);assert.equal(pick('14:30:00').id,'titles');
assert.notEqual(pick('14:19:40',{...state,graphics:{...state.graphics,promo:false}}).id,'promo');
const now=t('14:28:30'),long=musicCue(pick('14:28:30'),null,now);assert.equal(long.file,'political-bed.mp3');
assert.equal(musicCue(pick('14:06:40'),null,t('14:06:40')).file,'political-30.mp3');assert.equal(musicCue(pick('14:06:40'),null,now,true),null);
const j={id:'j',startAt:now,duration:4600};assert.equal(musicCue(pick('14:10:00'),j,now).file,'political-sting.mp3');
class FakeSound extends EventTarget{paused=true;readyState=1;currentTime=0;playCount=0;pause(){this.paused=true}play(){this.playCount++;this.paused=false;return Promise.resolve()}}
const el=new FakeSound(),bus=createAntennaAudio(el);bus.sync(long,now);assert.equal(el.playCount,0);bus.enable(true);bus.sync(long,now);assert.equal(el.playCount,1);bus.sync(long,now+1000);assert.equal(el.playCount,1);bus.stop();assert.equal(el.paused,true);bus.enable(false);bus.sync(long,now);assert.equal(el.playCount,1);
console.log('PASS V176: interruptions À suivre, automate audio, mute, pause, priorité vidéo (simulation).');
