// Staged client module: activate only after Firestore rules have been merged and tested.
import {doc,setDoc,deleteDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {nativeSubscription} from '../native-push.js';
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
