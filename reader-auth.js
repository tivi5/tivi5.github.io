import {firebaseConfig} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,fetchSignInMethodsForEmail,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,GoogleAuthProvider,signInWithPopup,sendEmailVerification,sendPasswordResetEmail,updateProfile,signOut,reload,deleteUser,reauthenticateWithCredential,EmailAuthProvider,reauthenticateWithPopup} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDoc,getDocFromServer,setDoc,deleteDoc,serverTimestamp,runTransaction,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);auth.languageCode='fr';
import('./backend/guest-audience.mjs?v=156').then(m=>m.installGuestAudience(auth,db,()=>cleanReads(profile?.readingProgress?.[parisKey()]))).catch(()=>{});
const el=id=>document.getElementById(id),defaults=()=>({morning:false,reminder:false,special:false,hour:'18:30'});
let step='email',signup=false,ready=false,profile=null,epoch=0,busy=false,prefsBusy=false,prefsDraft=null;
const msg=s=>el('authStatus').textContent=s;
const ref=u=>doc(db,'users',u.uid);
const error=e=>({'auth/invalid-credential':'Adresse ou mot de passe incorrect.','auth/email-already-in-use':'Cette adresse est déjà utilisée. Connectez-vous.','auth/popup-blocked':'Autorisez la fenêtre Google dans votre navigateur.','auth/popup-closed-by-user':'Connexion Google annulée.','auth/weak-password':'Choisissez un mot de passe plus long.','auth/too-many-requests':'Trop de tentatives. Réessayez plus tard.','auth/unauthorized-domain':'Le domaine doit être autorisé dans Firebase.','auth/account-exists-with-different-credential':'Connectez-vous avec votre méthode habituelle.','permission-denied':'Accès Firestore refusé. Vérifiez les règles et votre adresse.','auth/requires-recent-login':'Reconnectez-vous avant cette opération.'}[e.code]||'Opération impossible. Réessayez plus tard.');
function firstName(u){const n=(u?.displayName||'').trim().split(/\s+/)[0];return n?n.charAt(0).toLocaleUpperCase('fr-FR')+n.slice(1):'';}
function greeting(u){return window.TIVI5_GREETING.text(firstName(u));}
function refreshGreeting(){const u=auth.currentUser,title=el('profileTitle');if(title)title.textContent=u?.emailVerified?greeting(u):'mon espace.';}
window.addEventListener('pageshow',refreshGreeting);window.addEventListener('focus',refreshGreeting);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshGreeting();});setInterval(()=>{if(!document.hidden)refreshGreeting();},15000);
function setMode(v){step=v===null?'email':'password';signup=v===true;el('authNameWrap').hidden=!signup;el('authName').required=signup;el('authPasswordWrap').hidden=v===null;el('authPassword').required=v!==null;el('authPassword').autocomplete=signup?'new-password':'current-password';el('authPassword').minLength=signup?8:1;el('authSubmit').textContent=v===null?'continuer →':signup?'créer mon espace':'me connecter';el('authSwitch').hidden=v===null;el('authSwitch').textContent=signup?'déjà inscrit ? se connecter':'nouveau lecteur ? créer un compte';el('authHeading').textContent=v===null?'faisons connaissance.':signup?'enchanté !':'heureux de vous revoir !';el('authGoogle').hidden=v!==null;el('authOr').hidden=v!==null;el('authBack').hidden=v===null;el('authEmail').readOnly=v!==null;el('authReset').hidden=v===null||signup;el('authReveal').textContent='Afficher';el('authPassword').type='password';if(v!==null)el(signup?'authName':'authPassword').focus();}
const parisKey=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const shiftDay=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const cleanReads=v=>Array.isArray(v)?[...new Set(v.filter(x=>Number.isInteger(x)&&x>=0&&x<5))].sort((a,b)=>a-b):[];
function officialHistory(history,day){return Object.fromEntries(Object.entries(history||{}).filter(([date])=>day<'2026-12-25'||date>='2026-12-25'))}
function grantEligible(g,account,accountCreatedAt,start,day){
 if(!g||g.date<start||g.date<account||g.date>day)return false;
 if(g.eligibleBefore){const created=Date.parse(accountCreatedAt||''),cutoff=Date.parse(g.eligibleBefore);if(!Number.isFinite(created)||!Number.isFinite(cutoff)||created>cutoff)return false;}
 return true;
}
function seriesStats(history,day,options={}){
 history=officialHistory(history,day);
 const complete=Object.keys(history||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=day&&cleanReads(history[d]).length===5).sort(),set=new Set(complete);
 const start=day>='2026-12-25'?(options.startDate&&options.startDate>'2026-12-25'?options.startDate:'2026-12-25'):(options.startDate||'9999-12-31'),account=options.accountStart||complete[0]||day;
 const dates=options.collective||[],collective=new Set(dates),published=options.published&&typeof options.published.has==='function'?options.published:null;
 const grants=options.gifts||[],milestones=options.milestones||[],max=options.maxBalance||3,byDate=new Map();
 const seenGrantIds=new Set();
 for(const g of grants)if(grantEligible(g,account,options.accountCreatedAt,start,day)){
  if(g.id){if(seenGrantIds.has(g.id))continue;seenGrantIds.add(g.id);}
  if(!byDate.has(g.date))byDate.set(g.date,[]);byDate.get(g.date).push(g);
 }
 const first=[complete[0],...byDate.keys()].filter(Boolean).sort()[0];let streak=0,best=0,balance=0,lastBreak=null;const frozen={},milestoneDates={},giftAwards={};
 if(first)for(let d=first;d<=day;d=shiftDay(d,1)){
  for(const g of byDate.get(d)||[]){const credited=Math.max(0,Math.min(max-balance,g.count));balance+=credited;if(g.id)giftAwards[g.id]=credited;}
  if(set.has(d)){
   streak++;best=Math.max(best,streak);if([1,7,30,100,365].includes(streak)&&!milestoneDates[streak])milestoneDates[streak]=d;
   if(d>=start&&milestones.includes(streak))balance=Math.min(max,balance+1);
  }else if(d!==day&&streak){
   if(d>=start&&(collective.has(d)||(options.autoMissing===true&&published&&d<=(options.verifiedThrough||day)&&!published.has(d)))){frozen[d]='collective'}
   else if(d>=start&&balance>0){balance--;frozen[d]='personal'}
   else {lastBreak={day:d,from:streak};streak=0;}
  }
 }
 return {streak,bestStreak:best,lastCompletedDate:complete.at(-1)||'',balance,frozen,milestoneDates,giftAwards,lastBreak};
}
let freezePolicy=null,freezePublished=null,freezeLoading=false,freezeChecked=0,freezeThrough='';
const freezeCurrent=()=>!!freezePolicy&&freezeThrough>=shiftDay(parisKey(),-1);
let studioFreezeOwner='',studioFreezeGlobal=null,studioFreezePersonal=null,studioFreezeBusy=false,studioFreezeChecked=0;
function validStudioFreeze(d){const valid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;return d&&Array.isArray(d.gifts)&&d.gifts.length<=400&&d.gifts.every(g=>valid(g.date)&&Number.isInteger(g.count)&&g.count>=1&&g.count<=3)&&Array.isArray(d.collective)&&d.collective.length<=400&&d.collective.every(valid)?d:null;}
async function refreshStudioFreeze(force=false){const u=auth.currentUser,uid=u?.emailVerified?u.uid:'';if(studioFreezeOwner!==uid){studioFreezeOwner=uid;studioFreezeGlobal=studioFreezePersonal=null;studioFreezeChecked=0;}if(!uid||studioFreezeBusy||(!force&&Date.now()-studioFreezeChecked<300000))return;studioFreezeBusy=true;studioFreezeChecked=Date.now();try{const results=await Promise.allSettled([getDocFromServer(doc(db,'studioFreeze','global')),getDocFromServer(doc(db,'readerFreeze',uid))]);if(auth.currentUser?.uid!==uid||studioFreezeOwner!==uid)return;for(let i=0;i<results.length;i++){const r=results[i];if(r.status==='fulfilled'){const value=r.value.exists()?validStudioFreeze(r.value.data()):null;if(i===0)studioFreezeGlobal=value;else studioFreezePersonal=value;}}if(authResolved)drawSeries();}finally{studioFreezeBusy=false;if(auth.currentUser?.uid&&auth.currentUser.uid!==uid)refreshStudioFreeze(true)}}
const freezeContext=()=>{if(!freezePolicy)return {};const same=studioFreezeOwner===auth.currentUser?.uid;const global=same?studioFreezeGlobal:null,personal=same?studioFreezePersonal:null;return {...freezePolicy,collective:[...new Set([...freezePolicy.collective,...(global?.collective||[])])],gifts:[...freezePolicy.gifts,...(global?.gifts||[]),...(personal?.gifts||[])],published:freezePublished,verifiedThrough:freezeThrough,accountCreatedAt:auth.currentUser?.metadata?.creationTime,accountStart:auth.currentUser?.metadata?.creationTime?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(auth.currentUser.metadata.creationTime)):undefined};};
async function refreshFreezePolicy(force=false){
 if(freezeLoading||(!force&&Date.now()-freezeChecked<120000))return;
 freezeLoading=true;try{
  const [p,e]=await Promise.all([fetch('/series-freeze.json?check='+Date.now(),{cache:'no-store'}),fetch('/editions-v164.js?series='+Date.now(),{cache:'no-store'})]);
  if(!p.ok||!e.ok)throw Error('Protection indisponible');
  const policy=await p.json(),raw=await e.text(),catalog=JSON.parse(raw.replace(/^\s*window\.TIVI5_EDITIONS\s*=\s*/,'').trim().replace(/;$/,''));
  const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
  if(policy.schema!==1||!valid(policy.startDate)||!Array.isArray(policy.collective)||!policy.collective.every(valid)||!Array.isArray(policy.gifts)||!policy.gifts.every(g=>valid(g.date)&&Number.isInteger(g.count)&&g.count>=1&&g.count<=3&&(!g.id||typeof g.id==='string'&&/^[a-z0-9-]{1,60}$/.test(g.id))&&(!g.eligibleBefore||typeof g.eligibleBefore==='string'&&Number.isFinite(Date.parse(g.eligibleBefore))))||!Array.isArray(policy.milestones)||!policy.milestones.every(n=>Number.isInteger(n)&&n>0)||!Number.isInteger(policy.maxBalance)||policy.maxBalance<1||policy.maxBalance>3||!Array.isArray(catalog.editions)||!catalog.editions.length||!catalog.editions.every(x=>valid(x.date)&&Array.isArray(x.stories)&&x.stories.length===5))throw Error('Protection invalide');
  freezePolicy=policy;freezePublished=new Set(catalog.editions.map(x=>x.date));freezeThrough=shiftDay(parisKey(),-1);freezeChecked=Date.now();if(authResolved)drawSeries();
 }catch(e){console.warn('Protection des séries:',e.message)}finally{freezeLoading=false}
}

