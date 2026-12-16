(()=>{'use strict';const el=id=>document.getElementById(id),d=el('seriesFinale'),n=el('finaleNumber');if(!d)return;let last=null;
const milestones={1:'Premier jour de série. Bravo ! 🔥',7:'Une semaine complète ! 🔥',30:'30 jours ensemble. Incroyable ! 🔥',50:'50 jours à vos côtés. Bravo ! 🔥',100:'100 jours de série. Exceptionnel ! 🔥',200:'200 jours de fidélité. Merci ! 🔥',365:'Une année avec Les 5 essentiels ! 🔥'};
function updateMilestone(state,count,value){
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
function draw(){if(!d.open)return;const s=window.TIVI5_SERIES_STATE;let text='Connectez-vous pour enregistrer votre série.',title='votre série.',value=null,count=0;if(s?.signedIn){if(!s.verified)text='Confirmez votre adresse e-mail.';else{count=s.count;value=s.streak;if(!s.eligible)text='Édition affichée : '+(s.editionDate||'inconnue')+' · aujourd’hui : '+s.day+'.';else if(count===5){title=value===1?'jour de série.':'jours de série.';text=s.pending||s.error?'Édition terminée · enregistrée sur cet appareil. Synchronisation en cours.':'Édition du jour terminée. À demain à 6h !';}else if(s.error)text=s.error;else if(!s.ready||s.pending)text=count+' / 5 articles lus · synchronisation en attente.';else text=count+' / 5 articles lus. Terminez les articles restants.';}}if(s?.signedIn&&s.verified&&s.eligible&&count===5&&Object.hasOwn(milestones,value))text=milestones[value];el('finaleTitle').textContent=title;el('finaleMessage').textContent=text;updateMilestone(s,count,value);if(value===null){if(last!==null||n.textContent!=='—'){n.classList.remove('rolling-digits');n.textContent='—';delete n.dataset.digits;}last=null;return;}if(last===value)return;last=value;const v=String(value);if(typeof renderRollingDigits==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){delete n.dataset.digits;n.replaceChildren();renderRollingDigits(n,v,true);}else{n.textContent=v;}}window.openSeriesFinale=()=>{if(d.open)return;last=null;n.classList.remove('rolling-digits');n.textContent='—';delete n.dataset.digits;d.showModal();document.body.style.overflow='hidden';window.TIVI5_REFRESH_SERIES?.();draw()};el('finaleClose').onclick=()=>d.close();el('finaleReturn').onclick=()=>d.close();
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
d.addEventListener('touchcancel',clearSwipe,{passive:true});d.addEventListener('close',()=>{clearSwipe();document.body.style.overflow='';});window.addEventListener('tivi5-series-state',draw);})();