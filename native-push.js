export async function nativeSubscription(interactive=true,repair={}){
 if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window))throw Error('Sur iPhone, ouvrez les 5 essentiels depuis leur icône sur l’écran d’accueil.');
 const permission=interactive?await Notification.requestPermission():Notification.permission;
 if(permission!=='granted')throw Error('Notifications non autorisées.');
 const response=await fetch('/web-push-public.json',{cache:'no-store'});
 if(!response.ok)throw Error('Configuration Web Push en préparation.');
 const {publicKey}=await response.json();
 if(typeof publicKey!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(publicKey))throw Error('Configuration Web Push en préparation.');
 const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
 const reg=await navigator.serviceWorker.register('/firebase-messaging-sw.js',{scope:'/',updateViaCache:'none'});
 await reg.update().catch(()=>{});
 const ready=await navigator.serviceWorker.ready;
 let sub=await ready.pushManager.getSubscription();
 if(sub){const existing=sub.options.applicationServerKey;if(!existing||Array.from(new Uint8Array(existing)).join(',')!==Array.from(key).join(',')){if(!interactive&&!repair.allowed)throw Error('Réactivez les notifications pour renouveler votre abonnement.');await sub.unsubscribe();sub=null;}}
 if(sub&&repair.allowed&&repair.expiredEndpoint===sub.endpoint){await sub.unsubscribe();sub=null;}
 if(!sub){if(!interactive&&!repair.allowed)throw Error('Réactivez les notifications sur cet appareil.');if(Notification.permission!=='granted')throw Error('Notifications non autorisées.');sub=await ready.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});}
 return {...sub.toJSON(),vapid:publicKey};
}
