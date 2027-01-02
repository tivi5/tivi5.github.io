// Native Web Push. Keep the existing worker URL and scope.
self.addEventListener('push',event=>{
 let p={};try{p=event.data?.json()||{}}catch{}
 const title=typeof p.title==='string'?p.title.slice(0,120):'Les 5 essentiels';
 const body=typeof p.body==='string'?p.body.slice(0,280):'Votre rendez-vous avec l’actualité.';
 let url='/';try{const u=new URL(p.url||'/',self.location.origin);if(u.origin===self.location.origin)url=u.pathname+u.search}catch{}
 event.waitUntil((async()=>{
  let shown=false;
  try{await self.registration.showNotification(title,{body,icon:'/app-icon-192.png',badge:'/app-icon-192.png',data:{url}});shown=true}
  finally{try{const cache=await caches.open('tivi5-push-diagnostic-v1');await cache.put(new URL('/__tivi5_local_push_status__',self.location.origin).href,new Response(JSON.stringify({receivedAt:Date.now(),shown}),{headers:{'Content-Type':'application/json'}}));}catch{}}
 })());
});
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
