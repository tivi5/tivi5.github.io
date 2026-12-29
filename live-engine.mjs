import {showAt,showSlot} from './live/programmes.mjs?v=178';
// TIVI5 Live — deterministic, testable programme director. No model/API required.
export const ZONE='Europe/Paris', STATE_KEY='tivi5-live-control-v1', MAX_AGE=45*60e3;
export const NEWS_MAX_AGE=12*3600e3;
export const OFFICIAL_CHANNELS=Object.freeze({'UC5O114-PQNYkurlTg6hekZw':'Nations unies','UCnflyRN1KOXDp6VM-_EZJgw':'Assemblée nationale','UCK5wDULXMDasfob_yHPI2rQ':'Sénat','un-webtv':'Nations unies · UN Web TV'});
const df=new Intl.DateTimeFormat('fr-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
const tf=new Intl.DateTimeFormat('fr-FR',{timeZone:ZONE,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export const parisDate=(t=Date.now())=>df.format(new Date(t));
export const parisClock=(t=Date.now())=>tf.format(new Date(t));
export const clean=(v,n=240)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
export const https=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
export function videoId(v){try{const u=new URL(v);if(u.protocol!=='https:'||u.port||u.username||u.password)return '';const h=u.hostname.toLowerCase(),p=u.pathname.split('/').filter(Boolean);let id=h==='youtu.be'?p[0]:['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(h)?p[0]==='watch'?u.searchParams.get('v'):['live','embed'].includes(p[0])?p[1]:'':'';return /^[\w-]{11}$/.test(id||'')?id:''}catch{return ''}}
export const watchUrl=id=>'https://www.youtube.com/watch?v='+id;
export function defaultState(){return {version:1,rev:0,mode:'auto',special:null,ticker:'',riverCustom:[],graphics:{band:true,river:true,clock:true,promo:true,speaker:true,interval:10,headline:'',theme:'auto'},speaker:null,events:[],history:[],suppress:[],alertBridge:false,autoLive:true,autoSources:[],preferredOfficial:'',liveImage:null,beforeSpecial:null,undo:null,jingleAt:0}}
function editorialShape(x){return x&&['break','keep'].includes(x.action)?{action:x.action,reason:clean(x.reason,180),at:Number(x.at)||0,evidence:(Array.isArray(x.evidence)?x.evidence:[]).slice(0,3).map(v=>({source:clean(v.source,80),title:clean(v.title,160),url:https(v.url)})).filter(v=>v.source&&v.title&&v.url)}:null}
export function eventShape(e){
 const title=clean(e?.title,140),source=clean(e?.source,80),start=Number(e?.start),end=Number(e?.end),origin=e?.origin==='scanner'?'scanner':'manual';
 const base={title,source,start,end,status:['planned','confirmed','ended'].includes(e?.status)?e.status:'planned',checked:Number(e?.checked)||0,origin};
 if(!title||!source||!Number.isFinite(start)||!Number.isFinite(end)||start<=0||end<=start||end-start>24*3600e3)return null;
 const editorial=editorialShape(e.editorial),priority=Math.max(0,Math.min(100,Number(e.priority)||0));
 if(e.provider==='un-webtv'){
  const url=https(e.url),entry=String(e.entryId||'');
  if(origin!=='scanner'||e.channelId!=='un-webtv'||source!==OFFICIAL_CHANNELS['un-webtv']||!/^1_[a-z0-9]{8}$/.test(entry)||!/^https:\/\/webtv\.un\.org\/(en|fr)\/asset\/k[a-z0-9]{2}\/k[a-z0-9]{9}$/.test(url)||e.id!=='un-'+entry)return null;
  return {...base,id:e.id,provider:'un-webtv',entryId:entry,video:e.id,url,channelId:'un-webtv',probe:e.probe===true&&base.status==='planned',priority,editorial};
 }
 const vid=videoId(e.url);if(!vid)return null;
 return {...base,id:clean(e.id,80)||'manual-'+vid,video:vid,url:watchUrl(vid),provider:'youtube',...(origin==='scanner'&&Object.hasOwn(OFFICIAL_CHANNELS,e.channelId)&&e.channelId!=='un-webtv'&&OFFICIAL_CHANNELS[e.channelId]===source?{channelId:e.channelId,priority,editorial}:{})};
}
export function specialItems(v){return (Array.isArray(v)?v:[]).slice(0,8).map(x=>({title:clean(x?.title,180),detail:clean(x?.detail,380),source:clean(x?.source,100),url:https(x?.url),at:Number(x?.at)||0})).filter(x=>x.title&&x.source)}
function graphicRestore(v){if(!v||typeof v!=='object')return null;const t=normalizeState({version:1,graphics:v.graphics,ticker:v.ticker,riverCustom:v.riverCustom,speaker:v.speaker},true);return {graphics:t.graphics,ticker:t.ticker,riverCustom:t.riverCustom,speaker:t.speaker}}
export function normalizeState(v,shallow=false){
 const d=defaultState();if(!v||v.version!==1)return d;
 d.rev=Number.isSafeInteger(v.rev)&&v.rev>=0?v.rev:0;d.mode=['auto','special','journal','off'].includes(v.mode)?v.mode:'auto';
 if(v.special&&clean(v.special.title,140))d.special={title:clean(v.special.title,140),detail:clean(v.special.detail,650),source:clean(v.special.source,100),items:specialItems(v.special.items),at:Number(v.special.at)||0};
 if(d.mode==='special'&&!d.special)d.mode='auto';
 d.ticker=clean(v.ticker,180);d.riverCustom=(Array.isArray(v.riverCustom)?v.riverCustom:[]).slice(0,20).map(x=>clean(x,180)).filter(Boolean);const g=v.graphics||{};for(const k of ['band','river','clock','promo','speaker'])d.graphics[k]=g[k]!==false;d.graphics.interval=Math.min(60,Math.max(3,Number(g.interval)||10));d.graphics.headline=clean(g.headline,180);d.graphics.theme=['auto','classic','special'].includes(g.theme)?g.theme:'auto';d.speaker=v.speaker?.name?{name:clean(v.speaker.name,80),role:clean(v.speaker.role,100)}:null;d.events=(Array.isArray(v.events)?v.events:[]).slice(0,40).map(eventShape).filter(e=>e&&e.provider!=='un-webtv').map(e=>({...e,origin:'manual'}));
 d.history=(Array.isArray(v.history)?v.history:[]).slice(0,30).map(x=>({text:clean(x?.text,170),at:Number(x?.at)||0}));d.suppress=(Array.isArray(v.suppress)?v.suppress:[]).filter(x=>typeof x==='string').slice(0,80);
 d.alertBridge=v.alertBridge===true;d.autoLive=v.autoLive!==false;d.autoSources=[...new Set((Array.isArray(v.autoSources)?v.autoSources:[]).filter(id=>Object.hasOwn(OFFICIAL_CHANNELS,id)))];d.preferredOfficial=clean(v.preferredOfficial,80);const image=eventShape(v.liveImage);d.liveImage=image&&v.liveImage.approved===true?{...image,approved:true}:null;d.beforeSpecial=graphicRestore(v.beforeSpecial);d.jingleAt=Number.isFinite(v.jingleAt)?v.jingleAt:0;if(!shallow&&v.undo?.state?.version===1&&Number.isSafeInteger(v.undo.rev)&&v.undo.rev===d.rev){d.undo={rev:v.undo.rev,state:normalizeState(v.undo.state,true)};}return d;
}
export function applyCommand(state,cmd,now=Date.now()){
 const s=normalizeState(state),kind=cmd?.kind;let label='';
 switch(kind){
 case 'auto':s.preferredOfficial='';s.mode='auto';s.special=null;s.liveImage=null;s.beforeSpecial=null;label='Retour en automatique';break
 case 'resume':{s.preferredOfficial='';const before=s.beforeSpecial;s.mode='auto';s.special=null;s.liveImage=null;s.beforeSpecial=null;if(before)Object.assign(s,before);else{s.graphics.theme='auto';s.graphics.headline='';}label='Reprise de la programmation habituelle';break}
 case 'image':{const e=eventShape(cmd.event);if(!e||cmd.approved!==true||e.status!=='confirmed'||e.start>now||e.end<=now||e.checked>now+60000||now-e.checked>MAX_AGE)throw Error('Signal non confirmé ou autorisation manquante.');s.liveImage={...e,approved:true};label='Images en direct : '+e.title;break}
 case 'jingle':s.jingleAt=now;label='Jingle de transition demandé';break
 case 'imageOff':s.liveImage=null;label='Images en direct retirées';break;
 case 'journal':s.mode='journal';label='Journal forcé';break;
 case 'off':s.mode='off';s.liveImage=null;label='Antenne fermée';break;
 case 'special':{if(s.mode!=='special')s.beforeSpecial=graphicRestore(s);const title=clean(cmd.title,140);if(!title)throw Error('Titre requis.');s.mode='special';s.special={title,detail:clean(cmd.detail,650),source:clean(cmd.source,100),items:specialItems(cmd.items),at:now};label='Spéciale : '+title;break}
 case 'speaker':s.speaker=clean(cmd.name,80)?{name:clean(cmd.name,80),role:clean(cmd.role,100)}:null;label=s.speaker?'Intervenant : '+s.speaker.name:'Intervenant retiré';break;
 case 'graphic':{const k=cmd.target;if(!['band','river','clock','promo','speaker'].includes(k)||typeof cmd.visible!=='boolean')throw Error('Élément d’habillage invalide.');s.graphics[k]=cmd.visible;label=(cmd.visible?'Afficher ':'Masquer ')+k;break}
 case 'headline':s.graphics.headline=clean(cmd.text,180);label=s.graphics.headline?'Titre du bandeau : '+s.graphics.headline:'Titre automatique';break;
 case 'theme':if(!['auto','classic','special'].includes(cmd.theme))throw Error('Habillage inconnu.');s.graphics.theme=cmd.theme;label='Habillage '+cmd.theme;break;
 case 'riverInterval':if(!Number.isFinite(cmd.seconds)||cmd.seconds<3||cmd.seconds>60)throw Error('Choisir entre 3 et 60 secondes.');s.graphics.interval=cmd.seconds;label='Rotation rivière : '+cmd.seconds+' s';break;
 case 'riverAdd':{const text=clean(cmd.text,180);if(!text)throw Error('Texte requis.');s.riverCustom=[...s.riverCustom.filter(x=>x!==text),text].slice(-20);label='Information ajoutée : '+text;break}
 case 'riverClear':s.riverCustom=[];s.ticker='';label='Informations manuelles retirées';break;
 case 'ticker':s.ticker=clean(cmd.text,180);label=s.ticker?'Bandeau : '+s.ticker:'Bandeau effacé';break;
 case 'schedule':{const e=eventShape({...cmd.event,origin:'manual',status:'planned'});if(!e)throw Error('Direct invalide : titre, source, lien YouTube et horaires requis.');if(e.end<=now)throw Error('Ce créneau est terminé.');if(s.events.length>=40&&!s.events.some(x=>x.id===e.id))throw Error('40 directs maximum.');s.events=s.events.filter(x=>x.id!==e.id);s.events.push(e);s.suppress=s.suppress.filter(id=>id!==e.id);label='Direct programmé : '+e.title;break}
 case 'confirmLive':{let e=s.events.find(x=>x.id===cmd.id);if(!e&&cmd.event){e=eventShape({...cmd.event,origin:'manual'});if(e&&e.id===cmd.id&&s.events.length<40)s.events.push(e);else e=null;}if(!e||now<e.start-10*60e3||now>=e.end)throw Error('Le créneau n’est pas actif.');e.status='confirmed';e.checked=now;e.start=Math.min(e.start,now);s.mode='auto';s.suppress=s.suppress.filter(id=>id!==e.id);label='Direct confirmé : '+e.title;break}
 case 'endLive':{const id=clean(cmd.id,80);if(!id)throw Error('Direct inconnu.');const e=s.events.find(x=>x.id===id);if(e)e.status='ended';s.suppress=[id,...s.suppress.filter(x=>x!==id)].slice(0,80);label='Fin du direct';break}
 case 'remove':s.events=s.events.filter(x=>x.id!==cmd.id);label='Direct retiré';break;
 case 'bridge':s.alertBridge=cmd.enabled===true;label=s.alertBridge?'Passerelle alerte activée':'Passerelle alerte désactivée';break;
 case 'officialSource':{if(!Object.hasOwn(OFFICIAL_CHANNELS,cmd.channelId)||typeof cmd.enabled!=='boolean')throw Error('Source inconnue.');s.autoSources=cmd.enabled?[...new Set([...s.autoSources,cmd.channelId])]:s.autoSources.filter(x=>x!==cmd.channelId);label=(cmd.enabled?'Flux préautorisé : ':'Autorisation retirée : ')+OFFICIAL_CHANNELS[cmd.channelId];break}
 case 'officialTake':{const id=clean(cmd.id,80);if(!/^(?:yt-[A-Za-z0-9_-]{11}|un-1_[a-z0-9]{8})$/.test(id))throw Error('Signal officiel invalide.');const before=s.beforeSpecial;if(before)Object.assign(s,before);s.special=null;s.beforeSpecial=null;s.mode='auto';s.preferredOfficial=id;label='Direct officiel sélectionné';break}
 case 'autoLive':s.autoLive=cmd.enabled===true;label=s.autoLive?'Directs officiels automatiques autorisés':'Directs officiels automatiques suspendus';break;
 default:throw Error('Commande inconnue.');
 }
 s.rev++;s.undo=null;s.history=[{text:label,at:now},...s.history].slice(0,30);return s;
}
export function cleanFeed(v){
 const items=Array.isArray(v?.headlines)?v.headlines:[], events=Array.isArray(v?.events)?v.events:[];
 return {scannedAt:Number(v?.scannedAt)||0,headlines:items.slice(0,64).map(x=>({title:clean(x.title,160),source:clean(x.source,80),url:https(x.url),published:Number(x.published)||0})).filter(x=>x.title&&x.source&&x.url&&x.published),events:events.slice(0,40).map(eventShape).filter(e=>e&&e.origin==='scanner'),agenda:(Array.isArray(v?.agenda)?v.agenda:[]).slice(0,24).map(x=>({title:clean(x.title,180),source:clean(x.source,100),url:https(x.url),status:['announced_live','upcoming'].includes(x.status)?x.status:'upcoming',checked:Number(x.checked)||0,editorial:editorialShape(x.editorial),videoStatus:['verified_live','not_live','player_check'].includes(x.videoStatus)?x.videoStatus:''})).filter(x=>x.title&&x.url),status:clean(v?.status,180),sources:Array.isArray(v?.sources)?v.sources.slice(0,24).map(x=>({name:clean(x.name,80),status:clean(x.status,80)})):[]};
}
export function eventsFor(state,feed,now=Date.now()){
 const s=normalizeState(state),f=cleanFeed(feed),m=new Map();
 if(s.autoLive)for(const e of f.events)if(e.end>now&&e.start<now+48*3600e3)m.set(e.provider==='un-webtv'?e.entryId:e.video,{...e,autoAllowed:!!e.channelId&&s.autoSources.includes(e.channelId)});
 for(const e of s.events)if(e.end>now&&e.status!=='ended')m.set(e.video,e);
 return [...m.values()].filter(e=>e.end>now&&!s.suppress.includes(e.id)).sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
}
export function chooseProgramme(now,state,feed,alert=null,retained=null){
 const s=normalizeState(state),clock=parisClock(now),[h,m,sec]=clock.split(':').map(Number),at=m%30*60+sec,seq=h*2+Math.floor(m/30);
 const show=showAt(h,new Intl.DateTimeFormat('en-US',{timeZone:ZONE,weekday:'short'}).format(new Date(now)));
 const events=eventsFor(s,feed,now),due=events.filter(e=>e.start<=now&&e.end>now);
 const confirmed=e=>e.status==='confirmed'&&(e.origin==='manual'||(e.autoAllowed===true&&e.checked<=now+60e3&&now-e.checked<(e.provider==='un-webtv'?15*60e3:MAX_AGE)));
 const fresh=e=>e.checked<=now+60e3&&now-e.checked<(e.provider==='un-webtv'?15*60e3:MAX_AGE);
 const editorial=e=>e.editorial?.action==='break'&&e.editorial.at===e.checked;
 const eligible=e=>confirmed(e)&&(e.origin==='manual'||(fresh(e)&&(editorial(e)||show==='essential'))||s.preferredOfficial===e.id);
 const probe=e=>e.origin==='scanner'&&e.provider==='un-webtv'&&e.probe&&e.autoAllowed===true&&fresh(e)&&editorial(e);
 // Explicit editorial override outranks an existing direct. Automatic headlines and alerts never interrupt it.
 if(s.mode==='off'||(h<6&&s.mode==='auto'&&!due.some(e=>eligible(e)||probe(e))))return {id:'night',name:'Hors antenne',next:'Ouverture à 6 h',elapsed:0,duration:1,events};
 if(s.mode==='special'&&s.special)return {id:'special',name:'Édition spéciale',next:'Retour en automatique sur décision Studio',elapsed:0,duration:1,manual:s.special,events};
 if(s.mode==='auto'){
  const retainedId=typeof retained==='object'?retained?.id:retained;const same=retainedId&&due.find(e=>e.id===retainedId&&(confirmed(e)||probe(e)));
  const held=typeof retained==='object'&&retained?.id&&!s.suppress.includes(retained.id)&&now<retained.end+2*3600e3&&(retained.origin==='scanner'?false:s.events.some(e=>e.id===retained.id&&e.status!=='ended'))?retained:null;
  const live=due.find(e=>e.id===s.preferredOfficial&&confirmed(e))??same??held??due.filter(e=>eligible(e)||probe(e)).sort((a,b)=>Number(b.origin==='manual')-Number(a.origin==='manual')||Number(confirmed(b))-Number(confirmed(a))||(b.priority||0)-(a.priority||0)||a.start-b.start)[0];
  if(live)return {id:probe(live)?'waiting':'direct',name:live.title,next:'Retour à la programmation après le direct',event:live,elapsed:0,duration:1,events,break:live.origin==='scanner'&&editorial(live)};
  if(s.alertBridge&&alert?.title)return {id:'special',name:'Alerte info',next:'Reprise du journal à la clôture',manual:alert,elapsed:0,duration:1,events};
 }
 const waiting=s.mode==='auto'?due.find(e=>e.status!=='ended'&&(e.origin==='manual'||e.autoAllowed===true&&editorial(e)&&fresh(e))):null;
 if(waiting)return {id:'waiting',name:'En attente du direct',event:waiting,next:waiting.title,elapsed:at,duration:1800,seq,events};
 if(s.mode==='journal')return {id:'journal',name:'Le journal',next:'Retour automatique sur décision Studio',elapsed:at%300,duration:300,seq,events};
 const upcoming=events.find(e=>e.start>now&&e.start-now<=30*60e3&&(e.origin==='manual'||e.autoAllowed===true&&editorial(e)&&fresh(e)));
 const slot=showSlot(show,h,m,sec,s.graphics.promo);
 if(slot)return {...slot,events,next:upcoming?parisClock(upcoming.start).slice(0,5)+' · '+upcoming.title:slot.next};
 const evening=false;
 let p;
 if(evening&&h===21&&m===0&&sec<30)p=['carrefour-intro','Le carrefour',0,30,'Les titres de la soirée'];
 else if(h===6&&m===0&&sec<6)p=['opening','Ouverture de l’antenne',0,6,'Les titres'];
 else if(at<60)p=['titles','Les titres',h===6&&m===0?6:0,60,'Le journal'];
 else if(at<400)p=['journal','Le journal',60,400,'À suivre'];
 else if(at<420&&s.graphics.promo)p=['promo','À suivre',400,420,'La veille de l’actualité'];
 else if(at<420)p=['journal','Le journal',60,420,'La veille'];
 else if(at<780)p=['headlines','La veille de l’actualité',420,780,'Le dossier'];
 else if(at<1180)p=['dossier','Le dossier',780,1180,'À suivre'];
 else if(at<1200&&s.graphics.promo)p=['promo','À suivre',1180,1200,'L’agenda des directs'];
 else if(at<1200)p=['dossier','Le dossier',780,1200,'L’agenda'];
 else if(at<1710||!s.graphics.promo)p=['agenda','L’agenda des directs',1200,s.graphics.promo?1710:1800,s.graphics.promo?'À suivre':'Les titres'];
 else p=['promo','À suivre',1710,1800,'Les titres'];
 return {id:p[0],name:evening&&p[0]!=='carrefour-intro'?'Le carrefour · '+p[1].toLowerCase():p[1],show:evening?'carrefour':'',elapsed:Math.max(0,at-p[2]),duration:p[3]-p[2],next:upcoming?parisClock(upcoming.start).slice(0,5)+' · '+upcoming.title:p[4],seq,events};
}
const folded=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').trim();
export function parseCommand(raw){
 const q=clean(raw,900),n=folded(q);if(!q)return null;
 // Only safe, explicit natural-language commands. No arbitrary code, URLs, or inferred editorial facts.
 if(/^(etat|statut|status|programme|planning|agenda|que se passe|qu est ce|quel est|quoi)(\b|\s|$)/.test(n))return {kind:'status'};
 if(/^(?:reviens?|retour(?:ne)?|repasse|bascule|remets?)\s+(?:(?:en|a l|au|mode|sur)\s+)*(?:auto(?:matique)?|programmation automatique)[.!]?$/.test(n)||n==='auto')return {kind:'auto'};
 if(/^(?:lance|mets?|force|bascule(?: en| sur)?|ouvre)\s+(?:le\s+|un\s+)?journal[.!]?$/.test(n)||n==='journal')return {kind:'journal'};
 if(/^(?:ferme|coupe|arrete)\s+(?:l\s+)?antenne[.!]?$/.test(n))return {kind:'off'};
 if(/^(?:efface|supprime|retire)\s+(?:le\s+)?bandeau[.!]?$/.test(n))return {kind:'ticker',text:''};
 const match=q.match(/^(?:(?:bascule|passe|lance|ouvre|mets?)\s+(?:en\s+|une?\s+|l[’']\s*)?)?(?:(?:édition|edition)\s+)?sp[ée]ciale\s*(?:[:—–]|\bsur\b)\s*(.+)$/i);
 if(match){const [title,...detail]=match[1].split('|');return {kind:'special',title:clean(title,140),detail:clean(detail.join('|'),650)}}
 const ticker=q.match(/^(?:(?:affiche|mets?|change)\s+(?:le\s+|un\s+)?)?bandeau\s*[:—–]\s*(.+)$/i);
 if(ticker)return {kind:'ticker',text:clean(ticker[1],180)};
 return null;
}
export function readState(){try{return normalizeState(JSON.parse(localStorage.getItem(STATE_KEY)))}catch{return defaultState()}}
export function writeState(cmd){const s=applyCommand(readState(),cmd);localStorage.setItem(STATE_KEY,JSON.stringify(s));window.dispatchEvent(new Event('tivi5-live-control'));return s}
export function subscribeState(fn){const storage=e=>{if(e.key===STATE_KEY||e.key===null)fn(readState())};const local=()=>fn(readState());window.addEventListener('storage',storage);window.addEventListener('tivi5-live-control',local);return ()=>{window.removeEventListener('storage',storage);window.removeEventListener('tivi5-live-control',local)}}
export async function loadFeed(){
 // Actions pushes may not trigger a Pages rebuild. Read the public data file directly,
 // with the deployed snapshot as fallback. No user ID or personalized parameter is sent.
 for(const url of ['https://raw.githubusercontent.com/tivi5/tivi5.github.io/main/live-data.json?t='+Math.floor(Date.now()/60000),'/live-data.json']){
  try{const r=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});if(r.ok){const d=await r.json();if(d.schema===1)return cleanFeed(d)}}catch{}
 }throw Error('Veille indisponible');
}

// Antenna decisions shared by the reader, Control and the private home widget.
export function imageEvent(state,now=Date.now()){const e=state?.liveImage;return e?.approved===true&&e.status==='confirmed'&&e.start<=now&&e.end>now&&e.checked<=now+60000&&now-e.checked<MAX_AGE?e:null}
export function parallelEvent(p,now){
 if(p.id!=='direct')return null;
 return p.events.find(e=>e.provider!=='un-webtv'&&e.id!==p.event.id&&e.video!==p.event.video&&e.start<=now&&e.end>now&&e.status==='confirmed'&&(e.origin==='manual'||(e.autoAllowed===true&&e.checked<=now+60000&&now-e.checked<MAX_AGE)))||null;
}
export function programmeRows(now,state,feed,alert=null,limit=6){
 const rows=[];let cursor=now;
 for(let i=0;i<80&&rows.length<limit;i++){
  const p=chooseProgramme(cursor,state,feed,alert),last=rows.at(-1),key=p.id+':'+(p.show||'')+':'+(p.segment??'')+':'+(p.event?.id||'');
  if(last?.key!==key)rows.push({key,at:cursor,name:p.name,next:p.next,id:p.id,source:p.event?.source||'',status:p.id==='direct'?'Signal confirmé':p.id==='waiting'?'En attente':rows.length===0?'Maintenant':'Prévu'});
  if(p.id==='night'||p.id==='special'||state.mode==='journal')break;
  cursor=p.event?Math.max(cursor+1000,p.event.end):cursor+Math.max(1000,(p.duration-p.elapsed)*1000);
  const event=p.events.find(e=>e.start>rows.at(-1).at&&e.start<cursor&&e.start>now);if(event)cursor=event.start;
 }
 return rows;
}
export function freshHeadlines(feed,now=Date.now()){
 const ordered=cleanFeed(feed).headlines.filter(x=>x.published<=now+120000&&x.published>=now-NEWS_MAX_AGE).sort((a,b)=>b.published-a.published);
 const seen=new Set(),counts=new Map(),out=[];for(const x of ordered){const k=folded(x.title).replace(/[^a-z0-9 ]/g,'');const n=counts.get(x.source)||0;if(seen.has(k)||n>=5)continue;seen.add(k);counts.set(x.source,n+1);out.push(x)}return out;
}
export function riverItems(now,state,feed,stories=[],alert=null){
 const out=[],seen=new Set();const push=(title,source,urgent=false)=>{title=clean(title,180);source=clean(source,80);if(!title||seen.has(title))return;seen.add(title);out.push({title,source,urgent})};
 if(state.mode==='special'&&state.special?.items?.length){if(state.ticker)push(state.ticker,'TIVI5 · Studio');for(const x of state.riverCustom||[])push(x,'TIVI5 · Studio');for(const x of state.special.items)push(x.title,x.source,true);return out.slice(0,12)}
 if(alert?.title)push(alert.title,alert.source||'TIVI5',true);
 if(state.ticker)push(state.ticker,'TIVI5 · Studio');
 for(const x of state.riverCustom||[])push(x,'TIVI5 · Studio');
 for(const h of freshHeadlines(feed,now))push(h.title,h.source+' · '+parisClock(h.published).slice(0,5));
 if(!freshHeadlines(feed,now).length)for(const s of stories)push(s.title,'Les 5 essentiels · '+(s.sources?.[0]?.[0]||'TIVI5'));
 return out.slice(0,12);
}
export function canProbe(p){return p.id==='direct'||p.id==='waiting'&&(p.event?.origin==='manual'||p.event?.provider==='un-webtv'&&p.event?.probe===true&&p.event?.autoAllowed===true)}
export function availableDirects(state,feed,now=Date.now()){return eventsFor(state,feed,now).filter(e=>e.start<=now+600000&&e.end>now&&e.status!=='ended')}
export function liveCommand(raw,state,feed,now=Date.now(),context=null){
 const n=folded(raw);if(/^(?:ne |n |pas |si |et si |comment |pourquoi |est ce |peux tu m expliquer)/.test(n))return null;
 const ready=/\b(?:source|signal|flux|direct|live)\b.*\b(?:pret|prete|disponible|demarre|demarre[e]?|commence|actif|active|en ligne|est lance)\b/.test(n)||/\b(?:lancer?|diffuser?|basculer?|passer?|mets|mettre|envoie|envoyer)\b.*\b(?:direct|live|antenne)\b/.test(n)&&!/\b(?:journal|speciale|habillage|bandeau)\b/.test(n);
 if(!ready&&context?.kind!=='live')return null;
 const candidates=availableDirects(state,feed,now),named=candidates.filter(e=>n.includes(folded(e.title))||folded(e.title).split(/\s+/).filter(w=>w.length>3).some(w=>n.includes(w)));
 const found=named.length===1?named[0]:candidates.length===1&&context?.kind!=='live'?candidates[0]:null;
 if(found)return {commands:[{kind:'confirmLive',id:found.id,event:found.origin==='scanner'?found:undefined}],reply:'Je prépare la bascule vers « '+found.title+' ». Le lecteur prendra le relais dès qu’il joue réellement.'};
 return {reply:candidates.length?'Quel direct veux-tu lancer ? '+candidates.map(e=>e.title).join(' · ')+' . Donne-moi son titre.':'Je ne vois aucun direct dans le créneau actuel (ou les dix prochaines minutes). Vérifie les heures de Paris dans Conducteur.',choices:candidates,clarify:'live'};
}
export function graphicCommand(raw){
 const q=clean(raw,900),n=folded(q);if(!q||/^(?:ne |n |si |et si |comment |pourquoi |est ce )/.test(n))return null;
 const interval=n.match(/(?:toutes? les? |chaque |rotation[^0-9]*|intervalle[^0-9]*)(\d{1,2})\s*(?:s|sec|secondes?)\b/);if(interval&&/\b(?:riviere|ticker|scroll|infos?|rotation)\b/.test(n))return {commands:[{kind:'riverInterval',seconds:Number(interval[1])}]};
 const key=/\b(?:riviere|ticker|scroll|defilant)\b/.test(n)?'river':/\b(?:bandeau|titre)\b/.test(n)?'band':/\b(?:heure|horloge|logo)\b/.test(n)?'clock':/\b(?:coming next|a suivre|promo)\b/.test(n)?'promo':/\b(?:intervenant|nom)\b/.test(n)?'speaker':null;
 const hide=/\b(?:masquer?|cacher?|enlever?|retirer?|supprimer?|desactiver?|couper?|effacer?)\b/.test(n),show=/\b(?:afficher?|remets|remettre|reafficher?|activer?|montrer?|restaurer?)\b/.test(n);
 const quoted=q.match(/[«“"]([^»”"]+)[»”"]/)?.[1]||q.match(/[:—–]\s*(.+)$/)?.[1]||q.match(/(?:bandeau|titre)\s+(?:en|par|avec)\s+(.+)$/i)?.[1];
 if(/\bhabillage\b/.test(n)&&/\b(?:rose|framboise|special)\b/.test(n))return {commands:[{kind:'theme',theme:'special'}]};
 if(/\bhabillage\b/.test(n)&&/\b(?:bleu|normal|classique)\b/.test(n))return {commands:[{kind:'theme',theme:'classic'}]};
 if(/\bhabillage\b/.test(n)&&/\bautomatique\b/.test(n))return {commands:[{kind:'theme',theme:'auto'}]};
 if(key==='river'&&quoted&&/\b(?:ajouter?|mets|mettre|inscris|inscrire|afficher?)\b/.test(n))return {commands:[{kind:'riverAdd',text:quoted}]};
 if(key==='band'&&quoted)return {commands:[{kind:'headline',text:quoted},{kind:'graphic',target:'band',visible:true}]};
 if(key==='band'&&/\b(?:automatique|programme)\b/.test(n))return {commands:[{kind:'headline',text:''}]};
 if(key==='river'&&hide&&/\b(?:infos|informations|textes)\b/.test(n))return {commands:[{kind:'riverClear'}]};
 if(key&&hide&&!show)return {commands:[{kind:'graphic',target:key,visible:false}]};
 if(key&&show&&!hide)return {commands:[{kind:'graphic',target:key,visible:true}]};
 return null;
}
export function allowProgrammeJingle(previous,block,p,continuous){
 return !!previous&&previous!==block&&continuous&&!['night','opening','direct','waiting','titles','promo','carrefour-intro'].includes(p.id)&&(p.id==='special'||p.elapsed<=3);
}
export function interpretOrder(raw,state,feed,now=Date.now(),context=null){
 const q=clean(raw,900),n=folded(q);if(!q)return null;
 if(context?.kind==='special'&&/^(?:texte|detail|precisions?)\s*[:—–]/.test(n))return {commands:[{...context,detail:clean(q.replace(/^[^:—–]+[:—–]\s*/,''),650)}]};
 if(/^(?:(?:ajoute|affiche|mets?)\s+(?:le\s+)?)?(?:nom|intervenant)\s*[:—–]/.test(n)){const [name,...role]=q.replace(/^[^:—–]+[:—–]\s*/,'').split('|');return {commands:[{kind:'speaker',name:clean(name,80),role:clean(role.join('|'),100)}]}}
 if(/^(?:retire|efface|supprime)\s+(?:le\s+)?(?:nom|intervenant)/.test(n))return {commands:[{kind:'speaker',name:'',role:''}]};
 const bits=q.split(/\s*;\s*|\s+et puis\s+|\s+puis\s+/i),commands=[];
 for(const bit of bits){let c=parseCommand(bit);const f=folded(bit);if(!c&&/^(?:retour|revenir|reprends?|reprendre|remets?)\s+(?:a |en |le |la |l )*(?:normal(?:e)?|automatique|programme normal|programmation normale)/.test(f))c={kind:'auto'};
 if(!c&&/^(?:fais|fait|mets|lance|passe|bascule).*\bjournal\b/.test(f))c={kind:'journal'};
 if(!c&&/^(?:active|desactive|coupe|autorise|suspends)\s+(?:les\s+)?directs/.test(f))c={kind:'autoLive',enabled:/^(active|autorise)/.test(f)};
 if(!c&&/^(?:active|desactive|coupe)\s+(?:la\s+)?(?:passerelle|relais)/.test(f))c={kind:'bridge',enabled:f.startsWith('active')};
 if(!c)return null;commands.push(c);}
 if(commands.some(c=>c.kind==='status'))return commands.length===1?{status:true}:null;
 return {commands};
}
export function writeStateBatch(commands){let s=readState();for(const c of commands)s=applyCommand(s,c);localStorage.setItem(STATE_KEY,JSON.stringify(s));window.dispatchEvent(new Event('tivi5-live-control'));return s}

