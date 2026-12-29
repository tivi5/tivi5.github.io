import {clean,videoId,MAX_AGE,availableDirects,chooseProgramme,applyCommand,parisClock,parisDate} from '../live-engine.mjs?v=170';
import {searchNews,buildSpecial} from './control-news.mjs?v=170';
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').trim();
const bounded=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export function consentText(q){return /^(?:(?:oui|si|ok|d accord|c est bon|vas[- ]y|go|confirme|valide|fais[- ]le|fait[- ]le|tu peux le faire|fais ca|si tu le fai[st])(?:[ ,!]+(?:milo|s il te plait|vas[- ]y|fais[- ]le|confirme|valide))?)[.! ]*$/.test(fold(q))}
export function validatePlan(actions,state,feed,now=Date.now()){
 if(!Array.isArray(actions)||!actions.length||actions.length>8)throw Error('Plan vide ou trop long.');
 let simulated=state;const result=[];
 for(const raw of actions){
  const k=raw?.kind;let c;
  if(['resume','auto','journal','off','riverClear','imageOff','jingle'].includes(k))c={kind:k};
  else if(k==='undo'){if(actions.length!==1||!state.undo)throw Error('Aucune action récente à annuler ou plan mixte.');return [{kind:k}]}
  else if(k==='speaker'&&typeof raw.name==='string'&&typeof raw.role==='string')c={kind:k,name:clean(raw.name,80),role:clean(raw.role,100)};
  else if(['headline','riverAdd','ticker'].includes(k)&&typeof raw.text==='string')c={kind:k,text:clean(raw.text,180)};
  else if(k==='graphic'&&['band','river','clock','promo','speaker'].includes(raw.target)&&typeof raw.visible==='boolean')c={kind:k,target:raw.target,visible:raw.visible};
  else if(k==='theme'&&['auto','classic','special'].includes(raw.theme))c={kind:k,theme:raw.theme};
  else if(k==='riverInterval'&&typeof raw.seconds==='number'&&Number.isFinite(raw.seconds))c={kind:k,seconds:raw.seconds};
  else if(['bridge','autoLive'].includes(k)&&typeof raw.enabled==='boolean')c={kind:k,enabled:raw.enabled};
  else if(['confirmLive','endLive','remove'].includes(k)){const e=(k==='remove'?simulated.events:availableDirects(simulated,feed,now)).find(e=>e.id===raw.id);if(!e)throw Error('Direct absent du conducteur.');c={kind:k,id:e.id,...(k==='confirmLive'&&e.origin==='scanner'?{event:e}:{})};}
  else throw Error('Commande interdite ou incomplète : '+String(k).slice(0,40));
  simulated=applyCommand(simulated,c,now);result.push(c);
 }
 return result;
}
export function directorContext(state,feed,alert,telemetry,section,pending,candidates,lastTopic,now=Date.now()){
 const p=chooseProgramme(now,state,feed,alert),obs=telemetry&&Number.isFinite(telemetry.at)&&now>=telemetry.at&&now-telemetry.at<12000&&!telemetry.demo?telemetry:null;
 return {section,date:parisDate(now),time:parisClock(now),revision:state.rev,mode:state.mode,programme:p.name,next:p.next,graphics:state.graphics,ticker:state.ticker,river:state.riverCustom,speaker:state.speaker,special:state.special?{title:state.special.title,items:state.special.items.slice(0,6).map(x=>({title:x.title,source:x.source}))}:null,liveImage:state.liveImage,autoLive:state.autoLive,alertBridge:state.alertBridge,undoAvailable:!!state.undo,events:p.events.slice(0,16).map(e=>({id:e.id,title:e.title,source:e.source,status:e.status,start:e.start,end:e.end})),observed:obs?{name:obs.name,mode:obs.mode,images:obs.images||null,revision:obs.rev,reason:obs.reason||''}:null,alert:alert?.title||null,pending:pending||null,candidates:candidates.slice(0,8).map(x=>({id:x.id,title:x.title,source:x.source,liveVerified:x.liveVerified})),lastTopic};
}
export function createDirector(io){
 let evidence=null,topic='',candidates=new Map(),sessionTurns=[];
 const remember=(q,a)=>{sessionTurns.push({q,a});sessionTurns=sessionTurns.slice(-5)};
 const current=()=>io.getState();
 const candidateList=()=>[...candidates.values()].slice(-8);
 const safeVideo=v=>{const id=videoId(v?.url);if(!id||typeof v.title!=='string'||typeof v.source!=='string')return null;return {id,title:clean(v.title,140),source:clean(v.source,80),url:'https://www.youtube.com/watch?v='+id,liveVerified:v.liveVerified===true,checked:Number(v.checked)||Date.now(),event:v.event||null}};
 async function refresh(){try{await io.refresh()}catch{}}
 async function tool(call,q,seen){
  const a=call.args||{},name=call.name;
  if(name==='search_news'){
   if(seen.has(name))throw Error('Recherche déjà exécutée dans ce tour.');seen.add(name);
   if(!Array.isArray(a.terms)||!a.terms.length||a.terms.length>7||a.terms.some(t=>typeof t!=='string'||!/^[-\p{L}\p{N}]{1,50}$/u.test(t)))throw Error('Mots clés invalides.');
   topic=a.terms.join(' ');io.phase('Je consulte les sources sur '+topic+'…');let online=null;await Promise.all([refresh(),io.brain.news(a.terms).then(v=>online=v).catch(()=>{})]);
   const s=current();evidence=searchNews('actualité concernant '+topic,{feed:s.feed,alert:s.alert,editions:s.editions,online,previous:topic});
   io.showSources(evidence.items);return {topic,accessible:evidence.online,sources:evidence.items.map((x,i)=>({index:i+1,title:x.title,source:x.source,detail:x.detail,url:x.url,published:x.published,kind:x.kind})),limitation:'Résumés RSS et corpus TIVI5, articles complets non vérifiés.'};
  }
  if(name==='search_video'){
   if(seen.has(name))throw Error('Recherche vidéo déjà effectuée dans ce tour.');seen.add(name);
   const term=bounded(a.topic,120);if(!term)throw Error('Sujet absent.');
   topic=term;io.phase('Je recherche des images de '+term+'…');let remote={status:'not_configured',items:[]};await Promise.all([refresh(),io.brain.videoSearch(term).then(v=>remote=v).catch(()=>{remote={status:'unavailable',items:[]}})]);
   const now=Date.now(),s=current(),keys=fold(term).split(/\s+/).filter(t=>t.length>2);
   const local=availableDirects(s.state,s.feed,now).filter(e=>e.origin==='scanner'&&e.status==='confirmed'&&e.start<=now&&e.end>now&&e.checked<=now+60000&&now-e.checked<MAX_AGE&&keys.some(k=>fold(e.title+' '+e.source).includes(k))).map(e=>({...e,liveVerified:true,event:e}));
   const found=[...local,...(Array.isArray(remote.items)?remote.items:[])].map(safeVideo).filter(Boolean);for(const v of found)candidates.set(v.id,v);
   const selected=[...new Map(found.map(v=>[v.id,v])).values()].slice(0,8);
   io.showVideos(selected,term);return {topic:term,items:selected.map(({event,...v})=>v),youtubeApi:remote.status,limitation:'Droits à confirmer par Paul; statut de lecture observé seulement côté lecteur. Sans API, recherche limitée aux signaux de la veille.'};
  }
  if(name==='inspect_video'){
   if(seen.has(name))throw Error('Lien déjà vérifié dans ce tour.');seen.add(name);const raw=bounded(a.url,500),id=videoId(raw)||(/^[-_A-Za-z0-9]{11}$/.test(raw)?raw:'');if(!id)throw Error('Lien YouTube invalide.');
   // Only an ID actually supplied by Paul (current or remembered turn) or already discovered is permitted.
   const supplied=q.includes(id)||sessionTurns.some(t=>t.q.includes(id))||io.brain.history().some(t=>t.q.includes(id))||candidates.has(id);
   if(!supplied)throw Error('Ce lien ne provient ni de Paul ni des résultats.');
   io.phase('Je vérifie le lien YouTube…');const v=safeVideo(await io.brain.video(id));if(!v)throw Error('Métadonnées indisponibles.');candidates.set(v.id,v);io.showVideos([v],topic,false);return {...v,limitation:'Métadonnées seulement; le direct et les droits doivent être confirmés.'};
  }
  if(name==='select_video'){
   const v=candidates.get(a.id);if(!v)throw Error('Candidat inconnu. Recherche ou inspecte le lien fourni.');io.showVideos([v],topic,false);return {selected:v.title,requiresHuman:true,modeUnchanged:true,detail:'Le bouton Autoriser et afficher les images est obligatoire pour attester les droits; le modèle ne peut pas les accorder.'};
  }
  if(name==='prepare_special'){
   if(seen.has('mutation'))throw Error('Un seul plan par tour.');seen.add('mutation');if(!evidence||!Array.isArray(a.indices)||!a.indices.length||a.indices.length>6||new Set(a.indices).size!==a.indices.length||a.indices.some(i=>!Number.isInteger(i)||i<1||i>evidence.items.length))throw Error('Recherche sourcée requise avant la spéciale.');
   const s=current(),result={...evidence,items:a.indices.map(i=>evidence.items[i-1])};const p=buildSpecial(result,s.state,s.feed);if(!p)throw Error('Aucun élément récent utilisable.');if(!await io.propose(p.commands))throw Error("Proposition refusée par le moteur de régie.");return {prepared:true,requiresConfirmation:true,actions:p.commands.map(c=>c.kind),title:p.commands[0].title};
  }
  if(name==='propose_regie'){
   if(seen.has('mutation'))throw Error('Un seul plan par tour.');seen.add('mutation');const s=current(),plan=validatePlan(a.actions,s.state,s.feed);if(!await io.propose(plan))throw Error('Proposition refusée par le moteur de régie.');return {prepared:true,requiresConfirmation:true,actions:plan};
  }
  if(name==='confirm_plan'){
   if(seen.has('mutation'))throw Error('Un seul plan par tour.');seen.add('mutation');if(!io.pending()||!consentText(q))return {confirmed:false,detail:'Accord explicite nécessaire : bouton Confirmer ou oui/fais-le pour ce plan précis.'};
   return await io.confirm();
  }
  if(name==='cancel_plan'){if(seen.has('mutation'))throw Error('Un seul plan par tour.');seen.add('mutation');io.cancel();return {cancelled:true}}
  throw Error('Outil inconnu.');
 }
 return {async ask(q){
  const observations=[],seen=new Set();let answer='';
  for(let round=0;round<4;round++){
   const s=current(),ctx=directorContext(s.state,s.feed,s.alert,s.telemetry,s.section,io.pending(),candidateList(),topic);
   ctx.sessionTurns=sessionTurns;io.phase(round?'Mistral examine les résultats…':'Mistral comprend ta demande…');
   const out=await io.brain.agent(q,ctx,observations,round===3);
   if(!out.calls.length){answer=out.answer;break}
   if(round===3)throw Error('Plan trop complexe pour ce tour.');
   for(const call of out.calls.slice(0,5)){try{const result=await tool(call,q,seen);observations.push({tool:call.name,result})}catch(e){observations.push({tool:call.name,error:bounded(String(e.message||e),220)})}}
   if(observations.length>=10)break;
  }
  if(!answer)answer='J’ai atteint la limite de préparation de ce tour. Les résultats et éventuelles propositions sont affichés; rien n’est appliqué sans confirmation.';
  remember(q,answer);return {answer,observations};
 },reset(){evidence=null;topic='';candidates.clear();sessionTurns=[]}};
}
