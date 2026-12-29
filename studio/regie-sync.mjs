import {normalizeState,applyCommand,STATE_KEY} from '../live-engine.mjs?v=165';
export function decodeRegie(data){if(!data||typeof data.state!=='string'||data.state.length>90000)return null;try{const v=JSON.parse(data.state);if(v.version!==1||!Number.isSafeInteger(v.rev))return null;return normalizeState(v)}catch{return null}}
export function installRegieState(state){localStorage.setItem(STATE_KEY,JSON.stringify(normalizeState(state)));window.dispatchEvent(new Event('tivi5-live-control'))}
export function nextRegie(old,base,commands,now=Date.now()){
 const current=old?decodeRegie(old):normalizeState(base);
 if(!current)throw Error('Conducteur partagé illisible.');
 if(old&&current.rev!==base.rev)throw Error('Le conducteur a changé sur un autre appareil. Relis le nouvel état avant de confirmer.');
 let next=current;for(const c of commands)next=applyCommand(next,c,now);
 const state=JSON.stringify(next);if(state.length>90000)throw Error('Conducteur trop volumineux.');
 return {next,state};
}
