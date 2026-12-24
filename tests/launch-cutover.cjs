const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const boot=html.match(/<head><script>([\s\S]*?)<\/script>/)[1];
const midnight=Date.parse('2026-12-24T23:00:00Z'),launch=Date.parse('2026-12-25T05:00:00Z');
function session(t){let now=t,reloads=0,timers=[],listeners={};const window={addEventListener:(k,fn)=>listeners[k]=fn},document={hidden:false,addEventListener:(k,fn)=>listeners[k]=fn};
 vm.runInNewContext(boot,{window,document,Date:{now:()=>now,parse:Date.parse},location:{reload:()=>reloads++},setTimeout:(fn,delay)=>timers.push({fn,delay})});
 return {api:window.TIVI5_OFFICIAL,timers,listeners,set:n=>now=n,get reloads(){return reloads}};
}
let s=session(midnight-1000);assert.equal(s.api.dateAllowed('2026-12-24',midnight-1),true);assert.equal(s.api.dateAllowed('2026-12-24',midnight),false);s.set(midnight+100);s.timers[0].fn();assert.equal(s.reloads,1);s.listeners.pageshow();assert.equal(s.reloads,1);
s=session(launch-1000);assert.equal(s.reloads,0);s.set(launch-1);s.api.cross();assert.equal(s.reloads,0);s.set(launch+100);s.timers[0].fn();assert.equal(s.reloads,1);s.listeners.visibilitychange();assert.equal(s.reloads,1);
s=session(launch-5000);s.set(launch+20000);s.listeners.visibilitychange();assert.equal(s.reloads,1);
s=session(launch+1);assert.equal(s.timers.length,0);s.api.cross();assert.equal(s.reloads,0);
assert.equal(s.api.dateAllowed('2026-12-25',launch),true);
assert.match(fs.readFileSync('reader-auth.js','utf8'),/TIVI5_FIRST_DAY\?\.badge\(!!u\?\.emailVerified&&ready&&cleanReads\(confirmed\["2026-12-25"\]\)\.length===5\)/);
console.log('PASS: midnight, automatic 6h reload once, background resume, old edition exclusion, confirmed founder history.');
