import {clean,chooseProgramme,parisClock,availableDirects,graphicCommand,liveCommand,applyCommand,MAX_AGE} from '../live-engine.mjs?v=177';
import {localAnswer,snapshot} from './control-assistant.mjs?v=170';
export const NAME='Milo';
export const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').trim();
export function deskStatus(state,feed,alert,telemetry,now=Date.now()){
 const p=chooseProgramme(now,state,feed,alert);
 const fresh=!!feed?.scannedAt&&now-feed.scannedAt<=MAX_AGE&&feed.scannedAt<=now+120000;
 const obs=telemetry&&Number.isFinite(telemetry.at)&&now-telemetry.at<12000&&now>=telemetry.at&&!telemetry.demo?telemetry:null;
 const yt=feed?.sources?.find(s=>s.name==='YouTube officiel');
 return {programme:p.name,next:p.next,actual:obs?.name||null,reason:obs?.reason||'',feedState:!feed?.scannedAt?'Collecte non reçue':fresh?'Collecte récente':'Collecte ancienne',fresh,scan:feed?.scannedAt||0,headlines:feed?.headlines?.filter(x=>x.published>=now-48*3600e3&&x.published<=now+120e3).length||0,liveCheck:yt?.status==='ok'&&fresh?'Vérification officielle active':yt?'Vérification indisponible ou ancienne':'YouTube non configuré / non confirmé',events:p.events.length,auto:state.autoLive,bridge:state.alertBridge};
}
export function companionAnswer(q,state,feed,alert,telemetry,context,now=Date.now()){
 const n=fold(q),d=deskStatus(state,feed,alert,telemetry,now);
 if(/^(?:salut|bonjour|coucou|hello|bonsoir|hey)(?:[ !,.]+milo)?[ !,.]*$/.test(n))return {reply:'Salut Paul ! Je suis à mon poste. '+d.programme+' au conducteur. On prépare la suite ensemble ?'};
 if(/^(?:qui es tu|tu es qui|presente toi|comment tu t appelles)[ ?.!]*$/.test(n))return {reply:'Moi, c’est Milo, ton assistant de régie TIVI5. Je garde un œil sur le conducteur, les sources et les signaux. Tu gardes la décision éditoriale ; je prépare les commandes et je te montre ce qui est réellement confirmé.'};
 if(/^(?:etat|bilan|fais (?:moi |le )?(?:un )?point|comment ca se passe|ca tourne|tout fonctionne|tu en es ou|ou en est on|quoi de prevu|qu est ce qui passe|qu est ce qu on diffuse)/.test(n))return {reply:'Voilà où on en est, Paul.\n• Conducteur : '+d.programme+'\n• À suivre : '+d.next+'\n• '+(d.actual?'Lecteur observé : '+d.actual+(d.reason?' — '+d.reason:''):'Aucun retour récent du lecteur sur cet appareil.')+'\n• '+d.feedState+' · '+d.headlines+' titres récents\n• '+d.liveCheck+'\n• '+d.events+' rendez-vous au conducteur. '+(d.auto?'Bascules automatiques autorisées.':'Bascules automatiques suspendues.')};
 if(/^(?:tu peux |peux tu |est ce que tu peux )?(?:verifie|verifier|controle|controler|teste|tester|regarde|surveille)\b/.test(n)&&/\b(?:direct|signal|flux|antenne|veille)\b/.test(n))return {reply:d.actual?'Le lecteur remonte « '+d.actual+' ». '+(d.reason||'Pas d’anomalie remontée.')+' '+d.liveCheck+'.':d.liveCheck+'. '+(d.events?d.events+' rendez-vous au conducteur.':'Aucun rendez-vous repéré.')+' Je n’ai pas de retour récent du lecteur : je ne peux pas affirmer qu’un flux fonctionne. Ouvre l’antenne privée pour vérifier la lecture.'};
 if(/^(?:merci|parfait|genial|super|top|bien joue|nickel)[ !.,]*$/.test(n))return {reply:'Avec plaisir, Paul ! Je reste à la régie. On garde le conducteur prêt pour la suite.'};
 if(/\b(?:ne|n )\s*(?:lance|mets|bascule|affiche|masque|change|diffuse|programme|active|desactive)\b/.test(n))return {reply:'Compris, je ne modifie rien.'};
 const simple=n.replace(/^(?:milo[, ]+|s il te plait[, ]+|je voudrais que tu |j aimerais que tu |je te demande de |est ce que tu peux |tu pourrais |pourrais tu |peux tu |tu peux )/,'');
 if(/^(?:reprends|reprendre|retour|reviens|repasse|remets|revenir)\b.*\b(?:normal|normale|classique|automatique|conducteur)\b/.test(simple))return {commands:[{kind:'auto'},{kind:'theme',theme:'auto'},{kind:'headline',text:''}],reply:'On reprend la programmation et l’habillage automatiques.'};
 // Keep original punctuation / accents for text commands, only strip conversational prefixes.
 const stripped=q.replace(/^(?:Milo[, ]+|s’il te plaît[, ]+|je voudrais que tu |j’aimerais que tu |je te demande de |est-ce que tu peux |tu pourrais |pourrais-tu |peux-tu |tu peux )/i,'');
 return localAnswer(stripped,state,feed,alert,telemetry,context,now);
}
export function checkedPlan(state,commands,now=Date.now()){
 if(!Array.isArray(commands)||!commands.length||commands.length>12)throw Error('Plan vide ou trop long.');
 let next=state;for(const c of commands)next=applyCommand(next,c,now);return next;
}
export function safeConversation(reply,prompt){
 const text=String(reply||'').trim();
 if(!text||text.length>3000||/contexte de la regie|contexte de la régie|tu es control|tu es milo|derniers échanges|\[INST\]|<\|im_start\|>/i.test(text)||text.includes(prompt))return null;
 return text;
}



