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
 let enabled=false,known=false,verified=false,choice=get(KEY),pending=[],pendingDay=day(),busy=false,again=false,guestAuth=null,guestDb=null,banner=null,footer=null,configBusy=false,configAt=0,epoch=0,lastSent=0,lastSentDay='',manual=false,dismissed=false,profileRow=null,profileControl=null,profileStatus=null,panelTitle=null,panelCopy=null,choiceStatus=null,panelOpen=false,panelAnimation=null,opener=null;
 function resetDay(){if(pendingDay!==day()){pendingDay=day();pending=[];lastSent=0;lastSentDay=''}}
 function localReads(){try{const d=JSON.parse(get(READS)||'null');return d?.day===day()?clean(d.indexes):[]}catch{return []}}
 function remember(indexes){return put(READS,JSON.stringify({day:day(),indexes:clean(indexes)}))}
 function permitted(){return enabled&&known&&!verified&&navigator.globalPrivacyControl!==true}
 const panelState={opacity:1,transform:'translate(-50%,0) scale(1)'};
 const panelRest={opacity:0,transform:'translate(-50%,16px) scale(.97)'};
 function setPanel(open){
  if(!banner)return;
  footer?.setAttribute('aria-expanded',String(open&&opener===footer));
  profileControl?.setAttribute('aria-expanded',String(open&&opener===profileControl));
  if(open===panelOpen)return;
  panelOpen=open;
  const restoreFocus=!open&&banner.contains(document.activeElement)&&opener;
  const hidden=banner.hidden;
  const from=hidden?panelRest:{opacity:getComputedStyle(banner).opacity,transform:getComputedStyle(banner).transform};
  panelAnimation?.cancel();panelAnimation=null;
  banner.inert=!open;
  banner.setAttribute('aria-hidden',String(!open));
  if(open)banner.hidden=false;
  if(restoreFocus&&!restoreFocus.hidden)restoreFocus.focus({preventScroll:true});
  const finish=()=>{
   if(open!==panelOpen)return;
   if(!open){banner.hidden=true;opener=null;}
  };
  if(!banner.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){finish();return}
  const animation=banner.animate([from,open?panelState:panelRest],{duration:open?340:230,easing:open?'cubic-bezier(.2,1.22,.35,1)':'cubic-bezier(.4,0,.7,1)',fill:'both'});
  panelAnimation=animation;
  animation.onfinish=()=>{if(panelAnimation!==animation)return;finish();animation.cancel();panelAnimation=null;};
 }
 function updateUI(){
  const allowed=enabled&&navigator.globalPrivacyControl!==true;
  if(footer)footer.hidden=!allowed||verified;
  if(profileRow)profileRow.hidden=!allowed||!verified;
  const status=choice==='yes'?'Autorisée':choice==='no'?'Refusée':'Non définie';
  if(profileStatus)profileStatus.textContent=status+' sur cet appareil';
  if(choiceStatus){choiceStatus.hidden=choice===null;choiceStatus.textContent='Mesure '+status.toLowerCase()+' sur cet appareil.';}
  if(panelTitle)panelTitle.textContent=manual?'Mesure d’audience':'Aider TIVI5 à mesurer ses lectures ?';
  if(panelCopy)panelCopy.textContent=verified?'Ce réglage concerne uniquement vos lectures sans compte sur cet appareil. Vos lectures connectées restent enregistrées dans votre espace personnel.':'Facultatif. Si vous avez 15 ans ou plus, vous pouvez partager le nombre de cartes lues sans compte, via Firebase. Aucun suivi publicitaire. Vous pouvez changer d’avis à tout moment.';
  setPanel(allowed&&(manual||(permitted()&&choice===null&&!dismissed&&pending.length>0&&!document.querySelector('dialog[open]'))));
 }
 function openSettings(trigger){opener=trigger;manual=true;updateUI();if(panelOpen)panelTitle?.focus({preventScroll:true});}
 function dismissPanel(){manual=false;dismissed=true;updateUI();}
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
  const previous=choice;if(!put(KEY,value))return;choice=value;manual=false;dismissed=true;epoch++;updateUI();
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
  const style=document.createElement('style');style.textContent=`
   .tivi5-footer .trust-links{align-items:center}
   .tivi5-footer .trust-links .tivi5-audience-link{appearance:none;background:none;border:0;box-shadow:none;padding:0;margin:0;color:var(--fg-dim);font:inherit;font-weight:600;font-size:12px;line-height:inherit;text-align:center;cursor:pointer}
   .tivi5-footer .trust-links .tivi5-audience-link:hover{text-decoration:underline}
   .tivi5-guest-consent{position:fixed;z-index:90;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translate(-50%,0) scale(1);width:min(90%,420px);box-sizing:border-box;padding:19px;border:1px solid var(--border2,#8098bd80);border-radius:24px;background:var(--bg,#f4f3ec);color:var(--fg,#092052);box-shadow:0 12px 40px #102e5c33,inset 0 1px 0 var(--border2);backdrop-filter:blur(20px);max-height:calc(100dvh - 112px);overflow:auto}
   .tivi5-guest-consent .audience-title-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
   .tivi5-guest-consent .audience-title-row strong{font-size:16px;line-height:1.3}
   .tivi5-guest-consent .audience-close{appearance:none;display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border-radius:50%;background:var(--surface2);color:var(--fg);border:1px solid var(--border2);box-shadow:inset 0 1px 2px var(--border2);padding:0;font:inherit;font-size:23px;line-height:1;cursor:pointer}
   .tivi5-guest-consent .audience-copy{font-size:13px;margin:9px 0 12px;line-height:1.5;color:var(--fg-dim)}
   .tivi5-guest-consent .audience-choice-status{font-size:12px;font-weight:600;margin:0 0 12px;color:var(--fg-dim)}
   .tivi5-guest-consent .audience-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
   .tivi5-guest-consent .audience-actions button{flex:1;min-width:100px;margin:0}
   .tivi5-guest-consent .audience-policy{display:block;text-align:center;margin-top:12px;font-size:12px;color:var(--fg-dim)}
   .tivi5-guest-consent :focus-visible,.tivi5-audience-link:focus-visible{outline:2px solid #4197fb;outline-offset:3px}
  `;document.head.append(style);
  footer=button('Mesure d’audience',()=>openSettings(footer));footer.className='tivi5-audience-link';footer.hidden=true;footer.setAttribute('aria-controls','tivi5AudiencePanel');footer.setAttribute('aria-expanded','false');links.append(footer);
  const accountPanel=document.getElementById('profileAccount');
  if(accountPanel){
   profileRow=document.createElement('div');profileRow.className='profile-setting profile-setting-row';profileRow.id='profileAudience';profileRow.hidden=true;
   profileControl=button('',()=>openSettings(profileControl));profileControl.className='';profileControl.setAttribute('aria-controls','tivi5AudiencePanel');profileControl.setAttribute('aria-expanded','false');
   profileControl.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V4m0 16h16M8 16v-4m4 4V8m4 8v-6m4 6V5"/></svg><span>Mesure d’audience<small></small></span><i aria-hidden="true"></i>';
   profileStatus=profileControl.querySelector('small');profileRow.append(profileControl);accountPanel.before(profileRow);
  }
  banner=document.createElement('aside');banner.hidden=true;banner.id='tivi5AudiencePanel';banner.inert=true;banner.setAttribute('role','dialog');banner.setAttribute('aria-modal','false');banner.setAttribute('aria-labelledby','tivi5AudienceTitle');banner.setAttribute('aria-hidden','true');banner.className='tivi5-guest-consent';
  const heading=document.createElement('div');heading.className='audience-title-row';
  panelTitle=document.createElement('strong');panelTitle.id='tivi5AudienceTitle';panelTitle.tabIndex=-1;
  const close=button('×',dismissPanel);close.className='audience-close';close.setAttribute('aria-label','Fermer le panneau de mesure d’audience');heading.append(panelTitle,close);
  panelCopy=document.createElement('p');panelCopy.className='audience-copy';
  choiceStatus=document.createElement('p');choiceStatus.className='audience-choice-status';choiceStatus.hidden=true;
  const actions=document.createElement('div');actions.className='audience-actions';
  actions.append(button('Refuser',()=>choose('no')),button('Accepter',()=>choose('yes')));
  const a=document.createElement('a');a.href='/confidentialite.html';a.textContent='Vie privée';a.className='audience-policy';
  banner.append(heading,panelCopy,choiceStatus,actions,a);document.body.append(banner);
  banner.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dismissPanel();}});
  updateUI();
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
