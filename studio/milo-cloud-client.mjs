// Cloud model + private, bounded Firestore memory. No model/API credentials in the browser.
export const ENDPOINT='https://tivi5-milo.paulallouis10.workers.dev';
export const MAX_TURNS=12;
export function normalizeTurns(value){return Array.isArray(value)?value.filter(t=>t&&typeof t.id==='string'&&typeof t.q==='string'&&typeof t.a==='string').slice(-MAX_TURNS).map(t=>({id:t.id.slice(0,80),q:t.q.slice(0,900),a:t.a.slice(0,3000)})):[]}
export function mergeTurn(turns,turn){return [...normalizeTurns(turns).filter(t=>t.id!==turn.id),turn].slice(-MAX_TURNS)}
export function createCloudBrain({ref,db,runTransaction,onSnapshot,serverTimestamp,authorized,getToken,fetcher=fetch,endpoint=ENDPOINT}){
 let closed=false,status='checking',memoryStatus='checking',turns=[],lastCheck=0,checking=false,controller=null;
 const valid=()=>!closed&&authorized();
 const listeners=new Set(),notify=()=>{for(const f of listeners)f(turns)};
 const off=onSnapshot(ref,{includeMetadataChanges:true},s=>{if(!valid()||s.metadata.fromCache||s.metadata.hasPendingWrites)return;turns=normalizeTurns(s.exists()?s.data().turns:[]);memoryStatus='online';notify()},()=>{memoryStatus='permission';turns=[];notify()});
 async function request(path,data,ms){
  if(!valid())throw Error('Session fermée.');
  const token=await getToken();if(!valid())throw Error('Session fermée.');
  const ctl=new AbortController();if(path==='/chat'||path==='/news'||path==='/video'||path==='/agent'||path==='/video-search')controller=ctl;const timer=setTimeout(()=>ctl.abort(),ms);
  try{const r=await fetcher(endpoint+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',cache:'no-store',signal:ctl.signal});if(!valid())throw Error('Session fermée.');return {status:r.status,data:await r.json()}}finally{clearTimeout(timer);if(controller===ctl)controller=null}
 }
 async function check(force=false){
  if(!valid()||checking||(!force&&Date.now()-lastCheck<30000))return;checking=true;lastCheck=Date.now();
  try{const r=await request('/health',{},8000);if(valid())status=r.status===200&&r.data.ready===true&&r.data.agent===true&&r.data.agentVersion===173?(status==='online'?'online':'ready'):r.status===401?'permission':'offline'}catch{if(valid())status='offline'}finally{checking=false}
 }
 async function prompt(value){
  if(!valid())throw Error('Session fermée.');
  try{const r=await request('/chat',{prompt:value,memory:turns.slice(-6).map(({q,a})=>({q,a}))},90000);
   if(r.status===429)throw Error('Quota gratuit atteint ou modèle occupé. Réessaie plus tard.');
   if(r.status===401){status='permission';throw Error('Accès privé refusé.')}
   if(r.status!==200||typeof r.data.answer!=='string'||!r.data.answer.trim())throw Error('Mistral Cloud indisponible.');
   status='online';return r.data.answer;
  }catch(e){if(!valid())throw Error('Session fermée.');if(e.name==='AbortError')throw Error('Délai de réponse dépassé.');throw e}
 }
 async function news(terms){
  const r=await request('/news',{terms},18000);if(r.status!==200||!Array.isArray(r.data.items)||!Array.isArray(r.data.sources))throw Error('Recherche Cloud indisponible.');return r.data;
 }
 async function video(id){const r=await request('/video',{id},12000);if(r.status!==200||r.data.id!==id||typeof r.data.title!=='string'||typeof r.data.source!=='string')throw Error('Métadonnées YouTube indisponibles.');return r.data;}
 async function agent(q,context,observations=[],final=false){const r=await request('/agent',{q,context,observations,final,memory:turns.slice(-8).map(({q,a})=>({q,a}))},90000);if(r.status===429)throw Error('Quota gratuit Mistral épuisé ou modèle momentanément occupé.');if(r.status===404)throw Error('Le Worker Cloudflare doit être mis à jour vers V173.');if(r.status===200&&r.data.version!==173)throw Error('Le Worker Cloudflare est dans une ancienne version : déploie le code V173.');if(r.status!==200||!Array.isArray(r.data.calls)||typeof r.data.answer!=='string')throw Error('Mistral Cloud n’a pas renvoyé de réponse exploitable.');status='online';return r.data;}
 async function videoSearch(topic){const r=await request('/video-search',{topic},18000);if(r.status!==200||!Array.isArray(r.data.items))throw Error('Recherche vidéo indisponible.');return r.data;}
 async function remember(q,a){
  if(!valid()||memoryStatus==='permission')return false;
  const turn={id:crypto.randomUUID(),q:String(q).slice(0,900),a:String(a).slice(0,3000)};
  try{await runTransaction(db,async tx=>{if(!valid())throw Error('Session fermée.');const snap=await tx.get(ref);tx.set(ref,{turns:mergeTurn(snap.exists()?snap.data().turns:[],turn),updatedAt:serverTimestamp()})});if(valid()&&!turns.some(t=>t.id===turn.id)){turns=mergeTurn(turns,turn);notify()}return true}catch{if(valid())memoryStatus='permission';return false}
 }
 async function clear(){
  if(!valid())return false;
  try{await runTransaction(db,async tx=>{if(!valid())throw Error('Session fermée.');tx.set(ref,{turns:[],updatedAt:serverTimestamp()})});return true}catch{if(valid())memoryStatus='permission';return false}
 }
 void check(true);
 return {status(){void check();return status},memoryStatus:()=>memoryStatus,prompt,news,video,agent,videoSearch,remember,clear,history:()=>turns.slice(),subscribe(f){listeners.add(f);f(turns);return ()=>listeners.delete(f)},close(){closed=true;off();controller?.abort();listeners.clear()}};
}



