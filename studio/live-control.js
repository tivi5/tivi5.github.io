import {localAnswer,validateModelActions,modelPrompt,help} from './control-assistant.mjs?v=159';
import {readState,writeState,subscribeState,chooseProgramme,eventsFor,parseCommand,loadFeed,parisClock,parisDate,videoId,clean,interpretOrder,writeStateBatch,programmeRows,riverItems} from '../live-engine.mjs?v=159';
const el=(tag,cls,text,parent)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;parent?.append(n);return n};
const button=(label,fn,parent,cls='')=>{const b=el('button',cls,label,parent);b.type='button';b.onclick=fn;return b};
const labelTime=t=>parisDate(t)+' · '+parisClock(t).slice(0,5);
const desc=c=>({graphic:(c.visible?'Afficher ':'Masquer ')+({band:'le bandeau',river:'la rivière',clock:'le logo et l’heure',promo:'le coming next',speaker:'le nom de l’intervenant'}[c.target]||c.target),headline:c.text?'Bandeau : '+c.text:'Rétablir le titre automatique',riverAdd:'Ajouter à la rivière : '+c.text,riverClear:'Retirer les infos manuelles',riverInterval:'Rotation : '+c.seconds+' secondes',theme:'Habillage : '+c.theme,auto:'Retour à la programmation automatique',journal:'Forcer le journal à l’antenne',off:'Fermer l’antenne',special:'Basculer en édition spéciale : '+c.title,speaker:c.name?'Intervenant : '+c.name:'Retirer le nom',ticker:c.text?'Afficher : '+c.text:'Effacer le bandeau',schedule:'Programmer : '+c.event?.title,confirmLive:'Confirmer que le signal officiel est réellement actif',endLive:'Terminer ce direct et reprendre le conducteur',remove:'Retirer ce rendez-vous',bridge:c.enabled?'Relayer les alertes info publiées':'Désactiver le relais des alertes',autoLive:c.enabled?'Autoriser les directs officiels détectés':'Suspendre les bascules automatiques'})[c.kind]||'Commande';
function localTime(v){
 // Interpret the schedule in Paris, regardless of the device zone. Reject non-existent DST times.
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))return NaN;
 const target=Date.parse(v+'Z');if(!Number.isFinite(target))return NaN;
 let ms=target;for(let i=0;i<4;i++){const wall=Date.parse(parisDate(ms)+'T'+parisClock(ms).slice(0,5)+'Z');ms+=target-wall}
 return parisDate(ms)+'T'+parisClock(ms).slice(0,5)===v?ms:NaN;
}
const localOptions={expectedInputs:[{type:'text',languages:['fr']}],expectedOutputs:[{type:'text',languages:['fr']}]};
export function mountLiveControl(parent,authorized,subscribeAlert){
 const root=el('div','lc-root',null,parent);let feed=null,state=readState(),pending=null,session=null,active=true,busy=false,alert=null,context=null,historyMessages=[];
 const valid=()=>active&&root.isConnected&&authorized()===true;
 const hero=el('section','lc-hero',null,root),head=el('div','lc-head',null,hero),hcopy=el('div','',null,head);
 el('small','lc-eyebrow','TIVI5 · RÉALISATION',hcopy);el('h2','lc-title','control.',hcopy);el('p','lc-muted','L’antenne, à portée de commande.',hcopy);el('span','lc-pill','● TEST PRIVÉ',head);
 const monitor=el('div','lc-monitor',null,hero),left=el('div','',null,monitor);const monitorLabel=el('small','','CONDUCTEUR PRÉVU',left);const now=el('strong','lc-now','—',left),next=el('p','','—',left),clock=el('time','lc-clock','—',monitor);
 const link=el('a','lc-open','Ouvrir l’antenne ↗',hero);link.href='/live/';link.target='_blank';link.rel='noopener noreferrer';
 const tabs=el('nav','lc-tabs',null,root);tabs.setAttribute('aria-label','Sections Control');let currentTab='assistant';const tabButtons={};
 const panel=el('section','lc-panel',null,root),ph=el('div','lc-panel-title',null,panel);el('h3','','Assistant de réalisation',ph);const badge=el('span','lc-chip','Commandes contextuelles',ph);
 el('p','lc-help','Donne un ordre à la régie. Chaque changement attend ta confirmation. Aucune commande ne publie de notification ou d’article.',panel);
 const chat=el('div','lc-chat',null,panel);chat.setAttribute('role','log');chat.setAttribute('aria-live','polite');
 function say(value,who='assistant'){historyMessages.push({role:who,text:clean(value,1200)});historyMessages=historyMessages.slice(-12);const b=el('div','lc-message '+(who==='user'?'lc-user':''),value,chat);while(chat.childNodes.length>12)chat.firstChild.remove();chat.scrollTop=chat.scrollHeight;return b}
 say('Prêt. '+help);
 const input=el('textarea','lc-input',null,panel);input.rows=2;input.maxLength=900;input.placeholder='Ex. Bascule en spéciale : Le point sur la situation | Texte du journal';
 const row=el('div','lc-actions',null,panel),send=button('Envoyer ↑',()=>ask(),row,'lc-primary');
 const ai=button('Activer le modèle IA local',()=>activateModel(),row,'lc-secondary');
 const aiInfo=el('p','lc-help','Le moteur de commandes fonctionne sur tous les appareils. Active le modèle IA local pour une conversation plus libre quand le navigateur le permet. Sans modèle, les réponses restent limitées.',panel);
 const proposals=el('div','lc-quick',null,panel);
 for(const [txt,cmd] of [['État de l’antenne',{kind:'status'}],['Journal',{kind:'journal'}],['Automatique',{kind:'auto'}],['Fermer',{kind:'off'}]])button(txt,()=>cmd.kind==='status'?status():propose(cmd),proposals,'lc-secondary');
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
 el('p','lc-help','Test isolé sur ce navigateur. Les ordres se synchronisent entre les onglets Studio et Live du même profil navigateur, pas encore entre appareils. Aucune modification Firebase.',root);
 const sections={assistant:[panel],programme:[agenda,editor],settings:[switches,history]};
 function showTab(id){currentTab=id;for(const [key,items] of Object.entries(sections)){for(const item of items)item.hidden=key!==id;tabButtons[key]?.setAttribute('aria-pressed',String(key===id))}}
 for(const [id,label] of [['assistant','Control'],['programme','Conducteur'],['settings','Réglages']])tabButtons[id]=button(label,()=>showTab(id),tabs,'lc-tab');
 showTab('assistant');
 function status(){const p=chooseProgramme(Date.now(),state,feed,alert);say(p.name+' · À suivre : '+p.next+'. '+(p.events.length?p.events.length+' rendez-vous à venir ou actifs.':'Aucun rendez-vous prévu.'))}
 function propose(cmd){if(!valid())return;pending=Array.isArray(cmd)?cmd:[cmd];context={pending:true};showTab('assistant');proposalTitle.textContent=pending.map(desc).join(' · puis · ');proposalText.textContent=pending.map(c=>c.kind==='special'?c.detail||'Aucun texte complémentaire.':c.kind==='schedule'?labelTime(c.event.start)+' · '+c.event.source:'').filter(Boolean).join(' · ')||'Ce changement concerne seulement l’antenne privée de cet appareil.';confirmBox.hidden=false;confirmBox.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
 function execute(){if(!pending||!valid())return;const c=pending;try{state=writeStateBatch(c);say('✓ '+c.map(desc).join(' · ')+(c.some(x=>x.kind==='confirmLive')?' · bascule demandée, en attente du retour réel du lecteur.':''));pending=null;context=null;confirmBox.hidden=true;render()}catch(e){say('Commande refusée : '+e.message)}}
 async function activateModel(onlyReady=false){if(!valid()||busy||session)return;if(!globalThis.LanguageModel){aiInfo.textContent='Ce navigateur ne propose pas l’IA locale. Le moteur de commandes reste disponible.';return}busy=true;ai.disabled=true;try{const a=await LanguageModel.availability(localOptions);if(a==='unavailable')throw Error('Modèle indisponible sur cet appareil.');if(onlyReady&&a!=='available'){ai.disabled=false;return;}aiInfo.textContent='Préparation du modèle local…';session=await LanguageModel.create({...localOptions,monitor(m){m.addEventListener('downloadprogress',e=>{if(valid())aiInfo.textContent='Téléchargement local : '+Math.round(e.loaded*100)+' %'})}});if(!valid()){session.destroy();session=null;return}badge.textContent='IA locale + règles';aiInfo.textContent='Modèle local prêt. Il interprète les ordres ; seule la confirmation déclenche une action.';ai.textContent='IA locale activée'}catch(e){if(valid()){aiInfo.textContent='IA locale indisponible : '+clean(e.message,140)+'. Le moteur de règles reste actif.';ai.disabled=false}}finally{busy=false}}
 function telemetryNow(){try{return JSON.parse(localStorage.getItem('tivi5-live-monitor-v1'))}catch{return null}}
 async function ask(){
  const q=input.value.trim();if(!q||!valid()||busy)return;input.value='';say(q,'user');
  if(/^(?:annule|annuler|non|stop)[.! ]*$/i.test(q)&&pending){pending=null;context=null;confirmBox.hidden=true;say('Commande annulée.');return}
  const telemetry=telemetryNow(),res=localAnswer(q,state,feed,alert,telemetry,context||state.special&&{kind:'special',...state.special});
  if(res?.confirm&&pending){execute();return}
  if(res?.commands){if(res.reply)say(res.reply);propose(res.commands);return}
  if(res?.reply){say(res.reply);if(res.context)context=res.context;else if(res.clarify)context={kind:res.clarify};return}
  if(!session&&globalThis.LanguageModel)await activateModel(true);
  if(session){
   busy=true;send.disabled=true;
   try{const response=await session.prompt(modelPrompt(q,state,feed,alert,telemetry,historyMessages));const json=response.match(/\{[\s\S]*\}/)?.[0];if(!json)throw Error('Réponse non structurée');
    const data=JSON.parse(json),actions=validateModelActions(data.actions,state,feed);if(data.reply)say(clean(data.reply,1000));if(actions.length)propose(actions);else if(!data.reply)say('Peux-tu préciser le résultat attendu ?');return;
   }catch(e){if(valid())say('Je n’ai pas pu interpréter cet ordre avec le modèle local : '+clean(e.message,140)+'. Précise l’élément ou le direct à modifier.');return}
   finally{busy=false;send.disabled=false}
  }
  say('Je peux répondre sur la régie et piloter ses éléments, mais le modèle de langage n’est pas actif sur cet appareil. Dis-moi quel élément tu veux modifier, ou active le modèle local si disponible.');
 }
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();ask()}});
 function render(){
  if(!valid())return;const t=Date.now(),p=chooseProgramme(t,state,feed,alert);clock.textContent=parisClock(t);let telemetry;try{telemetry=JSON.parse(localStorage.getItem('tivi5-live-monitor-v1'))}catch{}const actual=telemetry&&t-telemetry.at<10000&&t>=telemetry.at&&!telemetry.demo;monitorLabel.textContent=actual?'LECTEUR LIVE · OBSERVÉ':'CONDUCTEUR PRÉVU';now.textContent=actual?clean(telemetry.name,140):p.id==='direct'?'Signal confirmé · '+p.name:p.name;next.textContent=actual&&telemetry.reason?telemetry.reason+' · À suivre : '+p.next:'À suivre : '+p.next;auto.checked=state.autoLive;bridge.checked=state.alertBridge;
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
 const unsub=subscribeState(s=>{state=s;render()});const stopAlert=subscribeAlert?.(d=>{alert=d?.active?{title:clean(d.title,140),detail:clean(d.summary,650)}:null;render()},()=>{});const interval=setInterval(()=>{if(!valid()){active=false;clearInterval(interval);clearInterval(refreshTimer);unsub();stopAlert?.();session?.destroy?.();return}render()},1000);const refreshTimer=setInterval(refresh,60000);
 render();refresh();
}
