// Private Firestore mailbox: no API keys, no open network ports, one request at a time.
import {online,newJob,JOB_TTL} from './milo-brain-core.mjs?v=166';
export function createBrainClient({ref,runTransaction,db,onSnapshot,serverTimestamp,authorized}){
 let data=null,allowed=null,closed=false;
 const observers=new Set();
 const off=onSnapshot(ref,{includeMetadataChanges:true},s=>{if(closed||!authorized()||s.metadata.fromCache||s.metadata.hasPendingWrites)return;allowed=true;data=s.exists()?s.data():null;for(const f of observers)f()},()=>{allowed=false;data=null;for(const f of observers)f()});
 const status=()=>allowed===false?'permission':online(data)?'online':'offline';
 async function prompt(value){
  if(closed||!authorized())throw Error('Session fermée.');
  const id=crypto.randomUUID();
  await runTransaction(db,async tx=>{if(closed||!authorized())throw Error('Session fermée.');const snap=await tx.get(ref);const d=newJob(snap.exists()?snap.data():null,id,value);tx.set(ref,{...d,updatedAt:serverTimestamp()})});
  return new Promise((resolve,reject)=>{
   let timer;const clean=()=>{clearTimeout(timer);observers.delete(check)};
   const check=()=>{if(closed||!authorized()||allowed===false){clean();reject(Error('Connexion Mistral interrompue.'));return}if(data?.jobId!==id)return;if(data.phase==='done'){clean();resolve(data.answer)}else if(data.phase==='error'){clean();reject(Error(data.answer||'Mistral indisponible.'))}};
   timer=setTimeout(()=>{clean();reject(Error('Mistral ne répond pas encore. Le Lenovo est-il allumé ?'))},JOB_TTL+5000);observers.add(check);check();
  });
 }
 return {status,prompt,close(){closed=true;off();for(const f of observers)f();observers.clear()}};
}
