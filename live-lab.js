import {chooseProgramme,readState,subscribeState,loadFeed,parisClock,parisDate,clean,https,MAX_AGE} from './live-engine.mjs?v=157';
const dateLabel=d=>d?d.split('-').reverse().join('/'):'';
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors={info:'#4197fb',sport:'#ffd200',politique:'#ff7900',culture:'#7a58ed',alerte:'#ff005c',special:'#ff005c',economie:'#22af9b'};
function safeImage(s){try{const c=s?.imageCredit;if(!s?.image)return '';return c?.author&&c?.license&&/CC BY|CC0|domaine public|public domain/i.test(c.license)?https(new URL(s.image||'',location.origin).href):''}catch{return ''}}
const excerpt=(s,max=240)=>{s=clean(s,2000);if(s.length<=max)return s;const cut=s.slice(0,max),last=cut.lastIndexOf(' ');return cut.slice(0,last>max/2?last:max)+'…'};
function alertSnapshot(){const a=document.querySelector('.breaking-card:not([hidden])');return a?{title:a.querySelector('strong')?.textContent||'',detail:a.querySelector('.breaking-summary')?.textContent||'',at:a.querySelector('time')?.dateTime||'',source:document.querySelector('.breaking-content a span')?.textContent||'TIVI5'}:null}
function edition(){const e=window.TIVI5_LIVE_EDITION?.();return e?.stories?.length===5?e:null}
function sceneFor(p,now,feed,state){
 const e=edition(),stories=e?.stories||[],label=e?('Édition du '+dateLabel(e.date)):'Édition en attente',day=e?.date===parisDate(now)?label:'Dernière édition · '+label;
 const headlines=(feed?.headlines||[]).filter(x=>x.published<=now+120e3&&x.published>now-48*3600e3);
 let s={...p,key:p.id,kicker:'TIVI5 LIVE',headline:p.name,detail:'',ticker:state.ticker,band:p.name,accent:'#4197fb',source:'',url:'',story:null,rows:[]};
 if(p.id==='night')return {...s,headline:'bonne nuit.',detail:'Rendez-vous à 6 h pour la prochaine ouverture.',ticker:''};
 if(p.id==='opening')return {...s,headline:'tivi5. live',detail:'L’actualité, au rythme des événements.'};
 if(p.id==='special')return {...s,key:'special:'+p.manual.title+':'+p.manual.detail,kicker:p.name.toUpperCase(),headline:p.manual.title,detail:excerpt(p.manual.detail,300),band:p.name.toUpperCase(),source:p.manual.source||'TIVI5 · Studio',accent:'#ff005c'};
 if(p.id==='direct'||p.id==='waiting'){
  const i=Math.floor((p.id==='direct'?Math.floor(now/1000)%1800:p.elapsed||0)/30)%5,story=stories[i];
  return {...s,key:p.id+':'+p.event.id+':'+i,kicker:p.id==='waiting'?'DANS L’ATTENTE DU DIRECT':'DIRECT EN PRÉPARATION',headline:story?.title||p.event.title,detail:story?excerpt(story.fact,220):'Le journal continue jusqu’à la confirmation du flux.',story,band:'LE JOURNAL · EN ATTENTE',source:story?.sources?.[0]?.[0]||p.event.source,accent:colors[story?.cat]||'#4197fb',ticker:state.ticker||'À suivre : '+p.event.title};
 }
 if(p.id==='titles'||p.id==='journal'||p.id==='dossier'||p.id==='headlines'){
  if((p.id==='headlines'||p.id==='titles'&&p.elapsed>=40)&&headlines.length){const i=p.id==='titles'?Math.floor((p.elapsed-40)/8)%headlines.length:Math.floor(p.elapsed/42)%headlines.length,x=headlines[i];return {...s,key:'veille:'+x.url,kicker:'VEILLE INSTITUTIONNELLE · '+new Date(x.published).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}),headline:x.title,detail:'Publication de la source · à consulter pour aller plus loin.',source:x.source,url:x.url,band:'LA VEILLE',accent:'#7faeff'}}
  if(!stories.length)return {...s,headline:'En attente de l’édition',detail:'Le programme reprend dès la publication des informations.',band:'TIVI5 LIVE'};
  const d=p.id==='titles'?headlines.length?8:11:p.id==='dossier'?70:60,i=p.id==='dossier'?p.seq%5:Math.floor(p.elapsed/d)%5,x=stories[i],part=p.id==='titles'?0:Math.floor(p.elapsed%d/(d/2));
  const lead=p.id==='dossier'?(part===0?x.fact:x.why||x.fact):part===0?x.fact:x.why||x.fact;
  return {...s,key:p.id+':'+i+':'+part+':'+x.title,kicker:day+' · '+String(x.cat||'actualité').toUpperCase(),headline:x.title,detail:p.id==='titles'?'':excerpt(lead,270),story:x,source:x.sources?.[0]?.[0]||'TIVI5',url:https(x.sources?.[0]?.[1]),band:p.id==='headlines'?'LE JOURNAL · VEILLE NON DISPONIBLE':p.name.toUpperCase(),accent:colors[x.cat]||'#4197fb',ticker:state.ticker||''};
 }
 if(p.id==='agenda'){
  const list=p.events.filter(x=>x.end>now).slice(0,3);
  return {...s,key:'agenda:'+JSON.stringify(list),headline:list.length?'Les rendez-vous à suivre.':'Pas de direct annoncé.',detail:list.length?'Horaires de Paris · sous réserve de modification.':'Le journal et la veille assurent la continuité de l’antenne.',rows:list.map(x=>[parisClock(x.start).slice(0,5),x.title,x.source]),band:'AGENDA'};
 }
 return {...s,headline:'Retrouvez les titres.',detail:'À chaque heure et demi-heure · les directs dès leur disponibilité.',band:'À SUIVRE'};
}
function overlay(s,jingle){
 return {overlayMode:'info',countdown:{active:false},countdownMasked:false,clock:{visible:!['night','opening'].includes(s.id),logoImage:'/tivi5-logo.svg',liveVisible:false,x:2,y:3.7},
 dataColumn:{visible:false,title:'',x:74,y:17,bg:'#f5f5ef',titleColor:'#ff005c',itemLabelColor:'#06235b',itemValueColor:'#06235b',items:[]},nameBlock:{visible:false,name:'',role:'',bg:'#f5f5ef',roleColor:'#06235b'},alert:{visible:!['night','opening'].includes(s.id),text:s.band,gradientFrom:s.id==='special'?'#ff005c':'#06235b',gradientTo:s.accent,textColor:'#ffffff'},ticker:{visible:!!s.ticker,items:s.ticker?[{line1:s.ticker}]:[],bg:'#f5f5ef',textColor:'#06235b'},urgent:{active:false},liveImages:{active:false},promo:{active:false},jingle};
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
export function mount(page){
 if(!page||page.dataset.mounted)return;page.dataset.mounted='true';
 page.innerHTML=`<div class="live-lab-heading"><div><h1 class="ptitle">live<span>.</span></h1><p>La chaîne des événements.</p></div><span class="live-lab-private"><i></i> test privé</span></div>
 <div class="live-player" aria-label="Antenne virtuelle TIVI5">
 <div class="live-lab-screen"><div class="live-orbit" aria-hidden="true"><i></i><i></i><i></i></div><div class="live-scene"><div class="live-scene-copy"><p class="live-kicker"></p><h2 class="live-headline"></h2><p class="live-detail"></p><div class="live-results"></div><p class="live-source"></p></div><div class="live-visual" hidden><img alt=""><span class="live-credit"></span></div></div>
 <span class="live-test-mark">ANTENNE VIRTUELLE</span><div class="live-overlay-host"></div><div class="live-external" hidden></div><div class="live-paused" hidden>Lecture en pause</div></div>
 <div class="live-controls"><button type="button" class="live-control live-play" aria-label="Mettre en pause">Ⅱ</button><button type="button" class="live-control live-return" hidden>Rejoindre l’antenne</button><span class="live-control-status">En préparation</span><button type="button" class="live-control live-full" aria-label="Plein écran">⛶</button></div><div class="live-progress"><i></i></div></div>
 <div class="live-lab-meta"><div><h2 class="live-now"></h2><p class="live-next"></p></div><time class="live-lab-clock"></time></div>
 <div class="live-wait" hidden><div><small>À L’ANTENNE DÈS DISPONIBILITÉ</small><strong></strong><p></p></div><button class="glass-btn live-consent" type="button">Autoriser le lecteur YouTube</button><a class="live-direct-link" target="_blank" rel="noopener noreferrer">Source ↗</a></div>
 <section class="live-agenda"><div class="live-section-heading"><h2>à suivre.</h2><a href="/studio/">Régie Studio ↗</a></div><div class="live-schedule"></div><p class="live-feed-status"></p></section>
 <div class="live-bottom"><button type="button" class="glass-btn live-demo">Tester l’antenne à 6 h</button><a class="live-image-source" hidden target="_blank" rel="noopener noreferrer">Source ↗</a><a class="live-photo-source" hidden target="_blank" rel="noopener noreferrer">Crédit photo ↗</a></div><p class="live-lab-note">Antenne de test · journal graphique, sans narration · directs externes selon disponibilité et autorisation.</p>`;
 const $=s=>page.querySelector(s),host=$('.live-overlay-host'),screen=$('.live-lab-screen'),player=$('.live-player'),external=$('.live-external');
 let state=readState(),feed=null,active=false,paused=false,demoAt=null,sceneKey='',previousBlock='',frame=null,ready=false,overlayState=null,timer=null,feedTimer=null,loading=false,generation=0;
 let lastTelemetry=0;let consent=false,vid=null,yt=null,playing=false,probeSince=0,retryAt=0,ended=new Set(),videoEpoch=0,videoNote='',retained=null;
 function send(){if(ready&&frame&&overlayState)frame.contentWindow?.postMessage({type:'tivi5-live-state',state:overlayState},location.origin)}
 function attach(){if(frame)return;frame=document.createElement('iframe');frame.title='Habillage original TIVI5 V5.16';frame.src='/live-habillage.html?v=2';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;host.append(frame)}
 function detach(){frame?.remove();frame=null;ready=false;previousBlock=''}
 window.addEventListener('message',e=>{if(frame&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='tivi5-live-ready'){ready=true;send()}});
 function render(s){
  const key=JSON.stringify([s.key,s.kicker,s.headline,s.detail,s.story?.image,s.rows,s.source]);if(key===sceneKey)return;sceneKey=key;
  $('.live-kicker').textContent=s.kicker;$('.live-headline').textContent=s.headline;$('.live-detail').textContent=s.detail;$('.live-source').textContent=s.source?'Source : '+s.source:'';
  const rs=$('.live-results');rs.replaceChildren(...s.rows.map(([time,title,source])=>{const row=document.createElement('div'),b=document.createElement('b'),n=document.createElement('span');b.textContent=time;n.textContent=title+' · '+source;row.append(b,n);return row}));
  const image=safeImage(s.story),visual=$('.live-visual'),img=visual.querySelector('img'),credit=s.story?.imageCredit,link=$('.live-image-source');
  const photoLink=$('.live-photo-source');photoLink.hidden=true;visual.hidden=!image;link.hidden=!s.url;link.textContent='Source ↗';if(s.url)link.href=s.url;
  if(image){if(img.getAttribute('src')!==image)img.src=image;img.alt=credit.caption||'';img.onerror=()=>{visual.hidden=true;screen.classList.remove('has-visual')};visual.querySelector('span').textContent=credit.author+' · '+credit.license;if(https(credit.url)){photoLink.href=credit.url;photoLink.hidden=false;photoLink.textContent=credit.author+' · '+credit.license+' ↗'}}
  else{img.onerror=null;img.removeAttribute('src')}
  screen.dataset.scene=s.id;screen.style.setProperty('--live-accent',s.accent);screen.classList.toggle('has-visual',!!image);screen.classList.toggle('has-results',!!s.rows.length);
  if(!reduce())$('.live-scene').animate?.([{opacity:0,transform:'translateY(12px) scale(.99)',filter:'blur(5px)'},{opacity:1,transform:'none',filter:'blur(0px)'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
 }
 function destroyVideo(){videoEpoch++;try{yt?.destroy()}catch{}yt=null;vid=null;playing=false;probeSince=0;external.replaceChildren();external.hidden=true;external.classList.remove('live-video-on');screen.classList.remove('live-direct-on');retained=null}
 function videoFailure(message,finish=false){const id=vid?.id;videoNote=message;if(finish&&id)ended.add(id);destroyVideo();retryAt=Date.now()+30000}
 async function prepareVideo(e){
  if(vid||!consent||ended.has(e.id)||Date.now()<retryAt)return;vid=e;probeSince=Date.now();const token=++videoEpoch;videoNote='Connexion au lecteur…';
  // Keep the journal visible until the official embed actually plays. No covered controls once on air.
  external.hidden=false;external.classList.remove('live-video-on');const slot=document.createElement('div');external.append(slot);
  try{const Y=await youtubeAPI();if(token!==videoEpoch||!active||paused)return;
   yt=new Y.Player(slot,{videoId:e.video,playerVars:{autoplay:1,mute:1,playsinline:1,controls:1,origin:location.origin,rel:0},host:'https://www.youtube-nocookie.com',events:{
    onReady:ev=>{if(token!==videoEpoch)return;try{ev.target.mute();ev.target.playVideo()}catch{}},
    onStateChange:ev=>{if(token!==videoEpoch)return;if(ev.data===1){playing=true;retained=e.id;probeSince=0;videoNote='';external.classList.add('live-video-on');screen.classList.add('live-direct-on');tick()}else if(ev.data===0){videoFailure('Le flux s’est terminé.',true);tick()}else if(ev.data===3||ev.data===-1||ev.data===5){playing=false;external.classList.remove('live-video-on');screen.classList.remove('live-direct-on');if(!probeSince)probeSince=Date.now();videoNote='Chargement du flux…';tick()}else if(ev.data===2&&retained){probeSince=0;videoNote='Lecteur externe en pause.'}},
    onAutoplayBlocked:()=>{if(token===videoEpoch){videoFailure('Lecture automatique bloquée. Ouvrez la source ou réessayez.');tick()}},
    onError:()=>{if(token===videoEpoch){videoFailure('Flux indisponible ou intégration refusée.');tick()}}
   }});
  }catch{if(token===videoEpoch){videoFailure('Lecteur externe indisponible.');tick()}}
 }
 function renderSchedule(p,now){
  const upcoming=p.events.filter(e=>e.end>now).slice(0,6),container=$('.live-schedule'),key=JSON.stringify(upcoming.map(e=>[e.id,e.start,e.title,e.status,e.source]));if(container.dataset.key!==key){container.dataset.key=key;container.replaceChildren();if(!upcoming.length){const n=document.createElement('p');n.className='live-empty';n.textContent='Aucun direct confirmé ou programmé pour le moment.';container.append(n)}for(const e of upcoming){const r=document.createElement('a');r.target='_blank';r.rel='noopener noreferrer';r.href=e.url;const t=document.createElement('time'),copy=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small');t.textContent=(parisDate(e.start)===parisDate(now)?'':dateLabel(parisDate(e.start))+' · ')+parisClock(e.start).slice(0,5);title.textContent=e.title;meta.textContent=e.source+' · '+(e.status==='confirmed'?'signal annoncé actif':'programmé');copy.append(title,meta);r.append(t,copy);container.append(r)}}
  $('.live-feed-status').textContent=feed?'Veille : '+(feed.status||'sources institutionnelles'):'Veille en attente · le journal reste disponible.';
 }
 function tick(){
  if(!active||paused||document.hidden)return;
  const real=Date.now(),now=demoAt===null?real:demoAt.base+(real-demoAt.at),p=chooseProgramme(now,demoAt===null?{...state,suppress:[...state.suppress,...ended]}:{...state,mode:'auto',events:[],autoLive:false,alertBridge:false},feed,demoAt===null?alertSnapshot():null,retained);
  let on=p.id==='direct'&&!ended.has(p.event.id)&&demoAt===null;
  if(vid&&(!on||vid.id!==p.event.id))destroyVideo();
  if(on){prepareVideo(p.event);if(vid&&probeSince&&real-probeSince>18000){videoFailure('Le signal n’est pas encore disponible ; nouvelle tentative dans 30 s.')} }
  if(p.id==='direct'&&ended.has(p.event.id)){p.id='waiting';p.name='Le journal';p.elapsed=(real/1000)%1800;p.next='Retour à la programmation'}
  let s=sceneFor(p,now,feed,state);
  render(s);const air=on&&playing&&vid?.id===p.event.id;$('.live-test-mark').hidden=air;
  $('.live-lab-clock').textContent=parisClock(now);$('.live-now').textContent=air?p.event.title:p.id==='direct'?'Le journal · en attente du flux':p.name;
  $('.live-next').textContent='À suivre : '+p.next;
  $('.live-control-status').textContent=demoAt!==null?'Simulation 6 h':air?'Direct · '+p.event.source:p.id==='night'?'Hors antenne':p.id==='special'?'Édition spéciale · test':'Antenne virtuelle';
  $('.live-progress i').style.width=(air||['night','special','direct'].includes(p.id)?0:Math.min(100,p.elapsed/p.duration*100))+'%';
  $('.live-demo').textContent=demoAt===null?'Tester l’antenne à 6 h':'Revenir à l’heure réelle';
  const wait=$('.live-wait');wait.hidden=!p.event||air||demoAt!==null;if(p.event){wait.querySelector('strong').textContent=p.event.title;wait.querySelector('p').textContent=ended.has(p.event.id)?'Flux terminé sur ce lecteur.':p.id==='waiting'?'En attente de confirmation éditoriale.':videoNote||'Le journal reste à l’antenne jusqu’au début du flux.';$('.live-direct-link').href=p.event.url;$('.live-consent').hidden=p.id==='waiting'||(consent&&!!vid);$('.live-consent').textContent=consent?'Réessayer le lecteur':'Autoriser le lecteur YouTube';}
  renderSchedule(p,now);if(real-lastTelemetry>4000){lastTelemetry=real;try{localStorage.setItem('tivi5-live-monitor-v1',JSON.stringify({at:real,name:air?p.event.title:$('.live-now').textContent,mode:air?'direct':p.id,demo:demoAt!==null,paused:false}))}catch{}}
  const block=p.id+':'+(p.seq||0)+':'+(p.event?.id||'')+':'+(p.manual?.title||'');
  if(air){host.hidden=true;return}host.hidden=false;
  const switchBlock=block!==previousBlock,jingle=!reduce()&&switchBlock&&p.id!=='night'&&p.id!=='direct'&&p.id!=='waiting'?{id:block+':'+real,startAt:real,duration:4600,name:p.name,from:s.accent,to:'#06235b'}:overlayState?.jingle&&real<overlayState.jingle.startAt+4600&&block===previousBlock?overlayState.jingle:null;
  const next=overlay(s,jingle);if(JSON.stringify(next)!==JSON.stringify(overlayState)){overlayState=next;send()}previousBlock=block;
 }
 function pause(value){paused=value;if(value)try{localStorage.removeItem('tivi5-live-monitor-v1')}catch{};$('.live-paused').hidden=!value;$('.live-play').textContent=value?'▶':'Ⅱ';$('.live-play').setAttribute('aria-label',value?'Reprendre l’antenne':'Mettre en pause');$('.live-return').hidden=!value;if(value){destroyVideo();detach()}else{attach();tick()}}
 $('.live-play').onclick=()=>pause(!paused);$('.live-return').onclick=()=>pause(false);
 $('.live-consent').onclick=()=>{consent=true;retryAt=0;tick()};
 $('.live-demo').onclick=()=>{destroyVideo();const real=Date.now(),clock=parisClock(real).split(':').map(Number);demoAt=demoAt?null:{at:real,base:real-(clock[0]*3600+clock[1]*60+clock[2]-21600)*1000};pause(false);tick()};
 $('.live-full').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen?.();return}if(player.requestFullscreen){try{await player.requestFullscreen();return}catch{}}player.classList.toggle('live-expanded')};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')player.classList.remove('live-expanded')});
 async function refresh(){if(loading||!active)return;loading=true;const g=generation;try{const data=await loadFeed();if(active&&g===generation){feed=data;tick()}}catch{}finally{loading=false}}
 function sync(){const on=!page.hidden&&page.classList.contains('active')&&!document.hidden;if(on===active)return;active=on;generation++;if(on){state=readState();if(!paused)attach();tick();refresh();timer=setInterval(tick,1000);feedTimer=setInterval(refresh,60000)}else{try{localStorage.removeItem('tivi5-live-monitor-v1')}catch{};clearInterval(timer);clearInterval(feedTimer);destroyVideo();detach();player.classList.remove('live-expanded');if(document.fullscreenElement===player)document.exitFullscreen?.().catch(()=>{})}}
 subscribeState(s=>{state=s;tick()});window.addEventListener('tivi5-breaking-state',tick);window.addEventListener('tivi5-route-changed',sync);document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:['hidden','class']});sync();
}
