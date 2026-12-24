(()=>{'use strict';
const section=document.getElementById('presidential'),tab=document.querySelector('nav.tabs button[data-tab="presidential"]');
if(!section||!tab)return;
const features=['campaign','checks','polls','candidates'];
const cards=Object.fromEntries(features.map(k=>[k,section.querySelector('[data-election-feature="'+k+'"]')]));
const key='tivi5-presidential-seen-v1';let seen={},pending={},owner='guest',ready=false,busy=false,lastSent='',retryAt=0,unreadState='';
function read(k){try{return clean(JSON.parse(localStorage.getItem(k)||'{}'))}catch{return {}}}
function clean(v){return Object.fromEntries(Object.entries(v||{}).filter(([k,s])=>features.includes(k)&&typeof s==='string'&&s.length<=256))}
const stateKey=()=>owner==='guest'?key:key+':'+owner;
const pendingKey=()=>stateKey()+':pending';
seen=read(stateKey());
const previewState={};let previousRoute='';
function save(){try{localStorage.setItem(stateKey(),JSON.stringify(seen));if(owner!=='guest')localStorage.setItem(pendingKey(),JSON.stringify(pending))}catch{}}
async function flush(){if(busy||!ready||owner==='guest'||!Object.keys(pending).length||!window.TIVI5_PRESIDENTIAL_SYNC)return;const id=owner,batch={...pending},raw=JSON.stringify(batch);if(raw===lastSent&&Date.now()<retryAt)return;lastSent=raw;retryAt=Date.now()+15000;busy=true;try{if(await window.TIVI5_PRESIDENTIAL_SYNC.save(batch)&&owner===id){for(const [k,v] of Object.entries(batch))if(pending[k]===v)delete pending[k];save()}}finally{busy=false;if(owner!==id||JSON.stringify(pending)!==raw)void flush()}}
function mark(k){const sig=snapshot(k);if(!sig||seen[k]===sig)return false;seen[k]=sig;if(owner!=='guest')pending[k]=sig;save();void flush();schedule();return true}
window.TIVI5_PRESIDENTIAL_SEEN={account(id,remote,loaded){id=id||'guest';if(owner!==id){owner=id;seen=read(stateKey());pending=id==='guest'?{}:read(pendingKey());previousRoute='';lastSent='';retryAt=0}if(!ready&&loaded)previousRoute='';ready=!!loaded;if(ready&&owner!=='guest'){const cloud=clean(remote);if(remote&&typeof remote==='object')seen={...cloud,...pending};else{pending={...seen,...pending};seen={...pending}}save();void flush()}schedule()},mark,isUnread(k){const sig=snapshot(k);return !!sig&&seen[k]!==sig}};
function hash(v){const s=JSON.stringify(v);let n=2166136261;for(let i=0;i<s.length;i++){n^=s.charCodeAt(i);n=Math.imul(n,16777619)}return (n>>>0).toString(36)}
function safeUrl(v){try{if(typeof v!=='string'||!v.trim())return '';const u=new URL(v,location.origin);return u.protocol==='https:'?u.href:''}catch{return ''}}
function el(tag,cls,value){const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n}
function timeLabel(date){try{return new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'))}catch{return ''}}
function visible(k){return !section.hidden&&!tab.hidden&&cards[k]&&!cards[k].hidden}
function getItems(k){try{return k==='campaign'?window.TIVI5_CAMPAIGN_ITEMS?.()||[]:window.TIVI5_CHECK_ITEMS?.()||[]}catch{return []}}
function snapshot(k){
 if(!visible(k))return null;
 if(k==='campaign'||k==='checks'){const items=getItems(k);return items.length?hash(items):null}
 if(k==='candidates'){const items=window.TIVI5_CANDIDATES;return Array.isArray(items)&&items.length?hash(items):null}
 const label=cards.polls.querySelector('.poll-archive-label')?.textContent?.trim(),rows=Array.from(document.querySelectorAll('#pollSwipe [data-score]')).map(x=>[x.dataset.score,x.getAttribute('aria-label')]);
 return label&&rows.length?hash([label,rows]):null;
}
function preview(k){
 const card=cards[k];if(!card)return;
 card.classList.add('presi-editorial');
 let a=card.querySelector('.presi-preview');
 if(!a){a=el('a','presi-preview');a.hidden=true;card.insertBefore(a,card.querySelector('.candidate-launch'))}
 const item=visible(k)?getItems(k)[0]:null,sig=item?hash(item):'';
 if(previewState[k]===sig)return;previewState[k]=sig;
 a.replaceChildren();a.hidden=!item;card.classList.toggle('has-preview',!!item);if(!item)return;
 a.href=k==='campaign'?'/presidentielle/campagne/?article='+encodeURIComponent(item.id):'/presidentielle/verifications/?check='+encodeURIComponent(item.id);
 const credit=item.imageCredit,src=safeUrl(item.image);
 if(src&&credit?.author&&credit?.license&&safeUrl(credit.url)&&safeUrl(credit.licenseUrl)){
  const visual=el('div','presi-preview-visual'),img=el('img');img.src=src;img.alt=credit.caption||'';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>visual.remove(),{once:true});
  visual.append(img,el('small','presi-preview-credit',credit.author+' · '+credit.license));a.append(visual);
 }
 const copy=el('div','presi-preview-copy'),t=el('time','',timeLabel(item.date));t.dateTime=item.date;copy.append(t,el('strong','',item.title));
 const intro=k==='campaign'?item.fact:item.claim;if(typeof intro==='string'&&intro.trim())copy.append(el('p','',intro));a.append(copy);
}
function route(){if(!section.classList.contains('active')||section.hidden||tab.hidden)return '';if(/^\/presidentielle\/campagne(?:\/|$)/.test(location.pathname))return 'campaign';if(/^\/presidentielle\/verifications(?:\/|$)/.test(location.pathname))return 'checks';if(/^\/presidentielle\/candidats(?:\/|$)/.test(location.pathname))return 'candidates';return 'home'}
function refresh(){
 preview('campaign');preview('checks');
 const r=route(),entering=r!==previousRoute,nowVisible=!document.hidden;
 let any=false;
 for(const k of features){
  const sig=snapshot(k);let unread=false;
  if(sig){
   if(nowVisible&&((entering&&(r==='home'||r===k))||((r==='home'||r===k)&&!seen[k])||(k==='polls'&&document.getElementById('pollResults')?.open))){
    if(owner==='guest'||ready)mark(k)
   }
   unread=seen[k]!==sig;any||=unread;
  }
  cards[k]?.classList.toggle('presi-unread',unread);
 }
 const nextState=features.map(k=>String(window.TIVI5_PRESIDENTIAL_SEEN.isUnread(k))).join('|');if(nextState!==unreadState){unreadState=nextState;window.dispatchEvent(new Event('tivi5-presidential-seen-changed'))}
 tab.classList.toggle('presi-unread',any);
 if(any)tab.setAttribute('aria-label','Présidentielle, nouveautés');else tab.removeAttribute('aria-label');
 previousRoute=r;
}
let queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh()})}
window.addEventListener('tivi5-route-changed',schedule);
window.addEventListener('tivi5-editorial-updated',schedule);
window.addEventListener('tivi5-candidate-access',schedule);
window.addEventListener('popstate',schedule);
window.addEventListener('storage',e=>{if(e.key!==stateKey())return;seen={...read(stateKey()),...pending};schedule()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
const observer=new MutationObserver(schedule);
observer.observe(section,{attributes:true,attributeFilter:['hidden','class']});observer.observe(tab,{attributes:true,attributeFilter:['hidden']});
for(const k of features)if(cards[k])observer.observe(cards[k],{attributes:true,attributeFilter:['hidden']});
const poll=document.getElementById('pollResults');if(poll)observer.observe(poll,{attributes:true,attributeFilter:['open']});
window.addEventListener('online',()=>{retryAt=0;void flush()});setInterval(()=>{if(!document.hidden){schedule();void flush()}},15000);window.dispatchEvent(new Event('tivi5-presidential-seen-ready'));schedule();
})();