// Optional first-party audience. Anonymous Auth is isolated from reader accounts.
import {firebaseConfig} from '../firebase-config.js';
import {initializeApp,getApps} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,setPersistence,browserLocalPersistence,signInAnonymously,deleteUser,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDocFromServer,runTransaction,serverTimestamp,deleteDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const KEY='tivi5-audience-choice-v1',READS='tivi5-guest-reads-v1',NAME='tivi5-guest-audience';
const clean=a=>Array.isArray(a)?[...new Set(a.filter(i=>Number.isInteger(i)&&i>=0&&i<5))].sort((a,b)=>a-b):[];
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let installed=false;
export function installGuestAudience(mainAuth,mainDb,getConfirmed){
 if(installed)return;installed=true;
 let enabled=false,known=false,verified=false,choice=get(KEY),pending=[],pendingDay=day(),busy=false,again=false,guestAuth=null,guestDb=null,banner=null,footer=null,configBusy=false,configAt=0,epoch=0,lastSent=0,lastSentDay='',manual=false;
 function resetDay(){if(pendingDay!==day()){pendingDay=day();pending=[];lastSent=0;lastSentDay=''}}
 function localReads(){try{const d=JSON.parse(get(READS)||'null');return d?.day===day()?clean(d.indexes):[]}catch{return []}}
 function remember(indexes){return put(READS,JSON.stringify({day:day(),indexes:clean(indexes)}))}
 function permitted(){return enabled&&known&&!verified&&navigator.globalPrivacyControl!==true}
 function updateUI(){
  if(footer)footer.hidden=!enabled||navigator.globalPrivacyControl===true;
  if(banner)banner.hidden=!enabled||navigator.globalPrivacyControl===true||(!manual&&(!permitted()||choice!==null||!pending.length||!!document.querySelector('dialog[open]')));
 }
 async function guest(create=true){
  if(!guestAuth){
   const app=getApps().find(a=>a.name===NAME)||initializeApp(firebaseConfig,NAME);
   guestAuth=getAuth(app);guestDb=getFirestore(app);await setPersistence(guestAuth,browserLocalPersistence);await guestAuth.authStateReady();
  }
  if(!guestAuth.currentUser&&create)await signInAnonymously(guestAuth);
  const u=guestAuth.currentUser;return u?.isAnonymous?u:null;
 }
 const refFor=(u,d)=>doc(guestDb,'guestReadings',d+'_'+u.uid);
 async function config(){
  if(configBusy||Date.now()-configAt<300000)return;configBusy=true;configAt=Date.now();
  try{const s=await getDocFromServer(doc(mainDb,'audienceConfig','public'));const v=s.data();enabled=s.exists()&&v.enabled===true&&/^\d{4}-\d{2}-\d{2}$/.test(v.startDate)&&v.startDate<=day();}catch{enabled=false}
  finally{configBusy=false;updateUI();if(enabled&&choice==='yes')flush();}
 }
 function queue(d){
  if(d?.eligible!==true||d.date!==day()||!Number.isInteger(d.index)||d.index<0||d.index>4||verified||navigator.globalPrivacyControl===true)return;
  resetDay();pending=clean([...pending,d.index]);updateUI();if(choice==='yes'&&known)flush();
 }
 async function flush(){
  if(!permitted()||choice!=='yes'||get(KEY)!=='yes')return;
  if(busy){again=true;return}
  resetDay();const indexes=clean([...localReads(),...pending]);if(!indexes.length||!remember(indexes))return;
  if(lastSentDay===day()&&lastSent>=indexes.length)return;
  busy=true;const d=day(),n=epoch;
  try{
   const u=await guest();if(!u||n!==epoch||verified||get(KEY)!=='yes'||d!==day())return;
   await runTransaction(guestDb,async tx=>{
    const ref=refFor(u,d),old=await tx.get(ref);
    if(n!==epoch||verified||get(KEY)!=='yes'||d!==day())return;
    if((old.data()?.count||0)<indexes.length)tx.set(ref,{day:d,count:indexes.length,updatedAt:serverTimestamp()});
   });
   lastSentDay=d;lastSent=indexes.length;
  }catch{}finally{busy=false;if(again){again=false;queueMicrotask(flush)}if(verified)reconcile()}
 }
 async function reconcile(){
  if(!enabled||!verified||busy||choice!=='yes'||get(KEY)!=='yes')return;
  const local=localReads(),actual=clean(getConfirmed?.()||[]);
  if(!local.length||!local.every(i=>actual.includes(i)))return;
  busy=true;const d=day(),n=epoch;
  try{const u=await guest(false);if(u&&n===epoch&&verified&&d===day()){await deleteDoc(refFor(u,d));if(n===epoch){pending=[];remember([]);lastSent=0;lastSentDay='';}}}catch{}finally{busy=false}
 }
 async function choose(value){
  const previous=choice;if(!put(KEY,value))return;choice=value;manual=false;epoch++;updateUI();
  if(value==='yes'){flush();return}
  pending=[];lastSent=0;lastSentDay='';
  if(previous==='yes'||guestAuth||localReads().length){
   try{const u=await guest(false);if(u){for(let i=0;i<7;i++){const t=new Date(day()+'T12:00:00Z');t.setUTCDate(t.getUTCDate()-i);await deleteDoc(refFor(u,t.toISOString().slice(0,10)))}await deleteUser(u)}}catch{}
  }
  try{localStorage.removeItem(READS)}catch{}
 }
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='glass-btn';b.textContent=label;b.onclick=fn;return b;}
 function mount(){
  const links=document.querySelector('.tivi5-footer .trust-links');if(!links)return;
  footer=button('Mesure d’audience',()=>{manual=true;updateUI()});footer.hidden=true;footer.style.cssText='font-size:12px;padding:7px 12px';links.append(footer);
  banner=document.createElement('aside');banner.hidden=true;banner.setAttribute('aria-label','Mesure de lecture facultative');banner.className='tivi5-guest-consent';
  banner.style.cssText='position:fixed;z-index:90;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(90%,420px);box-sizing:border-box;padding:16px;border:1px solid #8098bd80;border-radius:24px;background:var(--bg,#f4f3ec);color:var(--fg,#092052);box-shadow:0 10px 40px #102e5c33;backdrop-filter:blur(20px)';
  const h=document.createElement('strong');h.textContent='Aider TIVI5 à mesurer ses lectures ?';
  const p=document.createElement('p');p.style.cssText='font-size:13px;margin:8px 0 12px;line-height:1.45';p.textContent='Facultatif. Si vous avez 15 ans ou plus, vous pouvez partager le nombre de cartes lues sans compte, via Firebase. Aucun suivi publicitaire. Vous pouvez changer d’avis à tout moment.';
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;justify-content:center;flex-wrap:wrap';
  actions.append(button('Refuser',()=>choose('no')),button('Accepter',()=>choose('yes')));
  const a=document.createElement('a');a.href='/confidentialite.html';a.textContent='Vie privée';a.style.cssText='display:block;text-align:center;margin-top:8px;font-size:12px';
  banner.append(h,p,actions,a);document.body.append(banner);
 }
 function account(u){known=true;const next=!!u?.emailVerified;if(next!==verified){epoch++;verified=next;if(verified){reconcile()}else{pending=[];lastSent=0;lastSentDay='';}}updateUI();if(!verified&&choice==='yes')flush()}
 onAuthStateChanged(mainAuth,account);
 window.addEventListener('tivi5-audience-read',ev=>queue(ev.detail));
 window.addEventListener('tivi5-series-state',()=>{if(verified)reconcile()});
 const resume=()=>{if(!document.hidden){config();updateUI();if(choice==='yes'){if(verified)reconcile();else flush()}}};
 window.addEventListener('online',resume);window.addEventListener('pageshow',resume);window.addEventListener('storage',e=>{if(e.key===KEY){choice=get(KEY);epoch++;manual=false;updateUI();if(choice==='yes')flush();}});
 document.addEventListener('visibilitychange',resume);document.addEventListener('close',updateUI,true);
 mount();config();
 for(const d of window.TIVI5_AUDIENCE_BUFFER||[])queue(d);window.TIVI5_AUDIENCE_BUFFER=[];window.TIVI5_AUDIENCE_READY=true;
}
