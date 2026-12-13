// Public release metadata only. Never put confidential editorial data here.
export const FEATURES=Object.freeze({
 presidential:{label:'Onglet présidentielle',defaultMode:'private'},
 polls:{label:'Sondages',defaultMode:'public'},
 candidates:{label:'Candidats',defaultMode:'public'},
 checks:{label:'Vérifications',defaultMode:'public'},
 campaign:{label:'Actualités de campagne',defaultMode:'public'}
});
export const MODES=['off','private','public','scheduled'];
export function normalize(id,data){
 const fallback={mode:FEATURES[id]?.defaultMode||'off',launchAt:0};
 if(!data)return fallback;
 if(!MODES.includes(data.mode)||!Number.isSafeInteger(data.launchAt)||data.launchAt<0|| (data.mode==='scheduled'&&data.launchAt===0))return {mode:'off',launchAt:0};
 return {mode:data.mode,launchAt:data.launchAt};
}
export function visible(flag,admin=false,now=Date.now()){
 return flag.mode==='public'||flag.mode==='private'&&admin||flag.mode==='scheduled'&&(admin||now>=flag.launchAt);
}
export function parisInput(epoch){
 if(!epoch)return '';
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(epoch)).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}
export function parisEpoch(value){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Indiquez une date et une heure.');
 const utc=Date.parse(value+'Z'),matches=[1,2].map(h=>utc-h*3600000).filter(t=>Number.isFinite(t)&&parisInput(t)===value);
 if(matches.length!==1)throw Error('Heure parisienne inexistante ou ambiguë. Choisissez une autre heure.');
 return matches[0];
}
