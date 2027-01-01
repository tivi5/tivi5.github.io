// Per-installation Web Push registration. Existing Firestore schema is unchanged.
import {doc,getDocFromServer,runTransaction,setDoc,deleteDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {nativeSubscription} from '../native-push.js?v=181';
const idKey='tivi5-public-push-device-v1', markerKey='tivi5-public-push-endpoint-v2';
const fingerprint=async endpoint=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint)))).map(x=>x.toString(16).padStart(2,'0')).join('');
function matches(a,b){return a?.endpoint===b?.endpoint&&a?.keys?.p256dh===b?.keys?.p256dh&&a?.keys?.auth===b?.keys?.auth;}
function sameRegistration(a,b){return matches(a,b)&&a?.vapid===b?.vapid;}
async function writeRegistration(db,auth,user,sub,allowCreate){
 let id=localStorage.getItem(idKey)||crypto.randomUUID();
 const marker=localStorage.getItem(markerKey),hash=await fingerprint(sub.endpoint);
 if(auth.currentUser?.uid!==user.uid||Notification.permission!=='granted')return false;
 const refFor=id=>doc(db,'users',user.uid,'pushDevices',id);
 // A restored installation identifier may belong to another device. Preserve its registration.
 const ref=refFor(id),snap=await getDocFromServer(ref);
 if(!snap.exists()&&!allowCreate)return false;
 if(snap.exists()){
  const data=snap.data(),old=JSON.parse(data.subscription),oldHash=await fingerprint(old.endpoint);
  if(old.endpoint!==sub.endpoint&&marker!==oldHash){id=crypto.randomUUID();}
 }
 const target=refFor(id);
 await runTransaction(db,async tx=>{
  if(auth.currentUser?.uid!==user.uid||Notification.permission!=='granted')throw Error('Session ou autorisation modifiée.');
  const latest=await tx.get(target);
  if(id===ref.id){
   if(latest.exists()!==snap.exists()||(latest.exists()&&(latest.data().subscription!==snap.data().subscription||latest.data().invalidated!==snap.data().invalidated)))throw Error('Abonnement modifié ailleurs. Réessayez.');
  }else if(latest.exists())throw Error('Identifiant déjà utilisé.');
  tx.set(target,{subscription:JSON.stringify(sub),updatedAt:serverTimestamp()});
 });
 if(auth.currentUser?.uid!==user.uid)return false;
 localStorage.setItem(idKey,id);localStorage.setItem(markerKey,hash);
 return true;
}
export async function registerPublicPush(db,auth,interactive=true){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Connectez-vous avec une adresse vérifiée.');
 let sub=await nativeSubscription(interactive,{allowed:true});
 const id=localStorage.getItem(idKey);
 if(id){const snap=await getDocFromServer(doc(db,'users',user.uid,'pushDevices',id));if(snap.exists()&&['HTTP_404','HTTP_410'].includes(snap.data().invalidated)&&JSON.parse(snap.data().subscription).endpoint===sub.endpoint){sub=await nativeSubscription(false,{allowed:true,expiredEndpoint:sub.endpoint});}}
 if(!await writeRegistration(db,auth,user,sub,true))throw Error('Activation non confirmée.');
}
export async function removePublicPush(db,auth){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Session requise.');
 const id=localStorage.getItem(idKey),marker=localStorage.getItem(markerKey);
 const reg=await navigator.serviceWorker.getRegistration('/'),sub=await reg?.pushManager.getSubscription();
 if(id){
  const ref=doc(db,'users',user.uid,'pushDevices',id);
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);if(!snap.exists())return;
   const old=JSON.parse(snap.data().subscription);
   if(auth.currentUser?.uid!==user.uid)throw Error('Session modifiée.');
   if(old.endpoint===sub?.endpoint||marker===await fingerprint(old.endpoint))tx.delete(ref);
  });
 }
 localStorage.removeItem(idKey);localStorage.removeItem(markerKey);
 if(sub)await sub.unsubscribe();
}
export async function repairPublicPush(db,auth){
 const user=auth.currentUser,id=localStorage.getItem(idKey);
 if(!user?.emailVerified||!id||!('Notification' in window)||Notification.permission!=='granted'||!('serviceWorker' in navigator))return false;
 const ref=doc(db,'users',user.uid,'pushDevices',id),snap=await getDocFromServer(ref);
 if(!snap.exists()||auth.currentUser?.uid!==user.uid)return false;
 const data=snap.data(),old=JSON.parse(data.subscription),reg=await navigator.serviceWorker.getRegistration('/');
 const existing=await reg?.pushManager.getSubscription(),expired=['HTTP_404','HTTP_410'].includes(data.invalidated);
 const key=await fetch('/web-push-public.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Configuration indisponible');return r.json()});
 if(!expired&&existing&&sameRegistration({...existing.toJSON(),vapid:key.publicKey},old)&&Date.now()-(data.updatedAt?.toMillis?.()||0)<7*86400000){
  localStorage.setItem(markerKey,await fingerprint(existing.endpoint));return true;
 }
 // Only a previously registered installation may repair automatically.
 const sub=await nativeSubscription(false,{allowed:true,expiredEndpoint:expired?old.endpoint:null});
 return writeRegistration(db,auth,user,sub,false);
}
