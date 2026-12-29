// Isolated player adapter. The parent never trusts iframe load, a replay or an
// announced programme as playback. No Firebase credentials in this frame.
(()=> {
 const params=new URLSearchParams(location.search),entry=params.get('entry'),nonce=params.get('nonce'),origin=new URL(location.href).origin;
 if(!/^1_[a-z0-9]{8}$/.test(entry||'')||!/^[-a-z0-9]{16,80}$/i.test(nonce||'')||parent===window)return;
 let player=null,playing=false,confirmed=false,lastTime=null,lastAdvance=0;
 const send=(state)=>parent.postMessage({type:'tivi5-un-player',nonce,state},origin);
 const fail=()=>{playing=false;confirmed=false;send('error')};
 const check=()=>{
  if(!player||!playing)return;
  // isLive is the official player API. Require real advancing playback as well.
  try{
   if(player.isLive()!==true){playing=false;confirmed=false;send('not-live');player.pause();return;}
   const current=Number(player.currentTime);
   if(Number.isFinite(current)&&lastTime!==null&&Math.abs(current-lastTime)>.05){
    lastAdvance=Date.now();if(!confirmed){confirmed=true;send('playing')}
   }
   if(Number.isFinite(current))lastTime=current;
   if(confirmed&&Date.now()-lastAdvance>9000){confirmed=false;send('buffering')}
  }catch{fail()}
 };
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==origin||e.data?.type!=='tivi5-un-command'||e.data.nonce!==nonce||!player)return;
  if(e.data.command==='play'){try{player.muted=true;player.play()}catch{fail()}}
  if(e.data.command==='mute'){try{player.muted=true}catch{}}
  if(e.data.command==='unmute'){try{player.muted=false}catch{}}
  if(e.data.command==='volume'&&Number.isFinite(e.data.value)){try{player.volume=Math.max(0,Math.min(1,e.data.value/100))}catch{}}
  if(e.data.command==='pause'){try{player.pause()}catch{}}
 });
 const script=document.createElement('script');script.src='https://cdnapisec.kaltura.com/p/2503451/embedPlaykitJs/uiconf_id/49754663';script.async=true;script.onerror=fail;
 script.onload=async()=>{
  try{
   player=window.KalturaPlayer.setup({targetId:'un-player',provider:{partnerId:2503451,uiConfId:49754663},playback:{autoplay:true,muted:true,playsinline:true},plugins:{'kaltura-live':{checkLiveWithKs:false,isLiveInterval:10}}});
   const on=(key,f)=>{if(player.Event?.[key])player.addEventListener(player.Event[key],f)};
   on('PLAYING',()=>{playing=true;lastTime=null;lastAdvance=Date.now();check()});
   on('PAUSE',()=>{playing=false;confirmed=false;send('buffering')});
   on('WAITING',()=>{playing=false;confirmed=false;send('buffering')});
   on('ENDED',()=>{playing=false;confirmed=false;send('ended')});
   on('ERROR',fail);
   await player.loadMedia({entryId:entry});
   if(player.isLive()!==true){send('not-live');return}
   player.muted=true;player.play();
   // Also observe the actual video element, independent of player event enum names.
   const v=document.querySelector('video');
   if(v){v.addEventListener('playing',()=>{playing=true;lastTime=null;check()});v.addEventListener('ended',()=>send('ended'))}
   setInterval(check,700);
  }catch{fail()}
 };
 document.head.append(script);
})();
