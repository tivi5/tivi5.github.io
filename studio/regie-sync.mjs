import {normalizeState,applyCommand,STATE_KEY} from '../live-engine.mjs?v=173';
const receiptList=v=>Array.isArray(v)?v.filter(x=>x&&typeof x.id==='string'&&/^[a-zA-Z0-9-]{8,80}$/.test(x.id)&&Number.isSafeInteger(x.rev)).slice(-16).map(x=>({id:x.id,rev:x.rev})):[];
export function decodeRegie(data){if(!data||typeof data.state!=='string'||data.state.length>90000)return null;try{const v=JSON.parse(data.state);if(v.version!==1||!Number.isSafeInteger(v.rev))return null;return {...normalizeState(v),receipts:receiptList(v.receipts)}}catch{return null}}
export function installRegieState(state){localStorage.setItem(STATE_KEY,JSON.stringify(normalizeState(state)));window.dispatchEvent(new Event('tivi5-live-control'))}
export function nextRegie(old,base,commands,now=Date.now(),operationId=''){
 const current=old?decodeRegie(old):{...normalizeState(base),receipts:receiptList(base?.receipts)};
 if(!current)throw Error('Conducteur partagé illisible.');
 if(operationId&&!/^[a-zA-Z0-9-]{8,80}$/.test(operationId))throw Error('Identifiant invalide.');
 if(operationId&&current.receipts.some(r=>r.id===operationId))return {next:current,state:JSON.stringify(current),duplicate:true};
 if(old&&current.rev!==base.rev)throw Error('Le conducteur a changé sur un autre appareil. Relis le nouvel état avant de confirmer.');
 if(!Array.isArray(commands)||!commands.length||commands.length>12)throw Error('Plan invalide.');
 let next=current;if(commands.length===1&&commands[0].kind==='undo'){if(!current.undo||current.undo.rev!==current.rev)throw Error('Aucune action récente à annuler.');next=normalizeState(current.undo.state,true);next.rev=current.rev+1;next.history=[{text:'Dernière action annulée',at:now},...current.history].slice(0,30);next.undo=null;}else{if(commands.some(c=>c.kind==='undo'))throw Error('Annulation à effectuer seule.');for(const c of commands)next=applyCommand(next,c,now);next.undo={rev:next.rev,state:normalizeState(current,true)};}
 // Canonicalize exactly what is written, including truncation/whitespace, before returning.
 next={...normalizeState(next),receipts:receiptList([...current.receipts,...(operationId?[{id:operationId,rev:next.rev}]:[])])};
 const state=JSON.stringify(next);if(state.length>90000)throw Error('Conducteur trop volumineux.');
 return {next,state};
}
export function verifyRegieReceipt(data,operationId,expected){
 const state=decodeRegie(data);if(!state)return {status:'unverified',state:null};
 const receipt=state.receipts.find(r=>r.id===operationId);
 if(receipt&&receipt.rev<=state.rev)return {status:state.rev===receipt.rev?'verified':'superseded',state,rev:receipt.rev};
 // Only for a known committed transaction, no guessing from matching revision alone.
 return {status:'unverified',state};
}