const editionDay=()=>window.TIVI5_READER_EDITION?.date||'';
let syncBusy=false,unsubscribe=null,syncError='',retryTimer=0;const memoryPending=new Map(),storageFailed=new Set();let authResolved=false;
function pendingKey(u){return 'tivi5-series-pending-v1:'+u.uid;}
function pending(u){if(storageFailed.has(u.uid))return memoryPending.get(u.uid)||{};try{return JSON.parse(localStorage.getItem(pendingKey(u)))||{}}catch(e){return memoryPending.get(u.uid)||{}}}
function savePending(u,v){memoryPending.set(u.uid,v);try{localStorage.setItem(pendingKey(u),JSON.stringify(v));storageFailed.delete(u.uid)}catch(e){storageFailed.add(u.uid)}}
function eligibleDate(d){return d===parisKey()&&window.TIVI5_READER_EDITION?.date===d&&window.TIVI5_READER_EDITION?.eligible===true&&Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'}).format(new Date()))>=6;}
async function flushReads(){const u=auth.currentUser;if(!u||!u.emailVerified||!ready||syncBusy)return;const q=pending(u),d=Object.keys(officialHistory(q,parisKey())).sort().find(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<=parisKey()&&cleanReads(q[k]).length),reads=cleanReads(q[d]);if(!reads.length)return;syncBusy=true;syncError='';const id=epoch;try{const result=await runTransaction(db,async tx=>{const snap=await tx.get(ref(u));if(!snap.exists())throw Error('Missing profile');const prev=snap.data(),history={...(prev.readingProgress||{})};history[d]=cleanReads([...cleanReads(history[d]),...reads]);const {streak,bestStreak,lastCompletedDate}=seriesStats(history,parisKey(),freezeContext());const stats={streak:parisKey()>='2026-12-25'||freezeCurrent()?streak:Math.max(streak,Number(prev.streak)||0),bestStreak,lastCompletedDate};if(parisKey()<'2026-12-25')stats.bestStreak=Math.max(stats.bestStreak,Number(prev.bestStreak)||0);tx.update(ref(u),{readingProgress:history,...stats,updatedAt:serverTimestamp()});return {...prev,readingProgress:history,...stats};});const latest=pending(u);latest[d]=cleanReads(latest[d]).filter(i=>!reads.includes(i));if(!latest[d].length)delete latest[d];savePending(u,latest);if(id===epoch&&auth.currentUser?.uid===u.uid){profile=result;syncError='';}}catch(e){if(id===epoch){syncError='Synchronisation en attente ('+(e.code||'réseau')+') · nouvelle tentative automatique.';clearTimeout(retryTimer);retryTimer=setTimeout(flushReads,30000);}}finally{syncBusy=false;if(id===epoch){draw();if(!syncError&&Object.values(officialHistory(pending(u),parisKey())).some(v=>cleanReads(v).length))queueMicrotask(flushReads);}else queueMicrotask(flushReads);}}
function recordRead(detail){const u=auth.currentUser,d=detail?.date,i=detail?.index;if(!u||!u.emailVerified||!authResolved)return false;if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>parisKey()||(parisKey()>='2026-12-25'&&d<'2026-12-25')||!Number.isInteger(i)||i<0||i>4||detail.eligible!==true)return false;if(cleanReads(profile?.readingProgress?.[d]).includes(i))return true;const q=pending(u);q[d]=cleanReads([...cleanReads(q[d]),i]);savePending(u,q);draw();flushReads();return true;}
window.TIVI5_RECORD_READ=recordRead;
// V19.5: recover cards already opened before Firebase finished loading, including
// the five cards discovered earlier on this iPhone for the current edition only.
function recoverDiscoveredCards(){
  const p=window.TIVI5_CARD_PROGRESS;
  if(!p||p.date!==parisKey()||!eligibleDate(p.date))return;
  const indexes=cleanReads(p.indexes);
  for(const index of indexes)recordRead({date:p.date,index,eligible:true});
}
window.addEventListener('tivi5-card-discovered',recoverDiscoveredCards);
window.TIVI5_REFRESH_SERIES=()=>{drainReadBuffer();recoverDiscoveredCards();draw();flushReads();};
function drainReadBuffer(){const q=window.TIVI5_READ_BUFFER||[];window.TIVI5_READ_BUFFER=q.filter(x=>!recordRead(x));}
window.addEventListener('tivi5-article-read',drainReadBuffer);
window.addEventListener('online',()=>{refreshFreezePolicy(true);refreshStudioFreeze(true);flushReads()});window.addEventListener('pageshow',()=>refreshFreezePolicy(true));refreshFreezePolicy(true);document.addEventListener('visibilitychange',()=>{if(!document.hidden){refreshFreezePolicy();draw();flushReads();}});setInterval(()=>{if(!document.hidden){refreshStudioFreeze();draw();flushReads();}},60000);
function drawSeries(){const u=auth.currentUser,day=parisKey(),confirmed=officialHistory(profile?.readingProgress,day),history={...confirmed},queued=u?officialHistory(pending(u),day):{};for(const [d,reads] of Object.entries(queued))history[d]=cleanReads([...cleanReads(history[d]),...cleanReads(reads)]);window.TIVI5_FIRST_DAY?.badge(!!u?.emailVerified&&ready&&cleanReads(confirmed["2026-12-25"]).length===5);const stats=seriesStats(history,day,freezeContext());if(day<'2026-12-25'&&!freezeCurrent()&&profile)stats.streak=Math.max(stats.streak,Number(profile.streak)||0);const todayReads=cleanReads(history[day]),pendingReads=cleanReads(queued[day]),count=todayReads.length;const number=el('seriesNumber'),value=String(stats.streak);if(window.TIVI5_PROFILE_NUMBER)window.TIVI5_PROFILE_NUMBER(value,!!u?.emailVerified&&ready);else number.textContent=value;el('seriesBest').textContent='Record : '+Math.max(stats.bestStreak,(day<'2026-12-25'?Number(profile?.bestStreak)||0:0))+' j';el('seriesMessage').textContent=!u?'Connectez-vous pour conserver votre série.':!u.emailVerified?'Confirmez votre e-mail pour activer votre série.':syncError?'Synchronisation en attente.':!ready?'Synchronisation…':count===5&&eligibleDate(day)&&pendingReads.length?'Synchronisation…':'';const freeze=el('seriesFreeze'),freezeCount=el('seriesFreezeCount'),freezeMessage=el('seriesFreezeMessage');if(freeze){freeze.hidden=!u?.emailVerified||!ready||!freezePolicy;if(!freeze.hidden){freezeCount.textContent=String(stats.balance);const recent=stats.frozen[shiftDay(day,-1)];freezeMessage.textContent=recent==='collective'?'Votre série a été protégée par TIVI5 hier.':recent==='personal'?'Un gel a protégé votre série hier.':stats.balance?'Un gel sera utilisé automatiquement si vous manquez une édition.':'Un gel offert aux paliers de 30, 100 et 365 jours.';freeze.dataset.used=recent||'';}}if(!freezeCurrent()&&u?.emailVerified&&ready&&!syncError)el('seriesMessage').textContent='Protection des séries : vérification en cours.';const week=el('seriesWeek'),weekKey=day+'|'+Array.from({length:7},(_,i)=>cleanReads(history[shiftDay(day,i-6)]).length+':'+(stats.frozen[shiftDay(day,i-6)]||'')).join(',');if(week.dataset.signature!==weekKey){week.dataset.signature=weekKey;week.replaceChildren(...Array.from({length:7},(_,i)=>{const a=document.createElement('div'),b=document.createElement('b'),d=shiftDay(day,i-6),done=cleanReads(history[d]).length===5,protectedDay=stats.frozen[d];a.className='week-day'+(done?' done':'')+(protectedDay?' frozen':'')+(d===day?' today':'');a.title=d+(done?' · édition terminée':protectedDay?' · série protégée':' · '+cleanReads(history[d]).length+'/5 cartes');const label=document.createElement('span');label.textContent=new Intl.DateTimeFormat('fr-FR',{weekday:'short',timeZone:'Europe/Paris'}).format(new Date(d+'T12:00:00Z'));b.setAttribute('aria-hidden','true');if(done){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d','M5 12.5l4.5 4.5L19 7.5');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.8');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);b.append(svg)}else if(protectedDay){b.textContent='❄';}a.setAttribute('aria-label',a.title);a.append(label,b);return a}));}el('readerProgress').style.width=count*20+'%';el('readerProgressText').textContent=eligibleDate(day)?(count===5?'✓ Journée validée':count+' / 5 cartes lues'):'Édition à venir';const validDays=Object.keys(history).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=day),total=validDays.reduce((n,d)=>n+cleanReads(history[d]).length,0),completed=validDays.filter(d=>cleanReads(history[d]).length===5).length,best=Math.max(stats.bestStreak,(day<'2026-12-25'?Number(profile?.bestStreak)||0:0)),milestones=[1,7,30,50,100,200,365],nextMilestone=milestones.find(n=>n>stats.streak),loaded=!!u?.emailVerified&&ready;for(const [id,value] of [['profileArticles',total],['profileRecord',best+' j'],['profileEditions',completed],['profileNext',nextMilestone?nextMilestone+' j':'365+ j'],['profileMilestoneCount',nextMilestone?stats.streak+' / '+nextMilestone+' j':'365 jours et plus']]){const n=el(id);if(n)n.textContent=loaded?String(value):'—'}if(el('profileSeriesUnit'))el('profileSeriesUnit').textContent=stats.streak===1?'jour de suite.':'jours de suite.';const progress=loaded?Math.min(100,nextMilestone?stats.streak/nextMilestone*100:100):0;if(el('profileMilestoneBar')){el('profileMilestoneBar').style.width=progress+'%';el('profileMilestoneBar').parentElement.setAttribute('aria-valuenow',String(Math.round(progress)))}if(el('profileMilestoneLabel'))el('profileMilestoneLabel').textContent=nextMilestone?'Prochain palier':'Tous les paliers atteints';const diagnostic=el('seriesDiagnostic');if(diagnostic)diagnostic.textContent='Édition '+editionDay()+' · Paris '+day+' · '+count+'/5 lectures · '+cleanReads(confirmed[day]).length+'/5 Firebase · '+(!eligibleDate(day)?'édition non éligible':!ready?'connexion en attente':syncError?'synchronisation en attente':'compte connecté');const confirmedDates=Object.keys(confirmed).filter(d=>d<=day&&cleanReads(confirmed[d]).length===5);const confirmedSeries=seriesStats(confirmed,day,freezeContext());const yesterday=shiftDay(day,-1),kind=confirmedSeries.frozen[yesterday];const thaw=!!u?.emailVerified&&ready&&freezeCurrent()&&cleanReads(confirmed[day]).length===5&&confirmedSeries.streak>1&&['personal','collective'].includes(kind)?{key:'tivi5-thaw-v1:'+u.uid+':'+day,from:confirmedSeries.streak-1,to:confirmedSeries.streak,kind}:null;const restart=!!u?.emailVerified&&ready&&freezeCurrent()&&cleanReads(confirmed[day]).length===5&&confirmedSeries.streak===1&&confirmedSeries.lastBreak?.from>0?{key:'tivi5-restart-v1:'+u.uid+':'+day,from:confirmedSeries.lastBreak.from,to:1}:null;const giftId='nouvel-an-2027',newYearGift=!!u?.emailVerified&&ready&&freezeCurrent()&&Object.hasOwn(confirmedSeries.giftAwards,giftId)?{key:'tivi5-gift-seen-v1:'+u.uid+':'+giftId,credited:confirmedSeries.giftAwards[giftId]}:null;const awardDates={founder:'2026-12-25',newyear:'2027-01-01',anniversary:'2027-12-25'};let cardTotal=0;for(const d of Object.keys(confirmed).filter(d=>d<=day).sort()){cardTotal+=cleanReads(confirmed[d]).length;if(cardTotal>=50&&!awardDates.explorer)awardDates.explorer=d}const orderedCompleted=confirmedDates.slice().sort();awardDates.regular=orderedCompleted[19]||'';awardDates.sunday=orderedCompleted.filter(d=>new Date(d+'T12:00:00Z').getUTCDay()===0)[3]||'';awardDates.record=Object.values(confirmedSeries.milestoneDates||{}).sort().at(-1)||'';window.TIVI5_WIDGET_STATS=u?.emailVerified&&ready?{confirmedCards:Object.keys(confirmed).filter(d=>d<=day).reduce((n,d)=>n+cleanReads(confirmed[d]).length,0),confirmedEditions:confirmedDates.length,confirmedSundays:confirmedDates.filter(d=>new Date(d+'T12:00:00Z').getUTCDay()===0).length,newYear:confirmedDates.includes('2027-01-01'),anniversary:confirmedDates.includes('2027-12-25'),days:Array.from({length:7},(_,i)=>{const date=shiftDay(day,i-6);return {date,count:cleanReads(confirmed[date]).length}}),awardDates,confirmedBest:confirmedSeries.bestStreak,founder:cleanReads(confirmed['2026-12-25']).length===5&&Date.now()>=Date.parse('2026-12-25T05:00:00Z')}:null;window.TIVI5_SERIES_STATE={signedIn:!!u,verified:!!u?.emailVerified,ready,day,count,streak:stats.streak,best:Math.max(stats.bestStreak,(day<'2026-12-25'?Number(profile?.bestStreak)||0:0)),pending:pendingReads.length,confirmedCount:cleanReads(confirmed[day]).length,thaw,restart,restartPending:!!u?.emailVerified&&ready&&freezeCurrent()&&count===5&&cleanReads(confirmed[day]).length<5&&stats.streak===1&&stats.lastBreak?.from>0?stats.lastBreak.from:null,thawPending:!!u?.emailVerified&&ready&&freezeCurrent()&&count===5&&cleanReads(confirmed[day]).length<5&&stats.streak>1&&['personal','collective'].includes(stats.frozen[yesterday])?stats.streak-1:null,newYearGift,error:syncError,eligible:eligibleDate(day),editionDate:editionDay()};window.dispatchEvent(new CustomEvent('tivi5-series-state',{detail:window.TIVI5_SERIES_STATE}));}
let packSyncBusy=false,packRetry=0;
function syncPack(){const u=auth.currentUser,p=window.TIVI5_PACK_STATE;if(!ready||!u?.emailVerified||!p||window.TIVI5_READER_EDITION?.eligible!==true)return;const d=p.date;if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>parisKey()||(parisKey()>='2026-12-25'&&d<'2026-12-25'))return;const history=profile?.readingProgress||{};if(Object.prototype.hasOwnProperty.call(history,d)){p.restore(cleanReads(history[d]));return;}if(!p.opened||packSyncBusy)return;packSyncBusy=true;const id=epoch;runTransaction(db,async tx=>{const snap=await tx.get(ref(u));if(!snap.exists())throw Error('Missing profile');const prev=snap.data(),h={...(prev.readingProgress||{})};if(!Object.prototype.hasOwnProperty.call(h,d)){h[d]=[];const official=parisKey()>='2026-12-25',stats=seriesStats(h,parisKey(),freezeContext());tx.update(ref(u),{readingProgress:h,streak:official?stats.streak:Number(prev.streak)||0,bestStreak:official?stats.bestStreak:Number(prev.bestStreak)||0,lastCompletedDate:official?stats.lastCompletedDate:prev.lastCompletedDate||'',updatedAt:serverTimestamp()});}return h;}).then(h=>{if(id===epoch&&auth.currentUser?.uid===u.uid&&profile){profile.readingProgress={...h,...profile.readingProgress};syncError='';}}).catch(e=>{console.warn('Booster synchronization:',e.code||e.message);syncError='Ouverture du booster non synchronisée ('+(e.code||'réseau')+')';drawSeries();clearTimeout(packRetry);packRetry=setTimeout(syncPack,15000);}).finally(()=>{packSyncBusy=false;});}
window.addEventListener('tivi5-pack-opened',syncPack);window.addEventListener('online',()=>{syncPack();if(auth.currentUser?.emailVerified&&!ready)load(auth.currentUser);});window.addEventListener('focus',syncPack);
function draw(){if(!authResolved)return;guideRead();hubRead();favoritesRead();presidentialRead();syncPack();const u=auth.currentUser;el('localLogin').hidden=!!u;el('verifyPanel').hidden=!u||u.emailVerified;el('profileDashboard').hidden=!u||!u.emailVerified;const signout=el('authSignout'),actions=u&&!u.emailVerified?el('unverifiedAccountActions'):el('accountActions');if(actions&&signout.parentElement!==actions)actions.prepend(signout);signout.hidden=!u;el('profileTitle').textContent=u&&u.emailVerified?greeting(u):'mon espace.';el('profileIdentity').textContent=u?u.email||'':'';drawSeries();const p=prefsDraft||profile?.notifications||defaults();for(const k of ['Morning','Reminder','Special']){el('pref'+k).checked=!!p[k.toLowerCase()];el('pref'+k).disabled=!ready||busy||prefsBusy;}el('prefHour').value=p.hour||'18:30';el('prefHour').disabled=!ready||busy||prefsBusy||!p.reminder;}

