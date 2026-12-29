import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const code=fs.readFileSync(new URL('../live/un-player.js',import.meta.url),'utf8');
async function boot(live){
 const events={},messages=[],timers=[],handlers={};let script;
 const player={isLive:()=>live.value,currentTime:0,Event:{PLAYING:'playing',PAUSE:'pause',WAITING:'waiting',ENDED:'ended',ERROR:'error'},addEventListener:(k,f)=>events[k]=f,loadMedia:async()=>{},play(){},pause(){}};
 const parent={postMessage(v,origin){assert.equal(origin,'https://tivi5.github.io');messages.push(v.state)}};
 const context={window:{KalturaPlayer:{setup:()=>player},addEventListener:(k,f)=>handlers[k]=f},parent,location:{search:'?entry=1_dkmbjo9l&nonce=12345678-1234-1234-1234-123456789012',href:'https://tivi5.github.io/live/un-player.html?entry=1_dkmbjo9l&nonce=12345678-1234-1234-1234-123456789012'},URL,URLSearchParams,Date,document:{createElement(){return {}},head:{append(s){script=s}},querySelector(){return null}},setInterval:f=>timers.push(f)};
 vm.runInNewContext(code,context);await script.onload();
 return {messages,player,events,timers};
}
const replay=await boot({value:false});assert.deepEqual(replay.messages,['not-live']);
const live={value:true},real=await boot(live);assert.deepEqual(real.messages,[]);
real.events.playing();assert.deepEqual(real.messages,[],'PLAYING alone is not enough');
real.player.currentTime=1;real.timers[0]();assert.deepEqual(real.messages,['playing']);
live.value=false;real.timers[0]();assert.equal(real.messages.at(-1),'not-live','replay transition immediately releases the player');
console.log('PASS UN adapter V175 : replay refused, playback advancement required, live-to-replay transition (simulated SDK).');
