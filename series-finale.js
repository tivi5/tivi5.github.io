(()=>{'use strict';const el=id=>document.getElementById(id),d=el('seriesFinale'),n=el('finaleNumber');if(!d)return;let last=null,previewState=null;
const milestones={1:'Premier jour de série. Bravo ! 🔥',7:'Une semaine complète ! 🔥',30:'30 jours ensemble. Incroyable ! 🔥',50:'50 jours à vos côtés. Bravo ! 🔥',100:'100 jours de série. Exceptionnel ! 🔥',200:'200 jours de fidélité. Merci ! 🔥',365:'Une année avec Les 5 essentiels ! 🔥'};
function updateMilestone(state,count,value){
 if(previewState)return;
 const valid=!!state?.signedIn&&!!state.verified&&!!state.eligible&&count===5&&Number.isInteger(value)&&Object.hasOwn(milestones,value);
 const target=valid?'milestone-'+value:null;
 const already=target&&d.classList.contains(target);
 if(already)return; // Firebase refresh should not restart or interrupt a running celebration.
 d.classList.remove('milestone-celebrate','milestone-1','milestone-7','milestone-30','milestone-50','milestone-100','milestone-200','milestone-365');
 if(!valid)return;
 d.classList.add(target);
 const key='tivi5-milestone-celebrated-'+state.day+'-'+value;
 let played=false;
 try{played=sessionStorage.getItem(key)==='yes'}catch(e){}
 if(!played){
  d.classList.add('milestone-celebrate');
  try{sessionStorage.setItem(key,'yes')}catch(e){}
  window.TIVI5_HAPTIC?.('series');
 }
}
// Permanent thaw effect. Only confirmed resumption after a protected yesterday may play.
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let thawRun=null,thawTimers=[],thawPlayed=new Set();
const flame=d.querySelector('.finale-flame'),ns='http://www.w3.org/2000/svg';
if(flame){
 const crack=document.createElementNS(ns,'path');crack.setAttribute('d','M34 10L28 29L39 39L25 53L32 69M28 29L16 38M39 39L50 34M25 53L13 57');crack.setAttribute('class','finale-thaw-crack');crack.setAttribute('fill','none');crack.setAttribute('stroke','#effcff');crack.setAttribute('stroke-width','1.6');crack.setAttribute('stroke-linecap','round');flame.append(crack);
 const shards=document.createElementNS(ns,'g');shards.setAttribute('class','finale-thaw-shards');
 for(let i=0;i<14;i++){const a=i*Math.PI*2/14,rad=12+i%4*3,x=32+Math.cos(a)*rad,y=44+Math.sin(a)*rad,p=document.createElementNS(ns,'path');p.setAttribute('d',`M${x} ${y-2}l2 2-2 3-2-3Z`);p.style.setProperty('--ice-x',Math.cos(a)*(26+i%4*7)+'px');p.style.setProperty('--ice-y',Math.sin(a)*(26+i%4*7)+'px');p.style.setProperty('--ice-delay',(i%4*.035)+'s');shards.append(p);}flame.append(shards);
}
function played(key){if(thawPlayed.has(key))return true;try{return localStorage.getItem(key)==='yes'}catch{return false}}
function remember(key){thawPlayed.add(key);try{localStorage.setItem(key,'yes')}catch{}}
function plainNumber(v){n.classList.remove('rolling-digits');delete n.dataset.digits;n.textContent=String(v);last=v;}
function cancelThaw(){for(const t of thawTimers)clearTimeout(t);thawTimers=[];thawRun=null;d.classList.remove('thawing','thaw-unlocked','thaw-wait');}
function maybeThaw(s,value,count){
 const t=s?.thaw;
 if(thawRun){if(t?.key===thawRun.key&&value===t.to)return true;cancelThaw();}
 if(!s?.eligible||count!==5||(!previewState&&(window.TIVI5_HUB_PREFS?.isPreview?.()||window.TIVI5_NEW_YEAR?.testing?.()||window.TIVI5_NEW_YEAR_READER?.isReplaying?.()))){d.classList.remove('thaw-wait');return false;}
 if(s.thawPending!==null&&Number.isInteger(s.thawPending)&&!s.error&&!reduced()){d.classList.add('thaw-wait');plainNumber(s.thawPending);el('finaleMessage').textContent='Série protégée · synchronisation de la reprise…';return true;}
 d.classList.remove('thaw-wait');
 if(!t||s.confirmedCount!==5||s.error||typeof t.key!=='string'||t.to!==value||t.from!==value-1||(!previewState&&played(t.key))||(previewState&&previewDone))return false;
 if(previewState)previewDone=true;else remember(t.key);
 if(reduced())return false;
 thawRun=t;d.classList.remove('milestone-celebrate');d.classList.add('thawing');plainNumber(t.from);
 el('finaleTitle').textContent=t.from===1?'jour de série.':'jours de série.';
 el('finaleMessage').textContent=t.kind==='personal'?'Un gel a protégé votre série.':'TIVI5 a protégé votre série.';
 thawTimers.push(setTimeout(()=>{if(!d.open||thawRun!==t)return;d.classList.add('thaw-unlocked');plainNumber(t.to);el('finaleTitle').textContent=t.to===1?'jour de série.':'jours de série.';el('finaleMessage').textContent='Votre série reprend !';if(!previewState)window.TIVI5_HAPTIC?.('series');},1900));
 thawTimers.push(setTimeout(()=>{if(!d.open||thawRun!==t)return;cancelThaw();draw();},3900));return true;
}
// Restart after an actual break (not the first ever edition). Preview never writes storage.
let restartRun=null,restartTimers=[],previewDone=false;
function cancelRestart(){for(const t of restartTimers)clearTimeout(t);restartTimers=[];restartRun=null;d.classList.remove('restart-running','restart-zero','restart-lit','restart-wait');}
function maybeRestart(s,value,count){
 const t=s?.restart;
 if(restartRun){if(t?.key===restartRun.key&&value===1)return true;cancelRestart();}
 if(!s?.eligible||count!==5||(!previewState&&(window.TIVI5_HUB_PREFS?.isPreview?.()||window.TIVI5_NEW_YEAR_READER?.isReplaying?.()))){d.classList.remove('restart-wait');return false;}
 if(Number.isInteger(s.restartPending)&&!s.error&&!reduced()){d.classList.add('restart-wait');plainNumber(s.restartPending);el('finaleTitle').textContent=s.restartPending===1?'jour de série.':'jours de série.';el('finaleMessage').textContent='Synchronisation de votre nouvelle série…';return true;}
 d.classList.remove('restart-wait');
 if(!t||s.confirmedCount!==5||s.error||typeof t.key!=='string'||value!==1||t.to!==1||!Number.isInteger(t.from)||t.from<1||(!previewState&&played(t.key))||(previewState&&previewDone))return false;
 if(previewState)previewDone=true;else remember(t.key);
 if(reduced())return false;
 restartRun=t;d.classList.remove('milestone-celebrate','milestone-1');d.classList.add('restart-running');plainNumber(t.from);
 el('finaleTitle').textContent=t.from===1?'jour de série.':'jours de série.';
 el('finaleMessage').textContent='Une série s’achève…';
 restartTimers.push(setTimeout(()=>{if(!d.open||restartRun!==t)return;d.classList.add('restart-zero');plainNumber(0);el('finaleTitle').textContent='jour de série.';el('finaleMessage').textContent='… une autre commence.';},1000));
 restartTimers.push(setTimeout(()=>{if(!d.open||restartRun!==t)return;d.classList.add('restart-lit');plainNumber(1);el('finaleTitle').textContent='jour de série.';el('finaleMessage').textContent='Un nouveau départ !';if(!previewState)window.TIVI5_HAPTIC?.('series');},1850));
 restartTimers.push(setTimeout(()=>{if(!d.open||restartRun!==t)return;cancelRestart();draw();},3600));return true;
}
const previewAllowed=()=>window.TIVI5_LAUNCH?.account?.owner===true&&window.TIVI5_LAUNCH?.account?.verified===true&&window.TIVI5_HUB_PREFS?.isPreview?.()===true;
function openPreview(kind){
 if(!previewAllowed()||d.open||!['thaw','restart'].includes(kind))return;
 cancelThaw();cancelRestart();previewDone=false;
 const from=8,day='preview';
 previewState={signedIn:true,verified:true,ready:true,eligible:true,count:5,confirmedCount:5,streak:kind==='thaw'?9:1,day,editionDate:day,pending:0,error:'',thaw:kind==='thaw'?{key:'preview-thaw',from,to:9,kind:'personal'}:null,restart:kind==='restart'?{key:'preview-restart',from,to:1}:null};
 d.dataset.seriesPreview='true';last=null;plainNumber(from);d.classList.remove('milestone-celebrate','milestone-1','milestone-7','milestone-30','milestone-50','milestone-100','milestone-200','milestone-365');d.showModal();document.body.style.overflow='hidden';draw();
}
let previewPanel=null;
function updatePreviewUI(){
 const allowed=previewAllowed(),anchor=document.querySelector('#profileDashboard .site-mode-panel');
 if(previewState&&!allowed&&d.open)d.close();
 if(!anchor)return;
 if(!previewPanel){previewPanel=document.createElement('div');previewPanel.className='series-test-panel';const heading=document.createElement('strong');heading.textContent='Animations de série';previewPanel.append(heading);for(const [kind,label] of [['thaw','Avec un gel · dégel'],['restart','Sans gel · nouveau départ']]){const btn=document.createElement('button');btn.type='button';btn.className='glass-btn';btn.textContent=label;btn.onclick=()=>openPreview(kind);previewPanel.append(btn)}const hint=document.createElement('small');hint.textContent='Démonstrations uniquement · votre série reste intacte.';previewPanel.append(hint);anchor.after(previewPanel);}
 previewPanel.hidden=!allowed;
}
window.addEventListener('tivi5-site-mode-changed',updatePreviewUI);window.addEventListener('tivi5-hub-ready',updatePreviewUI);window.addEventListener('tivi5-launch-account',updatePreviewUI);updatePreviewUI();
function draw(){if(!d.open)return;if(previewState&&!previewAllowed()){d.close();return}const s=previewState||window.TIVI5_SERIES_STATE;let text='Connectez-vous pour enregistrer votre série.',title='votre série.',value=null,count=0;if(s?.signedIn){if(!s.verified)text='Confirmez votre adresse e-mail.';else{count=s.count;value=s.streak;if(!s.eligible)text='Édition affichée : '+(s.editionDate||'inconnue')+' · aujourd’hui : '+s.day+'.';else if(count===5){title=value===1?'jour de série.':'jours de série.';text=s.pending||s.error?'Édition terminée · enregistrée sur cet appareil. Synchronisation en cours.':'Édition du jour terminée. À demain à 6h !';}else if(s.error)text=s.error;else if(!s.ready||s.pending)text=count+' / 5 articles lus · synchronisation en attente.';else text=count+' / 5 articles lus. Terminez les articles restants.';}}if(s?.signedIn&&s.verified&&s.eligible&&count===5&&Object.hasOwn(milestones,value))text=milestones[value];if(maybeThaw(s,value,count)||maybeRestart(s,value,count))return;if(s?.restart&&s.confirmedCount===5&&value===1)text='Un nouveau départ !';if(previewState&&s?.thaw)text='Votre série reprend !';el('finaleTitle').textContent=title;el('finaleMessage').textContent=text;if(!s?.restart)updateMilestone(s,count,value);if(value===null){if(last!==null||n.textContent!=='—'){n.classList.remove('rolling-digits');n.textContent='—';delete n.dataset.digits;}last=null;return;}if(last===value)return;last=value;const v=String(value);if(typeof renderRollingDigits==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){delete n.dataset.digits;n.replaceChildren();renderRollingDigits(n,v,true);}else{n.textContent=v;}}window.openSeriesFinale=()=>{if(d.open)return;cancelThaw();cancelRestart();previewState=null;previewDone=false;delete d.dataset.seriesPreview;last=null;n.classList.remove('rolling-digits');n.textContent='—';delete n.dataset.digits;d.showModal();document.body.style.overflow='hidden';window.TIVI5_REFRESH_SERIES?.();draw()};el('finaleClose').onclick=()=>d.close();el('finaleReturn').onclick=()=>d.close();
// One-finger upward swipe dismisses the celebration on touch devices.
// Preserve ordinary vertical scrolling when the content extends beyond the viewport.
let swipe=null;
const coarse=()=>matchMedia('(hover:none) and (pointer:coarse)').matches;
function clearSwipe(){
 swipe=null;d.style.removeProperty('--finale-drag');
 d.style.transform='';d.style.opacity='';d.style.transition='';d.style.animation='';
}
d.addEventListener('touchstart',event=>{
 if(!coarse()||event.touches.length!==1||event.target.closest('button,a,input,select,textarea')){swipe=null;return;}
 const t=event.touches[0];
 swipe={startX:t.clientX,startY:t.clientY,start:performance.now(),vertical:false,dy:0};
 // The entrance animation uses fill:both; disable it while dragging, otherwise its transform wins.
 d.style.animation='none';d.style.transition='none';
},{passive:true});
d.addEventListener('touchmove',event=>{
 if(!swipe||event.touches.length!==1)return;
 const t=event.touches[0],dx=t.clientX-swipe.startX,dy=t.clientY-swipe.startY;
 if(!swipe.vertical){
  if(Math.abs(dx)>Math.abs(dy)*1.25&&Math.abs(dx)>14){clearSwipe();return;}
  if(dy>=-12||Math.abs(dy)<Math.abs(dx)*1.2||d.scrollTop+d.clientHeight<d.scrollHeight-3)return;
  swipe.vertical=true;
 }
 if(dy>0){swipe.dy=0;d.style.transform='translateY(0px)';d.style.opacity='1';return;}
 if(event.cancelable)event.preventDefault();
 swipe.dy=dy;
 d.style.transform='translateY('+Math.max(-190,dy*.65)+'px)';
 d.style.opacity=String(Math.max(.68,1+dy/900));
},{passive:false});
d.addEventListener('touchend',event=>{
 if(!swipe)return;
 const gesture=swipe;swipe=null;
 const dy=event.changedTouches.length?event.changedTouches[0].clientY-gesture.startY:gesture.dy;
 const speed=-dy/Math.max(1,performance.now()-gesture.start);
 if(gesture.vertical&&(dy<-110||(dy<-48&&speed>.65))){
  d.style.transition='transform .22s ease-out,opacity .22s ease-out';
  d.style.transform='translateY(-100%)';d.style.opacity='0';
  setTimeout(()=>{if(d.open)d.close();clearSwipe();},220);
 }else{
  d.style.transition='transform .22s ease-out,opacity .22s ease-out';
  d.style.transform='translateY(0px)';d.style.opacity='1';
  setTimeout(()=>{if(d.open)clearSwipe();},240);
 }
},{passive:true});
d.addEventListener('touchcancel',clearSwipe,{passive:true});d.addEventListener('close',()=>{if(d.open)return;cancelThaw();cancelRestart();previewState=null;previewDone=false;delete d.dataset.seriesPreview;clearSwipe();document.body.style.overflow='';});window.addEventListener('tivi5-series-state',draw);})();