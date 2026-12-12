import {firebaseConfig} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,fetchSignInMethodsForEmail,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,GoogleAuthProvider,signInWithPopup,sendEmailVerification,sendPasswordResetEmail,updateProfile,signOut,reload,deleteUser,reauthenticateWithCredential,EmailAuthProvider,reauthenticateWithPopup} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDoc,setDoc,deleteDoc,serverTimestamp,runTransaction,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);auth.languageCode='fr';
const el=id=>document.getElementById(id),defaults=()=>({morning:false,reminder:false,special:false,hour:'18:30'});
let step='email',signup=false,ready=false,profile=null,epoch=0,busy=false;
const msg=s=>el('authStatus').textContent=s;
const ref=u=>doc(db,'users',u.uid);
const error=e=>({'auth/invalid-credential':'Adresse ou mot de passe incorrect.','auth/email-already-in-use':'Cette adresse est déjà utilisée. Connectez-vous.','auth/popup-blocked':'Autorisez la fenêtre Google dans votre navigateur.','auth/popup-closed-by-user':'Connexion Google annulée.','auth/weak-password':'Choisissez un mot de passe plus long.','auth/too-many-requests':'Trop de tentatives. Réessayez plus tard.','auth/unauthorized-domain':'Le domaine doit être autorisé dans Firebase.','auth/account-exists-with-different-credential':'Connectez-vous avec votre méthode habituelle.','permission-denied':'Accès Firestore refusé. Vérifiez les règles et votre adresse.','auth/requires-recent-login':'Reconnectez-vous avant cette opération.'}[e.code]||'Opération impossible. Réessayez plus tard.');
function firstName(u){const n=(u?.displayName||'').trim().split(/\s+/)[0];return n?n.charAt(0).toLocaleUpperCase('fr-FR')+n.slice(1):'';}
function greeting(u){const n=firstName(u);return n?'Bonjour '+n+'!':'Bonjour!';}
function setMode(v){step=v===null?'email':'password';signup=v===true;el('authNameWrap').hidden=!signup;el('authName').required=signup;el('authPasswordWrap').hidden=v===null;el('authPassword').required=v!==null;el('authPassword').autocomplete=signup?'new-password':'current-password';el('authPassword').minLength=signup?8:1;el('authSubmit').textContent=v===null?'continuer →':signup?'créer mon espace':'me connecter';el('authSwitch').hidden=v===null;el('authSwitch').textContent=signup?'déjà inscrit ? se connecter':'nouveau lecteur ? créer un compte';el('authHeading').textContent=v===null?'faisons connaissance.':signup?'enchanté !':'heureux de vous revoir !';el('authGoogle').hidden=v!==null;el('authOr').hidden=v!==null;el('authBack').hidden=v===null;el('authEmail').readOnly=v!==null;el('authReset').hidden=v===null||signup;el('authReveal').textContent='Afficher';el('authPassword').type='password';if(v!==null)el(signup?'authName':'authPassword').focus();}
const parisKey=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const shiftDay=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const cleanReads=v=>Array.isArray(v)?[...new Set(v.filter(x=>Number.isInteger(x)&&x>=0&&x<5))].sort((a,b)=>a-b):[];
function seriesStats(history,day){const complete=Object.keys(history||{}).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<=day&&cleanReads(history[d]).length===5).sort(),set=new Set(complete);let cursor=set.has(day)?day:shiftDay(day,-1),streak=0;while(set.has(cursor)){streak++;cursor=shiftDay(cursor,-1)}let best=0,run=0,last='';for(const d of complete){run=last&&shiftDay(last,1)===d?run+1:1;best=Math.max(best,run);last=d}return {streak,bestStreak:best,lastCompletedDate:complete.at(-1)||''};}
const editionDay=()=>window.TIVI5_READER_EDITION?.date||'';
let syncBusy=false,unsubscribe=null,syncError='',retryTimer=0;const memoryPending=new Map(),storageFailed=new Set();let authResolved=false;
function pendingKey(u){return 'tivi5-series-pending-v1:'+u.uid;}
function pending(u){if(storageFailed.has(u.uid))return memoryPending.get(u.uid)||{};try{return JSON.parse(localStorage.getItem(pendingKey(u)))||{}}catch(e){return memoryPending.get(u.uid)||{}}}
function savePending(u,v){memoryPending.set(u.uid,v);try{localStorage.setItem(pendingKey(u),JSON.stringify(v));storageFailed.delete(u.uid)}catch(e){storageFailed.add(u.uid)}}
function eligibleDate(d){return d===parisKey()&&window.TIVI5_READER_EDITION?.date===d&&window.TIVI5_READER_EDITION?.eligible===true&&Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'}).format(new Date()))>=6;}
async function flushReads(){const u=auth.currentUser;if(!u||!u.emailVerified||!ready||syncBusy)return;const q=pending(u),d=Object.keys(q).sort().find(k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&k<=parisKey()&&cleanReads(q[k]).length),reads=cleanReads(q[d]);if(!reads.length)return;syncBusy=true;syncError='';const id=epoch;try{const result=await runTransaction(db,async tx=>{const snap=await tx.get(ref(u));if(!snap.exists())throw Error('Missing profile');const prev=snap.data(),history={...(prev.readingProgress||{})};history[d]=cleanReads([...cleanReads(history[d]),...reads]);const stats=seriesStats(history,parisKey());stats.bestStreak=Math.max(stats.bestStreak,Number(prev.bestStreak)||0);tx.update(ref(u),{readingProgress:history,...stats,updatedAt:serverTimestamp()});return {...prev,readingProgress:history,...stats};});const latest=pending(u);latest[d]=cleanReads(latest[d]).filter(i=>!reads.includes(i));if(!latest[d].length)delete latest[d];savePending(u,latest);if(id===epoch&&auth.currentUser?.uid===u.uid){profile=result;syncError='';}}catch(e){if(id===epoch){syncError='Synchronisation en attente ('+(e.code||'réseau')+') · nouvelle tentative automatique.';clearTimeout(retryTimer);retryTimer=setTimeout(flushReads,30000);}}finally{syncBusy=false;if(id===epoch){draw();if(!syncError&&Object.values(pending(u)).some(v=>cleanReads(v).length))queueMicrotask(flushReads);}else queueMicrotask(flushReads);}}
function recordRead(detail){const u=auth.currentUser,d=detail?.date,i=detail?.index;if(!u||!u.emailVerified||!authResolved)return false;if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||d>parisKey()||!Number.isInteger(i)||i<0||i>4||detail.eligible!==true)return false;if(cleanReads(profile?.readingProgress?.[d]).includes(i))return true;const q=pending(u);q[d]=cleanReads([...cleanReads(q[d]),i]);savePending(u,q);draw();flushReads();return true;}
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
window.addEventListener('online',flushReads);document.addEventListener('visibilitychange',()=>{if(!document.hidden){draw();flushReads();}});setInterval(()=>{if(!document.hidden){draw();flushReads();}},60000);
function drawSeries(){const u=auth.currentUser,day=parisKey(),confirmed=profile?.readingProgress||{},history={...confirmed},queued=u?pending(u):{};for(const [d,reads] of Object.entries(queued))history[d]=cleanReads([...cleanReads(history[d]),...cleanReads(reads)]);const stats=seriesStats(history,day),todayReads=cleanReads(history[day]),pendingReads=cleanReads(queued[day]),count=todayReads.length;el('seriesNumber').textContent=String(stats.streak);el('seriesBest').textContent='Record : '+Math.max(stats.bestStreak,Number(profile?.bestStreak)||0)+' jour(s)';el('seriesMessage').textContent=!u?'Connectez-vous pour conserver votre série.':!u.emailVerified?'Confirmez votre e-mail pour activer votre série.':syncError||(!ready?'Synchronisation du compte…':!eligibleDate(day)?'Cette édition ne compte pas pour la série du jour.':count===5?(pendingReads.length?'5/5 ! Série validée sur cet appareil · synchronisation…':'Bravo ! Vos cinq articles sont terminés, journée validée.'):('Encore '+(5-count)+' article'+(5-count>1?'s':'')+' pour valider la journée !'));el('seriesWeek').replaceChildren(...Array.from({length:7},(_,i)=>{const a=document.createElement('div'),b=document.createElement('b'),d=shiftDay(day,i-6),done=cleanReads(history[d]).length===5;a.className='week-day'+(done?' done':'');a.textContent=new Intl.DateTimeFormat('fr-FR',{weekday:'short',timeZone:'Europe/Paris'}).format(new Date(d+'T12:00:00Z'));b.textContent=done?'✓':'·';a.append(b);return a}));el('readerProgress').style.width=count*20+'%';el('readerProgressText').textContent=eligibleDate(day)?count+' / 5 articles consultés aujourd’hui':'Édition affichée : '+(editionDay()||'date inconnue')+' · série du jour indisponible';const diagnostic=el('seriesDiagnostic');if(diagnostic)diagnostic.textContent='Édition '+editionDay()+' · Paris '+day+' · '+count+'/5 lectures · '+cleanReads(confirmed[day]).length+'/5 Firebase · '+(!eligibleDate(day)?'édition non éligible':!ready?'connexion en attente':syncError?'synchronisation en attente':'compte connecté');window.TIVI5_SERIES_STATE={signedIn:!!u,verified:!!u?.emailVerified,ready,day,count,streak:stats.streak,best:Math.max(stats.bestStreak,Number(profile?.bestStreak)||0),pending:pendingReads.length,confirmedCount:cleanReads(confirmed[day]).length,error:syncError,eligible:eligibleDate(day),editionDate:editionDay()};window.dispatchEvent(new CustomEvent('tivi5-series-state',{detail:window.TIVI5_SERIES_STATE}));}
function draw(){const u=auth.currentUser;el('localLogin').hidden=!!u;el('verifyPanel').hidden=!u||u.emailVerified;el('profileDashboard').hidden=!u||!u.emailVerified;el('authSignout').hidden=!u;el('profileTitle').textContent=u&&u.emailVerified?greeting(u):'mon espace.';el('profileIdentity').textContent=u?u.email||'':'';drawSeries();const p=profile?.notifications||defaults();for(const k of ['Morning','Reminder','Special']){el('pref'+k).checked=!!p[k.toLowerCase()];el('pref'+k).disabled=!ready||busy;}el('prefHour').value=p.hour||'18:30';el('prefHour').disabled=!ready||busy||!p.reminder;}
async function load(u){const id=++epoch;authResolved=true;unsubscribe?.();unsubscribe=null;syncError='';const n=firstName(u);window.dispatchEvent(new CustomEvent('tivi5-auth-greeting',{detail:{name:n}}));ready=false;profile=null;draw();if(!u||!u.emailVerified)return;drainReadBuffer();try{await u.getIdToken(true);const snap=await getDoc(ref(u));if(id!==epoch)return;if(snap.exists())profile=snap.data();else{profile={displayName:(u.displayName||'Lecteur').slice(0,40),streak:0,bestStreak:0,lastCompletedDate:'',readingProgress:{},notifications:defaults()};await setDoc(ref(u),{...profile,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});}if(id!==epoch)return;ready=true;msg('Compte connecté.');recoverDiscoveredCards();unsubscribe=onSnapshot(ref(u),snap=>{if(id===epoch&&snap.exists()){profile=snap.data();draw();}},()=>{});queueMicrotask(flushReads);}catch(e){if(id===epoch){syncError='Connexion Firebase : '+(e.code||'réseau');msg(error(e));}}finally{if(id===epoch)draw();}}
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
async function savePrefs(){if(!ready||busy||!auth.currentUser)return;const u=auth.currentUser,p={morning:el('prefMorning').checked,reminder:el('prefReminder').checked,special:el('prefSpecial').checked,hour:el('prefHour').value};await run(async()=>{await setDoc(ref(u),{notifications:p,updatedAt:serverTimestamp()},{merge:true});if(auth.currentUser?.uid===u.uid){profile.notifications=p;el('prefStatus').textContent='Préférences enregistrées. Aucun push réel pour le moment.';}});}
for(const k of ['Morning','Reminder','Special','Hour'])el('pref'+k).onchange=savePrefs;
el('previewPref').onclick=()=>{const p=profile?.notifications||defaults();el('prefStatus').textContent=p.morning?'☕ L’actu est servie !':p.reminder?'⌛ Vous avez cinq minutes ?':p.special?'🔴 Édition spéciale · aperçu':'Aucune notification sélectionnée.';};
el('deleteProfile').onclick=()=>{if(!confirm('Supprimer définitivement votre compte et votre profil ?'))return;run(async()=>{const u=auth.currentUser;if(!u)return;if(u.providerData.some(p=>p.providerId==='google.com'))await reauthenticateWithPopup(u,new GoogleAuthProvider());else{const p=prompt('Confirmez votre mot de passe pour supprimer votre compte.');if(p===null)return;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,p));}if(u.emailVerified)await deleteDoc(ref(u));await deleteUser(u);msg('Compte supprimé.');});};
document.querySelector('[data-tab="profil"]').addEventListener('click',draw);
setMode(null);onAuthStateChanged(auth,u=>{window.dispatchEvent(new CustomEvent('tivi5-account-changed',{detail:{signedIn:!!u,verified:!!u?.emailVerified}}));load(u);});el('authSubmit').disabled=false;el('authGoogle').disabled=false;el('authReset').disabled=false;msg('Connexion disponible pour les tests.');

