// A genuine downloadable local model independent of Chrome's built-in model.
export function workerModel(onProgress=()=>{}){
 if(typeof Worker==='undefined'||typeof WebAssembly==='undefined')throw Error('Ce navigateur ne permet pas le moteur local WebAssembly.');
 const worker=new Worker(new URL('./control-model-worker.mjs?v=160',import.meta.url),{type:'module'});let seq=0,dead=false;
 const waiting=new Map();
 function stop(message='Modèle arrêté.'){if(dead)return;dead=true;worker.terminate();for(const p of waiting.values()){clearTimeout(p.timer);p.reject(Error(message))}waiting.clear()}
 worker.onmessage=e=>{const m=e.data||{},p=waiting.get(m.id);if(!p)return;if(m.kind==='progress'){onProgress(m);return}waiting.delete(m.id);clearTimeout(p.timer);if(m.kind==='error')p.reject(Error(m.message));else p.resolve(m.text||'')};
 worker.onerror=()=>stop('Le moteur local ne peut pas démarrer sur cet appareil.');
 function request(type,prompt,timeout){if(dead)return Promise.reject(Error('Modèle arrêté.'));const id=++seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>stop('Le calcul local a dépassé le délai ; réessaie sur un appareil plus rapide.'),timeout);waiting.set(id,{resolve,reject,timer});worker.postMessage({id,type,prompt})})}
 return {init:()=>request('init','',15*60*1000),prompt:p=>request('prompt',p,180000),destroy:()=>stop()};
}
