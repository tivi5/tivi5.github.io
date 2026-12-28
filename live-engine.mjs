// TIVI5 Live — deterministic, testable programme director. No model/API required.
export const ZONE='Europe/Paris', STATE_KEY='tivi5-live-control-v1', MAX_AGE=45*60e3;
const df=new Intl.DateTimeFormat('fr-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
const tf=new Intl.DateTimeFormat('fr-FR',{timeZone:ZONE,hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export const parisDate=(t=Date.now())=>df.format(new Date(t));
export const parisClock=(t=Date.now())=>tf.format(new Date(t));
export const clean=(v,n=240)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):'';
export const https=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
export function videoId(v){try{const u=new URL(v);if(u.protocol!=='https:'||u.port||u.username||u.password)return '';const h=u.hostname.toLowerCase(),p=u.pathname.split('/').filter(Boolean);let id=h==='youtu.be'?p[0]:['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(h)?p[0]==='watch'?u.searchParams.get('v'):['live','embed'].includes(p[0])?p[1]:'':'';return /^[\w-]{11}$/.test(id||'')?id:''}catch{return ''}}
export const watchUrl=id=>'https://www.youtube.com/watch?v='+id;
export function defaultState(){return {version:1,rev:0,mode:'auto',special:null,ticker:'',events:[],history:[],suppress:[],alertBridge:false,autoLive:true}}
export function eventShape(e){
 const vid=videoId(e?.url),title=clean(e?.title,140),source=clean(e?.source,80),start=Number(e?.start),end=Number(e?.end);
 if(!vid||!title||!source||!Number.isFinite(start)||!Number.isFinite(end)||start<=0||end<=start||end-start>24*3600e3)return null;
 return {id:clean(e.id,80)||'manual-'+vid,video:vid,url:watchUrl(vid),title,source,start,end,status:['planned','confirmed','ended'].includes(e.status)?e.status:'planned',checked:Number(e.checked)||0,origin:e.origin==='scanner'?'scanner':'manual'};
}
export function normalizeState(v){
 const d=defaultState();if(!v||v.version!==1)return d;
 d.rev=Number.isSafeInteger(v.rev)&&v.rev>=0?v.rev:0;d.mode=['auto','special','journal','off'].includes(v.mode)?v.mode:'auto';
 if(v.special&&clean(v.special.title,140))d.special={title:clean(v.special.title,140),detail:clean(v.special.detail,650),at:Number(v.special.at)||0};
 if(d.mode==='special'&&!d.special)d.mode='auto';
 d.ticker=clean(v.ticker,180);d.events=(Array.isArray(v.events)?v.events:[]).slice(0,40).map(eventShape).filter(Boolean).map(e=>({...e,origin:'manual'}));
 d.history=(Array.isArray(v.history)?v.history:[]).slice(0,30).map(x=>({text:clean(x?.text,170),at:Number(x?.at)||0}));d.suppress=(Array.isArray(v.suppress)?v.suppress:[]).filter(x=>typeof x==='string').slice(0,80);
 d.alertBridge=v.alertBridge===true;d.autoLive=v.autoLive!==false;return d;
}
export function applyCommand(state,cmd,now=Date.now()){
 const s=normalizeState(state),kind=cmd?.kind;let label='';
 switch(kind){
 case 'auto':s.mode='auto';s.special=null;label='Retour en automatique';break;
 case 'journal':s.mode='journal';label='Journal forcé';break;
 case 'off':s.mode='off';label='Antenne fermée';break;
 case 'special':{const title=clean(cmd.title,140);if(!title)throw Error('Titre requis.');s.mode='special';s.special={title,detail:clean(cmd.detail,650),at:now};label='Spéciale : '+title;break}
 case 'ticker':s.ticker=clean(cmd.text,180);label=s.ticker?'Bandeau : '+s.ticker:'Bandeau effacé';break;
 case 'schedule':{const e=eventShape({...cmd.event,origin:'manual',status:'planned'});if(!e)throw Error('Direct invalide : titre, source, lien YouTube et horaires requis.');if(e.end<=now)throw Error('Ce créneau est terminé.');if(s.events.length>=40&&!s.events.some(x=>x.id===e.id))throw Error('40 directs maximum.');s.events=s.events.filter(x=>x.id!==e.id);s.events.push(e);s.suppress=s.suppress.filter(id=>id!==e.id);label='Direct programmé : '+e.title;break}
 case 'confirmLive':{const e=s.events.find(x=>x.id===cmd.id);if(!e||now<e.start-10*60e3||now>=e.end)throw Error('Le créneau n’est pas actif.');e.status='confirmed';e.checked=now;s.mode='auto';s.suppress=s.suppress.filter(id=>id!==e.id);label='Direct confirmé : '+e.title;break}
 case 'endLive':{const id=clean(cmd.id,80);if(!id)throw Error('Direct inconnu.');const e=s.events.find(x=>x.id===id);if(e)e.status='ended';s.suppress=[id,...s.suppress.filter(x=>x!==id)].slice(0,80);label='Fin du direct';break}
 case 'remove':s.events=s.events.filter(x=>x.id!==cmd.id);label='Direct retiré';break;
 case 'bridge':s.alertBridge=cmd.enabled===true;label=s.alertBridge?'Passerelle alerte activée':'Passerelle alerte désactivée';break;
 case 'autoLive':s.autoLive=cmd.enabled===true;label=s.autoLive?'Directs officiels automatiques autorisés':'Directs officiels automatiques suspendus';break;
 default:throw Error('Commande inconnue.');
 }
 s.rev++;s.history=[{text:label,at:now},...s.history].slice(0,30);return s;
}
export function cleanFeed(v){
 const items=Array.isArray(v?.headlines)?v.headlines:[], events=Array.isArray(v?.events)?v.events:[];
 return {headlines:items.slice(0,24).map(x=>({title:clean(x.title,160),source:clean(x.source,80),url:https(x.url),published:Number(x.published)||0})).filter(x=>x.title&&x.source&&x.url&&x.published),events:events.slice(0,40).map(eventShape).filter(e=>e&&e.origin==='scanner'),status:clean(v?.status,100),sources:Array.isArray(v?.sources)?v.sources.slice(0,8).map(x=>({name:clean(x.name,80),status:clean(x.status,80)})):[]};
}
export function eventsFor(state,feed,now=Date.now()){
 const s=normalizeState(state),f=cleanFeed(feed),m=new Map();
 if(s.autoLive)for(const e of f.events)if(e.end>now&&e.start<now+48*3600e3)m.set(e.video,e);
 for(const e of s.events)if(e.end>now&&e.status!=='ended')m.set(e.video,e);
 return [...m.values()].filter(e=>e.end>now&&!s.suppress.includes(e.id)).sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
}
export function chooseProgramme(now,state,feed,alert=null,retained=null){
 const s=normalizeState(state),clock=parisClock(now),[h,m,sec]=clock.split(':').map(Number),at=m%30*60+sec,seq=h*2+Math.floor(m/30);
 const events=eventsFor(s,feed,now),due=events.filter(e=>e.start<=now&&e.end>now);
 const confirmed=e=>e.status==='confirmed'&&(e.origin==='manual'||(e.checked<=now+60e3&&now-e.checked<MAX_AGE));
 // Explicit editorial override outranks an existing direct. Automatic headlines and alerts never interrupt it.
 if(s.mode==='off'||(h<6&&s.mode==='auto'))return {id:'night',name:'Hors antenne',next:'Ouverture à 6 h',elapsed:0,duration:1,events};
 if(s.mode==='special'&&s.special)return {id:'special',name:'Édition spéciale',next:'Retour en automatique sur décision Studio',elapsed:0,duration:1,manual:s.special,events};
 if(s.mode==='auto'){
  const same=retained&&due.find(e=>e.id===retained);
  const live=same?.status==='confirmed'?same:due.find(confirmed);
  if(live)return {id:'direct',name:live.title,next:'Retour au journal après le direct',event:live,elapsed:0,duration:1,events};
  if(s.alertBridge&&alert?.title)return {id:'special',name:'Alerte info',next:'Reprise du journal à la clôture',manual:alert,elapsed:0,duration:1,events};
 }
 const waiting=s.mode==='auto'?due.find(e=>e.status!=='ended'):null;
 if(waiting)return {id:'waiting',name:'En attente du direct',event:waiting,next:waiting.title,elapsed:at,duration:1800,seq,events};
 if(s.mode==='journal')return {id:'journal',name:'Le journal',next:'Retour automatique sur décision Studio',elapsed:at%300,duration:300,seq,events};
 const upcoming=events.find(e=>e.start>now&&e.start-now<=30*60e3);
 let p;
 if(h===6&&m===0&&sec<6)p=['opening','Ouverture de l’antenne',0,6,'Les titres'];
 else if(at<60)p=['titles','Les titres',h===6&&m===0?6:0,60,'Le journal'];
 else if(at<420)p=['journal','Le journal',60,420,'La veille'];
 else if(at<780)p=['headlines','La veille de l’actualité',420,780,'Le dossier'];
 else if(at<1200)p=['dossier','Le dossier',780,1200,'L’agenda'];
 else if(at<1620)p=['agenda','L’agenda des directs',1200,1620,'À suivre'];
 else p=['promo','À suivre',1620,1800,'Les titres'];
 return {id:p[0],name:p[1],elapsed:Math.max(0,at-p[2]),duration:p[3]-p[2],next:upcoming?parisClock(upcoming.start).slice(0,5)+' · '+upcoming.title:p[4],seq,events};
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
 for(const url of ['https://raw.githubusercontent.com/tivi5/tivi5.github.io/main/live-data.json','/live-data.json']){
  try{const r=await fetch(url,{cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});if(r.ok){const d=await r.json();if(d.schema===1)return cleanFeed(d)}}catch{}
 }throw Error('Veille indisponible');
}
