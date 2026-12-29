import {SHOWS} from './live/programmes.mjs?v=178';
import {createAntennaAudio,musicCue} from './live/antenna-audio.mjs?v=178';
import {chooseProgramme,defaultState,readState,subscribeState,loadFeed,parisClock,parisDate,clean,https,MAX_AGE,parallelEvent,programmeRows,riverItems,allowProgrammeJingle,canProbe,imageEvent,freshHeadlines} from './live-engine.mjs?v=178';
const dateLabel=d=>d?d.split('-').reverse().join('/'):'';
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors={info:'#4197fb',sport:'#ffd200',politique:'#ff7900',culture:'#7a58ed',alerte:'#ff005c',special:'#ff005c',economie:'#22af9b'};
function safeImage(s){try{const c=s?.imageCredit;if(!s?.image)return '';return c?.author&&c?.license&&/CC BY|CC0|domaine public|public domain/i.test(c.license)?https(new URL(s.image||'',location.origin).href):''}catch{return ''}}
const excerpt=(s,max=240)=>{s=clean(s,2000);if(s.length<=max)return s;const cut=s.slice(0,max),last=cut.lastIndexOf(' ');return cut.slice(0,last>max/2?last:max)+'…'};
function alertSnapshot(){const a=document.querySelector('.breaking-card:not([hidden])');return a?{title:a.querySelector('strong')?.textContent||'',detail:a.querySelector('.breaking-summary')?.textContent||'',at:a.querySelector('time')?.dateTime||'',source:document.querySelector('.breaking-content a span')?.textContent||'TIVI5'}:null}
function edition(){const e=window.TIVI5_LIVE_EDITION?.();return e?.stories?.length===5?e:null}
function sceneFor(p,now,feed,state){
 const e=edition(),stories=e?.stories||[],label=e?('Édition du '+dateLabel(e.date)):'Édition en attente',day=e?.date===parisDate(now)?label:'Dernière édition · '+label;
 const headlines=freshHeadlines(feed,now);
 let s={...p,key:p.id,kicker:'TIVI5 LIVE',headline:p.name,detail:'',ticker:state.ticker,band:p.name,accent:'#4197fb',source:'',url:'',story:null,rows:[]};
 if(p.show&&p.format){
  const show=SHOWS[p.show],base={...s,kicker:p.name,band:p.name.toLowerCase(),accent:show.accent};
  const editionCurrent=e&&e.date===parisDate(now), recent=headlines.filter(x=>now-x.published<=3*3600e3);
  const position=(p.seq||0)+(p.segment||0)*2;
  const itemIndex=(xs,n=18)=>xs.length?(position+Math.floor(p.elapsed/n))%xs.length:0;
  const stamp=x=>dateLabel(parisDate(x.published))+' · '+parisClock(x.published).slice(0,5);
  const preview=p.format==='intro'||p.format==='promo';
  if(preview)return {...base,key:p.show+':'+p.format+':'+p.seq+':'+p.segment,kicker:p.format==='intro'?show.hours:'Dans un instant',headline:p.format==='intro'?show.name:p.next,detail:p.format==='intro'?show.tag:show.name+' · '+show.hours,band:show.name};
  if(p.format==='agenda'){
   const events=p.events.filter(x=>x.end>now).sort((a,b)=>a.start-b.start);
   const plans=(feed?.agenda||[]).filter(x=>x.checked>now-45*60e3&&x.status==='upcoming');
   const rows=events.slice(0,3).map(x=>[x.start<=now?'EN COURS':parisClock(x.start).slice(0,5),x.title,x.source]);
   if(!rows.length)rows.push(...plans.slice(0,3).map(x=>['ANNONCÉ',x.title,x.source]));
   return {...base,key:p.show+':agenda:'+p.seq+':'+JSON.stringify(rows),headline:rows.length?'À suivre en direct':'Les prochains rendez-vous',detail:rows.length?'Horaires de Paris · annonce ≠ signal vérifié.':'Pas de nouveau direct confirmé. La veille continue.',rows};
  }
  if(p.format==='wire'||p.format==='titles'){
   const pool=p.format==='titles'&&recent.length?recent:headlines, x=pool[itemIndex(pool,p.format==='titles'?8:13)];
   if(x)return {...base,key:p.show+':'+p.format+':'+x.url,kicker:p.name+' · '+stamp(x),headline:x.title,detail:p.format==='wire'?(now-x.published<=3*3600e3?'Publication récente':'Publié il y a plus de trois heures'):'',source:x.source,url:x.url};
   if(p.format==='wire')return {...base,key:p.show+':wire-empty:'+p.seq,headline:'En veille.',detail:'Aucune nouvelle publication datée de moins de 12 h dans les sources accessibles. Les rendez-vous éditoriaux continuent.'};
  }
  if(p.format==='context'||p.format==='recap'||p.format==='titles'){
   const list=stories, x=list[itemIndex(list,p.format==='titles'?8:p.format==='context'?24:16)];
   if(x){const part=p.format==='context'?Math.floor(p.elapsed/12)%2:0;return {...base,key:p.show+':'+p.format+':'+x.title+':'+part,kicker:p.name+' · '+(editionCurrent?'Édition du jour':day),headline:x.title,detail:p.format==='titles'?'':excerpt(part?x.why||x.fact:x.fact,part?280:245),story:x,source:x.sources?.[0]?.[0]||'TIVI5',url:https(x.sources?.[0]?.[1])}}
   return {...base,key:p.show+':empty:'+p.format,headline:'Les informations arrivent.',detail:'Édition des Cinq Essentiels en attente.'};
  }
 }
 if(p.id==='night')return {...s,headline:'bonne nuit.',detail:'Rendez-vous à 6 h pour la prochaine ouverture.',ticker:''};
 if(p.id==='opening')return {...s,headline:'tivi5. live',detail:'L’actualité, au rythme des événements.'};
 if(p.id==='special'){const list=p.manual.items||[],i=list.length?Math.floor(Math.max(0,now-(p.manual.at||now))/22000)%list.length:0,x=list[i];return {...s,key:'special:'+p.manual.title+':'+i+':'+p.manual.detail,kicker:p.name.toUpperCase(),headline:x?.title||p.manual.title,detail:excerpt(x?.detail||p.manual.detail,300),band:p.name.toUpperCase(),source:x?.source||p.manual.source||'TIVI5 · Studio',url:x?.url||'',accent:'#ff005c'}}
 if(p.id==='direct'||p.id==='waiting'){
  const i=Math.floor((p.id==='direct'?Math.floor(now/1000)%1800:p.elapsed||0)/30)%5,story=stories[i];
  return {...s,key:p.id+':'+p.event.id+':'+i,kicker:p.id==='waiting'?'DANS L’ATTENTE DU DIRECT':'DIRECT EN PRÉPARATION',headline:story?.title||p.event.title,detail:story?excerpt(story.fact,220):'Le journal continue jusqu’à la confirmation du flux.',story,band:'LE JOURNAL · EN ATTENTE',source:story?.sources?.[0]?.[0]||p.event.source,accent:colors[story?.cat]||'#4197fb',ticker:state.ticker||'À suivre : '+p.event.title};
 }
 if(p.id==='titles'||p.id==='journal'||p.id==='dossier'||p.id==='headlines'){
  if((p.id==='headlines'||p.id==='titles'&&p.elapsed>=40)&&headlines.length){const i=p.id==='titles'?Math.floor((p.elapsed-40)/8)%headlines.length:Math.floor(p.elapsed/42)%headlines.length,x=headlines[i];return {...s,key:'veille:'+x.url,kicker:'LA VEILLE · '+new Date(x.published).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}),headline:x.title,detail:'Publication de la source · à consulter pour aller plus loin.',source:x.source,url:x.url,band:'LA VEILLE',accent:'#7faeff'}}
  if(!stories.length)return {...s,headline:'En attente de l’édition',detail:'Le programme reprend dès la publication des informations.',band:'TIVI5 LIVE'};
  const d=p.id==='titles'?headlines.length?8:11:p.id==='dossier'?70:60,i=p.id==='dossier'?p.seq%5:Math.floor(p.elapsed/d)%5,x=stories[i],part=p.id==='titles'?0:Math.floor(p.elapsed%d/(d/2));
  const lead=p.id==='dossier'?(part===0?x.fact:x.why||x.fact):part===0?x.fact:x.why||x.fact;
  return {...s,key:p.id+':'+i+':'+part+':'+x.title,kicker:day+' · '+String(x.cat||'actualité').toUpperCase(),headline:x.title,detail:p.id==='titles'?'':excerpt(lead,270),story:x,source:x.sources?.[0]?.[0]||'TIVI5',url:https(x.sources?.[0]?.[1]),band:p.id==='headlines'?'LE JOURNAL · VEILLE NON DISPONIBLE':p.name.toUpperCase(),accent:colors[x.cat]||'#4197fb',ticker:state.ticker||''};
 }
 if(p.id==='agenda'){
  const list=p.events.filter(x=>x.end>now).slice(0,3);
  return {...s,key:'agenda:'+JSON.stringify(list),headline:list.length?'Les rendez-vous à suivre.':'Pas de direct annoncé.',detail:list.length?'Horaires de Paris · sous réserve de modification.':'Le journal et la veille assurent la continuité de l’antenne.',rows:list.map(x=>[parisClock(x.start).slice(0,5),x.title,x.source]),band:'AGENDA'};
 }
 if(p.id==='carrefour-intro')return {...s,key:'carrefour-intro:'+p.seq,kicker:'21 h · minuit',headline:'le carrefour.',detail:'Toute l’actualité. Tout ce qu’il fallait retenir.',band:'le carrefour',accent:'#ff005c'};
 return {...s,headline:'Retrouvez les titres.',detail:'À chaque heure et demi-heure · les directs dès leur disponibilité.',band:'À SUIVRE'};
}
function overlay(s,jingle,state,items,air=false){
 const g=state.graphics||{},visible=!['night','opening'].includes(s.id)&&!(s.show&&['intro','promo'].includes(s.format)),special=g.theme==='special'||g.theme!=='classic'&&(s.id==='special'||air&&s.break===true),river=items.map(x=>({line1:x.title,source:x.source,urgent:x.urgent}));
 return {overlayMode:'info',countdown:{active:false},countdownMasked:false,clock:{visible:visible&&g.clock!==false,logoImage:'/tivi5-logo.svg',liveVisible:air,x:2,y:3.7},
 dataColumn:{visible:false,title:'',x:74,y:17,bg:'#f5f5ef',titleColor:'#ff005c',itemLabelColor:'#06235b',itemValueColor:'#06235b',items:[]},nameBlock:{visible:!!state.speaker&&g.speaker!==false&&s.id==='journal'&&!air,name:state.speaker?.name||'',role:state.speaker?.role||'',bg:'#f5f5ef',roleColor:'#06235b'},alert:{visible:visible&&g.band!==false,text:g.headline||(air?(s.break?'DIRECT EXCEPTIONNEL · ':'')+(state.speaker&&g.speaker!==false?state.speaker.name+(state.speaker.role?' · '+state.speaker.role:'')+' — ':'')+s.event.title+' · '+s.event.source:s.band),gradientFrom:special?'#ff005c':SHOWS[s.show]?.from||'#06235b',gradientTo:special?'#ff005c':SHOWS[s.show]?.to||'#164b9c',textColor:'#ffffff'},ticker:{visible:visible&&g.river!==false&&river.length>0,items:river,interval:g.interval||10,bg:'#071c42',textColor:'#f5f5ef',liveStyle:true},urgent:{active:false},liveImages:{active:false},promo:{active:!air&&!s.show&&g.promo!==false&&s.id==='promo',introText:'à suivre',program:s.next,time:''},jingle};
}
let ytPromise;
function youtubeAPI(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(ytPromise)return ytPromise;
 ytPromise=new Promise((resolve,reject)=>{
  const prior=window.onYouTubeIframeAPIReady;let timer;
  const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
  const failed=()=>{clearTimeout(timer);script.remove();window.onYouTubeIframeAPIReady=prior;ytPromise=null;reject(Error('Lecteur indisponible'))};
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);window.onYouTubeIframeAPIReady=prior;try{prior?.()}catch{}resolve(window.YT)};
  script.onerror=failed;timer=setTimeout(failed,12000);document.head.append(script);
 });return ytPromise;
}
export function mount(page,{previewOnly=false}={}){
 if(!page||page.dataset.mounted)return;page.dataset.mounted='true';const insetStyle=document.createElement('style');insetStyle.textContent='#live .live-image-inset .live-scene{right:32%;gap:2%} #live .live-image-inset .live-visual{display:none!important} #live .live-image-inset .live-direct-side{inset:15% 1% 22% 70%;border-radius:8px}';
 page.innerHTML=`<div class="live-lab-heading"><div><h1 class="ptitle">live<span>.</span></h1><p>La chaîne des événements.</p></div><span class="live-lab-private"><i></i> test privé</span></div>
 <div class="live-player" aria-label="Antenne virtuelle TIVI5">
 <div class="live-lab-screen"><div class="live-orbit" aria-hidden="true"><i></i><i></i><i></i></div><div class="live-show-motion" aria-hidden="true"><div class="motion-sun"><i></i><i></i><i></i><i></i></div><div class="motion-radar"><i></i><i></i><i></i><i></i></div><div class="motion-cross"><i></i><i></i><i></i><i></i><i></i><i></i><b></b></div></div><div class="live-show-signature" aria-hidden="true"><b></b><i></i><span></span></div><div class="live-show-transition" aria-hidden="true"><i></i><i></i><i></i><b></b></div><div class="live-scene"><div class="live-scene-copy"><p class="live-kicker"></p><h2 class="live-headline"></h2><p class="live-detail"></p><div class="live-results"></div><p class="live-source"></p></div><div class="live-visual" hidden><img alt=""><span class="live-credit"></span></div></div>
 <span class="live-test-mark">ANTENNE VIRTUELLE</span><div class="live-overlay-host"></div><div class="live-external" hidden></div><div class="live-reconnect" hidden>Reconnexion au direct…</div><aside class="live-direct-side" hidden><div class="live-secondary" hidden></div><div class="live-side-copy"><small></small><strong></strong><p></p></div><div class="live-side-next"></div></aside><div class="live-paused" hidden>Lecture en pause</div></div>
 <audio class="live-music" preload="none"></audio><div class="live-controls"><button type="button" class="live-control live-play" aria-label="Mettre en pause">Ⅱ</button><button type="button" class="live-control live-return" hidden>Rejoindre l’antenne</button><span class="live-control-status">En préparation</span><button type="button" class="live-control live-sound" aria-label="Activer le son" aria-pressed="false">Son coupé</button><input class="live-volume" type="range" min="0" max="100" value="72" aria-label="Volume de l’antenne"><button type="button" class="live-control live-full" aria-label="Plein écran">⛶</button></div><div class="live-progress"><i></i></div></div>
 <section class="live-test-panel"><h2>Tests habillage &amp; musique</h2><div class="live-test-buttons"><button type="button" class="live-test-sting">Transition · 4 s</button><button type="button" class="live-test-promo">À suivre · 30 s</button><button type="button" class="live-test-carrefour">Carrefour · 1 min 29</button><button type="button" class="live-test-morning">De bon matin · générique</button><button type="button" class="live-test-essential">Live essentiel · générique</button><button type="button" class="live-test-stop" hidden>Arrêter le test</button></div><p class="live-test-status" role="status">Aucun test en cours. Les tests restent sur ce lecteur.</p></section><div class="live-lab-meta"><div><h2 class="live-now"></h2><p class="live-next"></p></div><time class="live-lab-clock"></time></div>
 <div class="live-wait" hidden><div><small>À L’ANTENNE DÈS DISPONIBILITÉ</small><strong></strong><p></p></div><button class="glass-btn live-consent" type="button">Autoriser le lecteur YouTube</button><a class="live-direct-link" target="_blank" rel="noopener noreferrer">Source ↗</a></div>
 <section class="live-agenda"><div class="live-section-heading"><h2>à suivre.</h2><a href="/studio/">Régie Studio ↗</a></div><div class="live-schedule"></div><p class="live-feed-status"></p></section>
 <div class="live-bottom"><button type="button" class="glass-btn live-reader-permission">Autoriser YouTube</button><button type="button" class="glass-btn live-un-permission">Autoriser UN Web TV</button><button type="button" class="glass-btn live-demo">Tester l’antenne à 6 h</button><a class="live-image-source" hidden target="_blank" rel="noopener noreferrer">Source ↗</a><a class="live-photo-source" hidden target="_blank" rel="noopener noreferrer">Crédit photo ↗</a></div><p class="live-lab-note">Antenne de test · journal graphique, sans narration · directs externes selon disponibilité et autorisation.</p>`;
 page.append(insetStyle);
 const $=s=>page.querySelector(s),host=$('.live-overlay-host'),screen=$('.live-lab-screen'),player=$('.live-player'),external=$('.live-external');
 const fitOverlay=()=>{const {width,height}=screen.getBoundingClientRect();if(width&&height){host.style.setProperty('--overlay-scale',Math.min(width/1920,height/1080));}};
 new ResizeObserver(fitOverlay).observe(screen);document.addEventListener('fullscreenchange',fitOverlay);fitOverlay();
 screen.addEventListener('selectstart',e=>{if(!e.target.closest?.('iframe'))e.preventDefault()});
 screen.addEventListener('dragstart',e=>e.preventDefault());
 let audioEnabled=false,volume=72,localTest=null,testSoundBefore=false;
 const soundButton=$('.live-sound');const music=createAntennaAudio($('.live-music'),()=>{audioEnabled=false;updateSound();});
 function updateSound(){soundButton.textContent=audioEnabled?'Son actif':'Son coupé';soundButton.setAttribute('aria-pressed',String(audioEnabled));soundButton.setAttribute('aria-label',audioEnabled?'Couper le son':'Activer le son');}
 function applySound(){try{yt?.setVolume?.(volume);if(audioEnabled)yt?.unMute?.();else yt?.mute?.()}catch{}music.setVolume(volume/100);}
 soundButton.onclick=()=>{audioEnabled=!audioEnabled;music.enable(audioEnabled);updateSound();applySound();tick()};
 $('.live-volume').oninput=e=>{volume=Number(e.target.value);applySound()};
 let state=previewOnly?defaultState():readState(),feed=null,active=false,paused=false,demoAt=previewOnly?{at:Date.now(),base:Date.parse('2026-12-29T'+({morning:'06:00:00',essential:'12:00:00',carrefour:'21:00:00'}[new URLSearchParams(location.search).get('show')]||'21:00:00')+'+01:00')}:null,sceneKey='',previousBlock='',frame=null,ready=false,overlayState=null,timer=null,feedTimer=null,loading=false,generation=0;
 let lastTelemetry=0;let consent=false;try{consent=localStorage.getItem('tivi5-live-youtube-consent')==='yes'}catch{};let unConsent=false;try{unConsent=localStorage.getItem('tivi5-live-un-consent')==='yes'}catch{};let unFrame=null,unNonce='',unListener=null;const permitted=e=>e?.provider==='un-webtv'?unConsent:consent;let vid=null,yt=null,playing=false,probeSince=0,retryAt=0,ended=new Set(),videoEpoch=0,videoNote='',retained=null,seenChecks=new Map(),everPlayed=false;
 let second=null,secondPlayer=null,secondEpoch=0,secondReady=false,secondSince=0,secondRetry=0,lastTick=0,warmTimer=null,routePaused=false,retries=0,bufferSince=0;
 function send(){if(ready&&frame&&overlayState)frame.contentWindow?.postMessage({type:'tivi5-live-state',state:overlayState},location.origin)}
 function attach(){if(frame)return;frame=document.createElement('iframe');frame.title='Habillage original TIVI5 V5.16';frame.src='/live-habillage.html?v=178&antenna=1';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;host.append(frame)}
 function detach(){frame?.remove();frame=null;ready=false;previousBlock='';lastTick=0;overlayState=null}
 window.addEventListener('message',e=>{if(frame&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='tivi5-live-ready'){ready=true;send()}});
 function render(s){
  screen.dataset.show=s.show||'';screen.dataset.format=s.format||'';const signature=$('.live-show-signature');signature.querySelector('b').textContent=SHOWS[s.show]?.name||'';signature.querySelector('span').textContent=SHOWS[s.show]?.hours||'';const key=JSON.stringify([s.show,s.key,s.kicker,s.headline,s.detail,s.story?.image,s.rows,s.source]);if(key===sceneKey)return;sceneKey=key;
  $('.live-kicker').textContent=s.kicker;$('.live-headline').textContent=s.headline;$('.live-detail').textContent=s.detail;$('.live-source').textContent=s.source?'Source : '+s.source:'';
  const rs=$('.live-results');rs.replaceChildren(...s.rows.map(([time,title,source])=>{const row=document.createElement('div'),b=document.createElement('b'),n=document.createElement('span');b.textContent=time;n.textContent=title+' · '+source;row.append(b,n);return row}));
  const image=safeImage(s.story),visual=$('.live-visual'),img=visual.querySelector('img'),credit=s.story?.imageCredit,link=$('.live-image-source');
  const photoLink=$('.live-photo-source');photoLink.hidden=true;visual.hidden=!image;link.hidden=!s.url;link.textContent='Source ↗';if(s.url)link.href=s.url;
  if(image){if(img.getAttribute('src')!==image)img.src=image;img.alt=credit.caption||'';img.onerror=()=>{visual.hidden=true;screen.classList.remove('has-visual')};visual.querySelector('span').textContent=credit.author+' · '+credit.license;if(https(credit.url)){photoLink.href=credit.url;photoLink.hidden=false;photoLink.textContent=credit.author+' · '+credit.license+' ↗'}}
  else{img.onerror=null;img.removeAttribute('src')}
  screen.dataset.scene=s.id;screen.style.setProperty('--live-accent',s.accent);screen.classList.toggle('has-visual',!!image);screen.classList.toggle('has-results',!!s.rows.length);
  if(!reduce()){const frames=s.show==='morning'?[{opacity:0,transform:'translateY(7%)'},{opacity:1,transform:'none'}]:s.show==='essential'?[{opacity:0,transform:'translateX(-4%)'},{opacity:1,transform:'none'}]:s.show==='carrefour'?[{opacity:0,transform:'translateX(4%) scale(.98)'},{opacity:1,transform:'none'}]:[{opacity:0,transform:'translateY(12px) scale(.99)',filter:'blur(5px)'},{opacity:1,transform:'none',filter:'blur(0px)'}];$('.live-scene').animate?.(frames,{duration:520,easing:'cubic-bezier(.2,.8,.2,1)'})}
 }
 function destroyVideo(){destroySecond();videoEpoch++;if(unListener)window.removeEventListener('message',unListener);unListener=null;unFrame=null;unNonce='';try{yt?.destroy()}catch{}yt=null;vid=null;playing=false;everPlayed=false;probeSince=0;bufferSince=0;external.replaceChildren();external.hidden=true;external.classList.remove('live-video-on');screen.classList.remove('live-direct-on');retained=null}
 function videoFailure(message,finish=false){const id=vid?.id;videoNote=message;if(finish&&id&&everPlayed)ended.add(id);destroyVideo();retryAt=Date.now()+Math.min(30000,5000*2**Math.min(3,retries++))}
 async function prepareVideo(e){
  if(vid||!permitted(e)||ended.has(e.id)||Date.now()<retryAt)return;vid=e;probeSince=Date.now();const token=++videoEpoch;videoNote='Connexion au lecteur…';
  // Keep the journal visible until the official embed actually plays. No covered controls once on air.
  external.hidden=false;external.classList.remove('live-video-on');const slot=document.createElement('div');external.append(slot);
  if(e.provider==='un-webtv'){
   // The UN-hosted SDK runs in an opaque sandbox, isolated from Studio and Firebase.
   slot.remove();const f=document.createElement('iframe');unFrame=f;unNonce=crypto.randomUUID();
   f.title='UN Web TV · lecteur officiel';f.setAttribute('sandbox','allow-scripts allow-presentation');f.setAttribute('allow','autoplay; encrypted-media');f.style.width='100%';f.style.height='100%';f.style.border='0';
   f.src='/live/un-player.html?entry='+encodeURIComponent(e.entryId)+'&nonce='+encodeURIComponent(unNonce);
   const sendCommand=(command,value)=>f.contentWindow?.postMessage({type:'tivi5-un-command',nonce:unNonce,command,value},'*');
   yt={destroy(){f.remove()},pauseVideo(){sendCommand('pause')},playVideo(){sendCommand('play')},mute(){sendCommand('mute')},unMute(){sendCommand('unmute')},setVolume(v){sendCommand('volume',v)},getPlayerState(){return playing?1:3}};
   unListener=ev=>{if(token!==videoEpoch||ev.source!==f.contentWindow||ev.origin!=='null'||ev.data?.type!=='tivi5-un-player'||ev.data.nonce!==unNonce)return;
    const status=ev.data.state;if(status==='playing'){playing=true;everPlayed=true;retained=e;probeSince=0;bufferSince=0;retries=0;videoNote='';music.stop();applySound();tick()}
    else if(status==='buffering'){playing=false;if(!bufferSince)bufferSince=Date.now();if(!probeSince)probeSince=Date.now();tick()}
    else if(['not-live','ended','error'].includes(status)){videoFailure(status==='ended'?'Direct ONU terminé.':status==='not-live'?'Le lecteur ONU ne confirme pas un direct.':'Lecteur ONU indisponible.',status!=='error');tick()}
   };window.addEventListener('message',unListener);external.append(f);return;
  }
  try{const Y=await youtubeAPI();if(token!==videoEpoch||paused)return;
   yt=new Y.Player(slot,{videoId:e.video,playerVars:{autoplay:1,mute:1,playsinline:1,controls:0,fs:0,disablekb:1,origin:location.origin,rel:0},host:'https://www.youtube-nocookie.com',events:{
    onReady:ev=>{if(token!==videoEpoch)return;try{ev.target.mute();if(active&&!routePaused&&!paused)ev.target.playVideo();else ev.target.pauseVideo?.()}catch{}},
    onStateChange:ev=>{if(token!==videoEpoch)return;if(ev.data===1){playing=true;everPlayed=true;retained=e;probeSince=0;bufferSince=0;retries=0;videoNote='';music.stop();applySound();tick()}else if(ev.data===0){videoFailure(everPlayed?'Le flux s’est terminé.':'Signal pas encore disponible ; nouvelle tentative.',true);tick()}else if(ev.data===3||ev.data===-1||ev.data===5){playing=false;if(!bufferSince)bufferSince=Date.now();if(!probeSince)probeSince=Date.now();videoNote='Reconnexion au signal…';tick()}else if(ev.data===2&&(paused||routePaused)){playing=false;probeSince=0}else if(ev.data===2&&retained){probeSince=0;videoNote='Lecteur externe en pause.';if(!active||document.hidden||routePaused){playing=false;bufferSince=Date.now()}tick()}else if(ev.data===2){videoFailure('Lecture bloquée avant démarrage. Réessai dans 30 s.');tick()}},
    onAutoplayBlocked:()=>{if(token===videoEpoch){videoFailure('Lecture automatique bloquée. Ouvrez la source ou réessayez.');tick()}},
    onError:ev=>{if(token===videoEpoch){const errors={2:'Lien YouTube invalide',5:'Lecteur HTML5 indisponible',100:'Vidéo supprimée ou privée',101:'Intégration interdite par le diffuseur',150:'Intégration interdite par le diffuseur',153:'YouTube refuse l’identification de ce lecteur'};videoFailure((errors[ev.data]||'Flux indisponible')+' (YouTube '+ev.data+').');tick()}}
   }});
  }catch{if(token===videoEpoch){videoFailure('Lecteur externe indisponible.');tick()}}
 }
 function destroySecond(){secondEpoch++;try{secondPlayer?.destroy()}catch{}secondPlayer=null;second=null;secondReady=false;secondSince=0;$('.live-secondary').replaceChildren();$('.live-secondary').hidden=true}
 async function prepareSecond(e){
  if(second||!e||!consent||Date.now()<secondRetry)return;
  second=e;secondSince=Date.now();const token=++secondEpoch,slot=document.createElement('div');$('.live-secondary').append(slot);
  const fail=()=>{if(token!==secondEpoch)return;destroySecond();secondRetry=Date.now()+60000;tick()};
  try{const Y=await youtubeAPI();if(token!==secondEpoch||!active||paused)return;
   secondPlayer=new Y.Player(slot,{videoId:e.video,playerVars:{autoplay:1,mute:1,playsinline:1,controls:0,fs:0,disablekb:1,origin:location.origin,rel:0},host:'https://www.youtube-nocookie.com',events:{
    onReady:ev=>{if(token===secondEpoch){ev.target.mute();if(active&&!routePaused&&!paused)ev.target.playVideo();else ev.target.pauseVideo?.()}},
    onStateChange:ev=>{if(token!==secondEpoch)return;if(ev.data===1){ev.target.mute();secondReady=true;secondSince=0;tick()}else if(ev.data===0){fail()}else if(ev.data===3||ev.data===-1){secondReady=false;secondSince=Date.now();tick()}},onError:fail,onAutoplayBlocked:fail}});
  }catch{fail()}
 }
 function renderDirect(p,now,air,items){
  const requested=demoAt===null&&p.id!=='night'?imageEvent(state,now):null;const secondary=requested&&requested.provider!=='un-webtv'&&requested.video!==p.event?.video?requested:air?parallelEvent(p,now):null;if(second&&(!secondary||secondary.id!==second.id))destroySecond();
  if(secondary){prepareSecond(secondary);if(secondSince&&Date.now()-secondSince>18000){destroySecond();secondRetry=Date.now()+60000}}
  const inset=!air&&!!requested&&secondReady;screen.classList.toggle('live-image-inset',inset);$('.live-direct-side').hidden=!air&&!inset;
  $('.live-secondary').hidden=!(air||inset)||!secondReady;
  if(!air&&!inset)return;
  $('.live-side-copy small').textContent=secondReady?(secondary?.origin==='manual'?'FLUX VIDÉO · SANS SON':'IMAGES EN DIRECT · SANS SON'):secondary?'AUTRE DIRECT · EN ATTENTE':'L’ACTUALITÉ À SUIVRE';
  const item=items[Math.floor(now/15000)%Math.max(1,items.length)];
  $('.live-side-copy strong').textContent=secondary?.title||item?.title||'Le journal après ce direct';
  $('.live-side-copy p').textContent=secondary?.source||item?.source||'TIVI5';
  $('.live-side-next').textContent='À suivre · '+(p.events.find(e=>e.start>now)?.title||'Le journal');
 }
 function renderSchedule(p,now){
  const upcoming=programmeRows(now,demoAt===null?state:{...state,mode:'auto',events:[],autoLive:false,alertBridge:false},demoAt===null?feed:null,demoAt===null?alertSnapshot():null),container=$('.live-schedule'),key=JSON.stringify(upcoming.map(e=>[e.key,e.name,e.status]));if(container.dataset.key!==key){container.dataset.key=key;container.replaceChildren();for(const e of upcoming){const r=document.createElement('div');r.className='live-schedule-row';const t=document.createElement('time'),copy=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small');t.textContent=e.status==='Maintenant'?'En ce moment':parisClock(e.at).slice(0,5);title.textContent=e.name;meta.textContent=e.status+(e.source?' · '+e.source:'');copy.append(title,meta);r.append(t,copy);container.append(r)}}
  $('.live-feed-status').textContent=feed?'Veille : '+(feed.scannedAt?'dernier scan '+parisClock(feed.scannedAt).slice(0,5)+' · ':'')+freshHeadlines(feed,now).length+' titres datés (12 h max) · '+(now-feed.scannedAt>20*60e3?'scan ancien · ':'')+(feed.status||'sources institutionnelles'):'Veille en attente · le journal reste disponible.';
 }
 function tick(){
  if(!active||paused||document.hidden)return;
  const real=Date.now(),now=demoAt===null?real:demoAt.base+(real-demoAt.at);for(const e of state.events){if(e.checked>(seenChecks.get(e.id)||0)){seenChecks.set(e.id,e.checked);ended.delete(e.id);retryAt=0}}let p=chooseProgramme(now,demoAt===null?{...state,suppress:[...state.suppress,...ended]}:{...state,mode:'auto',events:[],autoLive:false,alertBridge:false},feed,demoAt===null?alertSnapshot():null,retained);
  if(localTest&&(real>=localTest.until||canProbe(p)||p.id==='special'))endLocalTest();
  if(localTest){const elapsed=Math.max(0,(real-localTest.at)/1000);if(localTest.kind==='promo')p={id:'promo',name:'À suivre',next:'Le journal',elapsed,duration:30,seq:-177,events:[]};else if(['carrefour','morning','essential'].includes(localTest.kind)){const show=localTest.kind;p={id:show==='carrefour'?'carrefour-intro':'opening',format:'intro',show,name:SHOWS[show].name,next:'Les titres',elapsed,duration:(localTest.until-localTest.at)/1000,seq:-178,events:[]};}}
  let on=canProbe(p)&&!ended.has(p.event.id)&&demoAt===null;
  if(vid&&(!on||vid.id!==p.event.id))destroyVideo();
  if(on){prepareVideo(p.event);if(vid&&probeSince&&real-probeSince>18000){videoFailure('Le signal n’est pas encore disponible ; nouvelle tentative automatique.')} }
  if(p.id==='direct'&&ended.has(p.event.id)){p.id='waiting';p.name='Le journal';p.elapsed=(real/1000)%1800;p.next='Retour à la programmation'}
  let s=sceneFor(p,now,feed,state);
  const air=!!(on&&playing&&vid?.id===p.event.id),reconnecting=!!(on&&vid&&retained&&bufferSince&&real-bufferSince<6000&&!playing),videoVisible=air||reconnecting;
  // Exclusivity: the fallback scene is not in the rendering tree while the video is visible.
  $('.live-scene').hidden=videoVisible;$('.live-orbit').hidden=videoVisible;external.classList.toggle('live-video-on',videoVisible);screen.classList.toggle('live-direct-on',videoVisible);if(videoVisible){screen.dataset.show='';screen.dataset.format=''}$('.live-reconnect').hidden=!reconnecting;
  if(!videoVisible)render(s);const items=riverItems(now,state,feed,edition()?.stories,demoAt===null?alertSnapshot():null);renderDirect(p,now,videoVisible,items);$('.live-test-mark').hidden=air;$('.live-test-mark').textContent=localTest?'TEST LOCAL':'ANTENNE VIRTUELLE';for(const cls of ['sting','promo','carrefour','morning','essential'])$('.live-test-'+cls).disabled=!!(p.event||p.id==='special');
  $('.live-lab-clock').textContent=parisClock(now);$('.live-now').textContent=air?p.event.title:p.event?'Le journal · en attente du flux':p.name;
  $('.live-next').textContent='À suivre : '+p.next;
  $('.live-control-status').textContent=localTest?'Test local · '+localTest.label:previewOnly?'Aperçu graphique':demoAt!==null?'Simulation 6 h':air?(p.break?'Direct exceptionnel · ':'Direct · ')+p.event.source:p.id==='night'?'Hors antenne':p.id==='special'?'Édition spéciale · antenne privée':'Antenne virtuelle';
  $('.live-progress i').style.width=(air||['night','special','direct'].includes(p.id)?0:Math.min(100,p.elapsed/p.duration*100))+'%';
  $('.live-reader-permission').textContent=consent?'Révoquer l’autorisation YouTube':'Autoriser YouTube pour les directs';$('.live-un-permission').textContent=unConsent?'Révoquer UN Web TV':'Autoriser UN Web TV';$('.live-demo').textContent=demoAt===null?'Tester l’antenne à 6 h':'Revenir à l’heure réelle';
  const wait=$('.live-wait');wait.hidden=!p.event||air||demoAt!==null;if(p.event){wait.querySelector('strong').textContent=p.event.title;wait.querySelector('p').textContent=ended.has(p.event.id)?'Flux terminé sur ce lecteur.':!canProbe(p)?'En attente d’une confirmation de la source officielle.':!permitted(p.event)?'Autorisez le lecteur '+(p.event.provider==='un-webtv'?'UN Web TV':'YouTube')+' pour que la bascule puisse avoir lieu.':videoNote||'Le journal reste à l’antenne jusqu’au début du flux.';$('.live-direct-link').href=p.event.url;$('.live-consent').hidden=!canProbe(p)||(permitted(p.event)&&!!vid);$('.live-consent').dataset.provider=p.event.provider||'youtube';$('.live-consent').textContent=permitted(p.event)?'Réessayer le lecteur':'Autoriser le lecteur '+(p.event.provider==='un-webtv'?'UN Web TV':'YouTube');}
  renderSchedule(p,now);if(!previewOnly&&!localTest&&real-lastTelemetry>4000){lastTelemetry=real;try{localStorage.setItem('tivi5-live-monitor-v1',JSON.stringify({at:real,name:air?p.event.title:$('.live-now').textContent,mode:air?'direct':p.event?'waiting':p.id,eventId:p.event?.id||'',eventTitle:p.event?.title||'',consent,reason:p.event&&!air?(!permitted(p.event)?'Autorisation du lecteur requise':videoNote||'Signal en attente'):'',images:secondReady&&second?{id:second.id,title:second.title,source:second.source}:null,rev:state.rev,demo:demoAt!==null||!!localTest,paused:false}))}catch{}}
  const block=p.id+':'+(p.show||'')+':'+(p.segment??'')+':'+(p.seq||0)+':'+(p.event?.id||'')+':'+(p.manual?.title||'');
  const continuous=lastTick>0&&real-lastTick<3500;lastTick=real;host.hidden=false;
  const switchBlock=block!==previousBlock;if(switchBlock&&continuous&&p.show&&!videoVisible&&!reduce()&&p.format!=='intro'){const tr=$('.live-show-transition');tr.querySelector('b').textContent=p.name;tr.classList.remove('play');void tr.offsetWidth;tr.classList.add('play')}else if(!p.show||videoVisible){$('.live-show-transition').classList.remove('play')}const jingle=!reduce()&&allowProgrammeJingle(previousBlock,block,p,continuous)?{id:block+':'+real,startAt:real,duration:4600,name:p.name,from:s.accent,to:'#06235b'}:overlayState?.jingle&&real<overlayState.jingle.startAt+4600&&block===previousBlock?overlayState.jingle:null;
  const manualJingle=demoAt===null&&!reduce()&&state.jingleAt>0&&real>=state.jingleAt&&real-state.jingleAt<4600&&!videoVisible?{id:'milo:'+state.jingleAt,startAt:state.jingleAt,duration:4600,name:p.name,from:s.accent,to:'#06235b'}:null;const testJingle=localTest?.kind==='sting'?{id:'local:'+localTest.at,startAt:localTest.at,duration:4600,name:'tivi5. live',from:'#ff005c',to:'#06235b'}:null;const chosenJingle=videoVisible?null:testJingle||manualJingle||jingle;const cue=musicCue(p,chosenJingle?{...chosenJingle,startAt:chosenJingle.startAt-(real-now)}:null,now,videoVisible||!!vid);music.sync(cue?{...cue,startAt:cue.startAt+(real-now)}:null,real);const next=overlay(s,s.show?null:chosenJingle,state,items,videoVisible);if(JSON.stringify(next)!==JSON.stringify(overlayState)){overlayState=next;send()}previousBlock=block;
 }
 function endLocalTest(){if(!localTest)return;localTest=null;music.stop();audioEnabled=testSoundBefore;music.enable(audioEnabled);updateSound();applySound();$('.live-test-stop').hidden=true;$('.live-test-status').textContent='Test terminé · retour à l’antenne.';}
 function startLocalTest(kind,label,duration){if(vid||!active||chooseProgramme(Date.now(),state,feed,alertSnapshot()).id==='special')return;if(localTest)endLocalTest();testSoundBefore=audioEnabled;localTest={kind,label,at:Date.now(),until:Date.now()+duration};audioEnabled=true;music.enable(true);updateSound();applySound();$('.live-test-stop').hidden=false;$('.live-test-status').textContent='Test local : '+label;if(!previewOnly)try{localStorage.removeItem('tivi5-live-monitor-v1')}catch{};paused=false;$('.live-paused').hidden=true;$('.live-play').textContent='Ⅱ';$('.live-play').setAttribute('aria-label','Mettre en pause');$('.live-return').hidden=true;attach();tick();}
 $('.live-test-sting').onclick=()=>startLocalTest('sting','Transition',4600);$('.live-test-promo').onclick=()=>startLocalTest('promo','À suivre',30000);$('.live-test-carrefour').onclick=()=>startLocalTest('carrefour','Carrefour',89000);$('.live-test-morning').onclick=()=>startLocalTest('morning','De bon matin',18000);$('.live-test-essential').onclick=()=>startLocalTest('essential','Le live essentiel',18000);$('.live-test-stop').onclick=()=>{endLocalTest();tick()};
 function pause(value){paused=value;if(value)try{if(!previewOnly)localStorage.removeItem('tivi5-live-monitor-v1')}catch{};$('.live-paused').hidden=!value;$('.live-play').textContent=value?'▶':'Ⅱ';$('.live-play').setAttribute('aria-label',value?'Reprendre l’antenne':'Mettre en pause');$('.live-return').hidden=!value;if(value){endLocalTest();music.stop();try{yt?.pauseVideo?.();secondPlayer?.pauseVideo?.()}catch{}}else{attach();resumeWarm()}}
 $('.live-play').onclick=()=>pause(!paused);$('.live-return').onclick=()=>pause(false);
 $('.live-consent').onclick=()=>{if($('.live-consent').dataset.provider==='un-webtv'){unConsent=true;try{localStorage.setItem('tivi5-live-un-consent','yes')}catch{}}else{consent=true;try{localStorage.setItem('tivi5-live-youtube-consent','yes')}catch{}}retryAt=0;tick()};
 $('.live-un-permission').onclick=()=>{unConsent=!unConsent;try{if(unConsent)localStorage.setItem('tivi5-live-un-consent','yes');else localStorage.removeItem('tivi5-live-un-consent')}catch{};if(!unConsent&&vid?.provider==='un-webtv')destroyVideo();retryAt=0;tick()};
 $('.live-reader-permission').onclick=()=>{consent=!consent;try{if(consent)localStorage.setItem('tivi5-live-youtube-consent','yes');else localStorage.removeItem('tivi5-live-youtube-consent')}catch{};if(!consent&&vid?.provider!=='un-webtv')destroyVideo();retryAt=0;tick()};
 $('.live-demo').onclick=()=>{destroyVideo();const real=Date.now(),clock=parisClock(real).split(':').map(Number);demoAt=demoAt?null:{at:real,base:real-(clock[0]*3600+clock[1]*60+clock[2]-21600)*1000};pause(false);tick()};
 $('.live-full').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen?.();return}if(player.classList.contains('live-expanded')){player.classList.remove('live-expanded');fitOverlay();return}if(player.requestFullscreen){try{await player.requestFullscreen();return}catch{}}player.classList.add('live-expanded');fitOverlay()};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')player.classList.remove('live-expanded')});document.addEventListener('fullscreenchange',()=>{$('.live-full').setAttribute('aria-label',document.fullscreenElement===player?'Quitter le plein écran':'Plein écran')});
 async function refresh(){if(previewOnly||loading||!active)return;loading=true;const g=generation;try{const data=await loadFeed();if(active&&g===generation){feed=data;tick()}}catch{}finally{loading=false}}
 function resumeWarm(){
  lastTick=0;retryAt=0;retries=0;
  if(vid&&!yt){destroyVideo()}
  else if(yt){try{const code=yt.getPlayerState?.();if(code===1){playing=true;bufferSince=0;probeSince=0}else if(code!==0){if(retained)bufferSince=Date.now();probeSince=Date.now();yt.playVideo?.()}}catch{destroyVideo()}}
  if(secondPlayer){try{secondPlayer.mute?.();secondPlayer.playVideo?.()}catch{}}routePaused=false;tick();
 }
 function sync(){
  const allowed=!page.hidden,on=allowed&&page.classList.contains('active');
  if(!allowed){endLocalTest();music.stop();clearTimeout(warmTimer);warmTimer=null;active=false;generation++;clearInterval(timer);clearInterval(feedTimer);destroyVideo();detach();return}
  if(on===active){
   if(on&&!document.hidden&&!paused){resumeWarm();refresh()}
   return
  }
  active=on;generation++;
  if(on){clearTimeout(warmTimer);warmTimer=null;state=previewOnly?defaultState():readState();if(!paused){attach();resumeWarm()}else tick();refresh();timer=setInterval(tick,1000);feedTimer=setInterval(refresh,60000)}
  else{
   try{if(!previewOnly)localStorage.removeItem('tivi5-live-monitor-v1')}catch{};clearInterval(timer);clearInterval(feedTimer);
   // Leaving the Live tab pauses audio but keeps the player and iframe warm for a short return.
   routePaused=true;endLocalTest();music.stop();try{yt?.pauseVideo?.();secondPlayer?.pauseVideo?.()}catch{};clearTimeout(warmTimer);warmTimer=setTimeout(()=>{if(!active){destroyVideo();detach()}},120000);
   player.classList.remove('live-expanded');if(document.fullscreenElement===player)document.exitFullscreen?.().catch(()=>{})
  }
 }
 function onVisibility(){if(document.hidden){endLocalTest();music.stop();return;}if(active&&!paused){state=previewOnly?defaultState():readState();resumeWarm();refresh()}else sync()}

 if(!previewOnly)subscribeState(s=>{state=s;tick()});window.addEventListener('tivi5-breaking-state',tick);window.addEventListener('tivi5-route-changed',sync);document.addEventListener('visibilitychange',onVisibility);new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:['hidden','class']});sync();
}

