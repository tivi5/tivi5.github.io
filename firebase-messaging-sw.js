importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
firebase.initializeApp({apiKey:'AIzaSyB_9fx4OGuzeN8HyKokjv5hAor_x3XZHiE',authDomain:'tivi5-e81fa.firebaseapp.com',projectId:'tivi5-e81fa',storageBucket:'tivi5-e81fa.firebasestorage.app',messagingSenderId:'516529622011',appId:'1:516529622011:web:c5883d049d79a199e6d95e'});
firebase.messaging();
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const raw=event.notification.data?.url||'/';
  const target=new URL(raw,self.location.origin);
  if(target.origin!==self.location.origin)return;
  event.waitUntil((async()=>{
    const windows=await clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=windows.find(c=>new URL(c.url).origin===target.origin);
    if(existing){await existing.navigate(target.href);return existing.focus();}
    return clients.openWindow(target.href);
  })());
});
