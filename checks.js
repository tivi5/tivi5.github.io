(()=>{'use strict';
const q=id=>document.getElementById(id),section=q('presidential'),feature=section?.querySelector('[data-election-feature="checks"]'),page=q('checksPage'),feed=q('checksFeed'),reader=q('checksReader'),list=q('checksList'),back=q('checksBack'),wait=q('checksWait'),filters=q('checksFilters');if(!feature||!page)return;
// Smooth disclosure panels share one implementation, including keyboard activation.

for(const details of document.querySelectorAll('.checks-method,.poll-method')){
 const summary=details.querySelector('summary');if(!summary)continue;
 const clip=document.createElement('div'),inner=document.createElement('div');clip.className='method-clip';inner.className='method-content';
 for(const child of [...details.children])if(child!==summary)inner.append(child);clip.append(inner);details.append(clip);
 let animation=null,wanted=details.open;
 summary.addEventListener('click',e=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!clip.animate){wanted=!details.open;return;}
  e.preventDefault();wanted=!wanted;const from=clip.getBoundingClientRect().height;animation?.cancel();animation=null;
  if(wanted)details.open=true;
  const to=wanted?inner.getBoundingClientRect().height:0;
  clip.style.height=from+'px';clip.style.overflow='hidden';
  animation=clip.animate([{height:from+'px',opacity:wanted ? .35 : 1},{height:to+'px',opacity:wanted?1:0}],{duration:320,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});
  const run=animation;run.onfinish=()=>{if(animation!==run)return;animation=null;if(!wanted)details.open=false;run.cancel();clip.style.height='';clip.style.overflow='';};
 });
}

const path='/presidentielle/verifications/',root='/presidentielle/',route=()=>/^\/presidentielle\/verifications(?:\/index\.html|\/)?$/.test(location.pathname),labels={'vrai':'Vrai','a-nuancer':'À nuancer','trompeur':'Trompeur','faux':'Faux','inverifiable':'Invérifiable'},reduced=matchMedia('(prefers-reduced-motion: reduce)');
const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n};
const url=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}};
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v));
const date=v=>validDate(v)?new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'}).format(new Date(v+'T12:00:00Z')):'Date non précisée';
const items=()=>{const d=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value])),day=d.year+'-'+d.month+'-'+d.day;return (window.TIVI5_CHECKS||[]).filter(s=>s.id&&validDate(s.date)&&s.date<=day&&validDate(s.claimDate)&&s.claimDate<=s.date&&Object.hasOwn(labels,s.verdict)&&s.title&&s.claim&&s.speaker&&s.context&&s.analysis&&s.limits&&s.claimSource?.label&&url(s.claimSource.url)&&Array.isArray(s.sources)&&new Set(s.sources.map(x=>url(x.url))).size>=2&&s.sources.every(x=>x.label&&url(x.url)&&validDate(x.date))).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id))};
function badge(s){const b=el('span','checks-verdict',labels[s.verdict]);b.dataset.verdict=s.verdict;return b}
function anchor(label,href,cls){const a=el('a',cls,label);a.href=href;return a}
function external(label,href){const a=anchor(label,url(href));a.target='_blank';a.rel='noopener noreferrer';return a}
let filter='all',signature='',scroll=0,previous='';

function imageInfo(s){
 const c=s.imageCredit;if(!url(s.image)||!c?.author||!c?.license||!url(c.url)||!url(c.licenseUrl))return null;
 return {src:url(s.image),...c};
}
function visual(s,cls){
 const wrap=el('div',cls),info=imageInfo(s);wrap.dataset.verdict=s.verdict;
 if(info){
  const img=el('img','check-photo');img.src=info.src;img.alt=info.caption||'';img.decoding='async';img.loading=cls==='check-cover-media'?'eager':'lazy';img.referrerPolicy='no-referrer';
  img.onerror=()=>{img.remove();wrap.classList.remove('has-photo')};wrap.classList.add('has-photo');wrap.append(img);
 }
 return wrap;
}
window.TIVI5_CHECK_LATEST=()=>!feature.hidden&&!section.hidden?items()[0]||null:null;
function renderFeed(all){
 if(filter!=='all'&&!all.some(s=>s.verdict===filter))filter='all';
 filters.replaceChildren();filters.hidden=!all.length;
 for(const [id,label] of [['all','Toutes'],...Object.entries(labels)]){
  if(id!=='all'&&!all.some(s=>s.verdict===id))continue;
  const b=el('button','checks-filter',label);b.type='button';b.setAttribute('aria-pressed',String(filter===id));b.onclick=()=>{filter=id;renderFeed(all)};filters.append(b);
 }
 list.replaceChildren();
 if(!all.length){
  const empty=el('div','checks-empty');empty.append(el('strong','','Les faits d’abord.'),el('p','','Les premières vérifications seront publiées dès que les preuves auront été suffisamment recoupées.'));list.append(empty);return;
 }
 for(const [i,s] of all.filter(s=>filter==='all'||s.verdict===filter).entries()){
  const a=anchor('',path+'?check='+encodeURIComponent(s.id),'checks-card');a.dataset.checkId=s.id;
  const media=visual(s,'check-card-media'),content=el('div','check-card-content'),meta=el('div','check-card-meta');
  meta.append(el('span','',date(s.date)));
  content.append(badge(s),el('h3','',s.title),meta);
  
  a.append(media,content);list.append(a);
  if(!reduced.matches)a.animate?.([{opacity:0,transform:'translateY(16px) scale(.98)'},{opacity:1,transform:'none'}],{duration:480,delay:Math.min(i*65,250),easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});
 }
}