let hubOwner='guest',hubLastRemote=null,hubLocalPending=null,hubWriteRevision=0;
function hubAccount(u){const id=u?.emailVerified?u.uid:'guest';if(id===hubOwner){window.TIVI5_HUB_PREFS?.account(id);return}hubOwner=id;hubLastRemote=null;hubLocalPending=null;hubWriteRevision++;window.TIVI5_HUB_OWNER=id;window.TIVI5_HUB_PREFS?.account(id);window.dispatchEvent(new CustomEvent('tivi5-hub-account',{detail:id}));}
function hubRead(){if(!ready||!auth.currentUser?.emailVerified||!window.TIVI5_HUB_PREFS)return;const raw=profile?.homeLayout;if(typeof raw!=='string'||raw.length>1000||raw===hubLastRemote||hubLocalPending&&raw!==hubLocalPending)return;try{const v=JSON.parse(raw);hubLastRemote=raw;if(raw===hubLocalPending)hubLocalPending=null;window.TIVI5_HUB_PREFS.receive(v);window.TIVI5_HUB_PREFS.status('Synchronisé');}catch{}}
window.TIVI5_HUB_SYNC={async save(v){const u=auth.currentUser;if(!u?.emailVerified||!ready){window.TIVI5_HUB_PREFS?.status('Enregistré sur cet appareil');return}const raw=JSON.stringify(v);if(raw.length>1000)return;const rev=++hubWriteRevision;hubLocalPending=raw;try{await setDoc(ref(u),{homeLayout:raw,updatedAt:serverTimestamp()},{merge:true});if(rev===hubWriteRevision&&auth.currentUser?.uid===u.uid){hubLastRemote=raw;hubLocalPending=null;if(profile)profile.homeLayout=raw;window.TIVI5_HUB_PREFS?.status('Synchronisé')}}catch(e){if(rev===hubWriteRevision){hubLocalPending=null;window.TIVI5_HUB_PREFS?.status('Enregistré sur cet appareil')}}}};
// Private favourites: only explicit edits write, transaction merges concurrent devices.
let favoritesBusy=false,favoritesQueue=[],favoritesOwner='';
function favoritesPendingKey(uid){return 'tivi5-favorites-pending:'+uid}
function saveFavoriteQueue(){try{localStorage.setItem(favoritesPendingKey(favoritesOwner),JSON.stringify(favoritesQueue))}catch{}}
function favoriteAccount(u,c){if(favoritesOwner===u.uid)return false;favoritesOwner=u.uid;window.TIVI5_FAVORITES_STATUS='Enregistrés sur cet appareil';favoritesQueue=[];try{const raw=JSON.parse(localStorage.getItem(favoritesPendingKey(u.uid)));if(Array.isArray(raw))favoritesQueue=raw.filter(x=>x&&c.clean([x.id]).length&&typeof x.saved==='boolean').slice(0,200)}catch{}return true}
function favoritesRead(){const u=auth.currentUser,c=window.TIVI5_COLLECTION;if(!u?.emailVerified||!ready||!c)return;const changed=favoriteAccount(u,c);if(!favoritesBusy&&!favoritesQueue.length&&Array.isArray(profile?.favorites)){window.TIVI5_FAVORITES_STATUS='Synchronisés';c.receive(profile.favorites)}if(favoritesQueue.length){let pending=c.clean(Array.isArray(profile?.favorites)?profile.favorites:favoritesQueue[0].old);for(const {id,saved} of favoritesQueue){pending=pending.filter(x=>x!==id);if(saved)pending.unshift(id)}c.receive(pending);if(!favoritesBusy)void flushFavorites()}else if(changed&&!Array.isArray(profile?.favorites)&&c.ids().length){favoritesQueue=c.ids().slice().reverse().map(id=>({id,saved:true,old:[]}));saveFavoriteQueue();void flushFavorites()}}
window.TIVI5_FAVORITES_SYNC={change(id,saved,old){const u=auth.currentUser,c=window.TIVI5_COLLECTION;if(!u?.emailVerified||!c)return;favoriteAccount(u,c);window.TIVI5_FAVORITES_STATUS='Enregistrés sur cet appareil';favoritesQueue.push({id,saved,old:c.clean(old)});saveFavoriteQueue();void flushFavorites()}};
async function flushFavorites(){const u=auth.currentUser,c=window.TIVI5_COLLECTION;if(favoritesBusy||!ready||!u?.emailVerified||favoritesOwner!==u.uid||!favoritesQueue.length||!c)return;favoritesBusy=true;const owner=u.uid,q=favoritesQueue,batch=q.slice();let success=false;try{const next=await runTransaction(db,async tx=>{const snap=await tx.get(ref(u));if(!snap.exists())throw Error('Profil indisponible');const raw=snap.data().favorites;let list=c.clean(Array.isArray(raw)?raw:batch[0].old);for(const {id,saved} of batch){list=list.filter(x=>x!==id);if(saved)list.unshift(id);list=list.slice(0,200)}tx.update(ref(u),{favorites:list,updatedAt:serverTimestamp()});return list});if(auth.currentUser?.uid===owner&&favoritesQueue===q){q.splice(0,batch.length);saveFavoriteQueue();if(profile)profile.favorites=next;let pending=next;for(const {id,saved} of q){pending=pending.filter(x=>x!==id);if(saved)pending.unshift(id)}window.TIVI5_FAVORITES_STATUS='Synchronisés';c.receive(pending);success=true;}}catch{window.TIVI5_FAVORITES_STATUS='Enregistrés sur cet appareil';}finally{favoritesBusy=false;if(success&&auth.currentUser?.uid===owner&&favoritesQueue===q&&q.length)void flushFavorites();else if(auth.currentUser?.uid!==owner){favoritesRead();void flushFavorites()}}}
window.addEventListener('online',()=>void flushFavorites());window.addEventListener('tivi5-widget-preview-changed',()=>{favoritesRead();void flushFavorites()});
window.addEventListener('tivi5-hub-ready',()=>{hubAccount(auth.currentUser);hubRead();favoritesRead();presidentialRead()});

