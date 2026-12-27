/* V140 — account favorites; experimental badge collection stays private. */
(()=>{
'use strict';
const W=window,D=document,$=id=>D.getElementById(id);
const make=(tag,cls,txt)=>{const e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const previewEnabled=()=>W.TIVI5_HUB_PREFS?.isPreview()===true;
const enabled=()=>!!uid()&&uid()!=='guest';
const uid=()=>W.TIVI5_HUB_OWNER;
const key=()=>uid()&&uid()!=='guest'?'tivi5-hub-layout-v1:'+uid()+':preview-favorites':null;
const valid=id=>typeof id==='string'&&(/^\d{4}-\d{2}-\d{2}:[0-4]$/.test(id)||/^(campaign|check):[\w.-]{1,160}$/.test(id));
function ids(){if(!enabled()||!key())return [];try{const v=JSON.parse(localStorage.getItem(key()));return Array.isArray(v)?[...new Set(v.filter(valid))].slice(0,200):[]}catch{return []}}
function clean(v){return Array.isArray(v)?[...new Set(v.filter(valid))].slice(0,200):[]}
function receive(v){if(!enabled()||!key()||!Array.isArray(v))return;const next=clean(v);if(JSON.stringify(next)===JSON.stringify(ids()))return;try{localStorage.setItem(key(),JSON.stringify(next));W.dispatchEvent(new Event('tivi5-favorites-changed'))}catch{}}
function toggle(id){if(!enabled()||!key()||!valid(id))return;const old=ids(),saved=old.includes(id),next=saved?old.filter(x=>x!==id):[id,...old].slice(0,200);try{localStorage.setItem(key(),JSON.stringify(next))}catch{return}W.TIVI5_FAVORITES_SYNC?.change(id,!saved,old);W.TIVI5_HAPTIC?.('card');W.dispatchEvent(new Event('tivi5-favorites-changed'));}
function items(includeUnavailable=false){const all=new Map();const dateParts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));const day=dateParts.year+'-'+dateParts.month+'-'+dateParts.day;const available=W.TIVI5_WIDGET_LAB?.published(W.TIVI5_EDITIONS)||(W.TIVI5_EDITIONS?.editions||[]).filter(e=>W.TIVI5_OFFICIAL?.dateAllowed(e.date)!==false&&(e.date<day||e.date===day&&+dateParts.hour>=6));for(const e of available)for(const [i,s] of (e.stories||[]).entries())all.set(e.date+':'+i,{ref:e.date+':'+i,title:s.title,date:e.date,kind:'daily',index:i});for(const [kind,fn] of [['campaign',W.TIVI5_CAMPAIGN_ITEMS],['check',W.TIVI5_CHECK_ITEMS]])for(const s of fn?.()||[])all.set(kind+':'+s.id,{ref:kind+':'+s.id,title:s.title,date:s.date,kind,id:s.id});return ids().map(id=>all.get(id)||(includeUnavailable?{ref:id,title:'Article enregistré · contenu indisponible',kind:'unavailable',date:/^\d{4}-\d{2}-\d{2}:/.test(id)?id.slice(0,10):''}:null)).filter(Boolean)}
function href(s){if(s.kind==='unavailable')return '';return s.kind==='daily'?'/?edition='+encodeURIComponent(s.date)+'&card='+s.index:s.kind==='check'?'/presidentielle/verifications/?check='+encodeURIComponent(s.id):'/presidentielle/campagne/?article='+encodeURIComponent(s.id)}
function paint(b){b.hidden=!enabled();const active=enabled()&&ids().includes(b.dataset.favorite);b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',active?'Retirer des favoris':'Enregistrer dans mes favoris');b.title=b.getAttribute('aria-label')}
function heart(id){const b=make('button','tivi5-favorite-heart');b.type='button';b.dataset.favorite=id;b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"/></svg>';b.onclick=e=>{e.preventDefault();e.stopPropagation();toggle(id);if(b.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)b.animate([{transform:'scale(.83)'},{transform:'scale(1.13)'},{transform:'scale(1)'}],{duration:320,easing:'ease-out'})};paint(b);return b}
function attach(target,id){if(target&&valid(id)&&!target.querySelector('.tivi5-favorite-heart'))target.append(heart(id))}
const lab=()=>W.TIVI5_WIDGET_LAB;
const tierFor=n=>lab()?.tiers.find(t=>t.n===Number(n));
function face(n,ratio=1,score=n,design=null){
 const badge=make('div','collector-mini');badge.style.setProperty('--reveal',Math.max(0,Math.min(1,ratio))*100+'%');badge.dataset.level=String(n);badge.dataset.badge=design?.id||'record';
 const art=()=>{const f=make('div','collector-art');const mark=make('span','collector-etch');mark.setAttribute('aria-hidden','true');const brand=make('span','collector-engraved-brand');brand.append('tivi5',make('i','','.'));const title=make('small','collector-engraved-title',design?.name||'Record de série');const main=make('b','collector-engraved-value',String(score));if(String(score).length>3)main.classList.add('engraved-long');const stamp=make('small','collector-engraved-stamp',design?.stamp||(Number(score)===1?'JOUR DE SÉRIE':'JOURS DE SÉRIE'));f.append(mark,brand,title,main,stamp);return f};
 badge.append(art());const color=art();color.classList.add('collector-color');badge.append(color);badge.setAttribute('aria-hidden','true');return badge
}
let viewer,pose,drag,selectedTier,selectedBadge;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function enableDismiss(dialog,handle){
 let gesture=null,closing=false;const reset=()=>{gesture=null;dialog.style.removeProperty('--dismiss-y');dialog.classList.remove('collector-swiping')};
 handle.addEventListener('pointerdown',e=>{if(!previewEnabled()||closing||e.pointerType==='mouse'||e.target.closest('button'))return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dy:0};handle.setPointerCapture?.(e.pointerId);dialog.classList.add('collector-swiping')});
 handle.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;gesture.dy=Math.max(0,e.clientY-gesture.y);dialog.style.setProperty('--dismiss-y',gesture.dy+'px')});
 handle.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dy=gesture.dy,close=dy>85;gesture=null;if(close){closing=true;if(!reduced()&&dialog.animate){const anim=dialog.animate([{transform:'translateY('+dy+'px)',opacity:1},{transform:'translateY(100vh)',opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'});anim.onfinish=()=>{dialog.close();anim.cancel();closing=false;reset()}}else{dialog.close();closing=false;reset()}}else{reset();if(dy&&!reduced()&&dialog.animate)dialog.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:210,easing:'cubic-bezier(.2,.8,.25,1)'})}});handle.addEventListener('pointercancel',()=>{if(!closing)reset()});handle.addEventListener('lostpointercapture',()=>{if(!closing)reset()});dialog.addEventListener('close',()=>{closing=false;reset()});
}
function showBadge(b){
 if(!previewEnabled()||!lab()||!W.TIVI5_SERIES_STATE?.ready)return;
 if(b.id==='founder'){$('firstDayBadge')?.click();return}
 if(b.id!=='record'&&!lab().occasions(W.TIVI5_SERIES_STATE,W.TIVI5_WIDGET_STATS).some(x=>x.id===b.id))return;
 if(!viewer){
 viewer=make('dialog','collector-view');viewer.setAttribute('aria-labelledby','collectorTitle');viewer.innerHTML='<div class="collector-header"><button type="button" class="collector-close" aria-label="Fermer">×</button><span>Ma collection</span><span></span></div><div class="collector-dismiss-handle" aria-hidden="true"><i></i></div><h2 id="collectorTitle">Record de série.</h2><p class="collector-rarity"></p><div class="collector-orbit" tabindex="0" role="group" aria-label="Badge 3D, glisser ou utiliser les flèches"><div class="collector-object"><div class="collector-front"></div><div class="collector-back"></div><i class="collector-edge left"></i><i class="collector-edge right"></i><i class="collector-edge top"></i><i class="collector-edge bottom"></i></div></div><p class="collector-state" aria-live="polite"></p><div class="collector-tiers" aria-label="Matières du badge"></div><p class="collector-hint">Glissez sur le badge pour le retourner.</p><button type="button" class="collector-flip">↻ Retourner</button>';D.body.append(viewer);
 const orbit=viewer.querySelector('.collector-orbit'),object=viewer.querySelector('.collector-object');
 const paint=()=>{object.style.setProperty('--rx',pose.x+'deg');object.style.setProperty('--ry',pose.y+'deg');const rad=pose.y*Math.PI/180;object.style.setProperty('--light',50+42*Math.sin(rad)+'%');object.style.setProperty('--shine-y',46+30*Math.sin(pose.x*Math.PI/180)+'%');object.style.setProperty('--shine-strength',String(.42+.5*Math.abs(Math.sin(rad))));object.style.setProperty('--shine-angle',110+28*Math.sin(rad)+'deg')};
 const snap=()=>{pose.x=0;pose.y=Math.round(pose.y/180)*180;paint()};
 viewer.reset=()=>{pose={x:-8,y:-14};paint()};
 orbit.onpointerdown=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,startY:pose.y,velocity:0,last:performance.now()};orbit.classList.add('dragging');orbit.setPointerCapture(e.pointerId)};
 orbit.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const now=performance.now(),delta=e.clientX-drag.x;drag.velocity=delta/Math.max(12,now-drag.last);drag.last=now;pose.y+=delta*.85;pose.x=Math.max(-48,Math.min(48,pose.x+(drag.y-e.clientY)*.45));drag.x=e.clientX;drag.y=e.clientY;paint()};
 const end=()=>{if(!drag)return;const d=drag;drag=null;orbit.classList.remove('dragging');const delta=pose.y-d.startY,projected=pose.y+(performance.now()-d.last<100?Math.max(-55,Math.min(55,d.velocity*55)):0);pose.y=Math.abs(delta)>45&&Math.abs(projected-d.startY)<90?Math.round(d.startY/180)*180+Math.sign(delta)*180:projected;snap()};
 for(const t of ['pointerup','pointercancel','lostpointercapture'])orbit.addEventListener(t,end);
 orbit.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();pose.y=Math.round(pose.y/180)*180+(['ArrowLeft','ArrowUp'].includes(e.key)?-180:180);pose.x=0;paint()};
 viewer.querySelector('.collector-close').onclick=()=>viewer.close();
 viewer.querySelector('.collector-flip').onclick=()=>{pose.y=Math.round(pose.y/180)*180+180;pose.x=0;paint()};
 viewer.addEventListener('close',end);
 enableDismiss(viewer,viewer.querySelector('.collector-header'));enableDismiss(viewer,viewer.querySelector('.collector-dismiss-handle'));
 viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close()}});
 }
 if(b.id==='record')renderTier(b.level||lab().recordTier(W.TIVI5_SERIES_STATE,W.TIVI5_WIDGET_STATS)?.n||1,true);else renderOccasion(b.id,true);
 if(!viewer.open){viewer.showModal();if(!reduced()&&viewer.animate)viewer.animate([{opacity:0,translate:'0 25px',scale:.96},{opacity:1,translate:'0 0',scale:1}],{duration:380,easing:'cubic-bezier(.15,.8,.25,1)'})}
}
function renderTier(n,motion=false){
 const t=tierFor(n);if(!t||!viewer)return;selectedTier=n;selectedBadge='record';viewer.dataset.badge='record';viewer.querySelector('#collectorTitle').textContent='Record de série.';viewer.querySelector('.collector-tiers').hidden=false;
 const best=lab().record(W.TIVI5_SERIES_STATE,W.TIVI5_WIDGET_STATS),unlocked=best>=n,actual=lab().recordTier(W.TIVI5_SERIES_STATE,W.TIVI5_WIDGET_STATS)?.n===n;
 viewer.dataset.level=String(n);viewer.querySelector('.collector-rarity').textContent=t.material+' · '+t.rarity;
 viewer.querySelector('.collector-front').replaceChildren(face(n,1,actual?best:n));
 const back=viewer.querySelector('.collector-back');back.replaceChildren(make('small','','COLLECTION TIVI5'),make('strong','',t.material),make('span','',t.rarity+' · palier '+n+' j'),make('b','','tivi5.'));
 viewer.querySelector('.collector-state').textContent=actual?'Votre record : '+best+' jour'+(best===1?'':'s'):unlocked?'Palier déjà atteint':'Aperçu · à débloquer à '+n+' jours';
 const rail=viewer.querySelector('.collector-tiers');rail.replaceChildren(...lab().tiers.map(t=>{const b=make('button','collector-tier',String(t.n));b.type='button';b.dataset.level=String(t.n);b.dataset.unlocked=String(best>=t.n);b.setAttribute('aria-label',t.material+' · '+t.n+' jours'+(best>=t.n?' · obtenu':' · à débloquer'));b.setAttribute('aria-pressed',String(t.n===n));b.onclick=()=>renderTier(t.n,true);return b}));
 viewer.reset();const obj=viewer.querySelector('.collector-object');if(motion&&!reduced()&&obj.animate){obj.getAnimations().forEach(x=>x.cancel());obj.animate([{opacity:.25,scale:.82,translate:'0 14px'},{opacity:1,scale:1.04,translate:'0 0',offset:.72},{opacity:1,scale:1,translate:'0 0'}],{duration:520,easing:'cubic-bezier(.16,.88,.25,1)'})}
}
function renderOccasion(id,motion=false){
 const b=lab()?.occasions(W.TIVI5_SERIES_STATE,W.TIVI5_WIDGET_STATS).find(x=>x.id===id);if(!b||!viewer)return;
 selectedBadge=id;selectedTier=null;viewer.dataset.level=String(b.level);viewer.dataset.badge=id;
 viewer.querySelector('#collectorTitle').textContent=b.name+'.';viewer.querySelector('.collector-rarity').textContent=b.material+' · '+b.rarity;
 viewer.querySelector('.collector-front').replaceChildren(face(b.level,1,b.symbol,b));
 viewer.querySelector('.collector-back').replaceChildren(make('small','','COLLECTION TIVI5'),make('strong','',b.name),make('span','',b.description),make('b','','tivi5.'));
 const status=b.earned?'Badge obtenu':b.target===1?'Aperçu · non obtenu':'À débloquer · '+b.progress+' / '+b.target;
 viewer.querySelector('.collector-state').textContent=status;viewer.querySelector('.collector-tiers').hidden=true;
 viewer.reset();const obj=viewer.querySelector('.collector-object');if(motion&&!reduced()&&obj.animate){obj.getAnimations().forEach(x=>x.cancel());obj.animate([{opacity:.25,scale:.82,translate:'0 14px'},{opacity:1,scale:1.04,translate:'0 0',offset:.72},{opacity:1,scale:1,translate:'0 0'}],{duration:560,easing:'cubic-bezier(.16,.88,.25,1)'})}
}
let signature='';
function profile(){
 const p=$('profileDashboard');if(!p)return;let section=$('readerCollection');D.documentElement.classList.toggle('collector-preview',previewEnabled());
 if(!previewEnabled()){if(section)section.hidden=true;if(viewer?.open)viewer.close();signature='';return}
 const stats=W.TIVI5_WIDGET_STATS,state=W.TIVI5_SERIES_STATE,api=lab();if(!api)return;
 const earned=api.badges(state,stats),best=api.record(state,stats),tier=api.recordTier(state,stats),next=api.nextBadge(state,stats),occasions=api.occasions(state,stats);
 if(!section){section=make('div','reader-collection');section.id='readerCollection';const anchor=$('founderCollection')||$('seriesFreeze');anchor?anchor.after(section):p.append(section)}
 section.hidden=false;const sig=JSON.stringify([uid(),earned,next,state?.ready,best,occasions]);if(signature===sig)return;signature=sig;
 section.replaceChildren(make('h3','','Mes badges.'),make('p','',state?.ready?earned.length+' badge'+(earned.length===1?'':'s')+' obtenu'+(earned.length===1?'':'s'):'Synchronisation de votre collection…'));
 if(!state?.verified||!state.ready||!stats)return;
 const grid=make('div','collector-grid collector-evolving-grid'),record=make('button','collector-cell collector-record');record.type='button';const level=tier?.n||1;
 record.append(face(level,tier?1:0,best||1),make('strong','','Record de série'),make('small','',tier?tier.material+' · '+tier.rarity:'À débloquer à 1 jour'));record.onclick=()=>showBadge({id:'record',level});grid.append(record);
 const founder=earned.find(b=>b.id==='founder');if(founder){const cell=make('button','collector-cell');cell.type='button';const art=make('div','first-day-medal');art.innerHTML='<small>ÉDITION INAUGURALE</small><b>tivi5<span>.</span></b><small>25.12.2026</small>';cell.append(art,make('strong','','Membre fondateur'),make('small','','Édition limitée'));cell.onclick=()=>showBadge(founder);grid.append(cell)}
 for(const b of occasions.filter(x=>x.earned)){const cell=make('button','collector-cell');cell.type='button';cell.append(face(b.level,1,b.symbol,b),make('strong','',b.name),make('small','',b.rarity));cell.dataset.earnedBadge=b.id;cell.onclick=()=>showBadge(b);grid.append(cell)}section.append(grid);
 try{const earnedKey='tivi5-collector-unlocks:'+uid(),known=JSON.parse(localStorage.getItem(earnedKey)||'[]'),now=occasions.filter(x=>x.earned).map(x=>x.id);for(const cell of grid.querySelectorAll('[data-earned-badge]'))if(!known.includes(cell.dataset.earnedBadge)&&!reduced()&&cell.animate)cell.animate([{opacity:.55,scale:.92,filter:'brightness(.9)'},{opacity:1,scale:1.04,filter:'brightness(1.25)',offset:.65},{opacity:1,scale:1,filter:'brightness(1)'}],{duration:760,easing:'ease-out'});localStorage.setItem(earnedKey,JSON.stringify([...new Set([...known,...now])]))}catch{}
 if(next){const progress=make('div','collector-progress');const top=make('div','collector-progress-label');top.append(make('strong','','Prochaine matière : '+next.material),make('span','',best+' / '+next.n+' j'));const track=make('div','collector-progress-track'),fill=make('i');fill.style.width=Math.min(100,best/next.n*100)+'%';track.append(fill);progress.append(top,track);section.append(progress)}
 const locked=occasions.filter(x=>!x.earned);if(locked.length){const title=make('h4','collector-locked-title','À débloquer');const future=make('div','collector-grid collector-evolving-grid collector-locked-grid');for(const b of locked){const cell=make('button','collector-cell');cell.type='button';cell.append(face(b.level,0,b.symbol,b),make('strong','',b.name),make('small','',b.target===1?b.stamp:b.progress+' / '+b.target));cell.onclick=()=>showBadge(b);future.append(cell)}section.append(title,future)}
 const key='tivi5-collector-tier:'+uid();try{const old=Number(localStorage.getItem(key))||0,level=tier?.n||0;if(level>old){localStorage.setItem(key,String(level));if(!reduced()&&record.animate)record.animate([{scale:.94,filter:'brightness(.9)'},{scale:1.035,filter:'brightness(1.25)',offset:.6},{scale:1,filter:'brightness(1)'}],{duration:750,easing:'ease-out'})}}catch{}
 if(viewer?.open&&!drag){if(selectedBadge==='record'&&selectedTier)renderTier(selectedTier,false);else if(selectedBadge)renderOccasion(selectedBadge,false)}
}
let favoriteSignature='';
function favoriteProfile(){const p=$('profileDashboard');if(!p)return;let section=$('readerFavorites');if(!enabled()){if(section)section.hidden=true;favoriteSignature='';return}if(!section){section=make('div','reader-collection reader-favorites');section.id='readerFavorites';const anchor=p.querySelector('.profile-settings-title')||p.querySelector('.profile-setting');if(anchor?.parentElement===p)anchor.before(section);else{const stats=p.querySelector('.profile-stat-section');if(stats?.parentElement===p)stats.after(section);else p.prepend(section)}}section.hidden=false;const list=items(true),sig=JSON.stringify([uid(),list,W.TIVI5_FAVORITES_STATUS]);if(sig===favoriteSignature)return;favoriteSignature=sig;const title=make('h3','','Mes articles enregistrés.');title.id='readerFavoritesTitle';section.setAttribute('aria-labelledby',title.id);section.replaceChildren(title,make('p','',list.length?list.length+' article'+(list.length===1?'':'s')+' enregistré'+(list.length===1?'':'s'):'Retrouvez ici les articles que vous aimez.'));const grid=make('div','hub-favorite-list');for(const item of list){const wrap=make('div','hub-favorite-row'),a=make(item.kind==='unavailable'?'div':'a','hub-favorite-link');if(item.kind!=='unavailable')a.href=href(item);a.append(make('small','',item.kind==='daily'?'Les 5 essentiels':item.kind==='check'?'Vérification':item.kind==='unavailable'?'Favori conservé':'Campagne'),make('strong','',item.title));if(item.date)a.append(make('span','',item.date));wrap.append(a,heart(item.ref));grid.append(wrap)}section.append(grid);if(W.TIVI5_FAVORITES_STATUS)section.append(make('small','',W.TIVI5_FAVORITES_STATUS))}
function update(){D.querySelectorAll('.tivi5-favorite-heart').forEach(paint);favoriteProfile();profile()}
W.TIVI5_COLLECTION={ids,items,href,heart,attach,toggle,face,showBadge,update,clean,receive,enableDismiss};
for(const e of ['tivi5-favorites-changed','tivi5-hub-account','tivi5-series-state','tivi5-hub-ready','tivi5-widget-preview-changed','tivi5-editorial-updated','tivi5-candidate-access','tivi5-route-changed','tivi5-pack-sync-released'])W.addEventListener(e,update);
W.addEventListener('tivi5-launch-account',()=>queueMicrotask(update));
function mountProfileObserver(){const p=$('profileDashboard');if(p)new MutationObserver(()=>update()).observe(p,{attributes:true,attributeFilter:['hidden']});update()}if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',mountProfileObserver,{once:true});else mountProfileObserver();
W.addEventListener('storage',e=>{if(e.key===key()){W.dispatchEvent(new Event('tivi5-favorites-changed'))}});
})();