let deckCleanup=()=>{};
// Dedicated numeric animation: each digit has a fixed one-line viewport.
// Never invoke the global booster number animation or create a transient oversized number.
function numberRoll(value){
 const n=el('strong','check-key-number');const raw=String(value);n.setAttribute('aria-label',raw);
 const row=el('span','check-number-row');row.setAttribute('aria-hidden','true');
 const strips=[];
 for(const ch of raw){
  if(!/[0-9]/.test(ch)){row.append(el('span','check-number-char',ch));continue;}
  const digit=Number(ch),column=el('span','check-number-column'),strip=el('span','check-number-strip');
  for(const d of [(digit+8)%10,(digit+9)%10,digit])strip.append(el('span','check-number-glyph',String(d)));
  column.append(strip);row.append(column);strips.push(strip);
 }
 n.append(row);
 let played=false;
 const play=()=>{if(played)return;played=true;if(reduced.matches)return;strips.forEach((strip,i)=>strip.animate?.([{transform:'translateY(0)'},{transform:'translateY(-66.6667%)'}],{duration:540+i*20,delay:Math.min(i*45,180),easing:'cubic-bezier(.16,.85,.25,1)',fill:'backwards'}));};
 return {n,play};
}

function renderReader(s){
 deckCleanup();reader.replaceChildren();reader.classList.add('check-on-cover');reader.classList.remove('check-on-last');
 const info=imageInfo(s),top=el('div','check-reader-top'),close=anchor('',path,'check-reader-close');close.setAttribute('aria-label','Retour aux vérifications');
 const progress=el('div','check-progress');top.append(close,progress);
 const rail=el('div','check-rail');rail.tabIndex=0;rail.setAttribute('aria-label','Article de vérification');
 const pages=[];
 function panel(label,cls=''){
  const p=el('div','check-page '+cls);p.setAttribute('role','group');p.dataset.page=String(pages.length);const inner=el('div','check-panel-inner');
  if(label)inner.append(el('div','check-kicker',label));p.append(inner);rail.append(p);pages.push(p);return {p,inner};
 }
 const cover=panel('','check-cover');cover.p.prepend(visual(s,'check-cover-media'));
 cover.inner.append(badge(s),el('h2','',s.title),el('div','check-cover-meta',date(s.date)));
 if(info)cover.inner.append(el('span','check-cover-caption',/archive/i.test(info.caption)?'Photo d’archive':'Photo d’illustration'));
 const statement=panel('La déclaration','check-statement');
 statement.inner.append(el('blockquote','check-quote-text',s.claim),el('p','check-attribution',s.speaker+' · '+date(s.claimDate)),external(s.claimSource.label+' ↗',s.claimSource.url));
 const context=panel('Le contexte','check-context');context.inner.append(el('p','check-copy',s.context));let number=null;
 if(s.key?.value){const k=el('div','check-key-box');number=numberRoll(s.key.value);k.append(number.n,el('p','',s.key.context));context.inner.append(k);}
 const fact=panel('Le verdict','check-facts');fact.inner.append(badge(s),el('h3','','Ce que montrent les faits'),el('p','check-copy',s.analysis));
 const limits=panel('Les limites','check-limits');limits.inner.append(el('div','check-limit-box',s.limits));
 if(s.correction)limits.inner.append(el('h3','','Correction du '+date(s.updatedAt)),el('p','check-copy',s.correction));
 const sources=panel('Les sources','check-sources');
 for(const x of s.sources){const a=external(x.label+' ↗',x.url);a.className='check-source-link';a.append(el('small','',date(x.date)));sources.inner.append(a);}
 if(info){const credit=el('div','check-credit');credit.append(el('span','','Photo : '+info.author+' · '+info.caption+' · recadrage d’affichage.'),external('Image originale',info.url),external(info.license,info.licenseUrl));sources.inner.append(credit);}
 sources.inner.append(el('p','check-disclosure','Rédaction assistée par intelligence artificielle.'),anchor('Retour aux vérifications',path,'check-finish'));
 const controls=el('div','check-reader-controls'),next=el('button','check-reader-next');next.type='button';next.setAttribute('aria-label','Page suivante');const hint=el('span','check-reader-hint','Glisser vers le haut');next.append(el('span','check-reader-chevron'),hint);controls.append(next);
 reader.append(top,rail,controls);
 const segments=pages.map(()=>el('span','check-progress-segment'));progress.append(...segments);progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Progression de lecture');progress.setAttribute('aria-valuemin','1');progress.setAttribute('aria-valuemax',String(pages.length));
 let current=-1,frame=0;const mobile=matchMedia('(max-width: 700px)');let observer=null;if(number&&'IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){number.play();observer.disconnect();}},{threshold:.35});observer.observe(number.n);}
 function update(){
  frame=0;if(!mobile.matches)return;
  const pos=rail.scrollTop+rail.clientHeight*.36;let active=0;for(let i=0;i<pages.length;i++)if(pages[i].offsetTop<=pos)active=i;
  if(active===current)return;current=active;
  segments.forEach((b,i)=>b.classList.toggle('is-seen',i<=active));progress.setAttribute('aria-valuenow',String(active+1));reader.classList.toggle('check-on-cover',active===0);reader.classList.toggle('check-on-last',active===pages.length-1);
  hint.textContent=active===pages.length-1?'Terminer':active===0?'Glisser vers le haut':'';next.setAttribute('aria-label',active===pages.length-1?'Retour aux vérifications':'Page suivante');
  if(!reduced.matches){const inner=pages[active].querySelector('.check-panel-inner');[...inner.children].forEach((child,i)=>child.animate?.([{opacity:.25,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:440,delay:Math.min(i*45,180),easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));}
  if(context.p===pages[active]&&number&&!observer)number.play();
 }
 const onScroll=()=>{if(!frame)frame=requestAnimationFrame(update)};
 function go(i){if(i>=pages.length){navigate(path);return;}rail.scrollTo({top:pages[Math.max(0,i)].offsetTop,behavior:reduced.matches?'instant':'smooth'});}
 next.onclick=()=>go(current+1);
 let endGesture=null;
 rail.addEventListener('touchstart',e=>{endGesture=mobile.matches&&current===pages.length-1&&rail.scrollTop>=rail.scrollHeight-rail.clientHeight-8&&e.touches.length===1&&!e.target.closest('a,button')?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;},{passive:true});
 rail.addEventListener('touchend',e=>{const start=endGesture;endGesture=null;if(!start)return;const t=e.changedTouches[0];if(start.y-t.clientY>85&&Math.abs(t.clientX-start.x)<(start.y-t.clientY)*.6)navigate(path);},{passive:true});
 rail.addEventListener('touchcancel',()=>{endGesture=null;},{passive:true});
 rail.addEventListener('scroll',onScroll,{passive:true});mobile.addEventListener('change',onScroll);
 rail.addEventListener('keydown',e=>{if(!mobile.matches||e.target!==rail)return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();go(current+(['ArrowDown','PageDown'].includes(e.key)?1:-1));}});
 deckCleanup=()=>{cancelAnimationFrame(frame);observer?.disconnect();mobile.removeEventListener('change',onScroll);rail.removeEventListener('scroll',onScroll);};
 requestAnimationFrame(()=>{rail.scrollTop=0;update();if(!mobile.matches&&number&&!observer)number.play();});
}
function sync(){if(!route()||!section.classList.contains('active')){deckCleanup();page.hidden=true;wait.hidden=true;page.classList.remove('checks-reading');section.classList.remove('checks-route');signature='';return}section.classList.add('checks-route');if(section.hidden||feature.hidden||feature.dataset.routeReady!=='true'){page.hidden=true;wait.hidden=false;signature='';if(!section.hidden&&feature.hidden&&feature.dataset.routeReady==='true'){history.replaceState({tab:'presidential'},'',root);sync()}return}wait.hidden=true;page.hidden=false;const all=items(),id=new URLSearchParams(location.search).get('check'),s=all.find(x=>x.id===id),sig=JSON.stringify([id,s||all]);if(sig===signature)return;signature=sig;feed.hidden=!!s;reader.hidden=!s;page.classList.toggle('checks-reading',!!s);back.href=s?path:root;back.setAttribute('aria-label',s?'Retour aux vérifications':'Retour à la présidentielle');if(s){renderReader(s);previous=s.id}else{deckCleanup();renderFeed(all);if(previous){const old=previous;previous='';requestAnimationFrame(()=>{window.scrollTo(0,scroll);Array.from(list.querySelectorAll('a')).find(a=>a.dataset.checkId===old)?.focus({preventScroll:true})})}}}
function navigate(href){const u=new URL(href,location.origin);if(!feed.hidden&&u.searchParams.has('check'))scroll=window.scrollY;history.pushState({tab:'presidential'},'',u.pathname+u.search);sync();if(u.searchParams.has('check')||u.pathname===root)window.scrollTo(0,0)}
let g=null,busy=false,suppress=0;
function click(e){if(performance.now()<suppress){e.preventDefault();return}const a=e.target.closest('a');if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0||a.origin!==location.origin||![path,root].includes(a.pathname))return;e.preventDefault();navigate(a.href)}
q('checksOpen').addEventListener('click',click);page.addEventListener('click',click);
function clear(){g=null;busy=false;page.style.removeProperty('transform');page.style.removeProperty('opacity');page.style.removeProperty('transition')}
page.addEventListener('touchstart',e=>{if(busy||page.hidden||e.touches.length!==1||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,summary,button,#checksFilters'))return;const t=e.touches[0],end=reader.querySelector('.checks-end'),bottom=end&&end.getBoundingClientRect().bottom<=(window.visualViewport?.height||innerHeight)+30;const axis=!feed.hidden?'x':null;if(!axis||axis==='x'&&t.clientX<22)return;g={x:t.clientX,y:t.clientY,axis,t:performance.now(),active:false}},{passive:true});
page.addEventListener('touchmove',e=>{if(!g||busy||e.touches.length!==1)return;const t=e.touches[0],dx=t.clientX-g.x,dy=t.clientY-g.y,v=g.axis==='x'?dx:-dy,cross=g.axis==='x'?dy:dx;if(!g.active){if(v<-12||Math.abs(cross)>15&&Math.abs(cross)>v){g=null;return}if(v<15||v<Math.abs(cross)*1.5)return;g.active=true}if(e.cancelable)e.preventDefault();if(!reduced.matches){page.style.transform=g.axis==='x'?'translateX('+Math.min(innerWidth*.7,v*.8)+'px)':'translateY('+Math.max(-180,-v*.6)+'px)';page.style.opacity=String(Math.max(.68,1-v/900))}},{passive:false});
page.addEventListener('touchend',e=>{const s=g;g=null;if(!s?.active)return;const t=e.changedTouches[0],v=s.axis==='x'?t.clientX-s.x:s.y-t.clientY,ok=v>105||v>48&&v/Math.max(1,performance.now()-s.t)>.65;busy=true;suppress=performance.now()+400;const finish=()=>{clear();if(ok&&route()&&!page.hidden)navigate(s.axis==='x'?root:path)};if(reduced.matches){finish();return}page.style.transition='transform .23s cubic-bezier(.22,.8,.25,1),opacity .23s';page.style.transform=ok?(s.axis==='x'?'translateX(100vw)':'translateY(-180px)'):'none';page.style.opacity=ok?'0':'1';setTimeout(finish,230)},{passive:true});page.addEventListener('touchcancel',clear,{passive:true});window.addEventListener('popstate',()=>{clear();sync()});window.addEventListener('tivi5-route-changed',()=>{clear();sync()});window.addEventListener('tivi5-candidate-access',sync);sync();
// Editorial data changes without an application release: revalidate on entry, resume and every minute.
let refreshing=false,lastRefresh=0;
async function refreshChecks(force=false){
 if(!route()||document.hidden||page.hidden||refreshing||(!force&&Date.now()-lastRefresh<15000))return;
 refreshing=true;lastRefresh=Date.now();
 try{
  const res=await fetch('/checks-data.js?check='+Date.now(),{cache:'no-store',credentials:'same-origin'});
  if(!res.ok)return;
  const raw=await res.text(),m=raw.match(/^\s*window\.TIVI5_CHECKS\s*=\s*([\s\S]*?)\s*;?\s*$/);
  if(!m)return;
  const next=JSON.parse(m[1].replace(/;\s*$/,''));
  if(!Array.isArray(next)||next.some(x=>!x||typeof x!=='object'))return;
  if(JSON.stringify(next)!==JSON.stringify(window.TIVI5_CHECKS||[])){window.TIVI5_CHECKS=next;sync();}
 }catch{}finally{refreshing=false;}
}
window.addEventListener('tivi5-candidate-access',()=>refreshChecks());
window.addEventListener('tivi5-route-changed',()=>refreshChecks());
window.addEventListener('popstate',()=>refreshChecks());
window.addEventListener('pageshow',()=>refreshChecks(true));
window.addEventListener('online',()=>refreshChecks(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshChecks(true)});
page.addEventListener('click',()=>refreshChecks());
q('checksOpen').addEventListener('click',()=>refreshChecks());
setInterval(()=>refreshChecks(),60000);refreshChecks(true);
})();