/* Permanent collector artwork and collection. Eligibility derives from confirmed
   account reading history (reader-auth.js); no extra Firebase fields or writes. */
(()=>{'use strict';
const DAY='2026-12-25',START=Date.parse('2026-12-25T05:00:00Z'),END=Date.parse('2026-12-25T23:00:00Z');
const medal='<div class="first-day-medal" aria-hidden="true"><small>ÉDITION INAUGURALE</small><b>tivi5<span>.</span></b><small>25.12.2026</small></div>';
let earned=false,viewer,pose,drag;
function decorate(shell){
 if(!shell)return;shell.classList.add('first-day-collector');
 const date=shell.querySelector('.foil-edition b'),preview=shell.querySelector('.foil-preview'),stamp=shell.querySelector('.back-stamp'),back=shell.querySelector('.back-right b:nth-of-type(2)+p');
 if(date)date.textContent='25 décembre 2026';if(preview)preview.textContent='ÉDITION INAUGURALE · N° 001';if(stamp)stamp.textContent='N° 001 · TIVI5';if(back)back.textContent='25 décembre 2026';
}
function artwork(date){if(date!==DAY||Date.now()<START||Date.now()>=END||window.TIVI5_READER_EDITION?.eligible!==true||new URLSearchParams(location.search).has('edition')||window.TIVI5_READER_SPECIAL_MODE===true)return;decorate(document.getElementById('packShell'));window.TIVI5_FOIL?.artwork()}
const ownerPreview=()=>Date.now()<END&&window.TIVI5_LAUNCH?.account?.owner===true&&window.TIVI5_LAUNCH?.account?.verified===true;
function ensureViewer(){
 if(viewer)return viewer;
 viewer=document.createElement('dialog');viewer.id='founderViewer';viewer.setAttribute('aria-labelledby','founderTitle');
 viewer.innerHTML='<div class="founder-view-head"><button type="button" class="founder-close tivi5-badge-close" aria-label="Fermer"><svg class="tivi5-x" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><span>Ma collection</span><span></span></div><div class="founder-content"><h2 id="founderTitle">Membre fondateur<span>.</span></h2><p class="founder-mode">Édition inaugurale · 25 décembre 2026</p><div class="founder-orbit" tabindex="0" role="group" aria-label="Carte 3D : faites glisser ou utilisez les flèches pour la faire tourner"><div class="founder-reveal"><div class="founder-object"><div class="founder-face founder-front"><small>ÉDITION INAUGURALE</small><b>tivi5<span>.</span></b><small>25.12.2026</small></div><div class="founder-face founder-back"><small>COLLECTION TIVI5</small><strong>Membre fondateur.</strong><p>Vous étiez là quand tout a commencé.</p><small>25 DÉCEMBRE 2026</small></div><i class="founder-edge left"></i><i class="founder-edge right"></i><i class="founder-edge top"></i><i class="founder-edge bottom"></i></div></div></div><p class="founder-hint">Glissez pour explorer les reflets et retourner la carte.</p><div class="founder-actions"><button type="button" class="founder-flip">↻ Retourner</button><button type="button" class="founder-replay">Rejouer la révélation</button></div></div>';
 const orbit=viewer.querySelector('.founder-orbit'),object=viewer.querySelector('.founder-object'),reveal=viewer.querySelector('.founder-reveal');
 pose={x:-7,y:-13};const paint=()=>{object.style.setProperty('--rx',pose.x+'deg');object.style.setProperty('--ry',pose.y+'deg');object.style.setProperty('--light',String(50+35*Math.sin(pose.y*Math.PI/180))+'%')};
 const move=(dx,dy)=>{pose.y+=dx;pose.x=Math.max(-48,Math.min(48,pose.x+dy));paint()};
 function replay(){pose.x=-7;pose.y=-13;paint();if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&reveal.animate){reveal.getAnimations().forEach(a=>a.cancel());reveal.animate([{opacity:0,transform:'translateY(25px) rotateY(-100deg) scale(.8)'},{opacity:1,transform:'translateY(0) rotateY(12deg) scale(1.035)',offset:.75},{opacity:1,transform:'none'}],{duration:1150,easing:'cubic-bezier(.15,.8,.25,1)'})}}
 orbit.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,startY:pose.y,velocity:0,last:performance.now()};orbit.classList.add('dragging');orbit.setPointerCapture(e.pointerId)});
 orbit.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const now=performance.now(),dx=e.clientX-drag.x;drag.velocity=dx/Math.max(12,now-drag.last);drag.last=now;move(dx*.8,(drag.y-e.clientY)*.45);drag.x=e.clientX;drag.y=e.clientY});
 const end=()=>{const d=drag;drag=null;orbit.classList.remove('dragging');if(d){const delta=pose.y-d.startY,projected=pose.y+(performance.now()-d.last<100?Math.max(-55,Math.min(55,d.velocity*55)):0);pose.y=Math.abs(delta)>45&&Math.abs(projected-d.startY)<90?Math.round(d.startY/180)*180+Math.sign(delta)*180:Math.round(projected/180)*180;pose.x=0;paint()}};['pointerup','pointercancel','lostpointercapture'].forEach(t=>orbit.addEventListener(t,end));
 orbit.addEventListener('keydown',e=>{const deltas={ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowUp:[0,-10],ArrowDown:[0,10]};if(deltas[e.key]){e.preventDefault();move(...deltas[e.key])}});
 viewer.querySelector('.founder-close').onclick=()=>viewer.close();
 viewer.querySelector('.founder-flip').onclick=()=>{pose.x=0;pose.y=Math.round(pose.y/180)*180+180;paint()};
 viewer.querySelector('.founder-replay').onclick=replay;
 viewer.addEventListener('close',end);
 viewer.revealCard=replay;const handle=document.createElement('div');handle.className='collector-dismiss-handle founder-test-handle';handle.setAttribute('aria-hidden','true');handle.innerHTML='<i></i>';viewer.querySelector('.founder-view-head').after(handle);window.TIVI5_COLLECTION?.enableDismiss(viewer,handle);window.TIVI5_COLLECTION?.enableDismiss(viewer,viewer.querySelector('.founder-view-head'));document.body.append(viewer);return viewer;
}
function displayCard(b,demo=false){
 const d=ensureViewer();d.dataset.preview=String(demo);d.dataset.badge=b.id;d.dataset.foil=b.id==='founder'?'founder':String(b.level||1);
 const title=d.querySelector('#founderTitle');title.replaceChildren(document.createTextNode(b.name),Object.assign(document.createElement('span'),{textContent:'.'}));
 d.querySelector('.founder-mode').textContent=demo?'Aperçu privé · aucun badge attribué':b.id==='founder'?'Édition inaugurale · 25 décembre 2026':b.material+' · '+b.rarity;
 const front=d.querySelector('.founder-front'),back=d.querySelector('.founder-back');const parts=front.children;
 parts[0].textContent=b.id==='founder'?'ÉDITION INAUGURALE':b.name.toUpperCase();
 parts[1].replaceChildren(document.createTextNode(b.id==='founder'?'tivi5':String(b.symbol)));
 if(b.id==='founder')parts[1].append(Object.assign(document.createElement('span'),{textContent:'.'}));
 parts[1].classList.toggle('foil-long',b.id!=='founder'&&String(b.symbol).length>3);
 parts[2].textContent=b.id==='founder'?'25.12.2026':b.stamp||(String(b.symbol)==='1'?'JOUR DE SÉRIE':'JOURS DE SÉRIE');
 back.children[1].textContent=b.name+'.';back.children[2].textContent=b.id==='founder'?'Vous étiez là quand tout a commencé.':b.description||('Votre record : '+b.symbol+' jours de suite.');back.children[3].textContent=b.id==='founder'?'25 DÉCEMBRE 2026':b.material.toUpperCase();
 if(!d.open)d.showModal();d.revealCard();
}
function showBadge(demo=false){if(demo?!ownerPreview():!earned)return;displayCard({id:'founder',name:'Membre fondateur'},demo)}
function openCollectionBadge(id){if(!window.TIVI5_SERIES_STATE?.verified||!window.TIVI5_SERIES_STATE?.ready)return;const b=window.TIVI5_WIDGET_LAB?.badges(window.TIVI5_SERIES_STATE,window.TIVI5_WIDGET_STATS).find(x=>x.id===id);if(!b)return;displayCard(b)}
function closeCollectionBadge(){if(viewer?.open&&viewer.dataset.badge!=='founder')viewer.close()}
function validateCollectionBadge(){if(!viewer?.open||viewer.dataset.badge==='founder')return;const state=window.TIVI5_SERIES_STATE;if(!state?.verified||!state.ready||!window.TIVI5_WIDGET_LAB?.badges(state,window.TIVI5_WIDGET_STATS).some(b=>b.id===viewer.dataset.badge))viewer.close()}
function badge(value){
 earned=!!value&&Date.now()>=START;
 const p=document.getElementById('profileDashboard');if(!p)return;
 let collection=document.getElementById('founderCollection');
 if(!collection){collection=document.createElement('div');collection.id='founderCollection';collection.setAttribute('role','region');collection.setAttribute('aria-labelledby','founderCollectionTitle');collection.className='founder-collection';collection.hidden=true;collection.innerHTML='<h3 id="founderCollectionTitle">Mes badges<span>.</span></h3><button type="button" id="firstDayBadge" class="first-day-badge">'+medal+'<span><strong>Membre fondateur</strong><span class="founder-description">Vous étiez là quand tout a commencé.</span></span><span class="founder-chevron" aria-hidden="true">›</span></button>';collection.querySelector('button').onclick=()=>showBadge();const anchor=p.querySelector('.profile-stat-section')||document.getElementById('seriesFreeze');anchor?anchor.after(collection):p.append(collection)}
 collection.hidden=!earned;
 if(viewer?.open&&viewer.dataset.badge==='founder'&&viewer.dataset.preview!=='true'&&!earned)viewer.close();
 const finale=document.getElementById('seriesFinale'),panel=finale?.querySelector('.finale-inner');if(panel){let f=document.getElementById('firstDayFinale');if(!f){f=document.createElement('div');f.id='firstDayFinale';f.className='first-day-badge first-day-finale';f.innerHTML=medal+'<div><strong>Membre fondateur</strong><p>Vous étiez là quand tout a commencé.</p></div>';panel.querySelector('#finaleReturn')?.before(f)}f.hidden=!earned||Date.now()>=END||window.TIVI5_READER_EDITION?.date!==DAY;}
}
window.TIVI5_FIRST_DAY=Object.freeze({decorate,artwork,badge,previewBadge:()=>showBadge(true),openCollectionBadge,closeCollectionBadge,validateCollectionBadge});
})();
