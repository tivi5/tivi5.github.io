/* New Year celebration, 1–3 January. No editorial or Firebase writes. */
(function(root){
 'use strict';
 const zone='Europe/Paris',day=new Intl.DateTimeFormat('fr-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'});
 const parisParts=date=>Object.fromEntries(day.formatToParts(date).map(part=>[part.type,part.value]));
 function isNewYear(date=new Date()){const p=parisParts(date);return p.year==='2027'&&p.month==='01'&&['01','02','03'].includes(p.day)}
 const until=Date.parse('2027-01-04T00:00:00+01:00');
 const preview=typeof location!=='undefined'&&new URLSearchParams(location.search).get('fete')==='2027';
 const testing=()=>Date.now()<until&&root.TIVI5_HUB_PREFS?.isPreview?.()===true;
 function specialOnAir(date){
  const live=root.TIVI5_LIVE_EDITION;
  let edition;
  if(typeof live==='function')edition=live();
  else{
   // The festive script can load before the reader exposes the live edition.
   const {year,month,day:dateOfMonth,hour}=parisParts(date);
   const parisDate=year+'-'+month+'-'+dateOfMonth;
   const editions=root.TIVI5_EDITIONS?.editions||[];
   for(const candidate of editions){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(candidate.date)||candidate.stories?.length!==5||/démonstration/i.test(candidate.label||''))continue;
    if(root.TIVI5_OFFICIAL?.dateAllowed?.(candidate.date)===false)continue;
    if(candidate.date>parisDate||(candidate.date===parisDate&&hour<6))continue;
    if(!edition||candidate.date>edition.date)edition=candidate;
   }
  }
  return !!edition&&(edition.special===true||edition.kind==='special'||/^édition spéciale\b/i.test(edition.label||''));
 }
 const active=(date=new Date())=>date.getTime()<until&&(preview||testing()||isNewYear(date))&&!specialOnAir(date);
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst:()=>{}});
 if(typeof document==='undefined')return;
 const html=document.documentElement;let canvas,ctx,raf=0,mode='',w=0,h=0,scale=0,last=0,particles=[],bursting=[],previousActive=null,homeMix=0,light=false,dirtySize=true,lastTick=0,slowTime=0,fastTime=0;
 const tiers=[{fps:30,ratio:.8,pixels:700000,fraction:.48},{fps:40,ratio:1,pixels:1250000,fraction:.73},{fps:60,ratio:1.5,pixels:2300000,fraction:1}];
 const memory=navigator.deviceMemory||0,cores=navigator.hardwareConcurrency||0;let quality=(memory&&memory<=2||cores&&cores<=2)?0:(memory&&memory<=4||cores&&cores<=4)?1:2;const maxQuality=quality,sprites=new Map();
 function setQuality(q){if(q===quality)return;quality=q;dirtySize=true;html.dataset.nyQuality=['low','medium','high'][q]}
 html.dataset.nyQuality=['low','medium','high'][quality];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),scheme=matchMedia('(prefers-color-scheme: dark)');
 const gold=['#ffd574','#ffe9b0','#e8b44e'],silver=['#ffffff','#e5e5e7','#c8c8cc'],goldShade=['#b88a30','#cba34e','#ad7922'],silverShade=['#a5a5a8','#97979a','#8e8e91'];
 const rnd=(a,b)=>a+Math.random()*(b-a);
 function syncTheme(){const pref=html.dataset.readerTheme||'auto';light=pref==='light'||(pref!=='dark'&&!scheme.matches);html.toggleAttribute('data-ny-light',!!previousActive&&light)}
 function canvasInit(){if(canvas)return;canvas=document.createElement('canvas');canvas.id='ny-particles';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;document.body.append(canvas);ctx=canvas.getContext('2d',{alpha:true});}
 // The canvas and particles survive every scene transition; only viewport changes resize it.
 function measure(){if(!canvas||!ctx)return;const vw=document.documentElement.clientWidth,vh=window.innerHeight,tier=tiers[quality],d=Math.min(devicePixelRatio||1,tier.ratio,Math.sqrt(tier.pixels/Math.max(1,vw*vh)));dirtySize=false;if(vw===w&&vh===h&&d===scale)return;const ow=w,oh=h;w=vw;h=vh;scale=d;if(ow&&oh)for(const p of [...particles,...bursting]){p.x*=w/ow;p.y*=h/oh;}canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);ctx.setTransform(d,0,0,d,0,0);}
 function particle(initial=false){const depth=Math.random(),size=depth<.56?rnd(1.2,2.7):depth<.88?rnd(2.7,4.7):rnd(4.5,8.0);return {x:rnd(0,w),y:initial?rnd(-15,h):-12,depth,size,vy:16+depth*47,vx:rnd(-12,12),rot:rnd(0,6.28),spin:rnd(-1.5,1.5),phase:rnd(0,6.28),silver:Math.random()<.48,tint:Math.floor(Math.random()*3),shape:Math.random()<.30?'star':'foil'}}
 function tone(from,to,t){if(t<=0)return from;if(t>=1)return to;const a=parseInt(from.slice(1),16),b=parseInt(to.slice(1),16),c=k=>Math.round(((a>>k)&255)*(1-t)+((b>>k)&255)*t);return 'rgb('+c(16)+','+c(8)+','+c(0)+')'}
 // Render each optical style once: no live blur/filter/shadow per particle.
 function sprite(p,shade){
  const level=p.depth>.85?2:p.depth>.5?1:0,s=Math.round(shade*4),key=[p.silver,p.tint,p.shape,level,s].join(':');
  if(sprites.has(key))return sprites.get(key);
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');if(!g)return null;
  const palette=p.silver?silver:gold,muted=p.silver?silverShade:goldShade,color=tone(palette[p.tint],muted[p.tint],s/4),r=12;
  g.translate(32,32);g.fillStyle=color;g.shadowColor=color;g.shadowBlur=level===2?10:level===1?2:0;
  if(p.shape==='star'){g.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/2,rr=j%2?r*.23:r*1.65;j?g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):g.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}g.closePath();g.fill()}
  else g.fillRect(-r*.36,-r*.68,r*.72,r*1.36);
  sprites.set(key,c);return c;
 }
 function draw(p,alpha,shade=0){const img=sprite(p,shade);if(!img)return;const d=p.size*64/12;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=Math.max(0,Math.min(1,alpha));ctx.drawImage(img,-d/2,-d/2,d,d);ctx.restore();}
 function currentMode(){if(!previousActive||reduce.matches||document.hidden)return '';const intro=document.getElementById('intro');if(intro&&!intro.hidden)return 'intro';if(document.documentElement.hasAttribute('data-reader-loading'))return '';return 'home'}
 function frame(t){raf=0;const next=currentMode();if(!next){canvas.hidden=true;last=lastTick=0;return}const gap=lastTick?t-lastTick:0;lastTick=t;if(gap>25&&gap<250){slowTime+=gap;fastTime=0}else if(gap>0&&gap<20){fastTime+=gap;slowTime=Math.max(0,slowTime-gap*.5)}if(slowTime>700&&quality>0){setQuality(quality-1);slowTime=fastTime=0}else if(fastTime>12000&&quality<maxQuality){setQuality(quality+1);slowTime=fastTime=0}const step=1000/tiers[quality].fps;if(last&&t-last<step-2){raf=requestAnimationFrame(frame);return}const renderStart=performance.now();mode=next;const visualMode=bursting.length?'burst':mode;if(canvas.dataset.mode!==visualMode)canvas.dataset.mode=visualMode;canvas.hidden=false;if(dirtySize||!w)measure();const dt=last?Math.min(.075,(t-last)/1000):.016;last=t;homeMix+=( (mode==='home'?1:0)-homeMix)*(1-Math.exp(-dt*2.7));ctx.clearRect(0,0,w,h);
 // Draw ambient glitter first, all the time (including the 2027 or booster explosion).
 const count=Math.round(Math.min(145,Math.max(58,Math.round(w/10+h/21)))*tiers[quality].fraction);if(particles.length>count)particles.length=count;
 while(particles.length<count)particles.push(particle(true));
 for(let n=0;n<particles.length;n++){let p=particles[n];p.y+=p.vy*dt;p.x+=(p.vx+Math.sin(t/1100+p.phase)*6)*dt;p.rot+=p.spin*dt;if(p.y>h+15||p.x<-25||p.x>w+25)p=particles[n]=particle();const homeFade=Math.max(.10,Math.min(1,1-(p.y-h*.18)/(h*.74)));const fade=1-homeMix*(1-homeFade),twinkle=.72+.28*Math.sin(t/520+p.phase);const shade=light?homeMix*Math.max(0,Math.min(1,(p.y-Math.max(110,h*.16))/Math.max(80,h*.13))):0;draw(p,fade*twinkle*(.59+p.depth*.38),shade);}
 // Burst is an additive layer, never a replacement for the falling particles.
 for(const p of bursting){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=175*dt;p.rot+=p.spin*dt;p.life-=dt;if(p.life>0)draw(p,Math.min(1,p.life/.6),light?homeMix*Math.max(0,Math.min(1,(p.y-Math.max(110,h*.16))/Math.max(80,h*.13))):0);}
 bursting=bursting.filter(p=>p.life>0);if(performance.now()-renderStart>step*.65){slowTime+=step*2;fastTime=0}raf=requestAnimationFrame(frame);}
 function sync(){const on=active();if(on!==previousActive){previousActive=on;html.toggleAttribute('data-new-year',on);window.TIVI5_FOIL?.artwork?.();}syncTheme();if(!document.body)return;const next=currentMode();if(next){canvasInit();if(ctx&&!raf)raf=requestAnimationFrame(frame)}else if(canvas){canvas.hidden=true;if(raf)cancelAnimationFrame(raf);raf=0;last=lastTick=0}}
 function burst(element,allDirections=false){if(!active()||reduce.matches||document.hidden)return;canvasInit();if(!ctx)return;if(dirtySize||!w)measure();const r=element?.getBoundingClientRect?.(),x=r?r.left+r.width/2:w/2,y=r?r.top+r.height*(allDirections?.5:.22):h*.42;bursting.push(...Array.from({length:Math.round((allDirections?128:88)*tiers[quality].fraction)},()=>{const p=particle(),a=allDirections?rnd(0,Math.PI*2):rnd(-Math.PI,0),speed=rnd(135,allDirections?510:390);return {...p,x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-40,life:rnd(1.0,2.4)}}));sync()}
 function intro(){if(!active())return false;const copy=document.querySelector('#intro .intro-copy');if(!copy)return false;const name=document.getElementById('introFirstName'),greeting=document.getElementById('introHelloName');if(name&&greeting&&!name.textContent.trim()){greeting.textContent='Bonne';name.textContent='année';}copy.querySelector('.ny-intro-year')?.remove();const year=document.createElement('span');year.className='ny-intro-year';year.setAttribute('aria-label','2027');for(const digit of '2027'){const s=document.createElement('span');s.textContent=digit;year.append(s)}copy.append(year);if(!reduce.matches)setTimeout(()=>{if(!document.getElementById('intro')?.hidden&&year.isConnected)burst(year,true)},1650);return true;}
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst,testing,intro});
 html.toggleAttribute('data-new-year',active());previousActive=active();syncTheme();
 function init(){sync();const obs=new MutationObserver(sync);for(const n of [document.body,document.getElementById('intro'),document.getElementById('accueil')])if(n)obs.observe(n,{attributes:true,attributeFilter:['class','hidden']});window.addEventListener('resize',()=>{dirtySize=true;sync()},{passive:true});document.addEventListener('visibilitychange',sync);window.addEventListener('tivi5-route-changed',sync);window.addEventListener('tivi5-site-mode-changed',sync);window.addEventListener('tivi5-theme-changed',syncTheme);scheme.addEventListener?.('change',syncTheme);window.addEventListener('pageshow',sync);reduce.addEventListener?.('change',sync);setInterval(sync,1000);for(const boundary of [Date.parse('2027-01-01T00:00:00+01:00'),Date.parse('2027-01-04T00:00:00+01:00')]){const delay=boundary-Date.now();if(delay>0&&delay<2147483000)setTimeout(sync,delay+30);}}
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
 const buttons=[['Voir le cadeau de Nouvel An',()=>showGift({credited:1},true)],['Rejouer le motion du matin',()=>window.TIVI5_NEW_YEAR_READER?.replay(true)],['Réouvrir le booster',()=>window.TIVI5_NEW_YEAR_READER?.replay(false)],['Voir l’accueil et les vœux',()=>window.TIVI5_NEW_YEAR_READER?.hub()]];
 for(const [label,action] of buttons){const b=make('button','glass-btn',label);b.type='button';b.onclick=()=>{if(api.testing())action()};profile.append(b)}
 $('profileDashboard')?.append(profile);
 const attach=()=>{const panel=document.querySelector('#profileDashboard .site-mode-panel');if(panel&&profile.previousElementSibling!==panel)panel.after(profile);};
 const modeChange=()=>{const test=api.testing();attach();if(previousTest&&!test){const u=new URL(location.href);u.searchParams.delete('fete');history.replaceState(null,'',u);location.reload();return}previousTest=test;refresh();};
 window.addEventListener('tivi5-site-mode-changed',modeChange);window.addEventListener('tivi5-hub-ready',modeChange);window.addEventListener('tivi5-route-changed',refresh);window.addEventListener('tivi5-breaking-state',refresh);window.addEventListener('resize',refresh,{passive:true});
 if(window.ResizeObserver){const ro=new ResizeObserver(refresh);ro.observe(floor);ro.observe(hub)}
 const obs=new MutationObserver(refresh);obs.observe(hub,{attributes:true,attributeFilter:['hidden']});obs.observe(floor,{attributes:true,attributeFilter:['hidden']});
 setInterval(()=>{if(previousTest!==api.testing()){modeChange();return}attach();refresh();maybeGift()},500);window.addEventListener('tivi5-series-state',maybeGift);modeChange();
}
function loadWishes(){if(wishes!==null)return;wishes={title:'Bonne année 2027 !',body:'',signature:''};fetch('/new-year-wishes.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d&&typeof d.body==='string')wishes={title:String(d.title||'Bonne année 2027 !'),body:d.body,signature:String(d.signature||'')};if(dialog?.open)renderWishes()}).catch(()=>{});}
function refresh(){
 if(!card||!profile)return;const on=api.active(),test=api.testing(),hub=$('dailyHub'),floor=$('hubFloor2'),home=$('accueil');profile.hidden=!test;
 if(on&&!wasActive){started=Date.now();loadWishes()}wasActive=on;
 const alert=document.querySelector('.breaking-card:not([hidden])'),editor=$('hubEditor');
 const can=on&&!alert&&!hub.hidden&&home.classList.contains('active')&&(!editor||editor.hidden);
 if(!can){floor.classList.remove('ny-floor-covered');card.hidden=true;card.dataset.show='false';card.tabIndex=-1;card.setAttribute('aria-hidden','true');if(!on&&dialog.open)requestClose();return;}const floorRect=floor.getBoundingClientRect(),hubRect=hub.getBoundingClientRect(),hasFloor=!floor.hidden&&floorRect.height>10;
 const phase=(Date.now()-started)%28000,show=can&&(phase>=2500&&phase<14500||card===document.activeElement||dialog.open)&&!floor.contains(document.activeElement);
 if(can&&hasFloor){card.classList.remove('ny-standalone');const top=Math.round(floorRect.top-hubRect.top)+'px',height=Math.round(floorRect.height)+'px';if(card.style.getPropertyValue('--ny-top')!==top)card.style.setProperty('--ny-top',top);if(card.style.getPropertyValue('--ny-height')!==height)card.style.setProperty('--ny-height',height);}else if(can){card.classList.add('ny-standalone');}
 floor.classList.toggle('ny-floor-covered',show&&hasFloor);card.hidden=!can;card.dataset.show=String(show);card.tabIndex=show?0:-1;card.setAttribute('aria-hidden',String(!show));
 if(!on&&dialog.open)requestClose();
}
function requestClose(){if(!dialog?.open||closing)return;closing=true;dialog.classList.add('ny-closing');if(reduce.matches){dialog.close();return}setTimeout(()=>{if(dialog.open)dialog.close()},260)}
function closeButton(){const b=make('button','ny-close');b.type='button';b.setAttribute('aria-label','Fermer');b.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6L18 18M18 6L6 18"/></svg>';b.onclick=requestClose;return b}
const wishHighlights=["élections municipales de mars dernier",'"Les 5 atouts d\'une ville"',"5 cartes retournées face cachée",'"Landerneau 2026"',"les soirées électorales",'"Les 5 essentiels"',"chaque matin à 6h","l'élection présidentielle","Toluna et OpinionWay","TIVI5 fêtera ses 5 ans!","une très belle et heureuse année 2027","Merci pour cette belle année 2026."];
function wishParagraph(text){const p=make('p','');const matches=wishHighlights.flatMap(term=>{const at=text.indexOf(term);return at<0?[]:[{at,term}] }).sort((a,b)=>a.at-b.at);let offset=0;for(const {at,term} of matches){if(at<offset)continue;p.append(document.createTextNode(text.slice(offset,at)),make('strong','ny-wish-highlight',term));offset=at+term.length;}p.append(document.createTextNode(text.slice(offset)));return p;}
function wishesTitle(){const value=wishes?.title||'Bonne année 2027 !',h=make('h1','');if(value==='Bonne année 2027 !'){const line=make('span','ny-dialog-greeting','Bonne année'),year=make('span','ny-dialog-year');year.append(digits('ny-dialog-digits'),make('b','ny-dialog-bang','!'));h.append(line,document.createTextNode(' '),year);}else{h.textContent=value;}return h;}
function renderWishes(){
 dialog.replaceChildren();const head=make('div','ny-dialog-cover');head.append(closeButton(),wishesTitle());dialog.append(head);
 const body=make('div','ny-dialog-body');
 if(wishes?.body?.trim()){for(const s of wishes.body.trim().split(/\n\s*\n/))body.append(wishParagraph(s));if(wishes.signature)body.append(make('strong','ny-signature',wishes.signature));}else if(api.testing()||new URLSearchParams(location.search).get('fete')==='2027'){body.append(make('p','','Aperçu — les vœux de la rédaction seront ajoutés par Paul.'));}
 dialog.append(body);
}
function showWishes(){if(!api.active())return;loadWishes();renderWishes();closing=false;dialog.classList.remove('ny-closing');if(!dialog.open)dialog.showModal()}

// The grant itself is permanent in the versioned freeze policy; only this announcement is seasonal.
let giftDialog=null,giftClosing=false,giftGesture=null,giftSeen=new Set();
function giftAlreadySeen(key){if(giftSeen.has(key))return true;try{return localStorage.getItem(key)==='yes'}catch{return false}}
function giftClose(){if(!giftDialog?.open||giftClosing)return;giftClosing=true;giftDialog.classList.add('ny-closing');if(reduce.matches){giftDialog.close();return}setTimeout(()=>{if(giftDialog.open)giftDialog.close()},260);}
function showGift(g,preview=false){
 if(!api.active()||!g||giftDialog?.open||document.querySelector('dialog[open]'))return;
 if(!giftDialog){
  giftDialog=make('dialog','ny-dialog ny-gift-dialog');giftDialog.setAttribute('aria-labelledby','ny-gift-title');document.body.append(giftDialog);
  giftDialog.addEventListener('cancel',e=>{e.preventDefault();giftClose()});
  giftDialog.addEventListener('close',()=>{giftClosing=false;giftDialog.classList.remove('ny-closing')});
  giftDialog.addEventListener('touchstart',e=>{if(e.touches.length!==1||giftDialog.scrollTop>3)return;giftGesture={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});
  giftDialog.addEventListener('touchend',e=>{if(!giftGesture)return;const t=e.changedTouches[0],dy=t.clientY-giftGesture.y,dx=t.clientX-giftGesture.x;giftGesture=null;if(dy>65&&dy>Math.abs(dx)*1.3&&giftDialog.scrollTop<4)giftClose()},{passive:true});
  giftDialog.addEventListener('click',e=>{if(e.target!==giftDialog)return;const r=giftDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)giftClose()});
 }
 const cover=make('div','ny-dialog-cover ny-gift-cover'),close=closeButton();close.onclick=giftClose;
 const title=make('h1','','Bonne année !');title.id='ny-gift-title';
 const ice=make('div','ny-gift-ice');ice.setAttribute('aria-hidden','true');
 ice.innerHTML='<svg viewBox="0 0 100 100" fill="none" aria-hidden="true"><defs><linearGradient id="nyGiftIce" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f0fcff"/><stop offset="1" stop-color="#79bdf5"/></linearGradient></defs><rect x="14" y="14" width="72" height="72" rx="19" fill="url(#nyGiftIce)" fill-opacity=".29" stroke="#dcf7ff" stroke-width="2" transform="rotate(-9 50 50)"/><g stroke="#eafaff" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"><path d="M50 24V76M27.5 37L72.5 63M27.5 63L72.5 37M43 30L50 37L57 30M43 70L50 63L57 70M28 45L38 44L36 34M64 66L62 56L72 55M28 55L38 56L36 66M64 34L62 44L72 45"/></g></svg>';
 const label=make('strong','ny-gift-label',g.credited>0?'+1 gel offert':'Votre réserve est pleine');
 cover.append(close,title,ice,label,confetti());
 const body=make('div','ny-dialog-body ny-gift-body');body.append(make('p','',g.credited>0?'Pour bien commencer 2027, TIVI5 vous offre un gel pour protéger votre série de lecture. Il sera utilisé automatiquement si vous manquez une édition.':'Pour bien commencer 2027, TIVI5 vous offre un gel dans la limite de votre réserve de trois. Votre réserve est déjà pleine.'));
 const done=make('button','glass-btn','Merci !');done.type='button';done.onclick=giftClose;body.append(done);
 giftDialog.replaceChildren(cover,body);giftClosing=false;giftDialog.classList.remove('ny-closing');giftDialog.showModal();
 if(!preview&&g.key){giftSeen.add(g.key);try{localStorage.setItem(g.key,'yes')}catch{}}
}
function maybeGift(){
 if(giftDialog?.open){if(!api.active())giftClose();return}
 const g=window.TIVI5_SERIES_STATE?.newYearGift;
 if(!api.active()||api.testing()||!g?.key||giftAlreadySeen(g.key)||document.hidden||document.documentElement.hasAttribute('data-reader-loading')||document.body.classList.contains('intro-pending')||document.querySelector('dialog[open]'))return;
 const home=$('accueil'),profile=$('profil');
 if(!home?.classList.contains('active')&&!profile?.classList.contains('active'))return;
 showGift(g);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
