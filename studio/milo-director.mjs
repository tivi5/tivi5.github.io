import {OFFICIAL_CHANNELS,clean,videoId,MAX_AGE,availableDirects,chooseProgramme,applyCommand,parisClock,parisDate} from '../live-engine.mjs?v=175';
import {searchNews,buildSpecial} from './control-news.mjs?v=175';
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').trim();
const bounded=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
// These are safety boundaries, not an intent router: Mistral selects every action.
export function readOnlyRequest(q){return /\b(?:ne (?:modifie|change|applique|fais) rien|ne touche pas (?:a la regie|au conducteur|a l antenne)|sans (?:rien modifier|modifier (?:la regie|le conducteur|l antenne)|changer quoi que ce soit)|brouillon (?:uniquement|seulement)|sans l afficher|ne l affiche pas)\b/.test(fold(q))}
// A negated scope can never be silently changed by a model-generated plan.
export function preserveScope(q,plan){
 const n=fold(q),noSpecial=/\b(?:sans (?:passer|basculer|mettre|lancer) (?:en |une )?(?:edition )?speciale|ne (?:passe|bascule|mets|lance) pas (?:en |une )?(?:edition )?speciale)\b/.test(n);
 const keepProgramme=/\b(?:conserve|garde|maintien[s]?) (?:mon |l |la |le )?(?:emission|programme|programmation)(?: actuelle?| en cours)?\b|sans (?:changer|interrompre) (?:mon |l |la |le )?(?:emission|programme|programmation)/.test(n);
 const forbidden=c=>noSpecial&&(c.kind==='special'||c.kind==='theme'&&c.theme==='special')||keepProgramme&&['special','auto','resume','journal','off','confirmLive','endLive','officialTake'].includes(c.kind);
 return {allowed:plan.filter(c=>!forbidden(c)),blocked:plan.filter(forbidden)};
}
export function consentText(q){const n=fold(q);if(readOnlyRequest(q)||/\b(?:non|pas|attends|demain|plus tard|si on|et si)\b/.test(n))return false;return /^(?:(?:oui|si|ok|d accord|c est bon|vas[- ]y|go|je confirme|confirme|je valide|valide|fais[- ]le|fait[- ]le|fais le|fait le|tu peux le faire|fais ca|si tu le fai[st])(?:[ ,!]+(?:milo|s il te plait|vas[- ]y|fais[- ]le|confirme|valide|affiche[- ]le|applique[- ]le|lance[- ]le|affiche le bandeau(?: maintenant)?|applique le plan(?: maintenant)?|maintenant))?)[.! ]*$/.test(n)}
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
 return {section,date:parisDate(now),time:parisClock(now),revision:state.rev,mode:state.mode,programme:p.name,next:p.next,graphics:state.graphics,ticker:state.ticker,river:state.riverCustom,speaker:state.speaker,special:state.special?{title:state.special.title,items:state.special.items.slice(0,6).map(x=>({title:x.title,source:x.source}))}:null,liveImage:state.liveImage,autoLive:state.autoLive,autoSources:state.autoSources,officialWatch:{status:feed?.status||'non chargée',scannedAt:feed?.scannedAt||0,agenda:(feed?.agenda||[]).slice(0,12),received:(feed?.events||[]).slice(0,15).map(e=>({id:e.id,title:e.title,source:e.source,status:e.status,start:e.start,end:e.end,checked:e.checked,priority:e.priority,authorized:state.autoSources.includes(e.channelId)}))},alertBridge:state.alertBridge,undoAvailable:!!state.undo,events:p.events.slice(0,16).map(e=>({id:e.id,title:e.title,source:e.source,status:e.status,start:e.start,end:e.end})),observed:obs?{name:obs.name,mode:obs.mode,images:obs.images||null,revision:obs.rev,reason:obs.reason||''}:null,alert:alert?.title||null,pending:pending||null,candidates:candidates.slice(0,8).map(x=>({id:x.id,title:x.title,source:x.source,liveVerified:x.liveVerified,authorized:x.authorized===true})),lastTopic};
}
export function createDirector(io){
 let evidence=null,topic='',candidates=new Map(),authorizedVideos=new Map(),sessionTurns=[];
 const remember=(q,a)=>{sessionTurns.push({q,a});sessionTurns=sessionTurns.slice(-5)};
 const current=()=>io.getState();
 const recentEvent=id=>{const now=Date.now(),s=current(),live=s.state.liveImage,old=authorizedVideos.get(id),official=(s.feed?.events||[]).find(e=>videoId(e.url)===id&&s.state.autoSources.includes(e.channelId));return [live?.approved===true?live:null,old,official].find(e=>e&&videoId(e.url)===id&&e.status==='confirmed'&&e.start<=now&&e.end>now&&e.checked<=now+60000&&now-e.checked<(e.provider==='un-webtv'?15*60e3:MAX_AGE))||null};
 const candidateList=()=>[...candidates.values()].slice(-8).map(v=>({...v,authorized:!!recentEvent(v.id)}));
 const summarize=plan=>plan.map(c=>({kind:c.kind,...(c.target?{target:c.target,visible:c.visible}:{}),...(typeof c.text==='string'?{text:c.text}:{}),...(c.title?{title:c.title}:{}),...(c.event?{title:c.event.title}:{}),...(c.theme?{theme:c.theme}:{}),...(c.seconds?{seconds:c.seconds}:{})}));
 async function mutate(plan,q,seen){
  if(readOnlyRequest(q))return {status:'not_executed',detail:'Paul a demandé de ne rien modifier. Utiliser un brouillon.'};
  if(seen.has('write_uncertain'))return {status:'not_executed',detail:'Écriture précédente non vérifiée. Aucune nouvelle commande automatique.'};
  const scope=preserveScope(q,plan);if(scope.blocked.length){if(plan.some(c=>c.kind==='special')||!scope.allowed.length)return {status:'scope_protected',detail:'Paul a demandé de conserver la programmation, aucune bascule effectuée.'};plan=scope.allowed;}
  const fingerprint='write:'+JSON.stringify(plan);
  if(seen.has(fingerprint))return {status:'duplicate',detail:'Cette commande a déjà été tentée dans ce tour. Ne pas la répéter.'};
  if([...seen].filter(k=>k.startsWith('write:')).length>=3)return {status:'limit',detail:'Limite de trois lots par tour.'};
  seen.add(fingerprint);
  const r=await io.executePlan(plan);
  if(!['verified','superseded','local_demo'].includes(r?.status))seen.add('write_uncertain');
  return {...r,actions:summarize(plan),...(scope.blocked.length?{blocked:summarize(scope.blocked),detail:'Les actions hors périmètre ont été écartées.'}:{})};
 }
 const safeVideo=v=>{const id=videoId(v?.url);if(!id||typeof v.title!=='string'||typeof v.source!=='string')return null;return {id,title:clean(v.title,140),source:clean(v.source,80),url:'https://www.youtube.com/watch?v='+id,liveVerified:v.liveVerified===true,checked:Number(v.checked)||Date.now(),event:v.event||null}};
 async function refresh(){try{await io.refresh()}catch{}}
 async function tool(call,q,seen){
  const a=call.args||{},name=call.name;
  if(name==='official_directs'){
   io.phase('Je consulte les directs institutionnels et leur agenda…');await refresh();
   const s=current(),now=Date.now(),f=s.feed;
   const signals=(f?.events||[]).filter(e=>e.end>now).map(e=>({id:e.id,title:e.title,source:e.source,url:e.url,start:e.start,end:e.end,checked:e.checked,priority:e.priority,editorial:e.editorial,provider:e.provider,status:e.status==='confirmed'&&now-e.checked<(e.provider==='un-webtv'?15*60e3:MAX_AGE)&&e.checked<=now+60000?'verified_live':e.probe?'player_check':e.status==='planned'?'planned':'stale',authorized:s.state.autoSources.includes(e.channelId)})).sort((a,b)=>(b.priority||0)-(a.priority||0)).slice(0,16);
   return {status:f?.status||'Veille indisponible',scannedAt:f?.scannedAt||0,sources:f?.sources||[],agenda:f?.agenda||[],signals,limitation:'Agenda annoncé ≠ signal vidéo vérifié. Seuls les signaux frais et préautorisés peuvent être pris automatiquement.'};
  }
  if(name==='take_official_direct'){
   await refresh();const s=current(),now=Date.now(),e=(s.feed?.events||[]).find(x=>x.id===a.id&&x.status==='confirmed'&&x.start<=now&&x.end>now&&x.checked<=now+60000&&now-x.checked<(x.provider==='un-webtv'?15*60e3:MAX_AGE));
   if(!e)return {status:'not_executed',detail:'Aucun signal actif et frais pour cet identifiant. Le journal reste à l’antenne.'};
   if(!s.state.autoSources.includes(e.channelId))return {status:'rights_required',detail:'Source non préautorisée. Dans Réglages, coche le diffuseur uniquement si tu disposes des droits nécessaires.'};
   if(!s.state.autoLive)return {status:'not_executed',detail:'Directs officiels automatiques désactivés dans les réglages.'};
   return mutate([{kind:'officialTake',id:e.id}],q,seen);
  }
  if(name==='search_news'){
   if(seen.has(name))throw Error('Recherche déjà exécutée dans ce tour.');seen.add(name);
   if(!Array.isArray(a.terms)||!a.terms.length||a.terms.length>7||a.terms.some(t=>typeof t!=='string'||!/^[-\p{L}\p{N}]{1,50}$/u.test(t)))throw Error('Mots clés invalides.');
   topic=a.terms.join(' ');io.phase('Je consulte les sources sur '+topic+'…');let online=null;await Promise.all([refresh(),io.brain.news(a.terms).then(v=>online=v).catch(()=>{})]);
   const s=current();evidence=searchNews('actualité concernant '+topic,{feed:s.feed,alert:s.alert,editions:s.editions,online,previous:topic});
   io.showSources(evidence.items,evidence);return {topic,accessible:evidence.online,sources:evidence.items.map((x,i)=>({index:i+1,title:x.title,source:x.source,detail:x.detail,url:x.url,published:x.published,publishedParis:x.published?parisDate(x.published)+' '+parisClock(x.published).slice(0,5):null,kind:x.kind})),limitation:'Résumés RSS et corpus TIVI5, articles complets non vérifiés. Ne pas prétendre avoir vérifié indépendamment les faits.'};
  }
  if(name==='search_video'){
   if(seen.has(name))throw Error('Recherche vidéo déjà effectuée dans ce tour.');seen.add(name);
   const term=bounded(a.topic,120);if(!term)throw Error('Sujet absent.');
   topic=term;io.phase('Je recherche des images de '+term+'…');let remote={status:'not_configured',items:[]};await Promise.all([refresh(),io.brain.videoSearch(term).then(v=>remote=v).catch(()=>{remote={status:'unavailable',items:[]}})]);
   const now=Date.now(),s=current(),keys=fold(term).split(/\s+/).filter(t=>t.length>2);
   const local=availableDirects(s.state,s.feed,now).filter(e=>e.origin==='scanner'&&e.status==='confirmed'&&e.start<=now&&e.end>now&&e.checked<=now+60000&&now-e.checked<(e.provider==='un-webtv'?15*60e3:MAX_AGE)&&keys.some(k=>fold(e.title+' '+e.source).includes(k))).map(e=>({...e,liveVerified:true,event:e}));
   const found=[...local,...(Array.isArray(remote.items)?remote.items:[])].map(safeVideo).filter(Boolean);for(const v of found)candidates.set(v.id,v);
   const selected=[...new Map(found.map(v=>[v.id,v])).values()].slice(0,8);
   io.showVideos(selected,term);return {topic:term,items:selected.map(({event,...v})=>({...v,authorized:!!recentEvent(v.id)})),youtubeApi:remote.status,limitation:'Les droits sont requis seulement pour un signal nouveau ; le statut de lecture est observé côté lecteur. Sans API, recherche limitée aux signaux de la veille.'};
  }
  if(name==='inspect_video'){
   if(seen.has(name))throw Error('Lien déjà vérifié dans ce tour.');seen.add(name);const raw=bounded(a.url,500),id=videoId(raw)||(/^[-_A-Za-z0-9]{11}$/.test(raw)?raw:'');if(!id)throw Error('Lien YouTube invalide.');
   // Only an ID actually supplied by Paul (current or remembered turn) or already discovered is permitted.
   const supplied=q.includes(id)||sessionTurns.some(t=>t.q.includes(id))||io.brain.history().some(t=>t.q.includes(id))||candidates.has(id);
   if(!supplied)throw Error('Ce lien ne provient ni de Paul ni des résultats.');
   io.phase('Je vérifie le lien YouTube…');const v=safeVideo(await io.brain.video(id));if(!v)throw Error('Métadonnées indisponibles.');candidates.set(v.id,v);io.showVideos([v],topic,false);return {...v,limitation:'Métadonnées seulement; le direct et les droits doivent être confirmés.'};
  }
  if(name==='select_video'){
   const v=candidates.get(a.id);if(!v)throw Error('Candidat inconnu. Recherche ou inspecte le lien fourni.');
   const approved=recentEvent(v.id);
   if(a.mode==='execute'&&approved){const live=current().state.liveImage;if(live?.approved===true&&videoId(live.url)===v.id)return {status:'already_active',title:v.title,modeUnchanged:true,detail:'Signal déjà inscrit au conducteur ; lecture à vérifier.'};return mutate([{kind:'image',event:approved,approved:true}],q,seen)}
   io.showVideos([v],topic,false);return {selected:v.title,requiresHuman:!approved,modeUnchanged:true,detail:approved?'Signal déjà autorisé ; execute en cas de demande explicite.':'Seule l’attestation de droits et, si nécessaire, du direct de ce signal est requise. Les autres actions et recherches n’attendent pas.'};
  }
  if(name==='prepare_special'){
   if(!evidence||!Array.isArray(a.indices)||!a.indices.length||a.indices.length>6||new Set(a.indices).size!==a.indices.length||a.indices.some(i=>!Number.isInteger(i)||i<1||i>evidence.items.length))throw Error('Recherche sourcée requise avant la spéciale.');
   const s=current(),result={...evidence,items:a.indices.map(i=>evidence.items[i-1])};const p=buildSpecial(result,s.state,s.feed);if(!p)throw Error('Aucun élément récent utilisable.');
   if(a.mode==='execute'&&!readOnlyRequest(q))return mutate(p.commands,q,seen);
   if(preserveScope(q,p.commands).blocked.length)return {status:'scope_protected',detail:'Paul a demandé de ne pas passer en spéciale.'};
   if(!await io.propose(p.commands))throw Error('Brouillon refusé par le moteur de régie.');return {prepared:true,draft:true,actions:summarize(p.commands),title:p.commands[0].title};
  }
  if(name==='execute_regie'||name==='propose_regie'){
   const s=current();let plan=validatePlan(a.actions,s.state,s.feed);const scope=preserveScope(q,plan);if(!scope.allowed.length)return {status:'scope_protected',detail:'La demande interdit cette bascule.'};plan=scope.allowed;
   // A scanner signal not previously scheduled with rights must still use human approval.
   if(plan.some(c=>c.kind==='confirmLive'&&c.event?.origin==='scanner')){
    const safe=plan.filter(c=>!(c.kind==='confirmLive'&&c.event?.origin==='scanner'));
    const result=name==='execute_regie'&&safe.length&&!readOnlyRequest(q)?await mutate(safe,q,seen):null;
    return {status:result?.status||'rights_required',completed:result,requiresHuman:true,detail:'Pour prendre un nouveau direct en plein écran, atteste son signal et ses droits dans le conducteur. Les autres actions demandées restent indépendantes.'};
   }
   if(name==='execute_regie'&&!readOnlyRequest(q))return mutate(plan,q,seen);
   if(!await io.propose(plan))throw Error('Brouillon refusé par le moteur de régie.');return {prepared:true,draft:true,actions:summarize(plan)};
  }
  if(name==='confirm_plan'){
   if(seen.has('confirm_plan'))return {status:'duplicate',detail:'Brouillon déjà traité pour ce tour.'};
   if(!io.pending())return {status:'no_draft',detail:'Aucun brouillon en attente. Si Paul demande clairement une action identifiable dans la conversation, appelle execute_regie maintenant.'};
   if(!consentText(q))return {confirmed:false,detail:'Si Paul demande une action ordinaire identifiable, utilise execute_regie ; ne redemande pas un accord général.'};
   if(seen.has('write_uncertain'))return {status:'not_executed'};
   seen.add('confirm_plan');const r=await io.confirm();if(!['verified','superseded','local_demo'].includes(r?.status))seen.add('write_uncertain');return r;
  }
  if(name==='cancel_plan'){io.cancel();return {cancelled:true}}
  throw Error('Outil inconnu.');
 }
 return {async ask(q){
  const observations=[],seen=new Set();let answer='';
  // An unambiguous affirmative against an existing exact draft is authorization,
  // not free-form intent recognition. Still execute via the normal receipt path.
  if(io.pending()&&consentText(q)){
   const r=await io.confirm();answer=r?.message||(r?.status==='verified'?'C’est fait, le conducteur a été vérifié.':r?.status==='superseded'?'La commande a été enregistrée, puis le conducteur a changé.':'Je n’ai pas pu vérifier l’application du brouillon.');
   remember(q,answer);return {answer,observations:[{tool:'confirm_plan',result:r}]};
  }
  for(let round=0;round<5;round++){
   const s=current(),ctx=directorContext(s.state,s.feed,s.alert,s.telemetry,s.section,io.pending(),candidateList(),topic);
   ctx.sessionTurns=sessionTurns;io.phase(round?'Mistral examine les résultats…':'Mistral comprend ta demande…');
   const out=await io.brain.agent(q,ctx,observations,round===4);
   if(!out.calls.length){answer=out.answer;break}
   if(round===4)break;
   for(const call of out.calls.slice(0,5)){try{const result=await tool(call,q,seen);observations.push({tool:call.name,result})}catch(e){observations.push({tool:call.name,error:bounded(String(e.message||e),220)})}}
   if(observations.length>=10)break;
  }
  if(!answer)answer='Je suis arrivé à la limite du tour. Les opérations réellement effectuées et les recherches sont indiquées ci-dessus ; je ne relance rien automatiquement.';
  const writes=observations.filter(o=>['execute_regie','prepare_special','confirm_plan','select_video','take_official_direct'].includes(o.tool)&&o.result?.status);if(writes.some(o=>['unverified','conflict','not_connected','not_executed','session_closed'].includes(o.result.status)))answer+='\nCertaines opérations n’ont pas été vérifiées : consulte les reçus de régie ci-dessus.';
  if(sessionTurns.length)answer=answer.replace(/^(?:Salut|Bonjour|Coucou)(?: Paul)?[ !,.:–—]+/i,'').trim();
  remember(q,answer);return {answer,observations};
 },authorizeVideo(event){if(event?.approved===true&&videoId(event.url))authorizedVideos.set(videoId(event.url),event)},reset(){evidence=null;topic='';candidates.clear();authorizedVideos.clear();sessionTurns=[]}};
}
