const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),lab=require('../widget-lab.js');
const editions={editions:[{date:'2026-12-25',stories:[]},{date:'2026-12-24',stories:[{key:{type:'text',value:'24 décembre',context:'Date'}},{title:'Chiffre',key:{type:'text',value:'42 %',context:'Une proportion'}}]},{date:'2026-12-23',stories:[]}]};
assert.equal(lab.published(editions,new Date('2026-12-24T04:59:59Z'))[0].date,'2026-12-23');
assert.equal(lab.published(editions,new Date('2026-12-24T05:00:00Z'))[0].date,'2026-12-24');
assert.equal(lab.figure(editions.editions[1]).title,'Chiffre');assert.equal(lab.figure(editions.editions[0]),null);
let stats={days:[{count:5},{count:3},{count:0}],founder:true};let state={verified:true,ready:true,best:31,streak:10};
assert.deepEqual(lab.weekly(stats),{cards:8,editions:1,days:stats.days});assert.equal(lab.weekly(null),null);
assert.deepEqual(lab.badges(state,stats).map(x=>x.id),['founder','7','30']);assert.deepEqual(lab.badges({...state,verified:false},stats),[]);
assert.equal(lab.nextBadge(state,stats).n,100);assert.equal(lab.nextBadge({...state,best:365},stats),null);
assert.equal(lab.localStories([{date:'2026-12-23',stories:[{title:'National'},{title:'Local',locality:'Brest'}]}]).length,1);
assert.deepEqual(lab.agenda([],{firstRoundDate:'2027-04-11'},new Date('2026-12-23T12:00Z')).map(x=>x.date),['2026-12-25','2027-04-11']);
assert.deepEqual(lab.agenda([],null,new Date('2026-12-26T12:00Z')),[]);
const src=fs.readFileSync(require.resolve('../daily-hub.js'),'utf8'),take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const ctx={lab,names:{...lab.names,weather:'Météo',history:'Historique',calendar:'Calendrier'},owner:'user',previewRequested:true,window:{TIVI5_LAUNCH:{account:{owner:true,verified:true}}},clone:v=>JSON.parse(JSON.stringify(v)),valid:v=>Array.isArray(v),stored:[],sync:[],put:(k,v)=>ctx.stored.push([k,v]),layout:[[{type:'weekly',size:2}],[]]};ctx.window.TIVI5_HUB_SYNC={save:v=>ctx.sync.push(v)};
vm.createContext(ctx);vm.runInContext(take('const preview=','function load(){')+take('function save(){','window.TIVI5_HUB_PREFS=')+';save()',ctx);
assert.equal(ctx.stored[0][0],'tivi5-hub-layout-v1:user:v136-preview');assert.equal(ctx.sync.length,0);
vm.runInContext("previewRequested=false;layout=[[{type:'weather',size:2}],[]];save()",ctx);assert.equal(ctx.sync.length,1);assert.equal(ctx.stored[1][0],'tivi5-hub-layout-v1:user');
vm.runInContext("previewRequested=true;window.TIVI5_LAUNCH.account.owner=false;save()",ctx);assert.equal(ctx.sync.length,2);
vm.runInContext("layout=[[{type:'weekly',size:2}],[]];save()",ctx);assert.equal(ctx.sync.length,3);
assert.equal(vm.runInContext("publicValid([[{type:'weekly',size:2}],[]])",ctx),true);
assert.equal(vm.runInContext("publicValid([[{type:'favorites',size:2}],[]])",ctx),true);
assert.equal(vm.runInContext("publicValid([[{type:'collection',size:2}],[]])",ctx),false);
assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(migrate([[{type:'calendar',size:2},{type:'weather',size:2}],[{type:'history',size:4}]]))",ctx)),[[{type:'weekly',size:2},{type:'weather',size:2}],[]]);
console.log('20 contrôles catalogue, publication, badges, statistiques, isolation et migration OK');

// Regression: the catalogue adds buttons after the handler is installed.
{
 const start=src.indexOf("gallery.addEventListener('click',e=>{");
 const end=src.indexOf("\neditor.querySelectorAll",start);
 assert.ok(start>=0&&end>start);
 let listener, saved=0, drawn=0;
 const gallery={addEventListener:(type,fn)=>{assert.equal(type,'click');listener=fn},contains:()=>true};
 const context={gallery,preview:()=>true,privateLabType:t=>!['weekly','favorites'].includes(t),lab,addRow:0,floors:[{hidden:false},{hidden:false}],used:()=>0,layout:[[],[]],selected:null,galleryOpen:true,save:()=>saved++,draw:()=>drawn++,editorStatus:()=>{}};
 vm.runInNewContext(src.slice(start,end),context);
 const button={hidden:false,dataset:{addWidget:'agenda'}};
 listener({target:{closest:()=>button}});
 assert.equal(context.layout[0][0].type,'agenda');assert.equal(saved,1);assert.equal(drawn,1);
 button.hidden=true;listener({target:{closest:()=>button}});assert.equal(saved,1);
 console.log('Catalogue dynamique : clic et ajout vérifiés');
}