// Account-scoped onboarding. Keep it separate from reading and widget preferences.
let guideAttemptUid='',guideAttemptRaw='',guideAttemptAt=0,guideBusy=false;
function presidentialRead(){if(!authResolved)return;const u=auth.currentUser;window.TIVI5_PRESIDENTIAL_SEEN?.account(u?.emailVerified?u.uid:'guest',profile?.presidentialSeen,!u?.emailVerified||ready)}
window.TIVI5_PRESIDENTIAL_SYNC={async save(input){const u=auth.currentUser;if(!u?.emailVerified||!ready||!profile)return false;const flags={};for(const [k,v] of Object.entries(input||{}))if(['presidential','polls','candidates','campaign','checks'].includes(k)&&typeof v==='string'&&v.length<=256)flags[k]=v;if(!Object.keys(flags).length)return true;try{await setDoc(ref(u),{presidentialSeen:flags,updatedAt:serverTimestamp()},{merge:true});if(auth.currentUser?.uid===u.uid&&profile)profile.presidentialSeen={...(profile.presidentialSeen||{}),...flags};return true}catch{return false}}};
window.addEventListener('tivi5-presidential-seen-ready',presidentialRead);
function guideRead(){if(!authResolved)return;const u=auth.currentUser;window.TIVI5_GUIDE?.account(u?.emailVerified?u.uid:'guest',profile?.welcomeGuide,(!u?.emailVerified)||ready)}
window.TIVI5_GUIDE_SYNC={async save(input){const u=auth.currentUser;if(!u?.emailVerified||!ready||!profile||guideBusy)return;const flags={};for(const [k,v] of Object.entries(input||{}))if(/^[a-zA-Z]{1,35}$/.test(k)&&v===true&&profile.welcomeGuide?.[k]!==true)flags[k]=true;if(!Object.keys(flags).length)return;const raw=JSON.stringify(flags);if(guideAttemptUid===u.uid&&guideAttemptRaw===raw&&Date.now()-guideAttemptAt<30000)return;guideAttemptUid=u.uid;guideAttemptRaw=raw;guideAttemptAt=Date.now();guideBusy=true;try{await setDoc(ref(u),{welcomeGuide:flags,updatedAt:serverTimestamp()},{merge:true});if(auth.currentUser?.uid===u.uid&&profile)profile.welcomeGuide={...(profile.welcomeGuide||{}),...flags}}catch(e){console.warn('Guide sync:',e.code||e.message)}finally{guideBusy=false}}};
window.addEventListener('tivi5-guide-ready',guideRead);window.addEventListener('online',guideRead);setInterval(()=>{if(!document.hidden){guideRead();if(favoritesQueue.length)void flushFavorites()}},30000);
let profileRetry=0,profileRetryDelay=2000;
async function load(u){refreshStudioFreeze(true);clearTimeout(profileRetry);const id=++epoch;prefsDraft=null;prefsBusy=false;authResolved=true;window.dispatchEvent(new CustomEvent('tivi5-launch-account',{detail:{signedIn:!!u,verified:!!u?.emailVerified,createdAt:u?.metadata?.creationTime||'',owner:!!u?.emailVerified&&u.email?.toLowerCase()==='paulallouis10@gmail.com'}}));unsubscribe?.();unsubscribe=null;syncError='';const n=firstName(u);window.dispatchEvent(new CustomEvent('tivi5-auth-greeting',{detail:{name:n}}));ready=false;profile=null;hubAccount(u);guideRead();presidentialRead();if(!u||!u.emailVerified){window.TIVI5_PACK_STATE?.release();msg('');draw();return}msg('Synchronisation de votre espace…');draw();drainReadBuffer();try{const snap=await Promise.race([getDoc(ref(u)),new Promise((_,reject)=>setTimeout(()=>reject(Object.assign(Error('Délai de connexion dépassé'),{code:'unavailable'})),8000))]);if(id!==epoch)return;if(snap.exists())profile=snap.data();else{profile={displayName:(u.displayName||'Lecteur').slice(0,40),streak:0,bestStreak:0,lastCompletedDate:'',readingProgress:{},notifications:defaults()};await setDoc(ref(u),{...profile,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});}if(id!==epoch)return;ready=true;profileRetryDelay=2000;msg('');syncPack();window.TIVI5_PACK_STATE?.release();recoverDiscoveredCards();unsubscribe=onSnapshot(ref(u),snap=>{if(id===epoch&&snap.exists()){profile=snap.data();draw();}},()=>{});queueMicrotask(flushReads);}catch(e){if(id===epoch){syncError='Connexion Firebase : '+(e.code||'réseau');window.TIVI5_PACK_STATE?.release();msg(error(e));const status=el('packSyncStatus');if(status&&!status.hidden){status.textContent='Impossible de synchroniser votre édition. Réessayez en touchant ici.';status.style.cursor='pointer';status.onclick=()=>{status.textContent='Synchronisation de votre édition…';load(u);};}const delay=profileRetryDelay;profileRetryDelay=Math.min(60000,delay*2);profileRetry=setTimeout(()=>{if(id===epoch&&auth.currentUser?.uid===u.uid&&!ready)load(auth.currentUser);},delay);}}finally{if(id===epoch)draw();}}
async function run(fn){if(busy)return;busy=true;el('authSubmit').disabled=true;el('authGoogle').disabled=true;draw();try{await fn();}catch(e){msg(error(e));}finally{busy=false;el('authSubmit').disabled=false;el('authGoogle').disabled=false;draw();}}
el('authSwitch').onclick=()=>{setMode(!signup);msg('');};
el('authBack').onclick=()=>{setMode(null);el('authPassword').value='';msg('');el('authEmail').focus();};
el('authReveal').onclick=()=>{const p=el('authPassword');p.type=p.type==='password'?'text':'password';el('authReveal').textContent=p.type==='password'?'Afficher':'Masquer';};
el('profileForm').onsubmit=e=>{e.preventDefault();run(async()=>{const email=el('authEmail').value.trim(),password=el('authPassword').value;if(step==='email'){const methods=await fetchSignInMethodsForEmail(auth,email);if(methods.length&&!methods.includes('password')){msg('Continuez avec Google ou votre méthode habituelle.');return;}setMode(methods.length===0);msg(methods.length?'':'Choisissez votre prénom et votre mot de passe.');return;}if(signup){const {user}=await createUserWithEmailAndPassword(auth,email,password);await updateProfile(user,{displayName:el('authName').value.trim().slice(0,40)});await sendEmailVerification(user);msg('Mail de validation envoyé. Consultez votre messagerie.');}else await signInWithEmailAndPassword(auth,email,password);el('authPassword').value='';});};
el('authGoogle').onclick=()=>run(()=>signInWithPopup(auth,new GoogleAuthProvider()));
el('authReset').onclick=()=>run(async()=>{const email=el('authEmail').value.trim();if(!email||!el('authEmail').validity.valid){msg('Indiquez votre adresse e-mail.');return;}await sendPasswordResetEmail(auth,email);msg('Si un compte existe, un lien de réinitialisation vous sera envoyé.');});
el('authResend').onclick=()=>run(async()=>{if(auth.currentUser&&!auth.currentUser.emailVerified){await sendEmailVerification(auth.currentUser);msg('Mail de validation envoyé.');}});
el('authRefresh').onclick=()=>run(async()=>{if(auth.currentUser){await reload(auth.currentUser);await load(auth.currentUser);if(!auth.currentUser.emailVerified)msg('Adresse pas encore confirmée.');}});
el('authSignout').onclick=()=>run(async()=>{window.TIVI5_READ_BUFFER=[];await signOut(auth);setMode(null);msg('Vous êtes déconnecté.');});
async function savePrefs(){
 if(!ready||busy||prefsBusy||!auth.currentUser)return;
 const u=auth.currentUser,id=epoch,p={morning:el('prefMorning').checked,reminder:el('prefReminder').checked,special:el('prefSpecial').checked,hour:el('prefHour').value};
 prefsDraft=p;prefsBusy=true;draw();
 try{await setDoc(ref(u),{notifications:p,updatedAt:serverTimestamp()},{merge:true});if(id===epoch&&auth.currentUser?.uid===u.uid){profile.notifications=p;el('prefStatus').textContent='';}}
 catch(e){if(id===epoch)el('prefStatus').textContent='Enregistrement impossible. Réessayez.';}
 finally{if(id===epoch){prefsDraft=null;prefsBusy=false;draw();}}
}
for(const k of ['Morning','Reminder','Special','Hour'])el('pref'+k).onchange=savePrefs;
el('previewPref').onclick=()=>{const p=profile?.notifications||defaults();el('prefStatus').textContent=p.morning?'☕ L’actu est servie !':p.reminder?'⌛ Vous avez cinq minutes ?':p.special?'🔴 Édition spéciale · aperçu':'Aucune notification sélectionnée.';};
el('deleteProfile').onclick=()=>{if(!confirm('Supprimer définitivement votre compte et votre profil ?'))return;run(async()=>{const u=auth.currentUser;if(!u)return;if(u.providerData.some(p=>p.providerId==='google.com'))await reauthenticateWithPopup(u,new GoogleAuthProvider());else{const p=prompt('Confirmez votre mot de passe pour supprimer votre compte.');if(p===null)return;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,p));}if(u.emailVerified)await deleteDoc(ref(u));await deleteUser(u);msg('Compte supprimé.');});};
document.querySelector('[data-tab="profil"]').addEventListener('click',draw);
setMode(null);onAuthStateChanged(auth,u=>{window.dispatchEvent(new CustomEvent('tivi5-account-changed',{detail:{signedIn:!!u,verified:!!u?.emailVerified}}));load(u);});el('authSubmit').disabled=false;el('authGoogle').disabled=false;el('authReset').disabled=false;

