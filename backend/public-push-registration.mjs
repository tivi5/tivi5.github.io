// Staged client module: activate only after Firestore rules have been merged and tested.
import {doc,getDocFromServer,runTransaction,setDoc,deleteDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {nativeSubscription} from '../native-push.js?v=155';
const idKey='tivi5-public-push-device-v1';
function deviceId(){let id=localStorage.getItem(idKey);if(!id){id=crypto.randomUUID();localStorage.setItem(idKey,id);}return id;}
export async function registerPublicPush(db,auth,interactive=true){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Connectez-vous avec une adresse vérifiée.');
 const sub=await nativeSubscription(interactive);
 if(auth.currentUser?.uid!==user.uid)throw Error('Session modifiée.');
 await setDoc(doc(db,'users',user.uid,'pushDevices',deviceId()),{subscription:JSON.stringify(sub),updatedAt:serverTimestamp()});
}
export async function removePublicPush(db,auth){
 const user=auth.currentUser;if(!user?.emailVerified)throw Error('Session requise.');
 const id=localStorage.getItem(idKey);if(id)await deleteDoc(doc(db,'users',user.uid,'pushDevices',id));
 const reg=await navigator.serviceWorker.getRegistration('/');const sub=await reg?.pushManager.getSubscription();if(sub)await sub.unsubscribe();
}

export async function repairPublicPush(db,auth){
 const user=auth.currentUser,id=localStorage.getItem(idKey);
 if(!user?.emailVerified||!id||!('Notification' in window)||Notification.permission!=='granted'||!('serviceWorker' in navigator))return false;
 const ref=doc(db,'users',user.uid,'pushDevices',id),snap=await getDocFromServer(ref);
 if(!snap.exists()||auth.currentUser?.uid!==user.uid)return false;
 const data=snap.data(),old=JSON.parse(data.subscription),reg=await navigator.serviceWorker.getRegistration('/');
 const existing=await reg?.pushManager.getSubscription(),expired=['HTTP_404','HTTP_410'].includes(data.invalidated);
 if(!expired&&existing?.endpoint===old.endpoint&&Date.now()-(data.updatedAt?.toMillis?.()||0)<7*86400000)return true;
 const sub=await nativeSubscription(false,{allowed:true,expiredEndpoint:expired?old.endpoint:null});
 if(auth.currentUser?.uid!==user.uid||Notification.permission!=='granted')return false;
 return runTransaction(db,async tx=>{
  const latest=await tx.get(ref);
  if(!latest.exists()||auth.currentUser?.uid!==user.uid||latest.data().subscription!==data.subscription||latest.data().invalidated!==data.invalidated)return false;
  tx.set(ref,{subscription:JSON.stringify(sub),updatedAt:serverTimestamp()});return true;
 });
}
