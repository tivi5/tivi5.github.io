/* One-day visual celebration. No editorial, account, storage or Firebase writes. */
(function(root){
 'use strict';
 const zone='Europe/Paris',day=new Intl.DateTimeFormat('fr-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
 function isNewYear(date=new Date()){const p=Object.fromEntries(day.formatToParts(date).map(x=>[x.type,x.value]));return p.year==='2027'&&p.month==='01'&&p.day==='01'}
 const until=Date.parse('2027-01-02T00:00:00+01:00');
 const preview=typeof location!=='undefined'&&new URLSearchParams(location.search).get('fete')==='2027';
 const testing=()=>Date.now()<until&&root.TIVI5_HUB_PREFS?.isPreview?.()===true;
 const active=(date=new Date())=>date.getTime()<until&&(preview||testing()||isNewYear(date));
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst:()=>{}});
 if(typeof document==='undefined')return;
 const html=document.documentElement;let canvas,ctx,raf=0,mode='',w=0,h=0,scale=0,last=0,particles=[],bursting=[],previousActive=null,homeMix=0,light=false;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),scheme=matchMedia('(prefers-color-scheme: dark)');
 const gold=['#ffd574','#ffe9b0','#e8b44e'],silver=['#ffffff','#e5e5e7','#c8c8cc'],goldShade=['#b88a30','#cba34e','#ad7922'],silverShade=['#a5a5a8','#97979a','#8e8e91'];
 const rnd=(a,b)=>a+Math.random()*(b-a);
 function syncTheme(){const pref=html.dataset.readerTheme||'auto';light=pref==='light'||(pref!=='dark'&&!scheme.matches);html.toggleAttribute('data-ny-light',!!previousActive&&light)}
 function canvasInit(){if(canvas)return;canvas=document.createElement('canvas');canvas.id='ny-particles';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;document.body.append(canvas);ctx=canvas.getContext('2d',{alpha:true});}
 // The canvas and particles survive every scene transition; only viewport changes resize it.
 function measure(){if(!canvas||!ctx)return;const d=Math.min(devicePixelRatio||1,1.5),vw=document.documentElement.clientWidth,vh=window.innerHeight;if(vw===w&&vh===h&&d===scale)return;const ow=w,oh=h;w=vw;h=vh;scale=d;if(ow&&oh)for(const p of [...particles,...bursting]){p.x*=w/ow;p.y*=h/oh;}canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);ctx.setTransform(d,0,0,d,0,0);}
 function particle(initial=false){const depth=Math.random(),size=depth<.56?rnd(1.2,2.7):depth<.88?rnd(2.7,4.7):rnd(4.5,8.0);return {x:rnd(0,w),y:initial?rnd(-15,h):-12,depth,size,vy:16+depth*47,vx:rnd(-12,12),rot:rnd(0,6.28),spin:rnd(-1.5,1.5),phase:rnd(0,6.28),silver:Math.random()<.48,tint:Math.floor(Math.random()*3),shape:Math.random()<.30?'star':'foil'}}
 function tone(from,to,t){if(t<=0)return from;if(t>=1)return to;const a=parseInt(from.slice(1),16),b=parseInt(to.slice(1),16),c=k=>Math.round(((a>>k)&255)*(1-t)+((b>>k)&255)*t);return 'rgb('+c(16)+','+c(8)+','+c(0)+')'}
 function draw(p,alpha,shade=0){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=Math.max(0,Math.min(1,alpha));const palette=p.silver?silver:gold,muted=p.silver?silverShade:goldShade;const color=tone(palette[p.tint],muted[p.tint],shade);ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=p.depth>.85?p.size*1.6:p.depth>.5?1.4:0;if(p.depth>.88&&'filter' in ctx)ctx.filter='blur(1.4px)';const r=p.size;
 if(p.shape==='star'){ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/2,rr=j%2?r*.23:r*1.65;const x=Math.cos(a)*rr,y=Math.sin(a)*rr;j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill()}else{ctx.fillRect(-r*.36,-r*.68,r*.72,r*1.36)}
 ctx.restore();}
 function currentMode(){if(!previousActive||reduce.matches||document.hidden)return '';const intro=document.getElementById('intro');if(intro&&!intro.hidden)return 'intro';if(document.documentElement.hasAttribute('data-reader-loading'))return '';return 'home'}
 function frame(t){raf=0;const next=currentMode();if(!next){canvas.hidden=true;last=0;return}mode=next;canvas.dataset.mode=bursting.length?'burst':mode;canvas.hidden=false;measure();const dt=Math.min(.045,(t-last)/1000||.016);last=t;homeMix+=( (mode==='home'?1:0)-homeMix)*(1-Math.exp(-dt*2.7));ctx.clearRect(0,0,w,h);
 // Draw ambient glitter first, all the time (including the 2027 or booster explosion).
 const count=Math.min(145,Math.max(58,Math.round(w/10+h/21)));
 while(particles.length<count)particles.push(particle(true));
 for(let n=0;n<particles.length;n++){let p=particles[n];p.y+=p.vy*dt;p.x+=(p.vx+Math.sin(t/1100+p.phase)*6)*dt;p.rot+=p.spin*dt;if(p.y>h+15||p.x<-25||p.x>w+25)p=particles[n]=particle();const homeFade=Math.max(.10,Math.min(1,1-(p.y-h*.18)/(h*.74)));const fade=1-homeMix*(1-homeFade),twinkle=.72+.28*Math.sin(t/520+p.phase);const shade=light?homeMix*Math.max(0,Math.min(1,(p.y-Math.max(110,h*.16))/Math.max(80,h*.13))):0;draw(p,fade*twinkle*(.59+p.depth*.38),shade);}
 // Burst is an additive layer, never a replacement for the falling particles.
 for(const p of bursting){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=175*dt;p.rot+=p.spin*dt;p.life-=dt;if(p.life>0)draw(p,Math.min(1,p.life/.6),light?homeMix*Math.max(0,Math.min(1,(p.y-Math.max(110,h*.16))/Math.max(80,h*.13))):0);}
 bursting=bursting.filter(p=>p.life>0);raf=requestAnimationFrame(frame);}
 function sync(){const on=active();if(on!==previousActive){previousActive=on;html.toggleAttribute('data-new-year',on);window.TIVI5_FOIL?.artwork?.();}syncTheme();if(!document.body)return;const next=currentMode();if(next){canvasInit();if(ctx&&!raf)raf=requestAnimationFrame(frame)}else if(canvas){canvas.hidden=true;if(raf)cancelAnimationFrame(raf);raf=0;last=0}}
 function burst(element,allDirections=false){if(!active()||reduce.matches||document.hidden)return;canvasInit();if(!ctx)return;measure();const r=element?.getBoundingClientRect?.(),x=r?r.left+r.width/2:w/2,y=r?r.top+r.height*(allDirections?.5:.22):h*.42;bursting.push(...Array.from({length:allDirections?128:88},()=>{const p=particle(),a=allDirections?rnd(0,Math.PI*2):rnd(-Math.PI,0),speed=rnd(135,allDirections?510:390);return {...p,x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-40,life:rnd(1.0,2.4)}}));sync()}
 function intro(){if(!active())return false;const copy=document.querySelector('#intro .intro-copy');if(!copy)return false;const name=document.getElementById('introFirstName'),greeting=document.getElementById('introHelloName');if(name&&greeting&&!name.textContent.trim()){greeting.textContent='Bonne';name.textContent='année';}copy.querySelector('.ny-intro-year')?.remove();const year=document.createElement('span');year.className='ny-intro-year';year.setAttribute('aria-label','2027');for(const digit of '2027'){const s=document.createElement('span');s.textContent=digit;year.append(s)}copy.append(year);if(!reduce.matches)setTimeout(()=>{if(!document.getElementById('intro')?.hidden&&year.isConnected)burst(year,true)},1650);return true;}
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst,testing,intro});
 html.toggleAttribute('data-new-year',active());previousActive=active();syncTheme();
 function init(){sync();const obs=new MutationObserver(sync);for(const n of [document.body,document.getElementById('intro'),document.getElementById('accueil')])if(n)obs.observe(n,{attributes:true,attributeFilter:['class','hidden']});document.addEventListener('visibilitychange',sync);window.addEventListener('tivi5-route-changed',sync);window.addEventListener('tivi5-site-mode-changed',sync);window.addEventListener('tivi5-theme-changed',syncTheme);scheme.addEventListener?.('change',syncTheme);window.addEventListener('pageshow',sync);reduce.addEventListener?.('change',sync);setInterval(sync,1000);for(const boundary of [Date.parse('2027-01-01T00:00:00+01:00'),Date.parse('2027-01-02T00:00:00+01:00')]){const delay=boundary-Date.now();if(delay>0&&delay<2147483000)setTimeout(sync,delay+30);}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(globalThis);


/* Actual site test mode — no separate demo or fabricated cards. */
(()=>{
'use strict';if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),api=window.TIVI5_NEW_YEAR,reduce=matchMedia('(prefers-reduced-motion: reduce)');
let card,dialog,profile,started=Date.now(),wishes=null,wasActive=false,previousTest=false,closing=false,gesture=null;
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
function digits(cls){const box=make('span',cls);box.setAttribute('aria-label','2027');for(const n of '2027')box.append(make('i','',n));return box;}
function confetti(){const box=make('span','ny-card-confetti');box.setAttribute('aria-hidden','true');for(let i=0;i<18;i++){const s=make('i','');const a=i*Math.PI*2/18;s.style.setProperty('--dx',Math.round(Math.cos(a)*(90+(i%3)*36))+'px');s.style.setProperty('--dy',Math.round(Math.sin(a)*(45+(i%3)*25))+'px');s.style.setProperty('--r',(i*43)+'deg');s.style.setProperty('--tone',i%2===0?'#ffd574':'#ededed');box.append(s)}return box;}
function setup(){
 const hub=$('dailyHub'),floor=$('hubFloor2');if(!hub||!floor)return;
 card=make('button','ny-wishes-card');card.type='button';card.id='ny-wishes-card';card.hidden=true;card.setAttribute('aria-label','Lire les vœux de nouvelle année');
 const motion=make('span','ny-wishes-motion'),hello=make('span','ny-wishes-hello','Bonne année');hello.append(make('b','','!'));motion.append(hello,digits('ny-wishes-year'),confetti());card.append(motion,make('span','ny-wishes-link','Les vœux de TIVI5 ↗'));hub.append(card);card.onclick=showWishes;
 dialog=make('dialog','ny-dialog');dialog.setAttribute('aria-label','Vœux de TIVI5');document.body.append(dialog);
 dialog.addEventListener('cancel',e=>{e.preventDefault();requestClose()});dialog.addEventListener('close',()=>{closing=false;dialog.classList.remove('ny-closing');});
 dialog.addEventListener('touchstart',e=>{if(e.touches.length!==1||dialog.scrollTop>3)return;gesture={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
 dialog.addEventListener('touchend',e=>{if(!gesture)return;const t=e.changedTouches[0],dy=t.clientY-gesture.y,dx=t.clientX-gesture.x;gesture=null;if(dy>65&&dy>Math.abs(dx)*1.3&&dialog.scrollTop<4)requestClose()},{passive:true});
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)requestClose()});
 profile=make('div','ny-test-tools');profile.hidden=true;profile.append(make('strong','','Bonne année 2027'));
 const buttons=[['Rejouer le motion du matin',()=>window.TIVI5_NEW_YEAR_READER?.replay(true)],['Réouvrir le booster',()=>window.TIVI5_NEW_YEAR_READER?.replay(false)],['Voir l’accueil et les vœux',()=>window.TIVI5_NEW_YEAR_READER?.hub()]];
 for(const [label,action] of buttons){const b=make('button','glass-btn',label);b.type='button';b.onclick=()=>{if(api.testing())action()};profile.append(b)}
 $('profileDashboard')?.append(profile);
 const attach=()=>{const panel=document.querySelector('#profileDashboard .site-mode-panel');if(panel&&profile.previousElementSibling!==panel)panel.after(profile);};
 const modeChange=()=>{const test=api.testing();attach();if(previousTest&&!test){const u=new URL(location.href);u.searchParams.delete('fete');history.replaceState(null,'',u);location.reload();return}previousTest=test;refresh();};
 window.addEventListener('tivi5-site-mode-changed',modeChange);window.addEventListener('tivi5-hub-ready',modeChange);window.addEventListener('tivi5-route-changed',refresh);window.addEventListener('tivi5-breaking-state',refresh);window.addEventListener('resize',refresh,{passive:true});
 if(window.ResizeObserver){const ro=new ResizeObserver(refresh);ro.observe(floor);ro.observe(hub)}
 const obs=new MutationObserver(refresh);obs.observe(hub,{attributes:true,attributeFilter:['hidden']});obs.observe(floor,{attributes:true,attributeFilter:['hidden']});
 setInterval(()=>{if(previousTest!==api.testing()){modeChange();return}attach();refresh()},500);modeChange();
}
function loadWishes(){if(wishes!==null)return;wishes={title:'Bonne année 2027 !',body:'',signature:''};fetch('/new-year-wishes.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d&&typeof d.body==='string')wishes={title:String(d.title||'Bonne année 2027 !'),body:d.body,signature:String(d.signature||'')};if(dialog?.open)renderWishes()}).catch(()=>{});}
function refresh(){
 if(!card||!profile)return;const on=api.active(),test=api.testing(),hub=$('dailyHub'),floor=$('hubFloor2'),home=$('accueil');profile.hidden=!test;
 if(on&&!wasActive){started=Date.now();loadWishes()}wasActive=on;
 const alert=document.querySelector('.breaking-card:not([hidden])'),editor=$('hubEditor');
 const can=on&&!alert&&!hub.hidden&&home.classList.contains('active')&&(!editor||editor.hidden);
 const floorRect=floor.getBoundingClientRect(),hubRect=hub.getBoundingClientRect(),hasFloor=!floor.hidden&&floorRect.height>10;
 const phase=(Date.now()-started)%28000,show=can&&(phase>=2500&&phase<14500||card===document.activeElement||dialog.open)&&!floor.contains(document.activeElement);
 if(can&&hasFloor){card.classList.remove('ny-standalone');card.style.setProperty('--ny-top',Math.round(floorRect.top-hubRect.top)+'px');card.style.setProperty('--ny-height',Math.round(floorRect.height)+'px');}else if(can){card.classList.add('ny-standalone');}
 floor.classList.toggle('ny-floor-covered',show&&hasFloor);card.hidden=!can;card.dataset.show=String(show);card.tabIndex=show?0:-1;card.setAttribute('aria-hidden',String(!show));
 if(!on&&dialog.open)requestClose();
}
function requestClose(){if(!dialog?.open||closing)return;closing=true;dialog.classList.add('ny-closing');if(reduce.matches){dialog.close();return}setTimeout(()=>{if(dialog.open)dialog.close()},260)}
function closeButton(){const b=make('button','ny-close','×');b.type='button';b.setAttribute('aria-label','Fermer');b.onclick=requestClose;return b}
function renderWishes(){
 dialog.replaceChildren();const head=make('div','ny-dialog-cover');head.append(closeButton(),make('p','ny-dialog-kicker','TIVI5'),make('h1','',wishes?.title||'Bonne année 2027 !'));dialog.append(head);
 const body=make('div','ny-dialog-body');
 if(wishes?.body?.trim()){for(const s of wishes.body.trim().split(/\n\s*\n/))body.append(make('p','',s));if(wishes.signature)body.append(make('strong','ny-signature',wishes.signature));}else if(api.testing()||new URLSearchParams(location.search).get('fete')==='2027'){body.append(make('p','','Aperçu — les vœux de la rédaction seront ajoutés par Paul.'));}
 dialog.append(body);
}
function showWishes(){if(!api.active())return;loadWishes();renderWishes();closing=false;dialog.classList.remove('ny-closing');if(!dialog.open)dialog.showModal()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
