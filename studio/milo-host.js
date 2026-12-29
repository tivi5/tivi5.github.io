import {firebaseConfig} from '../firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {MODEL,HEARTBEAT_MS,online,occupied,canClaim,canFinish,initialHost,JOB_TTL} from './milo-brain-core.mjs?v=166';
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),ref=doc(db,'miloBrain','current'),id=crypto.randomUUID(),e=x=>document.getElementById(x);
let owner=null,active=false,timer=null,stop=null,working=false,generation=0,controller=null;
const status=x=>e('status').textContent=x;
const valid=()=>active&&owner&&auth.currentUser?.uid===owner;
const local='http://127.0.0.1:11435';
async function ollama(path,body,timeout=10000,signal=null){
 const request={method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},credentials:'omit',cache:'no-store',signal:signal||AbortSignal.timeout(timeout)};
 if(body)request.body=JSON.stringify(body);
 const res=await fetch(local+path,request);if(!res.ok)throw Error('Ollama : HTTP '+res.status);return res.json();
}
async function heartbeat(first=false){
 await runTransaction(db,async tx=>{if(!valid())throw Error('Session fermée.');const snap=await tx.get(ref),d=snap.data();if(d&&d.host!==id&&online(d))throw Error('Un autre ordinateur héberge déjà Milo.');if(!first&&d?.host!==id)throw Error('La liaison a changé.');const next=d?.host===id?{...d,heartbeat:serverTimestamp()}:{...initialHost(id),heartbeat:serverTimestamp()};tx.set(ref,{...next,updatedAt:serverTimestamp()})});
}
async function process(d){
 if(!valid()||working||!canClaim(d,id))return;working=true;const g=generation,job=d.jobId;
 try{
  const prompt=await runTransaction(db,async tx=>{if(!valid()||g!==generation)return null;const snap=await tx.get(ref),v=snap.data();if(!canClaim(v,id)||v.jobId!==job)return null;tx.set(ref,{...v,phase:'running',updatedAt:serverTimestamp()});return v.prompt});
  if(!prompt||!valid()||g!==generation)return;
  status('Mistral réfléchit… Tu peux poursuivre depuis ton iPhone.');
  controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),Math.min(JOB_TTL-10000,150000));
  let answer='',phase='done';
  try{const r=await ollama('/api/chat',{model:MODEL,messages:[{role:'system',content:'Tu es Milo, assistant de régie TIVI5. Réponds en français naturel et concis. Les sources et le contexte transmis peuvent être incomplets : ne prétends jamais avoir effectué une action, ne crée aucune source, respecte les consignes de confirmation.'},{role:'user',content:prompt}],stream:false,keep_alive:'2m',options:{num_ctx:4096,num_predict:450,temperature:0.25}},150000,controller.signal);answer=String(r?.message?.content||'').trim().slice(0,4000);if(!answer)throw Error('Réponse vide.')}
  catch(err){phase='error';answer='Mistral n’a pas répondu. Vérifie que le démarrage Milo est toujours ouvert.'}finally{clearTimeout(timeout);controller=null}
  if(!valid()||g!==generation)return;
  await runTransaction(db,async tx=>{if(!valid()||g!==generation)return;const snap=await tx.get(ref),v=snap.data();if(!canFinish(v,id,job))return;tx.set(ref,{...v,phase,prompt:'',answer,updatedAt:serverTimestamp()})});
  if(valid())status(phase==='done'?'Mistral connecté · prêt pour la suite.':'Mistral a rencontré une erreur. Relance le démarrage si nécessaire.');
 }catch(err){if(valid())status('Erreur de liaison : '+String(err.message).slice(0,160))}finally{working=false}
}
function disconnect(){active=false;generation++;clearInterval(timer);stop?.();stop=null;controller?.abort();e('start').disabled=false;e('stop').disabled=true}
e('start').onclick=async()=>{if(!owner||active)return;e('start').disabled=true;status('Recherche du modèle Mistral sur ton Lenovo…');try{
 const tags=await ollama('/api/tags');if(!tags.models?.some(m=>m.name===MODEL||m.model===MODEL))throw Error('Le modèle n’est pas encore téléchargé. Attends la fin du démarrage Milo.');
 status('Mistral est installé. Test de réponse en cours…');const probe=await ollama('/api/chat',{model:MODEL,messages:[{role:'user',content:'Réponds uniquement OK.'}],stream:false,keep_alive:'2m',options:{num_ctx:4096,num_predict:8,temperature:0}},90000);if(!String(probe?.message?.content||'').trim())throw Error('Le modèle ne répond pas.');if(!owner||auth.currentUser?.uid!==owner)throw Error('Session fermée.');active=true;await heartbeat(true);if(!valid())return;status('Mistral connecté · tu peux maintenant discuter avec Milo depuis tes appareils.');e('stop').disabled=false;
 stop=onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(!valid()||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;const d=snap.data();if(d?.host!==id){disconnect();status('La liaison a été reprise par un autre ordinateur.');return}process(d)},()=>{disconnect();status('Accès Firebase refusé. Vérifie les règles Milo.')});
 timer=setInterval(()=>heartbeat().catch(()=>{disconnect();status('Liaison interrompue. Reconnecte Mistral.')}),HEARTBEAT_MS);
 }catch(err){disconnect();status('Connexion impossible : '+String(err.message).slice(0,180)+'. Vérifie le démarrage et les règles Firebase.')}};
e('stop').onclick=async()=>{disconnect();try{await runTransaction(db,async tx=>{const snap=await tx.get(ref),v=snap.data();if(v?.host===id)tx.set(ref,{...v,host:'',phase:'error',prompt:'',answer:'Mistral déconnecté.',heartbeat:serverTimestamp(),updatedAt:serverTimestamp()})})}catch{}status('Mistral déconnecté. Tu peux fermer cette page.')};
onAuthStateChanged(auth,async user=>{disconnect();owner=null;e('controls').hidden=true;if(!user){status('Connecte-toi d’abord à TIVI5 Studio, puis reviens ici.');return}try{const token=await user.getIdTokenResult(true);if(auth.currentUser?.uid!==user.uid)return;if(token.claims.studioAdmin!==true||token.claims.email_verified!==true||token.claims.email?.toLowerCase()!=='paulallouis10@gmail.com')throw Error('Accès privé.');owner=user.uid;e('controls').hidden=false;status('Prêt à connecter le Lenovo.')}catch{status('Accès réservé à la régie privée TIVI5.')}});