const pushButton=el('enablePush'),off=el('disablePush'),pushStatus=el('pushStatus');
const localTest=document.createElement('button');localTest.type='button';localTest.className='quiet-btn';localTest.hidden=true;localTest.textContent='Tester l’affichage sur cet appareil';pushStatus?.before(localTest);
localTest.onclick=async()=>{try{if(Notification.permission!=='granted')throw Error('Autorisation manquante');const reg=await navigator.serviceWorker.getRegistration('/');if(!reg?.active)throw Error('Service de notifications indisponible');await reg.showNotification('TIVI5 · Test local',{body:'L’affichage des notifications fonctionne sur cet appareil. Ce test ne vérifie pas le réseau.',icon:'/app-icon-192.png',data:{url:'/'}});pushStatus.textContent='Test local déclenché. Vérifiez son apparition ; la réception distante reste à tester.';}catch(e){pushStatus.textContent='Test local impossible : '+e.message;}};
const receiptStatus=document.createElement('p');receiptStatus.className='muted';receiptStatus.hidden=true;pushStatus?.after(receiptStatus);
async function readPushReceipt(n,u){let text='Aucun signal distant enregistré sur cet appareil depuis cette mise à jour.';try{const cached=await caches.match('/__tivi5_local_push_status__',{cacheName:'tivi5-push-diagnostic-v1'}),data=await cached?.json();if(Number.isFinite(data?.receivedAt)&&data.receivedAt>0){text='Dernier signal distant reçu : '+new Date(data.receivedAt).toLocaleString('fr-FR')+' · '+(data.shown?'affichage demandé au système':'affichage en erreur')+'.';}}catch{text='Diagnostic local indisponible.'}if(n===pushEpoch&&auth.currentUser?.uid===u.uid){receiptStatus.textContent=text;receiptStatus.hidden=false;}}
let pushBusy=false,pushEpoch=0;
const pushModule=()=>import('./backend/public-push-registration.mjs?v=181');
async function refreshPush(){
 const n=++pushEpoch,u=auth.currentUser;
 if(!u?.emailVerified||!pushButton||!off){receiptStatus.hidden=true;return;}void readPushReceipt(n,u);
 let active=false,known=false,diagnostic='';
 try{
  const id=localStorage.getItem('tivi5-public-push-device-v1');
  if(id&&'serviceWorker' in navigator&&'Notification' in window&&Notification.permission==='granted'){
   const reg=await navigator.serviceWorker.getRegistration('/');
   const sub=await reg?.pushManager.getSubscription();
   if(sub){const snap=await getDocFromServer(doc(db,'users',u.uid,'pushDevices',id));if(snap.exists()){const saved=JSON.parse(snap.data().subscription),actual=sub.toJSON();active=!snap.data().invalidated&&saved.endpoint===sub.endpoint&&saved.keys?.p256dh===actual.keys?.p256dh&&saved.keys?.auth===actual.keys?.auth;diagnostic=snap.data().invalidated?'Abonnement expiré, réactivez sur cet appareil.':active?'Abonnement vérifié sur le serveur.':'Abonnement différent, réactivez sur cet appareil.';}else diagnostic='Appareil non enregistré sur le serveur.';}
  }
  known=true;
 }catch{}
 if(n!==pushEpoch||auth.currentUser?.uid!==u.uid)return;
 pushButton.hidden=active;off.hidden=!active&&known;
 if(localTest)localTest.hidden=!active;
 if(!pushBusy)pushStatus.textContent=active?'Notifications activées sur cet appareil · réception distante non vérifiée.':known?(diagnostic||(!('Notification' in window)?'Ouvrez TIVI5 depuis son icône installée.':Notification.permission==='denied'?'Notifications refusées dans les réglages de cet appareil.':'Notifications non vérifiées sur cet appareil.')):'Impossible de vérifier le serveur. Réessayez en ligne.';
}
async function togglePush(enable){
 if(pushBusy)return;
 pushBusy=true;pushButton.disabled=true;off.disabled=true;
 try{
  if(!auth.currentUser?.emailVerified)throw Error('Connectez-vous avec une adresse vérifiée.');
  const mod=await pushModule();
  if(enable){await mod.registerPublicPush(db,auth,true);window.dispatchEvent(new CustomEvent('tivi5-push-ready'));}
  else await mod.removePublicPush(db,auth);
  await refreshPush();
  pushStatus.textContent=enable?'Abonnement enregistré sur cet appareil. Réception distante non vérifiée.':'Notifications désactivées sur cet appareil.';
 }catch(e){pushStatus.textContent=e.code==='permission-denied'?'Activation refusée. Réessayez.':(e.message||'Réessayez.');}
 finally{pushBusy=false;pushButton.disabled=false;off.disabled=false;}
}
let lastRepair=0,lastRepairUid='';
async function repairPush(){
 const u=auth.currentUser;if(!u?.emailVerified||pushBusy||document.hidden||!pushButton||!off)return;
 if(lastRepairUid===u.uid&&Date.now()-lastRepair<300000)return;
 lastRepairUid=u.uid;lastRepair=Date.now();pushBusy=true;pushButton.disabled=true;off.disabled=true;
 try{await (await pushModule()).repairPublicPush(db,auth);}catch{}finally{pushBusy=false;pushButton.disabled=false;off.disabled=false;refreshPush();}
}
if(pushButton&&off){onAuthStateChanged(auth,repairPush);window.addEventListener('focus',repairPush);window.addEventListener('online',repairPush);document.addEventListener('visibilitychange',()=>{if(!document.hidden)repairPush();});pushButton.onclick=()=>togglePush(true);off.onclick=()=>togglePush(false);onAuthStateChanged(auth,refreshPush);document.querySelector('[data-tab="profil"]')?.addEventListener('click',refreshPush);}

