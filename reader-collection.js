/* V149 — account favorites and public collection; experimental widgets retain their own gate. */
(()=>{
'use strict';
const W=window,D=document,$=id=>D.getElementById(id);
const make=(tag,cls,txt)=>{const e=D.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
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
function badgeArt(b){
 const card=make('div','shared-foil-medal');card.dataset.foil=b.id==='founder'?'founder':String(b.level||1);card.dataset.badge=b.id;
 const top=make('span','foil-mini-label',b.id==='founder'?'ÉDITION INAUGURALE':b.name.toUpperCase());
 const main=make('span','foil-mini-value',b.id==='founder'?'tivi5':String(b.symbol));if(b.id==='founder')main.append(make('i','foil-mini-dot','.'));else if(String(b.symbol).length>3)main.classList.add('foil-long');
 const stamp=make('span','foil-mini-stamp',b.id==='founder'?'25.12.2026':b.stamp||(String(b.symbol)==='1'?'JOUR DE SÉRIE':'JOURS DE SÉRIE'));card.append(top,main,stamp);card.setAttribute('aria-hidden','true');return card;
}
function face(n,ratio=1,score=n,design=null){return badgeArt(design||{id:'record',level:n,name:'Record de série',symbol:String(score),stamp:Number(score)===1?'JOUR DE SÉRIE':'JOURS DE SÉRIE'})}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function enableDismiss(dialog,handle){
 let gesture=null,closing=false;const reset=()=>{gesture=null;dialog.style.removeProperty('--dismiss-y');dialog.classList.remove('collector-swiping')};
 handle.addEventListener('pointerdown',e=>{if(closing||e.pointerType==='mouse'||e.target.closest('button'))return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dy:0};handle.setPointerCapture?.(e.pointerId);dialog.classList.add('collector-swiping')});
 handle.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;gesture.dy=Math.max(0,e.clientY-gesture.y);dialog.style.setProperty('--dismiss-y',gesture.dy+'px')});
 handle.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dy=gesture.dy,close=dy>85;gesture=null;if(close){closing=true;if(!reduced()&&dialog.animate){const anim=dialog.animate([{translate:'0 '+dy+'px',opacity:1},{translate:'0 100vh',opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'});anim.onfinish=()=>{dialog.close();anim.cancel();closing=false;reset()}}else{dialog.close();closing=false;reset()}}else{reset();if(dy&&!reduced()&&dialog.animate)dialog.animate([{translate:'0 '+dy+'px'},{translate:'0 0'}],{duration:210,easing:'cubic-bezier(.2,.8,.25,1)'})}});handle.addEventListener('pointercancel',()=>{if(!closing)reset()});handle.addEventListener('lostpointercapture',()=>{if(!closing)reset()});dialog.addEventListener('close',()=>{closing=false;reset()});
}

function showBadge(b){
 if(!lab()||!W.TIVI5_SERIES_STATE?.verified||!W.TIVI5_SERIES_STATE?.ready)return;
 const unlocked=lab().badges(W.TIVI5_SERIES_STATE,W.TIVI5_WIDGET_STATS).find(x=>x.id===b.id);if(!unlocked)return;
 W.TIVI5_FIRST_DAY?.openCollectionBadge(unlocked.id);
}
function finaleReward(earned=[],state=null,stats=null){
 const panel=$('seriesFinale')?.querySelector('.finale-inner');if(!panel)return;
 let row=$('collectionFinaleReward');const candidates=state?.verified&&state.ready&&state.eligible&&state.editionDate===state.day&&state.confirmedCount===5?earned.filter(b=>b.id!=='founder'&&stats?.awardDates?.[b.id]===state.day):[];
 if(candidates.length===0||state.day==='2026-12-25'&&earned.some(b=>b.id==='founder')){if(row)row.hidden=true;return}
 const b=candidates.at(-1),key=b.id+':'+(b.level||'')+':'+state.day+':'+String(b.symbol);
 if(!row){row=make('button','first-day-badge collection-finale-reward');row.id='collectionFinaleReward';row.type='button';panel.querySelector('#finaleReturn')?.before(row)}
 row.hidden=false;if(row.dataset.reward===key)return;row.dataset.reward=key;
 const copy=make('span','collection-reward-copy');copy.append(make('strong','','Nouveau badge !'),make('small','',b.name));row.replaceChildren(badgeArt(b),copy,make('span','founder-chevron','›'));row.onclick=()=>showBadge(b);
}
let signature='',expanded=false,profileOwner='';
function profile(){
 const p=$('profileDashboard');if(!p)return;let section=$('readerCollection');const stats=W.TIVI5_WIDGET_STATS,state=W.TIVI5_SERIES_STATE,api=lab();const available=!!(state?.verified&&state.ready&&stats&&api);D.documentElement.classList.toggle('collector-preview',available);
 const history=p.querySelector('.profile-stat-section'),freeze=$('seriesFreeze'),founderBlock=$('founderCollection');
 if(history&&freeze&&freeze.nextElementSibling!==history)freeze.after(history);
 if(founderBlock&&history&&history.nextElementSibling!==founderBlock)history.after(founderBlock);
 if(!available){finaleReward();if(section)section.hidden=true;signature='';expanded=false;profileOwner='';W.TIVI5_FIRST_DAY?.closeCollectionBadge();return}
 if(profileOwner!==uid()){expanded=false;profileOwner=uid();signature='';W.TIVI5_FIRST_DAY?.closeCollectionBadge()}
 const earned=api.badges(state,stats);finaleReward(earned,state,stats);W.TIVI5_FIRST_DAY?.validateCollectionBadge();const best=api.record(state,stats),next=api.nextBadge(state,stats),occasions=api.occasions(state,stats);
 if(!section){section=make('div','reader-collection');section.id='readerCollection';(founderBlock||history||freeze)?.after(section);if(!section.isConnected)p.append(section)}
 section.hidden=false;const sig=JSON.stringify([uid(),earned,next,state?.ready,best,occasions,stats?.awardDates]);if(signature===sig)return;signature=sig;
 const title=make('h3','','Mes badges.');section.replaceChildren(title);
 if(!state?.verified||!state.ready||!stats){section.append(make('p','','Synchronisation de votre collection…'));return}
 const dates=stats.awardDates||{};const order=[...earned].sort((a,b)=>String(dates[b.id]||'').localeCompare(String(dates[a.id]||''))||(b.id==='founder'?1:a.id==='founder'?-1:0));const latest=order[0];
 const details=make('details','profile-setting collector-disclosure');details.open=expanded;const summary=make('summary','first-day-badge collector-summary');
 if(latest)summary.append(badgeArt(latest));else {const placeholder=make('div','collector-empty-icon','✦');placeholder.setAttribute('aria-hidden','true');summary.append(placeholder)}
 const copy=make('span','collector-summary-copy');copy.append(make('strong','',latest?.name||'Votre collection'),make('small','',earned.length+' badge'+(earned.length===1?'':'s')+' obtenu'+(earned.length===1?'':'s')));summary.append(copy,make('i'));details.append(summary);
 const body=make('div','profile-setting-content collector-disclosure-content');
 const grid=make('div','collector-list');for(const b of order){const cell=make('button','collector-list-row');cell.type='button';const info=make('span','collector-summary-copy');info.append(make('strong','',b.name),make('small','',b.id==='founder'?'Édition limitée':b.material+' · '+b.rarity));cell.append(badgeArt(b),info,make('span','founder-chevron','›'));cell.onclick=()=>showBadge(b);grid.append(cell)}if(order.length)body.append(grid);
 if(next){const progress=make('div','collector-progress');const top=make('div','collector-progress-label');top.append(make('strong','','Prochain palier de série'),make('span','',best+' / '+next.n+' j'));const track=make('div','collector-progress-track'),fill=make('i');fill.style.width=Math.min(100,best/next.n*100)+'%';track.append(fill);progress.append(top,track);body.append(progress)}
 const locked=occasions.filter(x=>!x.earned);if(locked.length){const future=make('div','collector-locked-list');for(const b of locked){const row=make('div','collector-locked-row'),icon=make('span','collector-lock');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/></svg>';const info=make('div','collector-locked-copy');info.append(make('strong','',b.name),make('small','',b.description));row.append(icon,info);if(b.target>1)row.append(make('span','collector-locked-count',b.progress+' / '+b.target));future.append(row)}body.append(make('h4','collector-locked-title','À débloquer'),future)}
 details.append(body);details.addEventListener('toggle',()=>{expanded=details.open});section.append(details);W.TIVI5_PROFILE_ACCORDION?.(details);
}
let favoriteSignature='',favoriteAnchorRestored=false;
function favoriteProfile(){const p=$('profileDashboard');if(!p)return;let section=$('readerFavorites');if(!enabled()){if(section)section.hidden=true;favoriteSignature='';return}if(!section){section=make('div','reader-collection reader-favorites');section.id='readerFavorites';const anchor=p.querySelector('.profile-settings-title')||p.querySelector('.profile-setting');if(anchor?.parentElement===p)anchor.before(section);else{const stats=p.querySelector('.profile-stat-section');if(stats?.parentElement===p)stats.after(section);else p.prepend(section)}}section.hidden=false;const list=items(true),sig=JSON.stringify([uid(),list,W.TIVI5_FAVORITES_STATUS]);if(sig===favoriteSignature)return;favoriteSignature=sig;const title=make('h3','','Mes articles enregistrés.');title.id='readerFavoritesTitle';section.setAttribute('aria-labelledby',title.id);section.replaceChildren(title,make('p','',list.length?list.length+' article'+(list.length===1?'':'s')+' enregistré'+(list.length===1?'':'s'):'Retrouvez ici les articles que vous aimez.'));const grid=make('div','hub-favorite-list');for(const item of list){const wrap=make('div','hub-favorite-row'),a=make(item.kind==='unavailable'?'div':'a','hub-favorite-link');if(item.kind!=='unavailable')a.href=href(item)+(item.kind==='daily'?'&from=profile':'');a.append(make('small','',item.kind==='daily'?'Les 5 essentiels':item.kind==='check'?'Vérification':item.kind==='unavailable'?'Favori conservé':'Campagne'),make('strong','',item.title));if(item.date)a.append(make('span','',item.date));wrap.append(a,heart(item.ref));grid.append(wrap)}section.append(grid);if(!favoriteAnchorRestored&&location.hash==='#readerFavorites'&&location.pathname.startsWith('/profil')){favoriteAnchorRestored=true;requestAnimationFrame(()=>section.scrollIntoView({block:'start',behavior:'instant'}))}if(W.TIVI5_FAVORITES_STATUS)section.append(make('small','',W.TIVI5_FAVORITES_STATUS))}
function update(){D.querySelectorAll('.tivi5-favorite-heart').forEach(paint);favoriteProfile();profile()}
W.TIVI5_COLLECTION={ids,items,href,heart,attach,toggle,face,showBadge,update,clean,receive,enableDismiss};
for(const e of ['tivi5-favorites-changed','tivi5-hub-account','tivi5-series-state','tivi5-hub-ready','tivi5-widget-preview-changed','tivi5-editorial-updated','tivi5-candidate-access','tivi5-route-changed','tivi5-pack-sync-released'])W.addEventListener(e,update);
W.addEventListener('tivi5-launch-account',()=>queueMicrotask(update));
function mountProfileObserver(){const p=$('profileDashboard');if(p)new MutationObserver(()=>update()).observe(p,{attributes:true,attributeFilter:['hidden']});update()}if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',mountProfileObserver,{once:true});else mountProfileObserver();
W.addEventListener('storage',e=>{if(e.key===key()){W.dispatchEvent(new Event('tivi5-favorites-changed'))}});
})();
