// Secure on-demand trigger. Deploy as a Cloudflare Worker, never put secrets in this repository.
const origin='https://tivi5.github.io',project='tivi5-e81fa';
const b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const decode=s=>JSON.parse(new TextDecoder().decode(b64(s)));
let cached=null,expires=0;
async function verify(token){
 const parts=token.split('.');if(parts.length!==3||token.length>8192)throw Error('auth');
 const [h,p,s]=parts,header=decode(h),claims=decode(p),now=Math.floor(Date.now()/1000);
 if(header.alg!=='RS256'||typeof header.kid!=='string'||claims.aud!==project||claims.iss!=='https://securetoken.google.com/'+project||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>128||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+30||claims.email_verified!==true||claims.studioAdmin!==true)throw Error('auth');
 if(!cached||Date.now()>expires){const res=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');if(!res.ok)throw Error('auth');cached=(await res.json()).keys;expires=Date.now()+300000;}
 const jwk=cached.find(k=>k.kid===header.kid);if(!jwk){cached=null;throw Error('auth');}
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(s),new TextEncoder().encode(h+'.'+p)))throw Error('auth');
}
export default {
// Optional Cloudflare Cron Trigger: */10 * * * * (UTC). No new secret required.
// This only asks GitHub to process already queued campaigns, never creates a campaign.
async scheduled(event,env,ctx){
 if(!env.GITHUB_DISPATCH_TOKEN)throw Error('not_configured');
 const r=await fetch('https://api.github.com/repos/tivi5/tivi5.github.io/actions/workflows/public-push-send.yml/dispatches',{method:'POST',headers:{Authorization:'Bearer '+env.GITHUB_DISPATCH_TOKEN,Accept:'application/vnd.github+json','User-Agent':'TIVI5-Push-Clock','Content-Type':'application/json'},body:JSON.stringify({ref:'main',inputs:{tick:'true',confirm:'false'}})});
 if(!r.ok)throw Error('dispatch_rejected_'+r.status);
},async fetch(req,env){
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(req.headers.get('Origin')!==origin)return reply(403,{error:'origin'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 const path=new URL(req.url).pathname;
 if(req.method!=='POST'||!['/dispatch','/campaign'].includes(path))return reply(404,{error:'route'});
 try{await verify((req.headers.get('Authorization')||'').replace(/^Bearer /,''));}catch{return reply(401,{error:'admin_required'});}
 if(!env.GITHUB_DISPATCH_TOKEN)return reply(503,{error:'not_configured'});
 let workflow='studio-push-test.yml',payload={ref:'main'};
 if(path==='/campaign'){
  let v;try{const raw=await req.text();if(raw.length>4096)throw Error();v=JSON.parse(raw);}catch{return reply(400,{error:'invalid_json'});}
  if(!v||typeof v.title!=='string'||typeof v.body!=='string'||!v.title.trim()||v.title.length>80||!v.body.trim()||v.body.length>240||!['morning','special'].includes(v.audience)||typeof v.due!=='string'||(v.due&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.due))||typeof v.campaign_id!=='string'||! /^[a-zA-Z0-9-]{1,80}$/.test(v.campaign_id))return reply(400,{error:'invalid_campaign'});
  workflow='public-push-send.yml';payload.inputs={title:v.title.trim(),body:v.body.trim(),audience:v.audience,due:v.due,campaign_id:v.campaign_id,confirm:'true'};
 }
 try{
 const r=await fetch('https://api.github.com/repos/tivi5/tivi5.github.io/actions/workflows/'+workflow+'/dispatches',{method:'POST',headers:{Authorization:'Bearer '+env.GITHUB_DISPATCH_TOKEN,Accept:'application/vnd.github+json','User-Agent':'TIVI5-Studio','Content-Type':'application/json'},body:JSON.stringify(payload)});
 if(!r.ok)return reply(502,{error:'dispatch_rejected',status:r.status});
 return reply(202,{status:'accepted'});
 }catch{return reply(502,{error:'dispatch_unavailable'});}
}};
