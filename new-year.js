/* One-day visual celebration. No editorial, account, storage or Firebase writes. */
(function(root){
 'use strict';
 const zone='Europe/Paris',day=new Intl.DateTimeFormat('fr-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
 function isNewYear(date=new Date()){const p=Object.fromEntries(day.formatToParts(date).map(x=>[x.type,x.value]));return p.year==='2027'&&p.month==='01'&&p.day==='01'}
 const until=Date.parse('2027-01-02T00:00:00+01:00');
 const preview=typeof location!=='undefined'&&new URLSearchParams(location.search).get('fete')==='2027';
 let testMode=false;
 const active=(date=new Date())=>date.getTime()<until&&(preview||testMode||isNewYear(date));
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst:()=>{}});
 if(typeof document==='undefined')return;
 const html=document.documentElement;let canvas,ctx,raf=0,mode='',w=0,h=0,last=0,particles=[],bursting=[],burstUntil=0,previousActive=null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),colors=['#b98524','#e0a944','#f6d582','#5e91c6','#a389cf','#d49b44'], darkColors=['#ffda82','#fff0bd','#fff5d5','#a9dcff','#dec7ff','#f4e3b2'];
 const rnd=(a,b)=>a+Math.random()*(b-a);
 function canvasInit(){if(canvas)return;canvas=document.createElement('canvas');canvas.id='ny-particles';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;document.body.append(canvas);ctx=canvas.getContext('2d',{alpha:true});}
 function measure(kind){if(!canvas||!ctx)return;const d=Math.min(devicePixelRatio||1,1.5),vw=document.documentElement.clientWidth,vh=window.innerHeight;const nh=kind==='home'?Math.min(vh,Math.max(180,Math.min(360,vh*.42))):vh;if(vw===w&&nh===h)return;w=vw;h=nh;canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);ctx.setTransform(d,0,0,d,0,0);particles=[];}
 // Depth is encoded in radius, blur, speed and opacity — not a uniform snow overlay.
 function particle(initial=false){const depth=Math.random(),size=depth<.56?rnd(1.2,2.7):depth<.88?rnd(2.7,4.7):rnd(4.5,8.0);return {x:rnd(0,w),y:initial?rnd(-15,h):-12,depth,size,vy:16+depth*47,vx:rnd(-12,12),rot:rnd(0,6.28),spin:rnd(-1.5,1.5),phase:rnd(0,6.28),color:(matchMedia('(prefers-color-scheme: dark)').matches?darkColors:colors)[Math.floor(Math.random()*colors.length)],shape:Math.random()<.30?'star':'foil'}}
 function draw(p,alpha){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=alpha;ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=p.depth>.85?p.size*1.6:p.depth>.5?1.4:0;if(p.depth>.88&&'filter' in ctx)ctx.filter='blur(1.4px)';const r=p.size;
 if(p.shape==='star'){ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/2,rr=j%2?r*.23:r*1.65;const x=Math.cos(a)*rr,y=Math.sin(a)*rr;j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill()}else{ctx.fillRect(-r*.36,-r*.68,r*.72,r*1.36)}
 ctx.restore();}
 function currentMode(){if(!previousActive||reduce.matches||document.hidden)return '';if(performance.now()<burstUntil)return 'burst';const intro=document.getElementById('intro');if(intro&&!intro.hidden)return 'intro';if(document.documentElement.hasAttribute('data-reader-loading'))return '';return 'home'}
 function frame(t){raf=0;const next=currentMode();if(!next){canvas.hidden=true;last=0;mode='';return}if(mode!==next){mode=next;canvas.dataset.mode=mode;particles=[];last=0}canvas.hidden=false;measure(mode);const dt=Math.min(.045,(t-last)/1000||.016);last=t;ctx.clearRect(0,0,w,h);
 if(mode==='burst'){for(const p of bursting){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=175*dt;p.rot+=p.spin*dt;p.life-=dt;if(p.life>0)draw(p,Math.min(1,p.life/.6))}}
 else{const count=Math.min(mode==='intro'?100:96,Math.max(38,Math.round(w/(mode==='intro'?7:9))));while(particles.length<count)particles.push(particle(true));for(let n=0;n<particles.length;n++){let p=particles[n];p.y+=p.vy*dt;p.x+=(p.vx+Math.sin(t/1100+p.phase)*6)*dt;p.rot+=p.spin*dt;if(p.y>h+15||p.x<-25||p.x>w+25)p=particles[n]=particle();const fade=mode==='home'?Math.min(1,Math.max(0,(h-p.y)/(h*.45))):1;const twinkle=.7+.3*Math.sin(t/520+p.phase);draw(p,fade*twinkle*(.60+p.depth*.40));}}
 raf=requestAnimationFrame(frame);}
 function sync(){const on=active();if(on!==previousActive){previousActive=on;html.toggleAttribute('data-new-year',on);window.TIVI5_FOIL?.artwork?.();}if(!document.body)return;const next=currentMode();if(next){canvasInit();if(ctx&&!raf)raf=requestAnimationFrame(frame)}else if(canvas){canvas.hidden=true;if(raf)cancelAnimationFrame(raf);raf=0;mode='';last=0}}
 function burst(element){if(!active()||reduce.matches||document.hidden)return;canvasInit();if(!ctx)return;measure('burst');const r=element?.getBoundingClientRect?.(),x=r?r.left+r.width/2:w/2,y=r?r.top+r.height*.22:h*.42;bursting=Array.from({length:78},()=>{const p=particle(),a=rnd(-Math.PI,0),speed=rnd(105,390);return {...p,x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-40,life:rnd(1.0,2.4)}});burstUntil=performance.now()+2400;sync()}
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst,setTest(on){testMode=!!on&&Date.now()<until;sync();return testMode;},testing:()=>testMode&&Date.now()<until});
 html.toggleAttribute('data-new-year',active());previousActive=active();
 function init(){sync();const obs=new MutationObserver(sync);for(const n of [document.body,document.getElementById('intro'),document.getElementById('accueil')])if(n)obs.observe(n,{attributes:true,attributeFilter:['class','hidden']});document.addEventListener('visibilitychange',sync);window.addEventListener('tivi5-route-changed',sync);window.addEventListener('pageshow',sync);reduce.addEventListener?.('change',sync);setInterval(sync,1000);for(const boundary of [Date.parse('2027-01-01T00:00:00+01:00'),Date.parse('2027-01-02T00:00:00+01:00')]){const delay=boundary-Date.now();if(delay>0&&delay<2147483000)setTimeout(sync,delay+30);}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(globalThis);

/* Seasonal welcome panel and read-only, isolated replay. */
(()=>{
'use strict';
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),api=window.TIVI5_NEW_YEAR,reduce=matchMedia('(prefers-reduced-motion: reduce)');
let card,dialog,profile,stage,foil,animation=0,view='',opened=false,started=Date.now(),wishes=null,wasActive=false;
const permitted=()=>!!document.querySelector('#profileDashboard .studio-entry:not([hidden])')&&!$('profileDashboard')?.hidden;
const available=()=>api.active()&&Date.now()<Date.parse('2027-01-02T00:00:00+01:00');
function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el}
function setup(){
 const hub=$('dailyHub'),floor=$('hubFloor2');if(!hub||!floor)return;
 card=make('button','ny-wishes-card');card.type='button';card.id='ny-wishes-card';card.hidden=true;card.setAttribute('aria-label','Lire les vœux de nouvelle année');
 const motion=make('span','ny-wishes-motion');motion.append(make('span','ny-wishes-hello','Bonne année !'),make('span','ny-wishes-year','2027'));card.append(motion,make('span','ny-wishes-link','Les vœux de TIVI5 ↗'));hub.append(card);
 card.addEventListener('click',showWishes);
 dialog=make('dialog','ny-dialog');dialog.setAttribute('aria-label','Bonne année 2027');document.body.append(dialog);
 dialog.addEventListener('close',()=>{stopReplay();view='';});
 const dashboard=$('profileDashboard');
 profile=make('details','profile-note ny-test-tools');profile.hidden=true;profile.append(make('summary','','Outils de test · Bonne année 2027'));
 const toggle=make('button','glass-btn','Activer le mode 2027');toggle.type='button';toggle.id='nyTestToggle';toggle.setAttribute('aria-pressed','false');
 const replay=make('button','glass-btn','Rejouer le booster 2027');replay.type='button';replay.id='nyTestReplay';replay.hidden=true;
 const intro=make('button','glass-btn','Rejouer le motion 2027');intro.type='button';intro.id='nyTestIntro';intro.hidden=true;intro.onclick=()=>{if(!api.testing()||!permitted())return;view='motion';dialog.replaceChildren();const box=make('div','ny-preview-motion');box.append(closeButton(),make('h1','','Bonne année'+(($('introFirstName')?.textContent||'').trim()?' '+$('introFirstName').textContent.trim():'')+' !'),make('strong','','2027'));dialog.append(box);if(!dialog.open)dialog.showModal()};
 const look=make('button','glass-btn','Aperçu des vœux');look.type='button';look.id='nyTestWishes';look.hidden=true;
 profile.append(toggle,replay,intro,look,make('p','ny-test-note','Simulation locale : aucune lecture, série ni notification enregistrée.'));dashboard?.append(profile);
 toggle.onclick=()=>{if(!permitted())return;api.setTest(!api.testing());started=Date.now()-4000;refresh();if(api.testing()){document.querySelector('[data-tab="accueil"]')?.click();}};
 replay.onclick=()=>{if(permitted()&&api.testing())showReplay()};look.onclick=()=>{if(permitted()&&api.testing())showWishes()};
 window.addEventListener('tivi5-route-changed',refresh);window.addEventListener('tivi5-breaking-state',refresh);window.addEventListener('resize',refresh,{passive:true});
 if(window.ResizeObserver){const ro=new ResizeObserver(refresh);ro.observe(floor);ro.observe(hub)}
 const obs=new MutationObserver(refresh);obs.observe(hub,{attributes:true,attributeFilter:['hidden']});obs.observe(floor,{attributes:true,attributeFilter:['hidden']});
 setInterval(refresh,500);refresh();
}
function loadWishes(){if(wishes!==null)return;wishes={title:'Bonne année 2027 !',body:'',signature:''};fetch('/new-year-wishes.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d&&typeof d.body==='string')wishes={title:String(d.title||'Bonne année 2027 !'),body:d.body,signature:String(d.signature||'')};if(view==='wishes'&&dialog?.open)renderWishes()}).catch(()=>{});}
function refresh(){
 if(!card||!profile)return;
 const on=available(),admin=permitted(),test=api.testing(),hub=$('dailyHub'),floor=$('hubFloor2'),home=$('accueil');
 if(test&&!admin){api.setTest(false);if(dialog.open)dialog.close();}
 profile.hidden=!admin||Date.now()>=Date.parse('2027-01-02T00:00:00+01:00');
 const toggle=$('nyTestToggle');const label=api.testing()?'Quitter le mode 2027':'Activer le mode 2027';if(toggle.textContent!==label)toggle.textContent=label;toggle.setAttribute('aria-pressed',String(api.testing()));$('nyTestReplay').hidden=!api.testing();$('nyTestWishes').hidden=!api.testing();$('nyTestIntro').hidden=!api.testing();
 if(on&&!wasActive){started=Date.now();loadWishes()}wasActive=on;
 const alert=document.querySelector('.breaking-card:not([hidden])');const editor=$('hubEditor');
 const can=on&&!alert&&!hub.hidden&&home.classList.contains('active')&&(!editor||editor.hidden);
 const floorRect=floor.getBoundingClientRect(),hubRect=hub.getBoundingClientRect(),hasFloor=!floor.hidden&&floorRect.height>10;
 const phase=(Date.now()-started)%28000;
 const show=can&&(phase>=3500&&phase<15500||card===document.activeElement||dialog.open&&view==='wishes')&&(!floor.contains(document.activeElement));
 if(show&&hasFloor){card.classList.remove('ny-standalone');card.style.setProperty('--ny-top',Math.round(floorRect.top-hubRect.top)+'px');card.style.setProperty('--ny-height',Math.round(floorRect.height)+'px');}else if(show){card.classList.add('ny-standalone');}
 floor.classList.toggle('ny-floor-covered',show&&hasFloor);card.hidden=!show;
 if(!on&&dialog.open)dialog.close();
}
function closeButton(){const b=make('button','ny-close','Fermer');b.type='button';b.setAttribute('aria-label','Fermer');b.onclick=()=>dialog.close();return b}
function renderWishes(){
 dialog.replaceChildren();const head=make('div','ny-dialog-cover');head.append(closeButton(),make('p','ny-dialog-kicker','TIVI5 · 2027'),make('h1','',wishes?.title||'Bonne année 2027 !'));dialog.append(head);
 const body=make('div','ny-dialog-body');
 if(wishes?.body?.trim()){for(const s of wishes.body.trim().split(/\n\s*\n/)){const p=make('p','',s);body.append(p)}if(wishes.signature)body.append(make('strong','ny-signature',wishes.signature));}else if(api.testing()||new URLSearchParams(location.search).get('fete')==='2027'){body.append(make('p','','Aperçu — les vœux de la rédaction seront ajoutés par Paul.'));}
 dialog.append(body);
}
function showWishes(){if(!available())return;view='wishes';loadWishes();renderWishes();if(!dialog.open)dialog.showModal()}
function stopReplay(){cancelAnimationFrame(animation);animation=0;foil?.dispose?.();foil=null;stage=null;opened=false;}
function showReplay(){
 if(!api.testing()||!permitted())return;stopReplay();view='replay';dialog.replaceChildren();const header=make('div','ny-replay-head');header.append(closeButton(),make('h2','','Booster 2027'),make('p','','Mode test · sans lecture enregistrée'));dialog.append(header);
 stage=make('div','pack-stage ny-replay-stage');const original=$('packShell');if(!original)return;
 const shell=original.cloneNode(true);shell.removeAttribute('id');shell.removeAttribute('style');shell.classList.remove('first-day-collector','foil-3d-ready','back-side','turning','orbiting','tear-ready','tracking');
 shell.querySelectorAll('.tivi5-foil-canvas,.tear-hit').forEach(n=>n.remove());for(const n of shell.querySelectorAll('[id]'))n.removeAttribute('id');for(const n of shell.querySelectorAll('[style]'))n.removeAttribute('style');shell.querySelector('.pack-name').textContent='essentiels';shell.querySelector('.foil-edition b').textContent='1er janvier 2027';shell.querySelector('.ny-foil-label').textContent='2027';stage.append(shell);
 const deck=make('div','ny-test-deck');deck.hidden=true;for(let i=0;i<5;i++){const c=make('div','ny-test-card',String(i+1));c.style.setProperty('--i',i);deck.append(c)}stage.append(deck);dialog.append(stage);
 const buttons=make('div','ny-replay-buttons'),flip=make('button','glass-btn','Retourner'),open=make('button','glass-btn','Ouvrir le booster');flip.type=open.type='button';buttons.append(flip,open);dialog.append(buttons);
 if(!dialog.open)dialog.showModal();foil=window.TIVI5_CREATE_FOIL?.(shell,stage,{preview:true,festive:true});
 let yaw=0;flip.onclick=()=>{if(opened)return;yaw+=180;shell.style.setProperty('--yaw',yaw+'deg');shell.classList.toggle('back-side',yaw%360!==0);foil?.pose()};
 function tear(){if(opened||!api.testing())return;opened=true;open.disabled=true;flip.disabled=true;const start=performance.now(),duration=reduce.matches?0:450;
 function tick(t){const p=duration?Math.min(1,(t-start)/duration):1;foil?.tear(p,1,yaw%360!==0,[[0,8],[100,8]]);if(p<1)animation=requestAnimationFrame(tick);else{foil?.open();shell.classList.add('ny-test-opened');deck.hidden=false;open.textContent='Rejouer';open.disabled=false;open.onclick=showReplay;}}
 animation=requestAnimationFrame(tick)}
 open.onclick=tear;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
