import assert from 'node:assert/strict';
import {createDirector,readOnlyRequest,consentText,preserveScope} from '../studio/milo-director.mjs';
import {defaultState,applyCommand,chooseProgramme,imageEvent} from '../live-engine.mjs';
import {nextRegie,verifyRegieReceipt} from '../studio/regie-sync.mjs';
import {runAgent,normalizeReview,agentMessages,AGENT_TOOLS} from '../backend/milo-cloud-worker.mjs';
const now=Date.now(),id='F0_tOiQD7t0',url='https://www.youtube.com/watch?v='+id;
let state=applyCommand(defaultState(),{kind:'headline',text:'Cuba : bandeau du test'},now),stored=null,draft=null,steps=[],writes=0,searches=0,show=[],sources=[];
const phase=()=>{},result=(name,args)=>({calls:[{name,args}],answer:''}),done=(answer='C’est fait.')=>({calls:[],answer});
const write=async plan=>{writes++;const op='operation-'+writes;const p=nextRegie(stored,state,plan,now,op);stored={state:p.state};const r=verifyRegieReceipt(stored,op,p.next);assert.equal(r.status,'verified');state=r.state;draft=null;return {status:r.status,revision:r.rev,message:'Reçu Firebase simulé '+r.rev}};
const brain={history:()=>[],async agent(q,c,o){const step=steps.shift();assert.ok(step,'Unexpected model call');return typeof step==='function'?step(q,c,o):step},async news(){searches++;return {items:[{title:'Cuba : point diplomatique fictif',detail:'Donnée de test',source:'RFI',url:'https://example.test/1',published:now-60000,kind:'rss'}],sources:[{name:'RFI',ok:true}]}},async videoSearch(topic){assert.equal(topic,'Cuba');searches++;return {status:'not_configured',items:[]}},async video(vid){assert.equal(vid,id);return {id,url,title:'Signal test',source:'AP',liveVerified:false}}};
const d=createDirector({brain,getState:()=>({state,feed:null,alert:null,editions:[],section:'Studio'}),refresh:async()=>{},phase,showSources:(x,e)=>{sources=x;assert.ok(e)},showVideos:x=>show=x,propose:async p=>{draft=p;return true},executePlan:write,pending:()=>draft,confirm:()=>write(draft),cancel:()=>{draft=null}});
const before=chooseProgramme(now,state,null).id;
// Exact case reported by Paul: remove the banner, search, no switch, no generic confirmation.
steps=[{calls:[{name:'execute_regie',args:{actions:[{kind:'headline',text:''}]}},{name:'search_video',args:{topic:'Cuba'}}],answer:''},done('Bandeau retiré. Pas de signal confirmé.')];
await d.ask('Finalement, retire ce bandeau, conserve mon émission actuelle et affiche des images en direct de Cuba dans la rivière d’images. Cherche toi-même un signal vidéo utilisable, sans passer en édition spéciale.');
assert.equal(writes,1);assert.equal(searches,1);assert.equal(state.graphics.headline,'');assert.equal(chooseProgramme(now,state,null).id,before);assert.equal(draft,null);
// Explicit no-write instruction is respected, even if the model emits the wrong tool.
steps=[result('search_news',{terms:['Cuba']}),result('execute_regie',{actions:[{kind:'headline',text:'Cuba : point diplomatique'}]}),done('Brouillon préparé.')];
await d.ask('Où en est-on concernant Cuba ? Fais une recherche et prépare un bandeau, mais ne modifie rien à la régie pour l’instant.');
assert.equal(writes,1);assert.ok(sources.length);assert.equal(draft[0].text,'Cuba : point diplomatique');
steps=[];await d.ask('Vas-y, affiche-le.');assert.equal(writes,2);assert.equal(state.graphics.headline,'Cuba : point diplomatique');assert.equal(draft,null);
// Multiple edits, no approval, one receipt. A repeated tool call cannot apply it twice.
const actions=[{kind:'graphic',target:'clock',visible:false},{kind:'riverInterval',seconds:5}];
steps=[result('execute_regie',{actions}),result('execute_regie',{actions}),done()];
await d.ask('Masque l’horloge et règle la rotation sur cinq secondes.');assert.equal(writes,3);assert.equal(state.graphics.clock,false);assert.equal(state.graphics.interval,5);
// Sourced special is executed directly and resume restores the prior graphics.
steps=[result('search_news',{terms:['Cuba']}),result('prepare_special',{indices:[1],mode:'execute'}),done()];
await d.ask('Cherche les actualités de Cuba et passe en spéciale.');assert.equal(state.mode,'special');assert.equal(writes,4);
steps=[result('execute_regie',{actions:[{kind:'resume'}]}),done()];await d.ask('Reprends la programmation habituelle.');assert.equal(state.mode,'auto');assert.equal(state.graphics.interval,5);
// New video requires actual human attestation, never invented by the model.
steps=[result('inspect_video',{url}),result('select_video',{id,mode:'execute'}),done('Il faut les droits de ce signal.')];await d.ask(url);assert.equal(show[0].id,id);assert.equal(state.liveImage,null);assert.equal(writes,5);
const event={id:'manual-'+id,title:'Signal test',source:'AP',url,start:now-1000,end:now+3600000,checked:now,status:'confirmed',origin:'manual',approved:true};
d.authorizeVideo(event); // models cannot call this: only the rights checkbox callback.
steps=[result('select_video',{id,mode:'execute'}),done()];await d.ask('Affiche le signal que je viens d’autoriser.');assert.equal(writes,6);assert.equal(imageEvent(state,now).video,id);assert.equal(state.mode,'auto');
steps=[result('execute_regie',{actions:[{kind:'undo'}]}),done()];await d.ask('Annule la dernière action.');assert.equal(state.liveImage,null);assert.equal(writes,7);
assert.deepEqual(preserveScope('Conserve mon émission actuelle sans passer en édition spéciale.',[{kind:'special'},{kind:'headline',text:''},{kind:'journal'}]).allowed,[{kind:'headline',text:''}]);
assert.equal(readOnlyRequest('Prépare mais ne modifie rien à la régie'),true);assert.equal(readOnlyRequest('sans passer en édition spéciale'),false);assert.equal(consentText('Vas-y, affiche-le.'),true);assert.equal(consentText('Je confirme, affiche le bandeau maintenant.'),true);assert.equal(consentText('Non, pas maintenant'),false);
// Real Worker orchestration with fake provider: prose promise is recovered through a structured model second pass.
let n=0;const payload={q:'Retire ce bandeau',context:{mode:'auto'},observations:[],memory:[]};
const out=await runAgent({run:async(_,params)=>{n++;if(n===1){assert.ok(params.tools.some(t=>t.function.name==='execute_regie'));return {response:'Je te propose de retirer le bandeau si tu es d’accord.'}}return {response:'{"calls":[{"name":"execute_regie","args":{"actions":[{"kind":"headline","text":""}]}}],"answer":""}'}}},payload);
assert.equal(n,2);assert.equal(out.version,173);assert.equal(out.calls[0].name,'execute_regie');
assert.throws(()=>normalizeReview({response:'{"calls":[{"name":"publish_public","args":{}}]}' }));
assert.ok(agentMessages(payload)[0].content.includes('une demande explicite de Paul vaut autorisation'));
assert.ok(!AGENT_TOOLS.some(t=>t.function.name==='publish_public'));
console.log('PASS V172: ordre direct, deux actions sans confirmation, brouillon protégé, accord contextuel, déduplication, spéciale et reprise, autorisation vidéo, annulation et récupération de promesse Mistral (simulations).');
