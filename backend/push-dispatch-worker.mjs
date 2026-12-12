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
export default {async fetch(req,env){
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
 if(req.headers.get('Origin')!==origin)return reply(403,{error:'origin'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST'||new URL(req.url).pathname!=='/dispatch')return reply(404,{error:'route'});
 try{await verify((req.headers.get('Authorization')||'').replace(/^Bearer /,''));}catch{return reply(401,{error:'admin_required'});}
 if(!env.GITHUB_DISPATCH_TOKEN)return reply(503,{error:'not_configured'});
 try{
 const r=await fetch('https://api.github.com/repos/tivi5/tivi5.github.io/actions/workflows/studio-push-test.yml/dispatches',{method:'POST',headers:{Authorization:'Bearer '+env.GITHUB_DISPATCH_TOKEN,Accept:'application/vnd.github+json','User-Agent':'TIVI5-Studio','Content-Type':'application/json'},body:JSON.stringify({ref:'main'})});
 if(!r.ok)return reply(502,{error:'dispatch_rejected',status:r.status});
 return reply(202,{status:'accepted'});
 }catch{return reply(502,{error:'dispatch_unavailable'});}
}};