/* Studio V1: discover access from trusted Firebase token, never from reader profile. */
const studioLink=document.createElement('a');
studioLink.href='/studio/';studioLink.className='glass-btn studio-entry';studioLink.textContent='Ouvrir TIVI5 Studio ↗';studioLink.hidden=true;
document.getElementById('profileDashboard')?.prepend(studioLink);
let studioEpoch=0,liveAuthorized=null,stopRegie=null;function applyLiveMode(){if(liveAuthorized===null)return;window.TIVI5_ROUTE?.liveAccess(liveAuthorized&&window.TIVI5_HUB_PREFS?.isPreview()===true)}window.addEventListener('tivi5-site-mode-changed',applyLiveMode);
onAuthStateChanged(auth,async user=>{
 const n=++studioEpoch;stopRegie?.();stopRegie=null;studioLink.hidden=true;liveAuthorized=null;
 const owner=!!user?.emailVerified&&user.email?.toLowerCase()==='paulallouis10@gmail.com';
 if(!owner)window.TIVI5_ROUTE?.liveAccess(false);
 if(!user)return;
 try{
  const result=await user.getIdTokenResult(true);
  if(n!==studioEpoch||auth.currentUser?.uid!==user.uid)return;
  const admin=result.claims.studioAdmin===true&&result.claims.email_verified===true;
  studioLink.hidden=!admin;
  if(owner&&admin&&result.claims.email?.toLowerCase()==='paulallouis10@gmail.com'){
   const lab=await import('./live-lab.js?v=178');
   if(n!==studioEpoch||auth.currentUser?.uid!==user.uid)return;
   lab.mount(document.getElementById('live'));
   const sync=await import('./studio/regie-sync.mjs?v=175');if(n!==studioEpoch||auth.currentUser?.uid!==user.uid)return;
   stopRegie=onSnapshot(doc(db,'liveRegie','current'),{includeMetadataChanges:true},snap=>{if(n!==studioEpoch||auth.currentUser?.uid!==user.uid||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;const v=sync.decodeRegie(snap.data());if(v)sync.installRegieState(v)},()=>{});
   liveAuthorized=true;applyLiveMode();
  }else window.TIVI5_ROUTE?.liveAccess(false);
 }catch{if(n===studioEpoch)window.TIVI5_ROUTE?.liveAccess(false)}
});

// Feature availability: public metadata only; private preview requires verified Studio claim.
import {FEATURES,normalize,visible} from './backend/feature-flags.mjs?v=1';
const releaseBoot=window.TIVI5_RELEASE_BOOT;
const releaseFlags=new Map(Object.entries(releaseBoot?.flags||{}).map(([id,f])=>[id,normalize(id,f)]));
const releaseCache={...(releaseBoot?.flags||{})};
const confirmed=new Set();
let releaseAdmin=false,releaseEpoch=0,releaseAuthReady=false;
function rememberRelease(id,flag){releaseCache[id]={...flag,at:Date.now()};try{localStorage.setItem(releaseBoot?.key||'tivi5-public-release-v1',JSON.stringify(releaseCache))}catch{}}
function renderReleaseFlags(){
 const tab=document.querySelector('[data-tab="presidential"]'),page=el('presidential');
 if(!tab||!page)return;
 const root=releaseFlags.get('presidential');
 const publicRoot=!!root&&visible(root,false);
 const testAdmin=releaseAdmin&&(!window.TIVI5_LAUNCH?.account?.owner||window.TIVI5_HUB_PREFS?.isPreview()===true);
 const show=!!root&&visible(root,testAdmin);
 const pending=!root||(!show&&root.mode==='private'&&!releaseAuthReady);
 if(!show&&!pending&&page.classList.contains('active'))document.querySelector('[data-tab="accueil"]')?.click();
 tab.dataset.releasePending=String(pending);
 tab.hidden=!show&&!pending;page.hidden=!show;
 el('electionPreview').hidden=!show||publicRoot;
 for(const card of page.querySelectorAll('[data-election-feature]')){
  const id=card.dataset.electionFeature,flag=releaseFlags.get(id);
  card.hidden=!show||!flag||!visible(flag,testAdmin);
  if(id==='candidates'||id==='campaign'||id==='checks')card.dataset.routeReady=String(!!root&&!!flag&&(publicRoot&&visible(flag,false)||releaseAuthReady&&confirmed.has(id)&&confirmed.has('presidential')||publicRoot&&confirmed.has(id)));
 }
 if(show)window.TIVI5_ROUTE?.resume();else if(!pending)window.TIVI5_ROUTE?.denied();
 window.dispatchEvent(new Event('tivi5-candidate-access'));
}
renderReleaseFlags();
for(const id of Object.keys(FEATURES)){
 onSnapshot(doc(db,'featureFlags',id),{includeMetadataChanges:true},snap=>{
  if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
  const flag=normalize(id,snap.exists()?snap.data():null);
  confirmed.add(id);releaseFlags.set(id,flag);rememberRelease(id,flag);renderReleaseFlags();
 },error=>{if(!releaseFlags.has(id)||error?.code==='permission-denied'){const flag={mode:'off',launchAt:0};releaseFlags.set(id,flag);delete releaseCache[id];try{localStorage.setItem(releaseBoot?.key||'tivi5-public-release-v1',JSON.stringify(releaseCache))}catch{}}renderReleaseFlags();});
}
onAuthStateChanged(auth,async user=>{
 const epoch=++releaseEpoch;releaseAuthReady=false;releaseAdmin=false;
 if(!user?.emailVerified){releaseAdmin=false;releaseAuthReady=true;renderReleaseFlags();return}
 try{const t=await user.getIdTokenResult(true);if(epoch===releaseEpoch&&auth.currentUser?.uid===user.uid)releaseAdmin=t.claims.studioAdmin===true&&t.claims.email_verified===true;}catch{if(epoch===releaseEpoch)releaseAdmin=false}finally{if(epoch===releaseEpoch){releaseAuthReady=true;renderReleaseFlags()}}
});
window.addEventListener('tivi5-site-mode-changed',renderReleaseFlags);document.addEventListener('visibilitychange',()=>{if(!document.hidden)renderReleaseFlags();});
setInterval(()=>{if(!document.hidden)renderReleaseFlags();},15000);


