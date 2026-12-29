import {createDirector} from './milo-director.mjs?v=172';
import {companionAnswer,deskStatus,checkedPlan} from './regie-companion.mjs?v=170';
import {readState,writeStateBatch,subscribeState,chooseProgramme,eventsFor,loadFeed,parisClock,parisDate,videoId,clean,programmeRows,riverItems} from '../live-engine.mjs?v=170';
const el=(tag,cls,text,parent)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;parent?.append(n);return n};
const button=(label,fn,parent,cls='')=>{const b=el('button',cls,label,parent);b.type='button';b.onclick=fn;return b};
const labelTime=t=>parisDate(t)+' · '+parisClock(t).slice(0,5);
const desc=c=>({resume:'Reprendre la programmation habituelle et restaurer l’habillage',undo:'Annuler la dernière action',jingle:'Déclencher le jingle de transition',image:'Afficher les images : '+c.event?.title,imageOff:'Retirer les images en direct',graphic:(c.visible?'Afficher ':'Masquer ')+({band:'le bandeau',river:'la rivière',clock:'le logo et l’heure',promo:'le coming next',speaker:'le nom de l’intervenant'}[c.target]||c.target),headline:c.text?'Bandeau : '+c.text:'Rétablir le titre automatique',riverAdd:'Ajouter à la rivière : '+c.text,riverClear:'Retirer les infos manuelles',riverInterval:'Rotation : '+c.seconds+' secondes',theme:'Habillage : '+c.theme,auto:'Retour à la programmation automatique',journal:'Forcer le journal à l’antenne',off:'Fermer l’antenne',special:'Basculer en édition spéciale : '+c.title,speaker:c.name?'Intervenant : '+c.name:'Retirer le nom',ticker:c.text?'Afficher : '+c.text:'Effacer le bandeau',schedule:'Programmer : '+c.event?.title,confirmLive:'Confirmer que le signal officiel est réellement actif',endLive:'Terminer ce direct et reprendre le conducteur',remove:'Retirer ce rendez-vous',bridge:c.enabled?'Relayer les alertes info publiées':'Désactiver le relais des alertes',autoLive:c.enabled?'Autoriser les directs officiels détectés':'Suspendre les bascules automatiques'})[c.kind]||'Commande';
function localTime(v){
 // Interpret the schedule in Paris, regardless of the device zone. Reject non-existent DST times.
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))return NaN;
 const target=Date.parse(v+'Z');if(!Number.isFinite(target))return NaN;
 let ms=target;for(let i=0;i<4;i++){const wall=Date.parse(parisDate(ms)+'T'+parisClock(ms).slice(0,5)+'Z');ms+=target-wall}
 return parisDate(ms)+'T'+parisClock(ms).slice(0,5)===v?ms:NaN;
}
export function mountLiveControl(parent,authorized,subscribeAlert,shared,brain,onActivity=()=>{},studioContext=()=> 'Studio'){
 const root=el('div','lc-root',null,parent);let feed=null,state=readState(),pending=null,proposalRev=null,active=true,busy=false,alert=null,context=null,historyMessages=[],lastTopic='',shareStatus=shared?'checking':'local',executing=false,stage='',operationId=null;
 const valid=()=>active&&root.isConnected&&authorized()===true;
 const hero=el('section','lc-hero',null,root),head=el('div','lc-head',null,hero),hcopy=el('div','',null,head);
 el('small','lc-eyebrow','TIVI5 LIVE · RÉGIE',hcopy);el('h2','lc-title','milo.',hcopy);el('p','lc-muted','Ton compagnon Studio, toujours à tes côtés.',hcopy);const mascot=el('div','lc-mascot',null,head);mascot.setAttribute('aria-hidden','true');const ears=el('div','lc-mascot-headset',null,mascot),face=el('div','lc-mascot-face',null,mascot);el('i','lc-eye',null,face);el('i','lc-eye',null,face);el('i','lc-smile',null,face);el('i','lc-mic',null,mascot);
 const sharedStatus=el('p','lc-muted',shared?'Connexion au conducteur partagé…':'Conducteur local',hero);
 const monitor=el('div','lc-monitor',null,hero),left=el('div','',null,monitor);const monitorLabel=el('small','','CONDUCTEUR PRÉVU',left);const now=el('strong','lc-now','—',left),next=el('p','','—',left),clock=el('time','lc-clock','—',monitor);
 const desk=el('div','lc-desk',null,hero);const scanChip=el('span','',null,desk),signalChip=el('span','',null,desk);
 const link=el('a','lc-open','Ouvrir l’antenne ↗',hero);link.href='/live/';link.target='_blank';link.rel='noopener noreferrer';
 const tabs=el('nav','lc-tabs',null,root);tabs.setAttribute('aria-label','Sections Milo');let currentTab='assistant';const tabButtons={};
 const panel=el('section','lc-panel',null,root),ph=el('div','lc-panel-title',null,panel);el('h3','','La régie avec Milo',ph);const badge=el('span','lc-chip','Mistral Cloud',ph);
 el('p','lc-help','Demande une modification à Milo : il l’applique et vérifie le conducteur. Un brouillon reste un brouillon ; seuls les droits d’un nouveau signal doivent être attestés.',panel);
 const chat=el('div','lc-chat',null,panel);chat.setAttribute('role','log');chat.setAttribute('aria-live','polite');
 function say(value,who='assistant'){historyMessages.push({role:who,text:clean(value,1200)});historyMessages=historyMessages.slice(-12);const b=el('div','lc-message '+(who==='user'?'lc-user':''),value,chat);while(chat.childNodes.length>12)chat.firstChild.remove();chat.scrollTop=chat.scrollHeight;return b}
 async function writeReply(value){const text=String(value||'');if(matchMedia('(prefers-reduced-motion: reduce)').matches||text.length<35){say(text);return}const b=say(text);b.setAttribute('aria-label',text);b.setAttribute('aria-live','off');b.textContent='';phase('Je t’affiche ma réponse…');const step=Math.max(3,Math.ceil(text.length/20));for(let i=step;i<text.length+step;i+=step){if(!valid())return;b.textContent=text.slice(0,i);chat.scrollTop=chat.scrollHeight;await new Promise(r=>setTimeout(r,23))}b.textContent=text;}
 say('Salut Paul ! Je suis là, où que tu sois dans Studio. On prépare une émission, on recherche l’actualité ou on ajuste ton antenne ?');
 const activity=el('div','lc-activity',null,panel);activity.setAttribute('role','status');activity.hidden=true;const dots=el('span','lc-dots',null,activity);for(let i=0;i<3;i++)el('i','',null,dots);const activityCopy=el('span','',null,activity);
 function phase(label=''){stage=label;activity.hidden=!label;activityCopy.textContent=label;mascot.dataset.busy=String(!!label);onActivity(label);}
 const input=el('textarea','lc-input',null,panel);input.rows=2;input.maxLength=900;input.placeholder='Parle-moi de l’actualité ou donne-moi un ordre de réalisation…';
 const row=el('div','lc-actions',null,panel),send=button('Envoyer ↑',()=>ask(),row,'lc-primary');
 const brainBar=el('div','lc-brain-bar',null,panel),brainStatus=el('strong','','Mistral · connexion…',brainBar);const brainLink=el('a','lc-secondary','Configuration Cloud ↗',brainBar);brainLink.href='https://github.com/tivi5/tivi5.github.io/blob/main/backend/milo-cloud/README.md';brainLink.target='_blank';brainLink.rel='noopener noreferrer';
 const aiSettings=el('details','lc-model-settings',null,panel);el('summary','','Mémoire et confidentialité',aiSettings);const modelActions=el('div','lc-actions',null,aiSettings);
 el('p','lc-help','Mistral Cloud pilote les outils. Aucun modèle local ni téléchargement. Les commandes de régie restent disponibles manuellement si le Cloud est indisponible.',aiSettings);
 const proposals=el('div','lc-quick',null,panel);
 for(const [txt,cmd] of [['Où en est-on ?',{kind:'status'}],['Journal',{kind:'journal'}],['Automatique',{kind:'auto'}],['Fermer',{kind:'off'}]])button(txt,()=>cmd.kind==='status'?status():propose(cmd),proposals,'lc-secondary');
 button('Annuler dernière action',()=>propose({kind:'undo'}),proposals,'lc-secondary');
 const confirmBox=el('div','lc-confirm',null,panel);confirmBox.hidden=true;el('small','','BROUILLON DE RÉGIE',confirmBox);const proposalTitle=el('strong','',null,confirmBox),proposalText=el('p','',null,confirmBox),confirmActions=el('div','lc-actions',null,confirmBox);
 button('Confirmer',()=>execute(),confirmActions,'lc-primary');button('Annuler',()=>{cancelPlan();say('Commande annulée.')},confirmActions,'lc-secondary');
 const editor=el('section','lc-panel',null,root);el('h3','','Préparer un direct',editor);el('p','lc-help','Renseigne uniquement un flux officiel ou dont tu as l’autorisation. Le journal reste à l’antenne tant que son démarrage n’est pas confirmé.',editor);
 const form=el('form','lc-form',null,editor);
 function field(title,type,placeholder){const l=el('label','lc-field',title,form),i=el('input','',null,l);i.type=type;if(placeholder)i.placeholder=placeholder;i.required=true;return i}
 const title=field('Titre','text','Questions au Gouvernement'),source=field('Diffuseur / source','text','Assemblée nationale'),url=field('Lien YouTube officiel','url','https://www.youtube.com/watch?v=…'),start=field('Début · heure de Paris','datetime-local'),end=field('Fin prévisionnelle · heure de Paris','datetime-local');
 title.maxLength=140;source.maxLength=80;url.maxLength=500;
 const agreement=el('label','lc-check',null,form),checkbox=el('input','',null,agreement);checkbox.type='checkbox';checkbox.required=true;el('span','','Je dispose de l’autorisation nécessaire pour intégrer ce flux.',agreement);
 const submit=el('button','lc-primary','Programmer ce direct',form);submit.type='submit';form.onsubmit=e=>{e.preventDefault();if(!valid())return;const a=localTime(start.value),b=localTime(end.value);if(!videoId(url.value)||!Number.isFinite(a)||!Number.isFinite(b)||b<=a||b<=Date.now()||b-a>86400000){say('Lien ou créneau invalide. Vérifie la date, l’heure et le lien YouTube.');return}if(!checkbox.checked)return;propose({kind:'schedule',event:{id:'manual-'+videoId(url.value),title:title.value,source:source.value,url:url.value,start:a,end:b}})};
 const agenda=el('section','lc-panel',null,root),ah=el('div','lc-panel-title',null,agenda);el('h3','','Conducteur des directs',ah);button('Actualiser ↻',()=>refresh(),ah,'lc-secondary');const list=el('div','lc-event-list',null,agenda),feedInfo=el('p','lc-help',null,agenda);
 const switches=el('section','lc-panel',null,root);el('h3','','Automatisation',switches);
 function toggle(name,detail,kind){const l=el('label','lc-toggle',null,switches),copy=el('div','',null,l);el('strong','',name,copy);el('small','',detail,copy);const i=el('input','',null,l);i.type='checkbox';i.onchange=()=>{const newValue=i.checked;render();propose({kind,enabled:newValue})};return i}
 const auto=toggle('Directs officiels','Détecter les signaux officiels ; le lecteur vérifie le démarrage.','autoLive'),bridge=toggle('Passerelle alerte info','Relayer une alerte déjà publiée, sans interrompre un direct en cours.','bridge');
 const conductor=el('div','lc-programme',null,agenda);el('h3','','À l’antenne et à suivre',conductor);const programme=el('div','lc-programme-list',null,conductor);const river=el('div','lc-programme',null,agenda);el('h3','','Rivière d’actualité',river);const riverList=el('div','lc-programme-list',null,river);
 const history=el('details','lc-panel',null,root);el('summary','','Journal de régie',history);const log=el('div','lc-log',null,history);
 el('p','lc-help','Antenne privée. La connexion Firebase est requise pour modifier le conducteur partagé. Les 12 derniers échanges et actions Milo sont synchronisés si la mémoire Firebase est autorisée.',root);
 const sections={assistant:[panel],programme:[agenda,editor],settings:[switches,history]};
 function showTab(id){currentTab=id;for(const [key,items] of Object.entries(sections)){for(const item of items)item.hidden=key!==id;tabButtons[key]?.setAttribute('aria-pressed',String(key===id))}}
 for(const [id,label] of [['assistant','Milo'],['programme','Conducteur'],['settings','Réglages']])tabButtons[id]=button(label,()=>showTab(id),tabs,'lc-tab');
 showTab('assistant');
 const memoryNote=el('p','lc-help','Mémoire Firebase · vérification…',aiSettings);button('Effacer la mémoire Milo',async()=>{if(!valid()||busy||!brain?.clear||!confirm('Effacer les échanges synchronisés sur tous tes appareils ?'))return;if(await brain.clear()){director.reset();cancelPlan();historyMessages=[];chat.replaceChildren();say('Mémoire effacée.')}else say('Impossible d’effacer la mémoire.');},modelActions,'lc-secondary');
 let startedChat=false;const stopMemory=brain?.subscribe?.(turns=>{if(!valid()||startedChat)return;if(turns.length){chat.replaceChildren();historyMessages=[];for(const t of turns){say(t.q,'user');say(t.a)}}});
 function status(){say(companionAnswer('état de l’antenne',state,feed,alert,telemetryNow(),null).reply)}
 function cancelPlan(){pending=null;operationId=null;context=null;confirmBox.hidden=true;}
 function propose(cmd,hidden=false){if(!valid()||executing)return false;const plan=Array.isArray(cmd)?cmd:[cmd];try{if(plan.length===1&&plan[0].kind==='undo'){if(!state.undo)throw Error('Aucune action récente à annuler.')}else checkedPlan(state,plan)}catch(e){say('Je ne peux pas préparer cette action : '+e.message);return false}pending=plan;operationId=crypto.randomUUID();proposalRev=state.rev;context={pending:true};showTab('assistant');proposalTitle.textContent=pending.map(desc).join(' · puis · ');proposalText.textContent=pending.map(c=>c.kind==='special'?(c.items?.length?c.items.length+' informations sourcées · ':'')+(c.detail||''):c.kind==='schedule'?labelTime(c.event.start)+' · '+c.event.source:'').filter(Boolean).join(' · ')||'Antenne privée TIVI5 Live.';confirmBox.hidden=hidden;if(hidden)return true;confirmBox.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return true;}
 async function executePlan(plan){if(!valid()||executing||!propose(plan,true))return {status:'not_executed'};return execute()}
 async function execute(){
  if(!pending||!valid()||executing)return {status:'not_executed'};
  if(shared&&shareStatus!=='shared'){say('Je n’ai pas de connexion confirmée au conducteur partagé. Je conserve ta proposition, sans rien modifier localement.');return {status:'not_connected'}}
  const c=pending,id=operationId;if(proposalRev!==state.rev){cancelPlan();say('Le conducteur a changé depuis cette proposition. Je ne réapplique pas un ancien ordre.');return {status:'conflict'}}
  executing=true;phase('J’applique et je vérifie le conducteur…');try{
   if(!shared){state=writeStateBatch(c);cancelPlan();say('Conducteur de démonstration local enregistré · aucune synchronisation Firebase.');render();return {status:'local_demo'}}
   const result=await shared.commit(state,c,id);if(!valid())return {status:'session_closed'};
   if(result.state)state=result.state;const ok=result.status==='verified'||result.status==='superseded';
   // An acknowledged transaction is never automatically repeated on a missing readback.
   const message=ok?(result.status==='superseded'?'Commande enregistrée, puis conducteur modifié ailleurs. ':'C’est fait : ')+c.map(desc).join(' · ')+'. Reçu Firebase, révision '+result.rev+'.'+(c.some(x=>x.kind==='image'||x.kind==='confirmLive')?' La lecture vidéo doit encore être confirmée par le lecteur.':''):'Firebase a accepté l’écriture, mais je n’ai pas pu vérifier son reçu. Je ne la répète pas automatiquement.';
   cancelPlan();say(message);void brain?.remember?.('Action demandée : '+c.map(desc).join(' · '),message);render();return {status:result.status,revision:result.rev,message};
  }catch(e){if(valid()){cancelPlan();say('Je n’ai pas pu confirmer cette commande : '+clean(e.message,200)+'. Je ne la relance pas automatiquement.');render()}return {status:'unverified',message:clean(e.message,200)}}finally{executing=false;phase('')}
 }
 function sourcesMessage(items,evidence){if(!items?.length)return;const wrap=el('div','lc-evidence',null,chat);el('small','','Sources consultées · titres et résumés, non vérifiés indépendamment',wrap);if(evidence?.online?.length)el('p','lc-help',evidence.online.filter(x=>x.ok).length+'/'+evidence.online.length+' sources ou index accessibles',wrap);for(const [i,x] of items.slice(0,7).entries()){if(x.url&&/^https:\/\//i.test(x.url)){const a=el('a','lc-source-link','['+(i+1)+'] '+x.source+' · '+x.title,wrap);a.href=x.url;a.target='_blank';a.rel='noopener noreferrer'}else el('span','lc-source-link','['+(i+1)+'] '+x.source+' · '+x.title,wrap);if(x.published)el('small','lc-help',labelTime(x.published)+' (heure de Paris)',wrap)}chat.scrollTop=chat.scrollHeight}
 function catalog(){return window.TIVI5_EDITIONS?.editions||[]}
 function telemetryNow(){try{return JSON.parse(localStorage.getItem('tivi5-live-monitor-v1'))}catch{return null}}

 let videoCards=new Map(),sourceCards=null;
 function showSources(items,evidence){if(sourceCards)sourceCards.remove();if(!items?.length)return;sourcesMessage(items,evidence);sourceCards=chat.lastElementChild;}
 function showVideos(items,topic,includeSearch=true){
  if(!valid())return;
  let wrap=chat.querySelector('.lc-video-results');if(!wrap||!wrap.isConnected){wrap=el('div','lc-evidence lc-video-results',null,chat);el('small','','Images en direct · sources et autorisation',wrap);videoCards=new Map();}
  chat.append(wrap);if(includeSearch&&topic){let a=wrap.querySelector('.lc-video-search');if(!a){a=el('a','lc-source-link lc-video-search','Rechercher des directs sur YouTube ↗',wrap);a.target='_blank';a.rel='noopener noreferrer'}a.href='https://www.youtube.com/results?search_query='+encodeURIComponent(topic+' direct officiel')}
  for(const v of items){if(videoCards.has(v.id)&&videoCards.get(v.id).isConnected)videoCards.get(v.id).remove();const box=el('div','lc-video-choice',null,wrap);videoCards.set(v.id,box);const a=el('a','lc-source-link',v.source+' · '+v.title,box);a.href=v.url;a.target='_blank';a.rel='noopener noreferrer';
   el('p','lc-help',v.liveVerified?'Signal annoncé actif par la source.':'Métadonnées vérifiées, statut direct non confirmé.',box);
   const label=el('label','lc-check',null,box),check=el('input','',null,label);check.type='checkbox';el('span','',v.liveVerified?'Je dispose des droits d’intégration de ce signal.':'Je confirme le direct et les droits d’intégration.',label);
   const b=button('Autoriser et afficher les images',async()=>{if(!check.checked||!valid()||busy||executing)return;const at=Date.now();if(v.liveVerified&&at-v.checked>45*60000){say('Ce signal doit être vérifié de nouveau avant de le prendre à l’antenne.');return}const event=v.event||{id:'manual-'+v.id,title:v.title,source:v.source,url:v.url,start:at-1000,end:at+2*3600e3,status:'confirmed',checked:v.liveVerified?v.checked:at,origin:'manual'};b.disabled=true;const result=await executePlan([{kind:'image',event,approved:true}]);if(result.status==='verified'||result.status==='superseded'){director.authorizeVideo({...event,approved:true});b.textContent='Conducteur enregistré';check.disabled=true}else{b.textContent='Vérifier le conducteur';check.checked=false;check.disabled=true;}},box,'lc-primary');b.disabled=true;check.onchange=()=>b.disabled=!check.checked;
  }
  chat.scrollTop=chat.scrollHeight;
 }
 const director=createDirector({brain,getState:()=>({state,feed,alert,telemetry:telemetryNow(),editions:catalog(),section:studioContext()}),refresh,phase,showSources,showVideos,propose:plan=>propose(plan),executePlan,pending:()=>pending?{revision:proposalRev,actions:pending.map(desc)}:null,confirm:execute,cancel:cancelPlan});
 async function ask(){
  const q=input.value.trim();if(!q||!valid()||busy||executing)return;input.value='';startedChat=true;say(q,'user');
  busy=true;send.disabled=true;sourceCards=null;
  try{const response=await director.ask(q);if(!valid())return;await writeReply(response.answer);if(valid())void brain?.remember?.(q,response.answer)}
  catch(e){if(valid()){const msg='Je n’ai pas pu terminer cette demande avec Mistral : '+clean(e.message,220)+'. Si une commande a déjà été enregistrée, son reçu figure ci-dessus. Je ne la répète pas automatiquement.';say(msg);void brain?.remember?.(q,msg)}}
  finally{busy=false;send.disabled=false;phase('');render()}
 }
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();ask()}});
 function render(){
  if(!valid())return;const t=Date.now(),p=chooseProgramme(t,state,feed,alert);clock.textContent=parisClock(t);let telemetry;try{telemetry=JSON.parse(localStorage.getItem('tivi5-live-monitor-v1'))}catch{}const actual=telemetry&&t-telemetry.at<10000&&t>=telemetry.at&&!telemetry.demo;monitorLabel.textContent=actual?'LECTEUR LIVE · OBSERVÉ':'CONDUCTEUR PRÉVU';now.textContent=actual?clean(telemetry.name,140):p.id==='direct'?'Signal confirmé · '+p.name:p.name;next.textContent=actual&&(telemetry.reason||telemetry.images)?(telemetry.images?'Images : '+clean(telemetry.images.title,90)+' · ':'')+(telemetry.reason||'')+' · À suivre : '+p.next:'À suivre : '+p.next;auto.checked=state.autoLive;bridge.checked=state.alertBridge;const ds=deskStatus(state,feed,alert,telemetry,t);scanChip.textContent=ds.feedState+' · '+ds.headlines+' titres'+(ds.scan?' · '+parisClock(ds.scan).slice(0,5):'');signalChip.textContent=ds.liveCheck;mascot.dataset.busy=String(busy||executing||!!stage);const bs=brain?.status();brainStatus.textContent=bs==='online'?'● Mistral Cloud · réponse vérifiée':bs==='ready'?'Mistral Cloud · prêt à tester':bs==='checking'?'Mistral Cloud · connexion…':bs==='permission'?'Mistral Cloud · accès privé refusé':'Mistral Cloud · à configurer / indisponible';brainBar.dataset.online=String(bs==='online'||bs==='ready');brainLink.hidden=bs==='online'||bs==='ready';const ms=brain?.memoryStatus?.();memoryNote.textContent=ms==='online'?'Mémoire Firebase · échanges synchronisés':ms==='permission'?'Mémoire Firebase · accès à autoriser':'Mémoire Firebase · vérification…';
  const rows=programmeRows(t,state,feed,alert),sigRows=JSON.stringify(rows.map(r=>[r.key,r.name,r.status]));if(programme.dataset.key!==sigRows){programme.dataset.key=sigRows;programme.replaceChildren();for(const r of rows){const line=el('div','lc-plan-row',null,programme);el('time','',r.status==='Maintenant'?'Maintenant':parisClock(r.at).slice(0,5),line);el('strong','',r.name,line);el('small','',r.status,line)}}
  const entries=riverItems(t,state,feed,[],alert),riverKey=JSON.stringify(entries);if(riverList.dataset.key!==riverKey){riverList.dataset.key=riverKey;riverList.replaceChildren();for(const x of entries){const line=el('div','lc-plan-row',null,riverList);el('small','',x.urgent?'ALERTE INFO':x.source,line);el('strong','',x.title,line)}if(!entries.length)el('p','lc-help','Aucun titre de veille récent.',riverList)}
  const ev=[...state.events.filter(e=>e.end>t-3600e3),...eventsFor(state,feed,t).filter(e=>e.origin==='scanner')],key=JSON.stringify(ev.map(e=>[e.id,e.status,e.start,e.end,e.start<=t+10*60e3&&e.end>t]));
  if(list.dataset.key!==key){list.dataset.key=key;list.replaceChildren();if(!ev.length)el('p','lc-empty','Aucun direct programmé. La veille continue à chercher les rendez-vous des sources prises en charge.',list);
  for(const e of ev){const card=el('div','lc-event',null,list),copy=el('div','',null,card);el('small','',labelTime(e.start)+' · '+e.source,copy);el('strong','',e.title,copy);el('small','',e.status==='confirmed'?'Signal déclaré prêt · lecture à vérifier':e.status==='ended'?'Terminé':'Programmé · vérification du signal à l’heure',copy);const acts=el('div','lc-actions',null,card);
   const a=el('a','lc-secondary','Source ↗',acts);a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';
   if(e.status!=='ended'){const b=button('Signal prêt / relancer',()=>propose({kind:'confirmLive',id:e.id,...(e.origin==='scanner'?{event:e}:{})}),acts,'lc-primary');b.disabled=e.start>t+10*60e3||e.end<=t}
   if(e.status==='confirmed')button('Terminer',()=>propose({kind:'endLive',id:e.id}),acts,'lc-secondary');
   if(e.origin==='manual')button('Retirer',()=>propose({kind:'remove',id:e.id}),acts,'lc-secondary');
  }}
  const sig=JSON.stringify(state.history);if(log.dataset.key!==sig){log.dataset.key=sig;log.replaceChildren();if(!state.history.length)el('p','lc-help','Aucune commande exécutée.',log);for(const x of state.history){const r=el('p','',null,log);el('time','',labelTime(x.at),r);el('span','',x.text,r)}}
  feedInfo.textContent=feed?'Veille : '+feed.status+(feed.sources.length?' · '+feed.sources.map(s=>s.name+' : '+s.status).join(' · '):''):'Veille en attente de données.';
 }
 let fetching=false;async function refresh(){if(fetching||!valid())return;fetching=true;try{feed=await loadFeed()}catch{if(valid())feedInfo.textContent='Veille indisponible ; le conducteur local est conservé.'}finally{fetching=false;render()}}
 const unsub=subscribeState(s=>{if(shareStatus!=='shared'){state=s;render()}});const stopShared=shared?.subscribe(value=>{if(!valid())return;shareStatus='shared';sharedStatus.textContent='Conducteur partagé · tes appareils connectés';if(value){state=value;render()}},()=>{if(!valid())return;shareStatus=shareStatus==='shared'?'checking':'local';sharedStatus.textContent=shareStatus==='local'?'Conducteur local · synchronisation Firebase à autoriser':'Connexion partagée interrompue · commandes suspendues';});const stopAlert=subscribeAlert?.(d=>{alert=d?.active?{title:clean(d.title,140),detail:clean(d.summary,650),body:String(d.body||'').slice(0,12000),source:clean(d.source,120),sourceUrl:d.sourceUrl,updatedAt:d.updatedAt,publishedAt:d.publishedAt}:null;render()},()=>{});const interval=setInterval(()=>{if(!valid()){active=false;clearInterval(interval);clearInterval(refreshTimer);unsub();stopShared?.();stopAlert?.();stopMemory?.();brain?.close();return}render()},1000);const refreshTimer=setInterval(refresh,60000);
 render();refresh();
 return {focus(){showTab('assistant');input.focus({preventScroll:true})},getStage:()=>stage};
}



