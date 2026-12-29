export const MODEL='ministral-3:3b',HEARTBEAT_MS=45000,HOST_TTL=120000,JOB_TTL=180000;
const uuid=/^[a-f0-9-]{36}$/;
const ms=x=>typeof x?.toMillis==='function'?x.toMillis():Number(x)||0;
export function online(d,now=Date.now()){const h=ms(d?.heartbeat);return !!d&&uuid.test(d.host)&&h<=now+120000&&now-h<HOST_TTL}
export function occupied(d,now=Date.now()){return ['queued','running'].includes(d?.phase)&&now-ms(d.requestedAt)<JOB_TTL}
export function newJob(d,id,prompt,now=Date.now()){
 if(!online(d,now))throw Error('Mistral hors ligne. Lance le cerveau Milo sur le Lenovo.');
 if(occupied(d,now))throw Error('Milo traite déjà une demande. Réessaie dans un instant.');
 if(!uuid.test(id)||typeof prompt!=='string'||!prompt||prompt.length>18000)throw Error('Demande trop longue ou invalide.');
 return {...d,jobId:id,phase:'queued',prompt,answer:'',requestedAt:now};
}
export function canClaim(d,host,now=Date.now()){return online(d,now)&&d.host===host&&d.phase==='queued'&&occupied(d,now)}
export function canFinish(d,host,id,now=Date.now()){return d?.host===host&&d.jobId===id&&d.phase==='running'&&occupied(d,now)}
export function initialHost(host,now=Date.now()){return {host,heartbeat:now,jobId:'',phase:'idle',prompt:'',answer:'',requestedAt:0}}