const pushButton=el('enablePush'),pushStatus=el('pushStatus');
let pushBusy=false,foregroundBound=false;
async function registerPush(interactive=false){
 if(pushBusy)return;
 if(!('Notification' in window)||!('serviceWorker' in navigator)){if(interactive)pushStatus.textContent='Sur iPhone, ouvrez le site depuis son icône sur l’écran d’accueil.';return;}
 if(!interactive&&Notification.permission!=='granted')return;
 pushBusy=true;if(pushButton)pushButton.disabled=true;
 try{
  const permission=interactive?await Notification.requestPermission():Notification.permission;
  if(permission!=='granted')throw Error('Notifications non autorisées.');
  const registration=await navigator.serviceWorker.register('./firebase-messaging-sw.js',{updateViaCache:'none'});
  await navigator.serviceWorker.ready;
  const {getMessaging,getToken,deleteToken,isSupported,onMessage}=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js');
  if(!await isSupported())throw Error('Navigateur non compatible.');
  const messaging=getMessaging(app);
  // One repair per browser installation; never rotate a healthy token on every visit.
  const repairKey='tivi5-push-repair-v1';
  let repaired=false;try{repaired=localStorage.getItem(repairKey)==='yes'}catch{}
  if(interactive&&!repaired){await deleteToken(messaging);}
  const token=await getToken(messaging,{vapidKey:'BKtUbS-5Xu2FoEihpWJQnfqSE_FKwc5XjQ1xOp6706o4Qrwnx8De1CSZr-7Yo7UL6xGrOh9gRJGuAotenwKtFoo',serviceWorkerRegistration:registration});
  if(!token)throw Error('Aucun jeton reçu.');
  if(interactive&&!repaired)try{localStorage.setItem(repairKey,'yes')}catch{}
  pushStatus.textContent='Notifications autorisées sur cet appareil. Envoi à distance en cours de validation.';
  if(el('pushToken'))el('pushToken').value=token;if(el('pushTestDetails'))el('pushTestDetails').hidden=false;
  window.dispatchEvent(new CustomEvent('tivi5-push-ready'));
  if(!foregroundBound){foregroundBound=true;onMessage(messaging,p=>{pushStatus.textContent=(p.notification?.title||'Notification reçue')+' — '+(p.notification?.body||'');});}
 }catch(e){if(interactive)pushStatus.textContent=e.message||'Activation impossible.';}finally{pushBusy=false;if(pushButton)pushButton.disabled=false;}
}
if(pushButton)pushButton.onclick=()=>registerPush(true);
// Refresh the existing registration only after consent, without a permission prompt.
if('Notification' in window&&Notification.permission==='granted')registerPush(false);

/* Studio V1: discover access from trusted Firebase token, never from reader profile. */
const studioLink=document.createElement('a');
studioLink.href='./studio/';studioLink.className='glass-btn';studioLink.textContent='Ouvrir TIVI5 Studio ↗';studioLink.hidden=true;studioLink.style.cssText='display:block;text-align:center;margin:16px 0;text-decoration:none';
document.getElementById('profileDashboard')?.prepend(studioLink);
let studioEpoch=0;
onAuthStateChanged(auth,async user=>{const n=++studioEpoch;studioLink.hidden=true;if(!user)return;try{const result=await user.getIdTokenResult(true);if(n===studioEpoch&&auth.currentUser?.uid===user.uid)studioLink.hidden=!(result.claims.studioAdmin===true&&result.claims.email_verified===true);}catch{}});
