import {clean,availableDirects,chooseProgramme,graphicCommand,liveCommand,interpretOrder,parisClock,parisDate,applyCommand} from '../live-engine.mjs?v=170';
const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ');
export const help='Je peux piloter la régie TIVI5 : bandeau principal, rivière d’info, vitesse de rotation, logo et heure, nom/fonction, coming next, couleurs classique ou spéciale, direct, journal et programmation. Les actions sont validées avant exécution.';
export function snapshot(state,feed,alert,telemetry,now=Date.now()){
 const p=chooseProgramme(now,state,feed,alert);
 const observed=telemetry&&now-telemetry.at<12000&&!telemetry.demo?telemetry:null;
 return {now:parisClock(now),date:parisDate(now),programme:p.name,next:p.next,mode:state.mode,graphics:state.graphics,ticker:state.riverCustom,speaker:state.speaker,special:state.special,events:p.events.map(e=>({id:e.id,title:e.title,source:e.source,start:parisClock(e.start),end:parisClock(e.end),status:e.status})),observed:observed?{mode:observed.mode,event:observed.eventTitle,consent:observed.consent,reason:observed.reason}:null};
}
export function localAnswer(raw,state,feed,alert,telemetry,context,now=Date.now()){
 const n=fold(raw),q=clean(raw,900),snap=snapshot(state,feed,alert,telemetry,now);
 // User questions must not be interpreted as mutations.
 const imperative=/\b(?:afficher?|masquer?|cacher?|activer?|desactiver?|changer?|modifier?|ajouter?|lancer?|diffuser?|basculer?|remets|remettre|mets|mettre|retirer?|effacer?)\b/.test(n);
 const question=/^(?:comment|pourquoi|quel|qu est|que|c est quoi|explique|dis moi|tu peux m expliquer)\b/.test(n)||/\?$/.test(n)&&!imperative&&!/\b(?:pret|prete|disponible)\b/.test(n);
 if(question){
  if(/\b(?:direct|source|signal|flux|live|journal)\b/.test(n)&&/\b(?:pourquoi|journal|probleme|bloque|marche|passe)\b/.test(n)){
   const obs=snap.observed;
   return {reply:obs?.reason?'Le lecteur indique : '+obs.reason+'. '+(obs.event?'Flux : '+obs.event+'. ':'')+'Le journal reste à l’antenne tant que le lecteur ne confirme pas la lecture.':snap.events.length?'Le conducteur prévoit : '+snap.events.map(e=>e.title+' à '+e.start+' ('+e.status+')').join(' ; ')+'. Aucun retour récent du lecteur : ouvre l’antenne dans le même navigateur et autorise YouTube.':'Aucun direct programmé dans le conducteur actuel. Programme un lien YouTube autorisé, avec des horaires de Paris.'};
  }
  if(/\b(?:riviere|ticker|scroll)\b/.test(n))return {reply:'La rivière est le ticker d’origine V5.16, sous le bandeau. Une information à la fois, toutes les '+snap.graphics.interval+' secondes, avec sa source. Elle est '+(snap.graphics.river?'visible':'masquée')+'. Je peux modifier la cadence, ajouter un texte ou la masquer.'};
  if(/\b(?:habillage|bandeau|logo|couleur|coming next|titres|horloge)\b/.test(n))return {reply:'L’habillage actuel est '+snap.graphics.theme+' ; bandeau '+(snap.graphics.band?'visible':'masqué')+', rivière '+(snap.graphics.river?'visible':'masquée')+', horloge '+(snap.graphics.clock?'visible':'masquée')+'. Le mode classique est bleu et le spécial framboise. Je peux régler chacun séparément.'};
  if(/\b(?:programme|antenne|maintenant|suivre)\b/.test(n))return {reply:'Il est '+snap.now+' à Paris. Conducteur : '+snap.programme+'. À suivre : '+snap.next+'.'};
  return null;
 }
 const parts=q.split(/\s*;\s*|\s+(?:et puis|puis)\s+|\s+et\s+(?=(?:affiche|masque|cache|lance|mets|change|modifie|ajoute|retire|active|désactive|repasse|reviens|termine|ferme|remets)\b)/i);if(parts.length>1){let sim=state;const commands=[];for(const part of parts){const r=localAnswer(part,sim,feed,alert,telemetry,null,now);if(!r?.commands)return null;for(const c of r.commands){try{sim=applyCommand(sim,c,now)}catch{return null}commands.push(c)}}return {commands};}
 if(context?.kind==='graphic'&&q&&!/^(?:annule|non|stop|laisse)/.test(n)){
  const g=graphicCommand(q);if(g)return g;
  if(context.target==='band')return {commands:[{kind:'headline',text:q},{kind:'graphic',target:'band',visible:true}]};
  if(context.target==='river')return {commands:[{kind:'riverAdd',text:q}]};
 }
 if(context?.kind==='live'){const result=liveCommand(q,state,feed,now,context);if(result)return result;}
 if(/^(?:oui|vas y|go|d accord|c est bon|confirme|valide)[.! ]*$/.test(n)&&context?.pending)return {confirm:true};
 // Prefer explicit title/role syntax first, then identify the particular graphical component.
 const common=interpretOrder(q,state,feed,now,context);
 if(common?.status)return {reply:'Conducteur : '+snap.programme+'. À suivre : '+snap.next+'.'};
 const direct=liveCommand(q,state,feed,now,context);if(direct)return direct;
 const graphics=graphicCommand(q);if(graphics)return graphics;
 if(common)return common;
 if(/\b(?:bandeau|titre)\b/.test(n)&&/\b(?:change|modifie|mets|ecris|remplace)\b/.test(n))return {reply:'Quel texte veux-tu afficher dans le bandeau principal ?',context:{kind:'graphic',target:'band'}};
 if(/\b(?:riviere|ticker|scroll)\b/.test(n)&&/\b(?:ajoute|mets|inscris)\b/.test(n))return {reply:'Quel texte veux-tu ajouter à la rivière ?',context:{kind:'graphic',target:'river'}};
 if(/\b(?:fonctionnalites|capacites|commandes|sais faire|peux faire)\b/.test(n))return {reply:help};
 if(/^(?:bonjour|salut|coucou|hello)\b/.test(n))return {reply:'Salut ! '+help};
 if(/\b(?:merci|parfait|genial|super)\b/.test(n))return {reply:'Avec plaisir. Je reste à disposition pour la suite de l’antenne.'};
 return null;
}
// Model outputs cannot call arbitrary APIs or supply new live URLs. Validate each action against the actual state.
export function validateModelActions(actions,state,feed,now=Date.now()){
 if(!Array.isArray(actions)||actions.length>8)throw Error('Plan de commandes invalide.');
 let simulated=state;const result=[];
 for(const raw of actions){
  const k=raw?.kind;let c;
  if(['auto','journal','off','riverClear'].includes(k))c={kind:k};
  else if(['special','speaker'].includes(k))c=k==='special'?{kind:k,title:clean(raw.title,140),detail:clean(raw.detail,650)}:{kind:k,name:clean(raw.name,80),role:clean(raw.role,100)};
  else if(['headline','riverAdd','ticker'].includes(k))c={kind:k,text:clean(raw.text,180)};
  else if(k==='graphic'&&typeof raw.visible==='boolean')c={kind:k,target:raw.target,visible:raw.visible};
  else if(k==='theme')c={kind:k,theme:raw.theme};
  else if(k==='riverInterval')c={kind:k,seconds:Number(raw.seconds)};
  else if(['bridge','autoLive'].includes(k)&&typeof raw.enabled==='boolean')c={kind:k,enabled:raw.enabled};
  else if(k==='confirmLive'||k==='endLive'){const e=availableDirects(simulated,feed,now).find(e=>e.id===raw.id);if(!e)throw Error('Direct introuvable dans le conducteur.');c={kind:k,id:e.id,...(k==='confirmLive'&&e.origin==='scanner'?{event:e}:{})};}
  else throw Error('Commande non autorisée.');
  simulated=applyCommand(simulated,c,now);result.push(c);
 }
 return result;
}
export function modelPrompt(q,state,feed,alert,telemetry,history,now=Date.now()){
 const context=snapshot(state,feed,alert,telemetry,now);context.events=context.events.slice(0,12);context.latestTitles=(feed?.headlines||[]).filter(h=>h.published>=now-48*3600e3&&h.published<=now+120000).slice(0,10).map(h=>({title:h.title,source:h.source,published:h.published}));context.alert=alert?.title?{title:alert.title,detail:alert.detail}:null;
 return 'Tu es Milo, le partenaire de réalisation de Paul pour TIVI5 Live. Tutoie-le, sois naturel, enthousiaste sans exagérer. Réponds normalement en français, PAS en JSON et sans code. Tu ne connais que les faits du contexte ; n’invente pas d’actualité, de source, de signal ni de résultat. Si Paul demande une action non comprise, propose une reformulation naturelle ou pose UNE question. Pour un ordre de réalisation explicite, propose un plan de 1 à 8 commandes dans UNE dernière ligne ACTIONS: suivie d’un tableau JSON, sans bloc de code. Types autorisés : {kind: auto|journal|off|riverClear}, {kind: graphic,target: band|river|clock|promo|speaker,visible: true|false}, {kind: theme,theme: auto|classic|special}, {kind: headline|riverAdd|ticker,text: texte donné par Paul}, {kind: speaker,name,role}, {kind: riverInterval,seconds: 3 à 60}, {kind: bridge|autoLive,enabled: true|false}, {kind: confirmLive|endLive,id: identifiant du conducteur}. Exemple ACTIONS: [{"kind":"graphic","target":"river","visible":false}]. Ne propose rien pour une question, négation ou hypothèse. N’invente jamais de texte d’actualité, de nom, de source ou de signal. Ne dis jamais qu’un ordre a été exécuté. Si la question est éditoriale, indique les limites du corpus. Contexte de la régie : '+JSON.stringify(context)+' ; derniers échanges : '+JSON.stringify(history.slice(-6).map(x=>({...x,text:String(x.text||'').slice(0,550)})))+' ; Paul : '+JSON.stringify(q);
}
export function parseConversation(text,state,feed,alert,telemetry,now=Date.now(),allowAction=false){
 const raw=String(text||'').trim().slice(0,3000);if(!raw)return {reply:'Je suis là, Paul. Peux-tu préciser ce que tu veux faire ?'};
 const lines=raw.split(/\n+/),actionLines=lines.filter(x=>/^\s*ACTIONS?\s*:/i.test(x)),reply=lines.filter(x=>!/^\s*ACTIONS?\s*:/i.test(x)).join('\n').trim();
 // Free conversation survives an invalid model suggestion. Never execute machine-generated JSON.
 const proposed=[];let simulated=state;
 for(const line of actionLines.slice(0,4)){if(!allowAction)break;if(/^\s*ACTIONS\s*:/i.test(line)){try{const actions=JSON.parse(line.replace(/^\s*ACTIONS\s*:\s*/i,''));if(!Array.isArray(actions)||actions.some(x=>x?.kind==='special'))continue;const commands=validateModelActions(actions,simulated,feed,now);let next=simulated;for(const c of commands)next=applyCommand(next,c,now);simulated=next;proposed.push(...commands)}catch{}continue;}const result=localAnswer(line.replace(/^\s*ACTION\s*:\s*/i,''),simulated,feed,alert,telemetry,null,now);if(!result?.commands)continue;try{const commands=validateModelActions(result.commands,simulated,feed,now);for(const c of commands)simulated=applyCommand(simulated,c,now);proposed.push(...commands)}catch{}}
 return {reply:reply||'Voici ce que je te propose, Paul.',commands:proposed.length<=8?proposed:[]};
}


