import {routeIntent,resumePlan,immediateGraphic,videoCandidates} from './milo-intent.mjs?v=170';
import {isNewsRequest,specialRequest,searchNews,formatEvidence,buildSpecial,queryTerms,rankEvidence,evidencePrompt} from './control-news.mjs?v=170';
import {workerModel} from './control-model.mjs?v=160';
import {parseConversation,modelPrompt} from './control-assistant.mjs?v=170';
import {companionAnswer,deskStatus,checkedPlan,safeConversation} from './regie-companion.mjs?v=170';
import {readState,writeState,subscribeState,chooseProgramme,eventsFor,parseCommand,loadFeed,parisClock,parisDate,videoId,clean,interpretOrder,writeStateBatch,programmeRows,riverItems} from '../live-engine.mjs?v=170';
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
const localOptions={expectedInputs:[{type:'text',languages:['fr']}],expectedOutputs:[{type:'text',languages:['fr']}]};
export function mountLiveControl(parent,authorized,subscribeAlert,shared,brain,onActivity=()=>{},studioContext=()=> 'Studio'){
 const root=el('div','lc-root',null,parent);let feed=null,state=readState(),pending=null,proposalRev=null,session=null,active=true,busy=false,alert=null,context=null,historyMessages=[],lastTopic='',localModelKind='',lastEvidence=null,shareStatus=shared?'checking':'local',executing=false,stage='';
 const valid=()=>active&&root.isConnected&&authorized()===true;
 const hero=el('section','lc-hero',null,root),head=el('div','lc-head',null,hero),hcopy=el('div','',null,head);
 el('small','lc-eyebrow','TIVI5 LIVE · RÉGIE',hcopy);el('h2','lc-title','milo.',hcopy);el('p','lc-muted','Ton compagnon Studio, toujours à tes côtés.',hcopy);const mascot=el('div','lc-mascot',null,head);mascot.setAttribute('aria-hidden','true');const ears=el('div','lc-mascot-headset',null,mascot),face=el('div','lc-mascot-face',null,mascot);el('i','lc-eye',null,face);el('i','lc-eye',null,face);el('i','lc-smile',null,face);el('i','lc-mic',null,mascot);
 const sharedStatus=el('p','lc-muted',shared?'Connexion au conducteur partagé…':'Conducteur local',hero);
 const monitor=el('div','lc-monitor',null,hero),left=el('div','',null,monitor);const monitorLabel=el('small','','CONDUCTEUR PRÉVU',left);const now=el('strong','lc-now','—',left),next=el('p','','—',left),clock=el('time','lc-clock','—',monitor);
 const desk=el('div','lc-desk',null,hero);const scanChip=el('span','',null,desk),signalChip=el('span','',null,desk);
 const link=el('a','lc-open','Ouvrir l’antenne ↗',hero);link.href='/live/';link.target='_blank';link.rel='noopener noreferrer';
 const tabs=el('nav','lc-tabs',null,root);tabs.setAttribute('aria-label','Sections Milo');let currentTab='assistant';const tabButtons={};
 const panel=el('section','lc-panel',null,root),ph=el('div','lc-panel-title',null,panel);el('h3','','La régie avec Milo',ph);const badge=el('span','lc-chip','Régie automatisée',ph);
 el('p','lc-help','Discute avec Milo ou prépare une action. Les réglages graphiques simples s’appliquent directement ; les décisions éditoriales attendent ton accord.',panel);
 const chat=el('div','lc-chat',null,panel);chat.setAttribute('role','log');chat.setAttribute('aria-live','polite');
 function say(value,who='assistant'){historyMessages.push({role:who,text:clean(value,1200)});historyMessages=historyMessages.slice(-12);const b=el('div','lc-message '+(who==='user'?'lc-user':''),value,chat);while(chat.childNodes.length>12)chat.firstChild.remove();chat.scrollTop=chat.scrollHeight;return b}
 async function writeReply(value){const text=String(value||'');if(matchMedia('(prefers-reduced-motion: reduce)').matches||text.length<35){say(text);return}const b=say(text);b.setAttribute('aria-label',text);b.setAttribute('aria-live','off');b.textContent='';phase('Je t’affiche ma réponse…');const step=Math.max(3,Math.ceil(text.length/20));for(let i=step;i<text.length+step;i+=step){if(!valid())return;b.textContent=text.slice(0,i);chat.scrollTop=chat.scrollHeight;await new Promise(r=>setTimeout(r,23))}b.textContent=text;}
 say('Salut Paul ! Je suis là, où que tu sois dans Studio. On prépare une émission, on recherche l’actualité ou on ajuste ton antenne ?');
 const activity=el('div','lc-activity',null,panel);activity.setAttribute('role','status');activity.hidden=true;const dots=el('span','lc-dots',null,activity);for(let i=0;i<3;i++)el('i','',null,dots);const activityCopy=el('span','',null,activity);
 function phase(label=''){stage=label;activity.hidden=!label;activityCopy.textContent=label;mascot.dataset.busy=String(!!label);onActivity(label);}
 const input=el('textarea','lc-input',null,panel);input.rows=2;input.maxLength=900;input.placeholder='Parle-moi de l’actualité ou donne-moi un ordre de réalisation…';
 const row=el('div','lc-actions',null,panel),send=button('Envoyer ↑',()=>ask(),row,'lc-primary');
 const brainBar=el('div','lc-brain-bar',null,panel),brainStatus=el('strong','','Mistral · connexion…',brainBar);const brainLink=el('a','lc-secondary','Configuration Cloud ↗',brainBar);brainLink.href='https://github.com/tivi5/tivi5.github.io/blob/main/backend/milo-cloud/README.md';brainLink.target='_blank';brainLink.rel='noopener noreferrer';
 const aiSettings=el('details','lc-model-settings',null,panel);el('summary','','Autres modèles (secours facultatif)',aiSettings);const modelActions=el('div','lc-actions',null,aiSettings);
 const ai=button('Activer le modèle du navigateur',()=>activateModel(),modelActions,'lc-secondary');
 const portable=button('Modèle expérimental (≈ 550 Mo)',()=>activatePortable(),modelActions,'lc-secondary');
 const aiInfo=el('p','lc-help','Milo fonctionne partout pour les commandes, la veille et le conducteur. La conversation libre utilise Mistral Cloud ; les modèles ci-dessous sont facultatifs. Le petit modèle expérimental peut se tromper ; il ne peut jamais publier une commande de lui-même.',aiSettings);
 const proposals=el('div','lc-quick',null,panel);
 for(const [txt,cmd] of [['Où en est-on ?',{kind:'status'}],['Journal',{kind:'journal'}],['Automatique',{kind:'auto'}],['Fermer',{kind:'off'}]])button(txt,()=>cmd.kind==='status'?status():propose(cmd),proposals,'lc-secondary');
 button('Annuler dernière action',()=>propose({kind:'undo'}),proposals,'lc-secondary');
 const confirmBox=el('div','lc-confirm',null,panel);confirmBox.hidden=true;el('small','','COMMANDE À VALIDER',confirmBox);const proposalTitle=el('strong','',null,confirmBox),proposalText=el('p','',null,confirmBox),confirmActions=el('div','lc-actions',null,confirmBox);
 button('Confirmer',()=>execute(),confirmActions,'lc-primary');button('Annuler',()=>{pending=null;context=null;confirmBox.hidden=true;say('Commande annulée.')},confirmActions,'lc-secondary');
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
 el('p','lc-help','Antenne privée. Le conducteur est partagé si Firebase l’autorise ; sinon les commandes restent sur cet appareil. Les 12 derniers échanges et actions Milo sont synchronisés si la mémoire Firebase est autorisée.',root);
 const sections={assistant:[panel],programme:[agenda,editor],settings:[switches,history]};
 function showTab(id){currentTab=id;for(const [key,items] of Object.entries(sections)){for(const item of items)item.hidden=key!==id;tabButtons[key]?.setAttribute('aria-pressed',String(key===id))}}
 for(const [id,label] of [['assistant','Milo'],['programme','Conducteur'],['settings','Réglages']])tabButtons[id]=button(label,()=>showTab(id),tabs,'lc-tab');
 showTab('assistant');
 const memoryNote=el('p','lc-help','Mémoire Firebase · vérification…',aiSettings);button('Effacer la mémoire Milo',async()=>{if(!valid()||busy||!brain?.clear||!confirm('Effacer les échanges synchronisés sur tous tes appareils ?'))return;if(await brain.clear()){historyMessages=[];chat.replaceChildren();say('Mémoire effacée.')}else say('Impossible d’effacer la mémoire.');},modelActions,'lc-secondary');
 let startedChat=false;const stopMemory=brain?.subscribe?.(turns=>{if(!valid()||startedChat)return;if(turns.length){chat.replaceChildren();historyMessages=[];for(const t of turns){say(t.q,'user');say(t.a)}}});
 function status(){say(companionAnswer('état de l’antenne',state,feed,alert,telemetryNow(),null).reply)}
 function propose(cmd,immediate=false){if(!valid())return;const plan=Array.isArray(cmd)?cmd:[cmd];try{if(plan.length===1&&plan[0].kind==='undo'){if(!state.undo)throw Error('Aucune action récente à annuler.')}else checkedPlan(state,plan)}catch(e){say('Je ne peux pas préparer cette action : '+e.message);return}pending=plan;proposalRev=state.rev;context={pending:true};showTab('assistant');proposalTitle.textContent=pending.map(desc).join(' · puis · ');proposalText.textContent=pending.map(c=>c.kind==='special'?(c.items?.length?c.items.length+' informations sourcées · ':'')+(c.detail||'Aucun texte complémentaire.'):c.kind==='schedule'?labelTime(c.event.start)+' · '+c.event.source:'').filter(Boolean).join(' · ')||'Ce changement concerne l’antenne privée TIVI5 Live.';confirmBox.hidden=false;if(immediate){void execute();return}confirmBox.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
 async function execute(){if(!pending||!valid()||executing)return;const c=pending;if(shared&&shareStatus!=='shared'){say('Le conducteur Firebase n’est pas connecté : je suspends la commande pour éviter une modification uniquement locale. Réessaie après la reconnexion.');return}if(proposalRev!==state.rev){pending=null;context=null;confirmBox.hidden=true;say('Le conducteur a changé depuis cette proposition. Je préfère que tu reformules pour éviter une mauvaise bascule.');return}executing=true;phase('J’applique tes modifications au conducteur…');try{state=shareStatus==='shared'?await shared.commit(state,c):writeStateBatch(c);if(!valid())return;const result='Conducteur '+(shareStatus==='shared'?'Firebase vérifié, révision '+state.rev:'local enregistré')+' : '+c.map(desc).join(' · ')+'. '+(c.some(x=>x.kind==='confirmLive')?'Bascule demandée : lecture réelle à vérifier dans le lecteur.':'Ouvre l’antenne pour vérifier le rendu réel.');say(result);void brain?.remember?.('Commande confirmée : '+c.map(desc).join(' · '),result);pending=null;context=null;confirmBox.hidden=true;render()}catch(e){if(valid())say('Commande refusée : '+e.message)}finally{executing=false;phase('')}}
 async function activateModel(onlyReady=false){if(!valid()||busy||session)return;if(!globalThis.LanguageModel){if(!onlyReady)aiInfo.textContent='Ce navigateur ne possède pas de modèle natif. Tu peux installer le modèle portable ci-dessous.';return}busy=true;ai.disabled=true;try{const a=await LanguageModel.availability(localOptions);if(a==='unavailable')throw Error('Modèle indisponible sur cet appareil.');if(onlyReady&&a!=='available'){ai.disabled=false;return;}aiInfo.textContent='Préparation du modèle local…';session=await LanguageModel.create({...localOptions,monitor(m){m.addEventListener('downloadprogress',e=>{if(valid())aiInfo.textContent='Téléchargement local : '+Math.round(e.loaded*100)+' %'})}});if(!valid()){session.destroy();session=null;return}localModelKind='natif';badge.textContent='IA locale active';aiInfo.textContent='Modèle natif prêt. Tu peux discuter naturellement, et je garde le contrôle des actions.';ai.textContent='IA locale activée'}catch(e){if(valid()){aiInfo.textContent='IA locale indisponible : '+clean(e.message,140)+'. Le moteur de règles reste actif.';ai.disabled=false}}finally{busy=false}}
 async function activatePortable(){
  if(!valid()||busy)return;
  if(session){say('L’IA locale est déjà active sur cet appareil.');return}
  busy=true;portable.disabled=true;ai.disabled=true;let candidate=null;
  try{aiInfo.textContent='Préparation du modèle portable · téléchargement initial potentiellement long…';candidate=workerModel(p=>{if(valid())aiInfo.textContent=p.status==='progress'?'Téléchargement : '+Math.round(p.progress)+' % · '+(p.file||'modèle'):'Chargement du modèle local…'});await candidate.init();if(!valid()){candidate.destroy();return}session=candidate;localModelKind='portable';badge.textContent='IA locale portable';aiInfo.textContent='Modèle portable prêt. Calcul sur cet appareil, sans API payante. Les réponses peuvent être plus lentes sur mobile.';portable.textContent='IA portable activée';say('C’est bon Paul, le modèle local est prêt. On peut discuter !')}
  catch(e){candidate?.destroy();if(valid()){aiInfo.textContent='Installation impossible sur cet appareil : '+clean(e.message,150)+'. La veille et les commandes restent disponibles.';portable.disabled=false;ai.disabled=false}}
  finally{busy=false}
 }
 function sourcesMessage(items){if(!items?.length)return;const wrap=el('div','lc-evidence',null,chat);el('small','','Sources consultées',wrap);for(const x of items.slice(0,7)){if(x.url&&/^https:\/\//i.test(x.url)){const a=el('a','lc-source-link',x.source+' · '+x.title,wrap);a.href=x.url;a.target='_blank';a.rel='noopener noreferrer'}else el('span','lc-source-link',x.source+' · '+x.title,wrap)}chat.scrollTop=chat.scrollHeight}
 function catalog(){return window.TIVI5_EDITIONS?.editions||[]}
 function telemetryNow(){try{return JSON.parse(localStorage.getItem('tivi5-live-monitor-v1'))}catch{return null}}

 async function searchVideo(q){
  phase('Je recherche les signaux vidéo disponibles…');try{const f=await loadFeed().catch(()=>null);if(f)feed=f;if(!valid())return;const found=videoCandidates(q,state,feed,Date.now(),lastTopic);
   const id=videoId(q.match(/https:\/\/[^\s]+/)?.[0]||'');let manual=null;
   if(id&&brain?.video){try{manual=await brain.video(id)}catch{}}
   if(!valid())return;
   say(found.items.length?'J’ai trouvé '+found.items.length+' signal(aux) institutionnel(s) annoncé(s) actif(s). Choisis un flux et confirme que tu disposes des droits nécessaires. Je conserve l’émission actuelle.':'Aucun signal institutionnel correspondant, actif et confirmé dans ma veille. Je conserve ton émission actuelle. Tu peux rechercher un flux officiel ou me donner son lien YouTube.');
   const wrap=el('div','lc-evidence',null,chat);el('small','','Images en direct · sources et autorisation',wrap);
   const search=el('a','lc-source-link','Rechercher des directs sur YouTube ↗',wrap);search.href='https://www.youtube.com/results?search_query='+encodeURIComponent((found.topic||lastTopic||state.special?.title||'actualité')+' direct officiel');search.target='_blank';search.rel='noopener noreferrer';
   function candidate(e,manualCheck=false){
    const box=el('div','lc-video-choice',null,wrap);const a=el('a','lc-source-link',e.source+' · '+e.title,box);a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';
    const label=el('label','lc-check',null,box),check=el('input','',null,label);check.type='checkbox';el('span','',manualCheck?'Je confirme que ce signal est réellement en direct et que son intégration est autorisée.':'Je confirme disposer des droits nécessaires pour intégrer ce signal.',label);
    const b=button('Préparer les images',()=>{if(!check.checked||!valid())return;const at=Date.now();const event=manualCheck?{...e,id:'manual-'+e.id,start:at-1000,end:at+2*3600e3,status:'confirmed',checked:at,origin:'manual'}:e;propose({kind:'image',event,approved:true});},box,'lc-primary');b.disabled=true;check.onchange=()=>b.disabled=!check.checked;
   }
   for(const e of found.items)candidate(e);
   if(manual){el('p','lc-help','Métadonnées YouTube retrouvées ; le statut en direct n’est pas vérifié automatiquement.',wrap);candidate(manual,true)}
   else if(id)el('p','lc-help','Je ne peux pas vérifier les métadonnées de ce lien. Il n’est pas sélectionnable.',wrap);
   chat.scrollTop=chat.scrollHeight;
  }finally{phase('')}
 }
 async function ask(){
  const q=input.value.trim();if(!q||!valid()||busy||executing)return;input.value='';startedChat=true;say(q,'user');
  if(/^(?:annule|annuler|non|stop)[.! ]*$/i.test(q)&&pending){pending=null;context=null;confirmBox.hidden=true;say('D’accord, on annule.');return}
  if(/^(?:oui|vas[- ]y|go|d.accord|c.est bon|confirme|valide)[.! ]*$/i.test(q)&&pending){execute();return}
  if(pending){pending=null;context=null;confirmBox.hidden=true;}
  const telemetry=telemetryNow();
  if(!lastTopic){const prior=brain?.history?.().slice().reverse().find(t=>isNewsRequest(t.q)&&queryTerms(t.q).length);if(prior)lastTopic=queryTerms(prior.q).join(' ');}
  const intent=routeIntent(q,lastTopic);
  if(/\b(?:capacites|fonctionnalites|sais faire|peux faire)\b/i.test(q.normalize('NFD').replace(/[\u0300-\u036f]/g,''))){say('Je suis ton compagnon Studio ! Je peux rechercher l’actualité et ses sources, préparer une spéciale, piloter le conducteur privé, régler les bandeaux, la rivière, le logo, l’horloge et l’habillage, proposer des images en direct, lancer le jingle, restaurer la programmation et annuler la dernière commande. Dans les autres rubriques, je peux te conseiller et rédiger des brouillons ; je ne publie pas à ta place.');return}
  if(intent==='resume'){propose(resumePlan(q,state,feed,alert,telemetry));return}
  if(intent==='jingle'){propose({kind:'jingle'});return}
  if(intent==='undo'){propose({kind:'undo'});return}
  if(intent==='imageOff'){propose({kind:'imageOff'},true);return}
  if(intent==='video'){busy=true;send.disabled=true;try{await searchVideo(q)}finally{busy=false;send.disabled=false;phase('');render()}return}
  // Grounded editorial tasks do not depend on fragile model-generated JSON.
  const followup=lastTopic&&/^(?:et depuis|et depuis ce matin|et maintenant|du nouveau|et la suite|et sur ce sujet|des nouvelles|actualise|mets a jour)/i.test(q.normalize('NFD').replace(/[\u0300-\u036f]/g,''));
  if(intent==='news'){
   busy=true;send.disabled=true;phase('Je consulte les sources d’actualité…');try{const terms=queryTerms(q,lastTopic);const [fresh,online]=await Promise.all([loadFeed().catch(()=>null),brain?.news?brain.news(terms).catch(()=>null):Promise.resolve(null)]);if(fresh)feed=fresh;
    if(!valid())return;let evidence=searchNews(q,{feed,alert,editions:catalog(),previous:lastTopic,online});phase('Je compare et organise les informations…');if(evidence.items.length>1&&['ready','online','checking'].includes(brain?.status())){try{evidence=rankEvidence(evidence,await brain.prompt(evidencePrompt(q,evidence)))}catch{}}if(!valid())return;phase('Je prépare mon point rédactionnel…');lastEvidence=evidence;if(evidence.topic)lastTopic=evidence.topic;
    if(specialRequest(q)||followup&&state.mode==='special'&&/actualise|mets a jour/i.test(q.normalize('NFD').replace(/[\u0300-\u036f]/g,''))){const plan=buildSpecial(evidence,state,feed);if(plan){say(plan.reply);sourcesMessage(plan.sources);propose(plan.commands);void brain?.remember?.(q,plan.reply+'\n'+formatEvidence(evidence));return}say('Je ne bascule pas l’antenne : aucun élément récent avec un lien source disponible.');}
    const answer=formatEvidence(evidence);await writeReply(answer);if(!valid())return;sourcesMessage(evidence.items);void brain?.remember?.(q,answer);return
   }finally{busy=false;send.disabled=false;phase('');render()}
  }
  const res=intent==='conversation'?null:companionAnswer(q,state,feed,alert,telemetry,context||state.special&&{kind:'special',...state.special});
  if(res?.confirm&&pending){execute();return}
  if(res?.commands){if(res.reply)say(res.reply);propose(res.commands,immediateGraphic(q,res.commands));if(!immediateGraphic(q,res.commands))void brain?.remember?.(q,'Proposition à confirmer : '+res.commands.map(desc).join(' · '));return}
  // Known operational replies are grounded. Give genuine model conversation on open requests.
  if(res?.reply&&(!['ready','online','checking'].includes(brain?.status())||res.context||res.clarify||/ne modifie rien|aucun retour|conducteur|lecteur|signaux|veille/i.test(res.reply)&&!/^salut paul/i.test(res.reply))){say(res.reply);if(res.context)context=res.context;else if(res.clarify)context={kind:res.clarify};void brain?.remember?.(q,res.reply);return}
  const mistral=['ready','online','checking'].includes(brain?.status());
  if(!mistral&&!session&&globalThis.LanguageModel)await activateModel(true);
  if(mistral||session){busy=true;send.disabled=true;phase('Mistral prépare sa réponse…');try{
    const prompt=modelPrompt(q,state,feed,alert,telemetry,historyMessages)+'\nRubrique Studio actuellement ouverte : '+studioContext()+'. Tu peux conseiller Paul dans cette rubrique, mais tes actions réelles sont limitées à la régie privée TIVI5 Live. Ne prétends pas éditer ou publier les autres rubriques.';const response=await (mistral?brain.prompt(prompt):session.prompt(prompt));
    if(!valid())return;const action=/\b(?:lance|lancer|mets|mettre|bascule|basculer|passe|passer|affiche|afficher|masque|masquer|change|changer|modifie|modifier|ajoute|ajouter|supprime|retire|prepare|programme|termine|arrete|active|desactive|remets|reviens|reprends|ferme|coupe|acceler[eé]|ralenti[sr]?)\b/i.test(q.normalize('NFD').replace(/[\u0300-\u036f]/g,''))&&!/^(?:comment|pourquoi|quel|qu est|si |et si |ne |n’)/i.test(q)&&!/\b(?:ne|n)\s*(?:lance|mets|bascule|passe|affiche|masque|change|diffuse|programme|active|desactive)\b/i.test(q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' '));
    phase('Je vérifie la réponse et les commandes…');const safe=safeConversation(response,prompt);if(!safe){say('Mon modèle vient de produire une réponse incohérente. Je préfère ne pas te raconter n’importe quoi. On peut consulter le conducteur ou les sources.');return}const parsed=parseConversation(safe,state,feed,alert,telemetry,Date.now(),action&&intent!=='conversation');await writeReply(parsed.reply);if(!valid())return;if(mistral&&brain.remember){await brain.remember(q,parsed.reply);if(!valid())return;}if(parsed.commands.length)propose(parsed.commands);return;
   }catch(e){if(valid())say((mistral?'Mistral : '+clean(e.message,200):'Le modèle local a décroché')+'. Le conducteur et les informations disponibles restent accessibles.');if(localModelKind==='portable'){session?.destroy?.();session=null;localModelKind='';portable.disabled=false;ai.disabled=false;badge.textContent='Régie automatisée';portable.textContent='Réinstaller / relancer l’IA locale'}}
   finally{busy=false;send.disabled=false;phase('')}return
  }
  say('Mistral Cloud n’est pas encore accessible. Vérifie la configuration Cloud ; le conducteur reste disponible, sans ordinateur.');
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
 const unsub=subscribeState(s=>{state=s;render()});const stopShared=shared?.subscribe(value=>{if(!valid())return;shareStatus='shared';sharedStatus.textContent='Conducteur partagé · tes appareils connectés';if(value){state=value;render()}},()=>{if(!valid())return;shareStatus=shareStatus==='shared'?'checking':'local';sharedStatus.textContent=shareStatus==='local'?'Conducteur local · synchronisation Firebase à autoriser':'Connexion partagée interrompue · commandes suspendues';});const stopAlert=subscribeAlert?.(d=>{alert=d?.active?{title:clean(d.title,140),detail:clean(d.summary,650),body:String(d.body||'').slice(0,12000),source:clean(d.source,120),sourceUrl:d.sourceUrl,updatedAt:d.updatedAt,publishedAt:d.publishedAt}:null;render()},()=>{});const interval=setInterval(()=>{if(!valid()){active=false;clearInterval(interval);clearInterval(refreshTimer);unsub();stopShared?.();stopAlert?.();stopMemory?.();brain?.close();session?.destroy?.();return}render()},1000);const refreshTimer=setInterval(refresh,60000);
 render();refresh();
 return {focus(){showTab('assistant');input.focus({preventScroll:true})},getStage:()=>stage};
}


