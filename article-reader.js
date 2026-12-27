/* V127 — shared presidential reader. No network writes or editorial dependencies. */
(()=>{'use strict';
const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n};
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width: 700px)');
const easing='cubic-bezier(.2,.8,.2,1)',preloaded=new Map();
function preload(urls){
 if(navigator.connection?.saveData||document.hidden||navigator.onLine===false)return;
 const list=[...new Set(urls.filter(Boolean))].slice(0,3);
 const run=()=>{if(document.hidden||navigator.onLine===false)return;for(const raw of list){let u;try{u=new URL(raw,location.origin)}catch{continue}if(u.protocol!=='https:'||preloaded.has(u.href))continue;const img=new Image();img.decoding='async';img.referrerPolicy='no-referrer';preloaded.set(u.href,img);img.src=u.href;while(preloaded.size>12)preloaded.delete(preloaded.keys().next().value)}};
 if('requestIdleCallback' in window)requestIdleCallback(run,{timeout:1500});else setTimeout(run,180);
}
function create(reader,{path,returnLabel,id,kind}){
 reader.replaceChildren();reader.classList.add('tivi5-editorial-reader','check-on-cover');reader.classList.remove('check-on-last');
 const top=el('div','check-reader-top'),close=el('a','check-reader-close');close.href=path;close.setAttribute('aria-label',returnLabel);
 const progress=el('div','check-progress'),rail=el('div','check-rail');rail.tabIndex=0;rail.setAttribute('aria-label','Article '+(kind==='check'?'de vérification':'de campagne'));
 top.append(close,progress);const pages=[];
 function panel(label,cls=''){const p=el('div','check-page '+cls);p.setAttribute('role','group');p.dataset.page=String(pages.length);const inner=el('div','check-panel-inner');if(label)inner.append(el('div','check-kicker',label));p.append(inner);rail.append(p);pages.push(p);return {p,inner}}
 function mount({navigate,onActive}={}){
 const controls=el('div','check-reader-controls'),next=el('button','check-reader-next');next.type='button';const hint=el('span','check-reader-hint');next.append(el('span','check-reader-chevron'),hint);controls.append(next);
 const offline=el('div','editorial-offline','Connexion interrompue · lecture disponible');offline.setAttribute('role','status');offline.hidden=navigator.onLine!==false;
 reader.append(top,rail,controls,offline);window.TIVI5_COLLECTION?.attach(top,kind+':'+id);
 // One shared pair of controls: in the page header on desktop, over the cover on mobile.
 const header=reader.parentElement?.querySelector(':scope > .campaign-header');
 function placeControls(){if(!mobile.matches&&header){header.append(top);header.classList.add('editorial-actions-active')}else{header?.classList.remove('editorial-actions-active');reader.prepend(top)}}
 placeControls();mobile.addEventListener('change',placeControls);
 const segments=pages.map((_,i)=>{const seg=el('span','check-progress-segment'),fill=el('i');seg.style.setProperty('--segment-count',String(pages.length));seg.style.setProperty('--segment-index',String(i));fill.style.backgroundSize=pages.length*100+'% 100%';fill.style.backgroundPosition=pages.length===1?'0% 50%':i/(pages.length-1)*100+'% 50%';seg.append(fill);return seg});progress.append(...segments);progress.setAttribute('role','progressbar');progress.setAttribute('aria-label','Progression de lecture');progress.setAttribute('aria-valuemin','1');progress.setAttribute('aria-valuemax',String(pages.length));
 const key='tivi5-editorial-position:'+kind+':'+id;let current=-1,frame=0,dead=false,restoring=true,played=new Set(),endGesture=null,observer=null,animations=[],saveTimer=0,lastPosition=null;
 function offsets(){return pages.map(p=>p.offsetTop)}
 function lastIndex(a,fn){for(let i=a.length-1;i>=0;i--)if(fn(a[i]))return i;return -1}
 function save(){if(dead||restoring||reader.hidden)return;let pos=mobile.matches?rail.scrollTop:window.scrollY;const a=mobile.matches?offsets():pages.map(p=>p.getBoundingClientRect().top+window.scrollY);const index=Math.max(0,lastIndex(a,y=>y<=pos+4));lastPosition={page:index,offset:Math.max(0,pos-a[index]),mobile:mobile.matches};try{sessionStorage.setItem(key,JSON.stringify(lastPosition))}catch{}}
 function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(save,180)}
 function update(){
  frame=0;if(dead||!mobile.matches)return;
  const a=offsets(),y=rail.scrollTop,probe=y+rail.clientHeight*.33;let active=0;for(let i=0;i<a.length;i++)if(a[i]<=probe)active=i;
  // One fixed palette across the complete rail, including partially reached segments.
  const cursor=Math.max(0,lastIndex(a,v=>v<=y+2)),fraction=cursor===a.length-1?1:Math.max(0,Math.min(1,(y-a[cursor])/(a[cursor+1]-a[cursor]||1)));
  const amount=Math.min(pages.length,cursor+1+fraction);
  segments.forEach((s,i)=>s.style.setProperty('--segment-fill',String(Math.max(0,Math.min(1,amount-i)))));
  progress.setAttribute('aria-valuenow',String(active+1));reader.classList.toggle('check-on-cover',active===0);reader.classList.toggle('check-on-last',active===pages.length-1);
  hint.textContent=active===pages.length-1?'Glissez vers le haut pour fermer':active===0?'Glisser vers le haut':'';next.setAttribute('aria-label',active===pages.length-1?returnLabel:'Page suivante');
  if(active===current)return;const previous=current;current=active;
  animations.forEach(a=>a.cancel());animations=[];
  if(previous>=0&&!restoring&&!reduced.matches&&!played.has(active)&&!document.hidden){const inner=pages[active].querySelector('.check-panel-inner');animations=[...inner.children].map((child,i)=>child.animate?.([{opacity:.7,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:280,delay:Math.min(i*25,100),easing,fill:'backwards'})).filter(Boolean)}
  played.add(active);onActive?.(active);
  if(previous>=0&&!restoring&&Math.abs(active-previous)===1)window.TIVI5_HAPTIC?.('article');
 }
 function onScroll(){if(!frame)frame=requestAnimationFrame(update);queueSave()}
 function finish(){clearTimeout(saveTimer);try{sessionStorage.removeItem(key)}catch{}restoring=true;navigate?.(path)}
 function go(i){if(i>=pages.length){finish();return}rail.scrollTo({top:pages[Math.max(0,i)].offsetTop,behavior:reduced.matches?'auto':'smooth'})}
 next.onclick=()=>go(Math.max(0,current)+1);
 rail.addEventListener('touchstart',e=>{endGesture=mobile.matches&&current===pages.length-1&&rail.scrollTop>=rail.scrollHeight-rail.clientHeight-8&&e.touches.length===1&&!e.target.closest('a,button')?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true});
 rail.addEventListener('touchend',e=>{const start=endGesture;endGesture=null;const t=e.changedTouches[0];if(start&&t&&start.y-t.clientY>85&&Math.abs(t.clientX-start.x)<(start.y-t.clientY)*.6)finish()},{passive:true});
 rail.addEventListener('touchcancel',()=>{endGesture=null},{passive:true});
 rail.addEventListener('keydown',e=>{if(!mobile.matches||e.target!==rail)return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();go(Math.max(0,current)+(['ArrowDown','PageDown'].includes(e.key)?1:-1))}});
 reader.addEventListener('click',clearClose,true);top.addEventListener('click',clearClose,true);function clearClose(e){const a=e.target.closest('a');if(a&&a.origin===location.origin&&a.pathname===path&&!a.search){clearTimeout(saveTimer);try{sessionStorage.removeItem(key)}catch{}restoring=true}}
 const network=()=>{offline.hidden=navigator.onLine!==false};const visibility=()=>{if(document.hidden)save();else network()};
 rail.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',visibility);window.addEventListener('online',network);window.addEventListener('offline',network);mobile.addEventListener('change',onScroll);
 if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)onActive?.(Number(entry.target.dataset.page))},{threshold:.35});pages.forEach(p=>observer.observe(p))}
 requestAnimationFrame(()=>{if(dead)return;let old=null;try{old=JSON.parse(sessionStorage.getItem(key))}catch{}if(old&&Number.isInteger(old.page)&&pages[old.page]){if(mobile.matches)rail.scrollTop=pages[old.page].offsetTop+(old.mobile?Math.max(0,Number(old.offset)||0):0);else window.scrollTo(0,pages[old.page].getBoundingClientRect().top+window.scrollY+(!old.mobile?Math.max(0,Number(old.offset)||0):0))}
 else if(mobile.matches)rail.scrollTop=0;update();restoring=false;if(!mobile.matches)onActive?.(0)});
 return ()=>{mobile.removeEventListener('change',placeControls);header?.classList.remove('editorial-actions-active');top.remove();save();dead=true;clearTimeout(saveTimer);cancelAnimationFrame(frame);observer?.disconnect();animations.forEach(a=>a.cancel());reader.removeEventListener('click',clearClose,true);top.removeEventListener('click',clearClose,true);rail.removeEventListener('scroll',onScroll);window.removeEventListener('scroll',onScroll);window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',network);window.removeEventListener('offline',network);mobile.removeEventListener('change',onScroll)}
 }
 return {panel,mount,pages,rail}
}
window.TIVI5_EDITORIAL_READER={create,preload};
if('IntersectionObserver'in window){
 const seen=new WeakSet(),io=new IntersectionObserver(entries=>{for(const e of entries)e.target.classList.toggle('tivi5-motion-offscreen',!e.isIntersecting)},{rootMargin:'60px'});
 const scan=node=>{if(node.nodeType!==1)return;const candidates=[...(node.matches('.hub-wx-scene')?[node]:[]),...node.querySelectorAll('.hub-wx-scene')];for(const d of candidates)if(!seen.has(d)){seen.add(d);io.observe(d)}};
 const start=()=>{scan(document.body);new MutationObserver(records=>{for(const r of records){for(const node of r.addedNodes)scan(node);for(const node of r.removedNodes)if(node.nodeType===1){if(!node.isConnected){if(node.matches('.hub-wx-scene')){io.unobserve(node);seen.delete(node)}for(const s of node.querySelectorAll('.hub-wx-scene')){io.unobserve(s);seen.delete(s)}}}}}).observe(document.body,{subtree:true,childList:true})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}
function tabVisibility(){document.documentElement.classList.toggle('tivi5-motion-background',document.hidden)}
document.addEventListener('visibilitychange',tabVisibility);tabVisibility();
})();