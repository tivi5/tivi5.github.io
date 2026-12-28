/* TIVI5 — Bibliothèque éditoriale des notifications validées par Paul.
 * Une seule source de vérité pour aperçu, test local et futur expéditeur.
 * Publier ces textes n'active PAS un envoi serveur à 6 h.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 root.TIVI5_NOTIFICATIONS=api;
})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const catalog=Object.freeze({
  morning:Object.freeze([
   {id:'M1',title:'☕ L’actu est servie !',iosTitle:'☕ L’actu est servie !',body:'Votre café peut attendre quelques minutes… vos 5 essentiels sont à découvrir !'},
   {id:'M2',title:'🌍 Pendant que vous dormiez…',iosTitle:'🌍 Cette nuit…',body:'Le monde n’a pas fait de pause. Votre booster du jour est prêt !'},
   {id:'M3',title:'🥐 Café, croissant, actualité.',iosTitle:'🥐 Le petit-déj’ info',body:'Il ne manque plus que vos 5 essentiels pour bien commencer la journée.'},
   {id:'M5',title:'🎁 On a quelque chose pour vous…',iosTitle:'🎁 Votre booster !',body:'Cinq cartes toutes fraîches à découvrir. À vous d’ouvrir le booster !'},
   {id:'M6',title:'⏰ 6 h. Le monde se réveille.',iosTitle:'⏰ Le booster de 6 h',body:'Et votre nouveau booster TIVI5 aussi. Bonne lecture !'}
  ]),
  specialMorning:Object.freeze([
   {id:'ES1',title:'🚨 Édition spéciale',iosTitle:'🚨 Édition spéciale',body:'Ce matin, cinq cartes pour comprendre un événement majeur. Votre booster spécial est disponible.'},
   {id:'ES2',title:'🚨 Édition spéciale',iosTitle:'🚨 Édition spéciale',body:'L’actualité change le programme. Retrouvez notre édition spéciale pour comprendre les faits et leurs enjeux.'},
   {id:'ES3',title:'🚨 Édition spéciale',iosTitle:'🚨 Édition spéciale',body:'Un événement majeur, cinq éclairages. Découvrez votre édition spéciale des 5 essentiels.'}
  ]),
  reminder:Object.freeze([
   {id:'R1',title:'👀 On vous garde une place.',iosTitle:'👀 Votre booster attend',body:'Votre booster du jour attend toujours d’être ouvert. On vous le garde au chaud !'},
   {id:'R2',title:'🌙 Avant de tourner la page…',iosTitle:'🌙 Avant de dormir…',body:'Et si vous terminiez la journée avec vos 5 essentiels ?'},
   {id:'R3',title:'🍵 Une petite pause ?',iosTitle:'🍵 Une petite pause ?',body:'Votre booster du jour est encore là. Cinq cartes pour faire le point.'},
   {id:'R5',title:'🌆 La journée touche à sa fin.',iosTitle:'🌆 Avant ce soir…',body:'Et si on prenait cinq minutes pour découvrir l’essentiel ?'},
   {id:'R6',title:'📖 Encore une petite histoire ?',iosTitle:'📖 Encore cinq cartes ?',body:'Enfin… plutôt cinq ! Vos essentiels du jour sont toujours disponibles.'}
  ]),
  special:Object.freeze([
   {id:'S2',title:'⚡ Changement de programme !',iosTitle:'⚡ Édition spéciale !',body:'L’actualité vient de nous surprendre. Découvrez notre édition spéciale.'},
   {id:'S3',title:'🌍 Le monde bouge, on vous raconte.',iosTitle:'🌍 Le monde bouge',body:'Une information majeure mérite votre attention. Notre édition spéciale est disponible.'},
   {id:'S4',title:'🔴 On interrompt votre journée…',iosTitle:'🔴 Info importante',body:'Une actualité importante vient de tomber. Voici ce que l’on sait.'},
   {id:'S5',title:'📣 Cinq minutes pour comprendre.',iosTitle:'📣 Pour comprendre',body:'L’actualité s’accélère. On fait le point dans une édition spéciale.'}
  ])
 });
 const memory={};
 function shuffle(ids){
  const out=[...ids];
  for(let i=out.length-1;i>0;i--){
   let j=Math.floor(Math.random()*(i+1));
   [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
 }
 function pick(type,opts){
  const items=catalog[type];
  if(!items?.length)throw Error('Catégorie de notification inconnue : '+type);
  const channel=opts?.channel==='preview'?'preview':opts?.channel==='test'?'test':'delivery';
  const key='tivi5-notification-rotation-v1-'+channel+'-'+type;
  let state=memory[key]||null;
  if(!state){
   try{state=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
  }
  if(!state||!Array.isArray(state.queue))state={queue:[],last:null};
  const ids=items.map(x=>x.id);
  state.queue=state.queue.filter(id=>ids.includes(id));
  if(!state.queue.length){
   state.queue=shuffle(ids);
   if(state.queue.length>1&&state.queue[0]===state.last){
    const j=state.queue.findIndex(id=>id!==state.last);
    [state.queue[0],state.queue[j]]=[state.queue[j],state.queue[0]];
   }
  }
  // Take the next message in the shuffled cycle, and never repeat consecutively.
  let id=state.queue.shift();
  if(id===state.last&&state.queue.length){
   state.queue.push(id);
   id=state.queue.shift();
  }
  state.last=id;
  memory[key]=state;
  try{localStorage.setItem(key,JSON.stringify(state))}catch(e){}
  const item=items.find(item=>item.id===id);
  // iOS inserts an unavoidable “from <app>” subtitle and truncates long titles.
  // Show a compact alternate title, while keeping the approved full body intact.
  const ios=opts?.platform==='ios'||(opts?.platform!=='other'&&typeof navigator!=='undefined'&&/iPhone|iPad|iPod/.test(navigator.userAgent||''));
  return {...item,title:ios&&item.iosTitle?item.iosTitle:item.title};
 }
 return Object.freeze({catalog,pick});
});
