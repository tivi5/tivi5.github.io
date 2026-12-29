// A single sound bus for the private TIVI5 player. No network except hosted audio.
export function musicCue(program,jingle,now,videoVisible=false){
 if(videoVisible||!program)return null;
 if(jingle&&now>=jingle.startAt&&now<jingle.startAt+jingle.duration)return {id:jingle.id,file:'political-sting.mp3',startAt:jingle.startAt,duration:jingle.duration/1000};
 if(program.id==='carrefour-intro')return {id:'carrefour:'+program.seq,file:program.duration>=60?'political-bed.mp3':'political-30.mp3',startAt:now-program.elapsed*1000,duration:Math.min(program.duration,program.duration>=60?89:30)};
 if(program.format==='intro'&&program.show)return {id:'intro:'+program.show+':'+program.seq,file:'political-30.mp3',startAt:now-program.elapsed*1000,duration:Math.min(program.duration,30)};
 if(program.id==='opening')return {id:'opening:'+program.seq,file:'political-sting.mp3',startAt:now-program.elapsed*1000,duration:Math.min(4.6,program.duration)};
 if(program.id==='promo')return {id:'promo:'+program.seq+':'+program.duration+':'+program.next,file:program.duration>=60?'political-bed.mp3':'political-30.mp3',startAt:now-program.elapsed*1000,duration:Math.min(program.duration,program.duration>=60?89:30)};
 return null;
}
export function createAntennaAudio(element,onBlocked=()=>{}){
 let enabled=false,volume=.72,key='',sequence=0,ended=false;
 const stop=()=>{sequence++;element.pause();key='';ended=false};
 const refresh=()=>{element.volume=volume};
 function enable(value){enabled=!!value;refresh();if(!enabled)stop();else element.muted=false;}
 function sync(cue,now=Date.now()){
  if(!enabled||!cue||now>=cue.startAt+cue.duration*1000){if(key)stop();return}
  if(key===cue.id){if(!ended&&!element.paused){const elapsed=(now-cue.startAt)/1000;try{if(Math.abs(element.currentTime-elapsed)>1.5)element.currentTime=elapsed}catch{}element.volume=volume*Math.min(1,Math.max(0,cue.duration-elapsed));}return}
  stop();key=cue.id;const epoch=sequence;element.src='/live/audio/'+cue.file;element.muted=false;refresh();
  const seek=()=>{if(epoch!==sequence)return;try{element.currentTime=Math.max(0,(Date.now()-cue.startAt)/1000)}catch{}};
  if(element.readyState)seek();else element.addEventListener('loadedmetadata',seek,{once:true});
  element.play().catch(()=>{if(epoch===sequence){key='';enabled=false;onBlocked()}});
 }
 element.addEventListener('ended',()=>{ended=true});
 return {enable,sync,stop,setVolume(v){volume=Math.max(0,Math.min(1,Number(v)||0));refresh()},get enabled(){return enabled}};
}
