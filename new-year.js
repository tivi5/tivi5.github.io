/* One-day visual celebration. No editorial, account, storage or Firebase writes. */
(function(root){
 'use strict';
 const zone='Europe/Paris',day=new Intl.DateTimeFormat('fr-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
 function isNewYear(date=new Date()){const p=Object.fromEntries(day.formatToParts(date).map(x=>[x.type,x.value]));return p.year==='2027'&&p.month==='01'&&p.day==='01'}
 const preview=typeof location!=='undefined'&&new URLSearchParams(location.search).get('fete')==='2027';
 const active=(date=new Date())=>preview||isNewYear(date);
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst:()=>{}});
 if(typeof document==='undefined')return;
 const html=document.documentElement;let canvas,ctx,raf=0,mode='',w=0,h=0,last=0,particles=[],bursting=[],burstUntil=0,previousActive=null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),colors=['#c99a37','#f5cd70','#fff5d5','#72acd7','#b8a0df','#e3c88a'];
 const rnd=(a,b)=>a+Math.random()*(b-a);
 function canvasInit(){if(canvas)return;canvas=document.createElement('canvas');canvas.id='ny-particles';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;document.body.append(canvas);ctx=canvas.getContext('2d',{alpha:true});}
 function measure(kind){if(!canvas||!ctx)return;const d=Math.min(devicePixelRatio||1,1.5),vw=document.documentElement.clientWidth,vh=window.innerHeight;const nh=kind==='home'?Math.min(vh,Math.max(180,Math.min(360,vh*.42))):vh;if(vw===w&&nh===h)return;w=vw;h=nh;canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);ctx.setTransform(d,0,0,d,0,0);particles=[];}
 // Depth is encoded in radius, blur, speed and opacity — not a uniform snow overlay.
 function particle(initial=false){const depth=Math.random(),size=depth<.56?rnd(.8,2):depth<.88?rnd(2,3.8):rnd(4,6.8);return {x:rnd(0,w),y:initial?rnd(-15,h):-12,depth,size,vy:16+depth*47,vx:rnd(-12,12),rot:rnd(0,6.28),spin:rnd(-1.5,1.5),phase:rnd(0,6.28),color:colors[Math.floor(Math.random()*colors.length)],shape:Math.random()<.30?'star':'foil'}}
 function draw(p,alpha){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot);ctx.globalAlpha=alpha;ctx.fillStyle=p.color;ctx.shadowColor=p.color;ctx.shadowBlur=p.depth>.85?p.size*2.2:p.depth>.5?2.2:0;if(p.depth>.88&&'filter' in ctx)ctx.filter='blur(1.4px)';const r=p.size;
 if(p.shape==='star'){ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/2,rr=j%2?r*.23:r*1.65;const x=Math.cos(a)*rr,y=Math.sin(a)*rr;j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill()}else{ctx.fillRect(-r*.36,-r*.68,r*.72,r*1.36)}
 ctx.restore();}
 function currentMode(){if(!previousActive||reduce.matches||document.hidden)return '';if(performance.now()<burstUntil)return 'burst';const intro=document.getElementById('intro');if(intro&&!intro.hidden)return 'intro';const home=document.getElementById('accueil');if(home?.classList.contains('active')&&!home.hidden&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('intro-pending'))return 'home';return ''}
 function frame(t){raf=0;const next=currentMode();if(!next){canvas.hidden=true;last=0;mode='';return}if(mode!==next){mode=next;canvas.dataset.mode=mode;particles=[];last=0}canvas.hidden=false;measure(mode);const dt=Math.min(.045,(t-last)/1000||.016);last=t;ctx.clearRect(0,0,w,h);
 if(mode==='burst'){for(const p of bursting){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=175*dt;p.rot+=p.spin*dt;p.life-=dt;if(p.life>0)draw(p,Math.min(1,p.life/.6))}}
 else{const count=Math.min(mode==='intro'?84:72,Math.max(25,Math.round(w/(mode==='intro'?8:12))));while(particles.length<count)particles.push(particle(true));for(let n=0;n<particles.length;n++){let p=particles[n];p.y+=p.vy*dt;p.x+=(p.vx+Math.sin(t/1100+p.phase)*6)*dt;p.rot+=p.spin*dt;if(p.y>h+15||p.x<-25||p.x>w+25)p=particles[n]=particle();const fade=mode==='home'?Math.min(1,Math.max(0,(h-p.y)/(h*.45))):1;const twinkle=.7+.3*Math.sin(t/520+p.phase);draw(p,fade*twinkle*(.36+p.depth*.60));}}
 raf=requestAnimationFrame(frame);}
 function sync(){const on=active();if(on!==previousActive){previousActive=on;html.toggleAttribute('data-new-year',on);window.TIVI5_FOIL?.artwork?.();}if(!document.body)return;const next=currentMode();if(next){canvasInit();if(ctx&&!raf)raf=requestAnimationFrame(frame)}else if(canvas){canvas.hidden=true;if(raf)cancelAnimationFrame(raf);raf=0;mode='';last=0}}
 function burst(element){if(!active()||reduce.matches||document.hidden)return;canvasInit();if(!ctx)return;measure('burst');const r=element?.getBoundingClientRect?.(),x=r?r.left+r.width/2:w/2,y=r?r.top+r.height*.22:h*.42;bursting=Array.from({length:78},()=>{const p=particle(),a=rnd(-Math.PI,0),speed=rnd(105,390);return {...p,x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-40,life:rnd(1.0,2.4)}});burstUntil=performance.now()+2400;sync()}
 root.TIVI5_NEW_YEAR=Object.freeze({active,isNewYear,word:()=>active()?'Bonne année':null,burst});
 html.toggleAttribute('data-new-year',active());previousActive=active();
 function init(){sync();const obs=new MutationObserver(sync);for(const n of [document.body,document.getElementById('intro'),document.getElementById('accueil')])if(n)obs.observe(n,{attributes:true,attributeFilter:['class','hidden']});document.addEventListener('visibilitychange',sync);window.addEventListener('tivi5-route-changed',sync);window.addEventListener('pageshow',sync);reduce.addEventListener?.('change',sync);setInterval(sync,15000);for(const boundary of [Date.parse('2027-01-01T00:00:00+01:00'),Date.parse('2027-01-02T00:00:00+01:00')]){const delay=boundary-Date.now();if(delay>0&&delay<2147483000)setTimeout(sync,delay+30);}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(globalThis);
