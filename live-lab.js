// TIVI5 Live V0.2 — virtual linear channel, no server or ongoing AI calls.
const fmt=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const dayfmt=new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'});
const blocks=[['opening','Ouverture',5],['titles','Les titres',30],['journal','Le journal des 5 essentiels',300],['politics','Présidentielle',120],['polls','Les sondages',60],['weather','La météo',60],['promo','À suivre',15]];
const total=blocks.reduce((n,b)=>n+b[2],0);
const names={'marine-le-pen':'Marine Le Pen','jean-luc-melenchon':'Jean-Luc Mélenchon','david-lisnard':'David Lisnard','raphael-glucksmann':'Raphaël Glucksmann','edouard-philippe':'Édouard Philippe','gabriel-attal':'Gabriel Attal','eric-zemmour':'Éric Zemmour','bruno-retailleau':'Bruno Retailleau','dominique-de-villepin':'Dominique de Villepin','fabien-roussel':'Fabien Roussel','marine-tondelier':'Marine Tondelier','nathalie-arthaud':'Nathalie Arthaud','nicolas-dupont-aignan':'Nicolas Dupont-Aignan','teddy-riner':'Teddy Riner'};
export function position(seconds){
 if(seconds<21600||seconds>=86400)return {id:'night',name:'Bonne nuit',next:'Ouverture de l’antenne à 6 h',elapsed:0,duration:1};
 let cursor=(seconds-21600)%total;
 for(let i=0;i<blocks.length;i++){const [id,name,duration]=blocks[i];if(cursor<duration)return {id,name,duration,elapsed:cursor,index:i,next:blocks[(i+1)%blocks.length][1],start:seconds-cursor};cursor-=duration;}
}
function localSeconds(date){const p=Object.fromEntries(fmt.formatToParts(date).map(x=>[x.type,x.value]));return Number(p.hour)*3600+Number(p.minute)*60+Number(p.second)}
function safeImage(story){const c=story?.imageCredit;if(!c?.author||!c?.license||!(/CC BY|CC0|domaine public|public domain/i.test(c.license)))return '';try{const u=new URL(story.image,location.origin);return u.protocol==='https:'||u.origin===location.origin?u.href:''}catch{return ''}}
const dateLabel=d=>d?d.split('-').reverse().join('/'):'';
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function overlayState(scene,jingle){
 const colors=scene.colors||['#ff005c','#002db5'];
 return {overlayMode:'info',countdown:{active:false},countdownMasked:false,
 clock:{visible:scene.id!=='night',logoImage:'/tivi5-logo.svg',liveVisible:false,x:2,y:3.7},
 dataColumn:{visible:false,title:'',x:74,y:17,bg:'#f5f5ef',titleColor:'#ff005c',itemLabelColor:'#06235b',itemValueColor:'#06235b',items:[]},
 nameBlock:{visible:false,name:'',role:'',bg:'#f5f5ef',roleColor:'#06235b'},
 alert:{visible:!['night','opening'].includes(scene.id),text:scene.band||scene.name,gradientFrom:colors[0],gradientTo:colors[1],textColor:'#ffffff'},
 ticker:{visible:!!scene.ticker,items:scene.ticker?[{line1:scene.ticker}]:[],bg:'#f5f5ef',textColor:'#06235b'},
 urgent:{active:false},liveImages:{active:false},promo:scene.id==='promo'?{active:true,introText:'à suivre',time:'dans quelques instants',program:'Les titres de l’actualité',image:null}:{active:false},
 jingle};
}
export function mount(page){
 if(!page||page.dataset.mounted)return;
 page.dataset.mounted='true';
 page.innerHTML=`<div class="live-lab-heading"><h1 class="ptitle">live.</h1><span class="live-lab-private">Laboratoire privé</span></div>
 <div class="live-player" aria-label="Antenne virtuelle TIVI5">
 <div class="live-lab-screen"><div class="live-scene"><div class="live-scene-copy"><p class="live-kicker"></p><h2 class="live-headline"></h2><p class="live-detail"></p><div class="live-results"></div></div><div class="live-visual" hidden><img alt=""><span class="live-credit"></span></div></div>
 <span class="live-test-mark">ANTENNE VIRTUELLE</span><div class="live-overlay-host"></div><div class="live-paused" hidden>Lecture en pause</div></div>
 <div class="live-controls"><button type="button" class="live-control live-play" aria-label="Mettre en pause">Ⅱ</button><button type="button" class="live-control live-return" hidden>Rejoindre l’antenne</button><span class="live-control-status">En préparation</span><button type="button" class="live-control live-full" aria-label="Plein écran">⛶</button></div>
 <div class="live-progress"><i></i></div></div>
 <div class="live-lab-meta"><div><h2 class="live-now"></h2><p class="live-next"></p></div><time class="live-lab-clock" aria-label="Heure de Paris"></time></div>
 <button type="button" class="glass-btn live-demo">Tester l’antenne</button><p class="live-lab-note">Diffusion virtuelle synchronisée de 6 h à minuit · sans narration ni flux vidéo pour cette version.</p>
 <a class="live-image-source" hidden target="_blank" rel="noopener noreferrer">Crédit et licence de la photo</a>`;
 const $=s=>page.querySelector(s),host=$('.live-overlay-host'),screen=$('.live-lab-screen'),player=$('.live-player');
 let frame=null,ready=false,active=false,demoAt=null,paused=false,sceneKey='',previousBlock='',state=null,polls=null,timer=null,pollRequested=false;
 const actualDate=()=>dayfmt.format(new Date());
 function edition(){const e=window.TIVI5_LIVE_EDITION?.();return e?.stories?.length===5?e:null}
 function makeScene(p){
  const e=edition(),stories=e?.stories||[],label=e?('Édition du '+dateLabel(e.date)):'Édition indisponible',stale=e&&e.date!==actualDate()?'Dernière édition publiée · ':'';
  let scene={...p,kicker:'TIVI5 LIVE',headline:p.name,detail:'',ticker:'',band:p.name,results:[],key:p.id};
  if(p.id==='night')return {...scene,kicker:'TIVI5 LIVE',headline:'bonne nuit.',detail:'Rendez-vous à 6 h pour votre prochaine édition.'};
  if(p.id==='opening')return {...scene,headline:'tivi5. live',detail:'Votre rendez-vous avec l’actualité.'};
  if(p.id==='titles'||p.id==='journal'){
   const i=Math.min(4,Math.floor(p.elapsed/(p.id==='titles'?6:60))),s=stories[i];
   if(!s)return {...scene,kicker:label,headline:'L’édition n’est pas encore disponible',detail:'Les titres apparaîtront dès la publication.'};
   const part=p.id==='journal'?Math.floor((p.elapsed%60)/20):0;
   return {...scene,key:p.id+'-'+i+'-'+part,kicker:stale+label+' · '+(i+1)+'/5',headline:part===0?s.title:part===1?'Les faits.':'Pourquoi c’est important.',detail:p.id==='titles'||part===0?'':part===2?(s.why||s.fact):s.fact,band:p.id==='titles'?'LES TITRES':'LES 5 ESSENTIELS',ticker:s.sources?.[0]?.[0]||label,story:s};
  }
  if(p.id==='politics'){
   const storiesPol=stories.filter(s=>s.cat==='politique'),i=Math.floor(p.elapsed/40),story=storiesPol[i%Math.max(1,storiesPol.length)];
   return story&&i>0?{...scene,key:'politics-'+i,kicker:stale+label,headline:story.title,detail:story.fact,story,ticker:story.sources?.[0]?.[0]||label,band:'POLITIQUE'}:{...scene,kicker:'PRÉSIDENTIELLE 2027',headline:'Le rendez-vous électoral.',detail:'Retrouvez les candidats, la campagne et les vérifications dans l’espace présidentielle.',band:'PRÉSIDENTIELLE 2027'};
  }
  if(p.id==='polls'){
   const rows=Object.entries(polls?.rows||{}).filter(([id,v])=>names[id]&&Array.isArray(v)&&v.length&&v.every(Number.isFinite)).map(([id,v])=>[names[id],v.reduce((a,b)=>a+b,0)/v.length]).sort((a,b)=>b[1]-a[1]).slice(0,3);
   return {...scene,kicker:'PRÉSIDENTIELLE 2027',headline:rows.length?'Intentions de vote':'Sondage indisponible',detail:rows.length?'Moyennes TIVI5 des hypothèses testées · vague '+polls.wave:'Aucune donnée à afficher.',results:rows,band:'LES SONDAGES',ticker:rows.length?'Toluna Harris Interactive · terrain '+polls.field:''};
  }
  if(p.id==='weather'){
   const w=window.TIVI5_WEATHER?.snapshot?.();
   return {...scene,kicker:'MÉTÉO LOCALE',headline:w?String(w.temp)+'° · '+w.city:'Météo indisponible',detail:w?w.condition+' · min. '+w.min+'° / max. '+w.max+'°':'Choisissez une ville dans la météo du site.',band:'LA MÉTÉO',ticker:w?'Open-Meteo · données indicatives':''};
  }
  return {...scene,kicker:'À SUIVRE',headline:'Les 5 essentiels.',detail:'Retrouvez toute votre actualité, chaque matin à 6 h.',band:'TIVI5 LIVE'};
 }
 function render(s){
  const key=JSON.stringify([s.key,s.kicker,s.headline,s.detail,s.results,s.ticker,s.story?.image,s.story?.imageCredit]);
  if(key===sceneKey)return;sceneKey=key;
  $('.live-kicker').textContent=s.kicker;$('.live-headline').textContent=s.headline;$('.live-detail').textContent=s.detail;
  const rs=$('.live-results');rs.replaceChildren(...s.results.map(([name,value])=>{const row=document.createElement('div'),n=document.createElement('span'),v=document.createElement('b');n.textContent=name;v.textContent=value.toLocaleString('fr-FR',{maximumFractionDigits:1})+' %';row.append(n,v);return row}));
  const image=safeImage(s.story),visual=$('.live-visual'),img=visual.querySelector('img'),credit=s.story?.imageCredit,link=$('.live-image-source');
  visual.hidden=!image;link.hidden=true;
  if(image){if(img.getAttribute('src')!==image)img.src=image;img.alt=credit.caption||'';img.onerror=()=>{visual.hidden=true;screen.classList.remove('has-visual');};visual.querySelector('span').textContent=credit.author+' · '+credit.license;try{const u=new URL(credit.url);if(u.protocol==='https:'){link.href=u.href;link.hidden=false;link.textContent=credit.author+' · '+credit.license}}catch{}}
  else{img.onerror=null;img.removeAttribute('src');}
  screen.dataset.scene=s.id;screen.classList.toggle('has-visual',!!image);screen.classList.toggle('has-results',!!s.results.length);
  if(!reduce())$('.live-scene').animate?.([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:420,easing:'ease-out'});
 }
 function send(){if(ready&&frame&&state)frame.contentWindow?.postMessage({type:'tivi5-live-state',state},location.origin)}
 function attach(){if(frame)return;frame=document.createElement('iframe');frame.title='Habillage original TIVI5 V5.16';frame.src='/live-habillage.html?v=2';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;host.append(frame)}
 function detach(){frame?.remove();frame=null;ready=false;previousBlock='';}
 window.addEventListener('message',e=>{if(frame&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='tivi5-live-ready'){ready=true;send()}});
 function tick(){
  if(!active||paused||document.hidden)return;
  const now=new Date(),real=localSeconds(now),seconds=demoAt===null?real:21600+Math.floor((Date.now()-demoAt)/1000)%total,p=position(seconds),s=makeScene(p);
  render(s);$('.live-lab-clock').textContent=fmt.format(now);$('.live-now').textContent=p.name;$('.live-next').textContent='À suivre : '+p.next;
  $('.live-control-status').textContent=demoAt!==null?'Simulation 6 h':p.id==='night'?'Hors antenne':'Antenne virtuelle';
  $('.live-progress i').style.width=(p.id==='night'?0:p.elapsed/p.duration*100)+'%';
  $('.live-demo').textContent=demoAt===null?'Tester l’antenne':'Revenir à l’heure réelle';
  const block=p.id+':'+p.start;
  const jingle=!reduce()&&p.id!=='night'&&p.elapsed<4.6?{id:block,startAt:Date.now()-p.elapsed*1000,duration:4600,name:p.name,from:'#ff005c',to:'#002db5'}:null;
  const next=overlayState(s,jingle);
  // Keep the jingle timestamp fixed across ticks, and only send when the state changes.
  if(jingle&&state?.jingle?.id===jingle.id)next.jingle=state.jingle;
  if(JSON.stringify(next)!==JSON.stringify(state)||block!==previousBlock){state=next;previousBlock=block;send()}
 }
 function pause(value){paused=value;$('.live-paused').hidden=!value;$('.live-play').textContent=value?'▶':'Ⅱ';$('.live-play').setAttribute('aria-label',value?'Reprendre l’antenne':'Mettre en pause');$('.live-return').hidden=!value;if(value)detach();else{attach();tick()}}
 $('.live-play').onclick=()=>pause(!paused);$('.live-return').onclick=()=>pause(false);
 $('.live-demo').onclick=()=>{demoAt=demoAt===null?Date.now():null;pause(false);tick()};
 $('.live-full').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen?.();return}if(player.requestFullscreen){try{await player.requestFullscreen();return}catch{}}player.classList.toggle('live-expanded')};
 document.addEventListener('keydown',e=>{if(e.key==='Escape')player.classList.remove('live-expanded')});
 function sync(){const on=!page.hidden&&page.classList.contains('active')&&!document.hidden;if(on===active)return;active=on;if(on){if(!pollRequested){pollRequested=true;fetch('/poll-data-2026-12-07.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(d=>{polls=d;tick()}).catch(()=>{pollRequested=false})}if(!paused)attach();tick();timer=setInterval(tick,250)}else{clearInterval(timer);detach();player.classList.remove('live-expanded');if(document.fullscreenElement===player)document.exitFullscreen?.().catch(()=>{})}}
 window.addEventListener('tivi5-route-changed',sync);document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:['hidden','class']});sync();
}
