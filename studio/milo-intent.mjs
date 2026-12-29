import {clean,availableDirects,MAX_AGE,applyCommand,graphicCommand} from '../live-engine.mjs?v=170';
import {companionAnswer} from './regie-companion.mjs?v=170';
import {isNewsRequest,specialRequest,queryTerms} from './control-news.mjs?v=170';
export const fold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').trim();
const requestPrefix=/^(?:milo[ ,!]+|s il te plait[ ,]+|je voudrais que tu |j aimerais que tu |je te demande de |est ce que tu peux |tu pourrais |pourrais tu |peux tu |tu peux )/;
export function routeIntent(q,lastTopic=''){
 const n=fold(q).replace(requestPrefix,'');
 if(/^(?:ne |n |si |et si |comment |pourquoi |qu est ce|que veut dire)/.test(n)&&!/^comment (?:va|ca se passe)/.test(n))return 'conversation';
 if(/\b(?:annule|annuler|arrete|arreter|termine|terminer|quitte|quitter|stoppe|stopper|mets fin|fin de|sortir|sors)\b.*\b(?:speciale|special|edition)|\b(?:reviens|revenir|reprends|reprendre|repasse|repasser|retour|remets|renvoie|restaure|restaurer)\b.*\b(?:habituel|habituelle|normale|normal|automatique|conducteur|programmation)/.test(n))return 'resume';
 if(/\b(?:annule|annuler|defais|reviens sur|undo)\b.*\b(?:derniere|dernier|precedente|precedent|action|commande|modification)/.test(n))return 'undo';
 if(/^(?:lance|joue|declenche|mets|envoie)\b.*\bjingle\b/.test(n))return 'jingle';
 if(/\b(?:masque|cache|enleve|retire|coupe|supprime|arrete|desactive)\b.*\b(?:images? en direct|video|flux video)/.test(n))return 'imageOff';
 if(/\b(?:images? (?:en direct|live)|videos? (?:en direct|live)|flux (?:video|en direct)|webcams?|youtube)\b/.test(n)&&!/^\s*(?:qu est|comment|pourquoi)/.test(n))return 'video';
 if(/\b(?:recherche|rechercher|cherche|trouve|actualise|actualiser|mets a jour|fais (?:moi )?un point|dernieres? (?:infos|actualites)|actualites?|actu|nouvelles)\b/.test(n)&&isNewsRequest(q))return 'news';
 if(specialRequest(q)&&/\b(?:passe|passer|bascule|basculer|lance|lancer|prepare|preparer|mettre|mets)\b/.test(n)&&!/^.*(?:speciale|special)\s*[:—–]/i.test(q))return 'news';
 if(lastTopic&&/^(?:et depuis|et maintenant|du nouveau|et la suite|et sur ce sujet|des nouvelles|actualise|mets a jour)/.test(n))return 'news';
 return 'control';
}
export function resumePlan(q,state,feed,alert,telemetry,now=Date.now()){
 const commands=[{kind:'resume'}],parts=String(q).split(/\s*;\s*|\s+(?:et puis|puis|et)\s+/i);
 let sim=applyCommand(state,commands[0],now);
 for(const part of parts.slice(1)){if(routeIntent(part)==='resume')continue;const r=graphicCommand(part)||companionAnswer(part,sim,feed,alert,telemetry,null,now);if(!r?.commands||!r.commands.every(c=>['graphic','theme','headline','riverInterval','speaker','ticker','riverAdd','riverClear'].includes(c.kind)))continue;for(const c of r.commands){sim=applyCommand(sim,c,now);commands.push(c)}}
 return commands;
}
// The only immediate operations are explicit deterministic graphic visibility/interval/theme.
export function immediateGraphic(q,commands){
 const n=fold(q).replace(requestPrefix,'');
 return /^(?:affiche|masque|cache|remets|reaffiche|active|desactive|enleve|retire|change|mets|regle|accelere|ralentis)\b/.test(n)&&!/[?]/.test(q)&&!n.includes('edition speciale')&&commands.length>0&&commands.every(c=>['graphic','theme','riverInterval'].includes(c.kind));
}
export function videoCandidates(q,state,feed,now=Date.now(),previous=''){
 const topic=clean(previous||state.special?.title||'',140);
 const terms=queryTerms(q,topic).filter(t=>!['trouve','chercher','pourrais','integrer','ajouter','actuellement','video','videos','youtube','webcam','webcams','montre','afficher','mets','veux','peux','utilise','correspondant','rapport','cette','edition','speciale'].includes(t));
 const keywords=terms.length?terms:queryTerms(topic);
 const candidates=availableDirects(state,feed,now).filter(e=>e.status==='confirmed'&&e.start<=now&&e.end>now&&e.origin==='scanner'&&e.checked<=now+60000&&now-e.checked<MAX_AGE);
 return {topic:keywords.join(' '),items:candidates.filter(e=>!keywords.length||keywords.some(k=>fold(e.title+' '+e.source).includes(k))).slice(0,8),other:candidates.length};
}
