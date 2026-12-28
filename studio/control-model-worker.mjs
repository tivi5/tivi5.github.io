// Download only on explicit request. Inference is local; messages are never sent to a model API.
let generator=null,busy=false;
self.onmessage=async e=>{
 const {id,type,prompt}=e.data||{};
 const emit=(kind,extra={})=>self.postMessage({id,kind,...extra});
 if(busy){emit('error',{message:'Une opération est déjà en cours.'});return}
 busy=true;
 try{
  if(type==='init'){
   if(!generator){
    const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
    env.allowLocalModels=false;env.useBrowserCache=true;
    // The q8 ONNX weights run on CPU/WASM, including browsers without WebGPU.
    // Avoid threaded WASM, which would require cross-origin isolation on GitHub Pages.
    if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
    generator=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{device:'wasm',dtype:'q8',progress_callback:p=>emit('progress',{file:p.file||'',progress:p.progress||0,status:p.status||''})});
   }
   emit('ready');
  }else if(type==='prompt'&&generator){
   const out=await generator([{role:'system',content:'Tu es Control, assistant de réalisation francophone. Tu tutoies Paul et tu n’inventes pas d’informations. Réponds brièvement.'},{role:'user',content:String(prompt||'').slice(0,10000)}],{max_new_tokens:180,do_sample:false,return_full_text:false});
   const generated=out?.[0]?.generated_text;
   const reply=typeof generated==='string'?generated:Array.isArray(generated)?generated.at(-1)?.content:'';
   if(!reply)throw Error('Le modèle ne renvoie pas de texte.');
   emit('reply',{text:String(reply)});
  }else throw Error('Modèle non chargé.');
 }catch(err){emit('error',{message:String(err?.message||err).slice(0,200)})}
 finally{busy=false}
};
