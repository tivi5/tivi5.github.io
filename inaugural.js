/* V131 — Temporary launch experience. Remove this file and its hooks after 25/12.
   Permanent collector artwork + badge are handled by first-day.js. */
(()=>{'use strict';
const DAY='2026-12-25', START=Date.parse('2026-12-25T05:00:00Z'), END=Date.parse('2026-12-25T23:00:00Z');
const $=id=>document.getElementById(id);
const live=()=>Date.now()>=START&&Date.now()<END;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const canPreview=()=>Date.now()<END&&window.TIVI5_LAUNCH?.account?.owner===true&&window.TIVI5_LAUNCH?.account?.verified===true;
let dialog,preview=false,step=0,ownerButton=null,previewFoil=null,previewRun=0,ctx=null,lastTrail=0;
const soundKey='tivi5-inaugural-muted';
let muted=false;try{muted=localStorage.getItem(soundKey)==='yes'}catch{}
function setMute(value){muted=value;try{localStorage.setItem(soundKey,value?'yes':'no')}catch{}}
function eligible(){return live()&&window.TIVI5_READER_EDITION?.date===DAY&&window.TIVI5_READER_EDITION?.eligible===true&&!new URLSearchParams(location.search).has('edition')&&window.TIVI5_READER_SPECIAL_MODE!==true}
function unlock(){if(muted)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;try{if(!ctx||ctx.state==='closed')ctx=new Audio();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}}
function chime(kind='burst'){
 if(muted||!ctx||ctx.state!=='running')return;
 const t=ctx.currentTime,notes=kind==='badge'?[659.25,783.99,987.77,1318.51]:kind==='jingle'?[523.25,659.25,783.99,1046.5]:[1567.98,2093,2637.02,3135.96,2349.32,4186.01];
 try{notes.forEach((hz,i)=>{const s=t+i*(kind==='burst'?.039:.09),o=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner?.();o.type='sine';o.frequency.setValueAtTime(hz,s);o.frequency.exponentialRampToValueAtTime(hz*.995,s+.35);g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(kind==='burst'?.035:.055,s+.009);g.gain.exponentialRampToValueAtTime(.0001,s+.46);o.connect(g);if(pan){pan.pan.value=(i%2?.28:-.28);g.connect(pan);pan.connect(ctx.destination)}else g.connect(ctx.destination);o.start(s);o.stop(s+.47)})}catch{}
}
function playJingle(){unlock();if(ctx?.state==='running')chime('jingle');else ctx?.resume().then(()=>chime('jingle')).catch(()=>{})}
const hues=['#ffffff','#d9e7fa','#e8d8f6','#e8faff','#b5cce6','#f4cee6'];
function sparkleNode(i){const e=document.createElement('i');e.className='inaugural-particle'+(i%4===0?' star':'');e.style.setProperty('--spark-color',hues[i%hues.length]);return e}
function ambient(shell){
 if(!shell||shell.querySelector('.inaugural-ambient')||reduced())return;
 const layer=document.createElement('div');layer.className='inaugural-ambient';layer.setAttribute('aria-hidden','true');
 for(let i=0;i<14;i++){const e=sparkleNode(i);e.style.left=((i*43+11)%100)+'%';e.style.top=((i*29+6)%98)+'%';e.style.setProperty('--spark-size',(i%4===0?9:3+i%3)+'px');e.style.setProperty('--spark-delay',(-i*.37)+'s');e.style.setProperty('--spark-duration',(2.1+(i%5)*.51)+'s');layer.append(e)}
 shell.append(layer);
}
function particles(shell,mode='burst',x=50,y=12,root=null){
 if(!shell?.isConnected||reduced()||typeof Element.prototype.animate!=='function')return;
 const r=shell.getBoundingClientRect();if(!r.width||!r.height)return;
 const host=root||document.body,layer=document.createElement('div');layer.className='inaugural-flight-sparks';layer.setAttribute('aria-hidden','true');host.append(layer);
 const amount=mode==='trail'?5:mode==='badge'?32:innerWidth<600?42:60;
 for(let i=0;i<amount;i++){const e=sparkleNode(i),rand=Math.random(),size=(i%5===0?8:2+rand*4),spread=mode==='burst'?(.15+Math.random()*.7)*r.width:0;
  e.style.width=e.style.height=size+'px';e.style.left=(r.left+r.width*x/100+(mode==='burst'?(Math.random()-.5)*spread:0))+'px';e.style.top=(r.top+r.height*y/100)+'px';layer.append(e);
  const a=Math.random()*Math.PI*2,dist=mode==='trail'?18+rand*44:mode==='badge'?40+rand*125:45+rand*Math.min(245,r.height*.65),dx=Math.cos(a)*dist,dy=mode==='burst'?-Math.abs(Math.sin(a))*dist-18:Math.sin(a)*dist,spin=(rand-.5)*330,duration=mode==='trail'?420+rand*300:850+rand*700;
  e.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.1)'},{opacity:.95,transform:'translate(-50%,-50%) translate('+dx*.2+'px,'+dy*.2+'px) rotate('+spin*.2+'deg) scale(1)',offset:.18},{opacity:.82,transform:'translate(-50%,-50%) translate('+dx*.8+'px,'+(dy*.88-8)+'px) rotate('+spin*.8+'deg) scale(.8)',offset:.62},{opacity:0,transform:'translate(-50%,-50%) translate('+dx+'px,'+(dy+35)+'px) rotate('+spin+'deg) scale(.12)'}],{duration,delay:mode==='trail'?0:i%7*17,easing:'cubic-bezier(.12,.65,.25,1)',fill:'both'});
 }
 setTimeout(()=>layer.remove(),mode==='trail'?800:1800);
}
function trail(shell,x,y,root=null){const n=performance.now();if(n-lastTrail<65)return;lastTrail=n;particles(shell,'trail',x,y,root)}
function burst(shell,root=null){particles(shell,'burst',50,12,root);chime()}
function disposePreview(){previewRun++;previewFoil?.dispose();previewFoil=null}
function ensure(){
 if(dialog)return dialog;dialog=document.createElement('dialog');dialog.id='inauguralDialog';dialog.setAttribute('aria-labelledby','inauguralTitle');dialog.innerHTML='<div class="inaugural-inner"><button type="button" class="inaugural-close" aria-label="Fermer">×</button><div class="inaugural-brand">tivi5<span>.</span></div><div class="inaugural-sparks" aria-hidden="true"></div><div class="inaugural-content"></div></div>';dialog.querySelector('.inaugural-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{disposePreview();dialog.querySelectorAll('.inaugural-flight-sparks').forEach(e=>e.remove());dialog.querySelector('.inaugural-content').replaceChildren();preview=false});document.body.append(dialog);return dialog;
}
function content(html){const d=ensure(),c=d.querySelector('.inaugural-content');d.dataset.scene=String(step);c.innerHTML=html;if(!reduced())c.animate([{opacity:0,transform:'translateY(17px) scale(.975)'},{opacity:1,transform:'none'}],{duration:480,easing:'cubic-bezier(.16,.85,.25,1)'});return c}
function welcome(){
 step=1;const c=content('<div class="inaugural-date">25 décembre 2026</div><h2 id="inauguralTitle">Tout commence<br>aujourd’hui<span>.</span></h2><p>Une nouvelle façon de s’informer.<br>Une aventure qui commence avec vous.</p><button class="inaugural-primary" type="button">Découvrir mes premiers essentiels</button><button class="inaugural-sound" type="button">♪ Écouter le jingle</button>');
 c.querySelector('.inaugural-sound').onclick=playJingle;c.querySelector('.inaugural-primary').onclick=()=>preview?badge():dialog.close();if(!reduced()){const title=c.querySelector('h2');title.animate([{opacity:0,transform:'translateY(25px) scale(.93)',filter:'blur(8px)'},{opacity:1,transform:'none',filter:'blur(0)'}],{duration:780,easing:'cubic-bezier(.16,.85,.25,1)',fill:'both'});for(const [i,e] of [...c.querySelectorAll('p,button')].entries())e.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:500,delay:180+i*100,easing:'cubic-bezier(.18,.8,.25,1)',fill:'both'})}
}
function badge(){
 step=2;const c=content('<div class="inaugural-date">Après les cinq cartes · simulation</div><div class="inaugural-medal" aria-hidden="true"><small>ÉDITION INAUGURALE</small><b>tivi5<span>.</span></b><small>25.12.2026</small></div><h2 id="inauguralTitle">Membre<br>fondateur<span>.</span></h2><p>Vous étiez là quand tout a commencé.</p><button class="inaugural-primary" type="button">Voir la notification</button>');c.querySelector('button').onclick=notification;const demoMedal=c.querySelector('.inaugural-medal');demoMedal.removeAttribute('aria-hidden');demoMedal.setAttribute('role','button');demoMedal.tabIndex=0;demoMedal.setAttribute('aria-label','Examiner le badge en 3D');demoMedal.onclick=()=>window.TIVI5_FIRST_DAY?.previewBadge();demoMedal.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();demoMedal.click()}};if(!reduced()){const m=c.querySelector('.inaugural-medal');m.animate([{opacity:0,transform:'perspective(850px) translateY(20px) rotateY(-30deg) rotateX(10deg) scale(.9)'},{opacity:1,transform:'perspective(850px) rotateY(5deg)',offset:.78},{opacity:1,transform:'none'}],{duration:1050,easing:'cubic-bezier(.18,.8,.25,1)'})}chime('badge');
}
function notification(){
 step=3;const c=content('<div class="inaugural-date">Aperçu · aucune notification envoyée</div><h2 id="inauguralTitle">Votre premier<br>rendez-vous<span>.</span></h2><div class="inaugural-notif"><strong>tivi5.</strong><b>Tout commence aujourd’hui. 🩷</b><p>Vos tout premiers 5 essentiels vous attendent. Découvrez une nouvelle façon de vous informer.</p></div><button class="inaugural-primary" type="button">Rejouer l’aperçu</button>');c.querySelector('button').onclick=pack;
}
function pack(){
 disposePreview();step=0;const c=content('<div class="inaugural-date">Visionneuse privée · 25 décembre, 6 h</div><h2 id="inauguralTitle" class="inaugural-preview-title">Édition inaugurale<span>.</span></h2><div class="inaugural-demo-pack"></div><div class="inaugural-actions"><button type="button" class="inaugural-flip">↻ Retourner</button><button type="button" class="inaugural-primary">Ouvrir</button><button type="button" class="inaugural-mute" aria-label="Son de l’ouverture"></button></div><p class="inaugural-hint">Glissez sur le haut du booster pour le déchirer. Aucun enregistrement de lecture.</p>');
 const box=c.querySelector('.inaugural-demo-pack'),original=$('packShell');if(!original)return;
 const shell=original.cloneNode(true);shell.removeAttribute('id');shell.removeAttribute('style');shell.className='pack-shell first-day-collector';shell.querySelectorAll('canvas,.tear-strip,.tear-hit,.tear-guide,.inaugural-ambient,[hidden]').forEach(n=>n.remove());shell.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));shell.querySelectorAll('.pack-rig,.pack,.pack-back').forEach(n=>n.removeAttribute('style'));const name=shell.querySelector('.pack-name');if(name)name.textContent='essentiels';window.TIVI5_FIRST_DAY?.decorate(shell);box.append(shell);ambient(shell);
 const hit=document.createElement('button');hit.className='inaugural-tear-hit';hit.type='button';hit.setAttribute('aria-label','Déchirer le booster');shell.append(hit);
 previewFoil=window.TIVI5_CREATE_FOIL?.(shell,box,{preview:true})||null;
 let yaw=0,drag=null,orbit=null,busy=false,p=0,trace=[];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function pose(y,tilt=0){shell.style.setProperty('--yaw',y+'deg');shell.style.setProperty('--pitch',tilt+'deg');previewFoil?.pose()}
 function flip(){if(busy||drag||orbit)return;yaw+=180;shell.classList.add('turning');pose(yaw);setTimeout(()=>shell.classList.remove('turning'),480)}
 function cut(value){p=clamp(value,0,1);const x=p*100,y=12+Math.sin(x*.17)*.7;trace.push([x,y]);previewFoil?.tear(p,1,Math.cos(yaw*Math.PI/180)<0,trace);if(!shell.classList.contains('foil-3d-ready')){for(const face of shell.querySelectorAll('.pack,.pack-back'))face.style.clipPath='polygon(0 12%, '+x+'% '+y+'%, '+x+'% 0,100% 0,100% 100%,0 100%)'}trail(shell,x,y,dialog)}
 const mute=c.querySelector('.inaugural-mute');function muteLabel(){mute.textContent=muted?'Son coupé':'♪ Son';mute.setAttribute('aria-pressed',String(muted))}muteLabel();mute.onclick=()=>{setMute(!muted);muteLabel();if(!muted)unlock()};
 function resetCut(){p=0;trace=[];previewFoil?.reset();shell.querySelectorAll('.pack,.pack-back').forEach(f=>f.style.removeProperty('clip-path'))}
 async function open(){
  if(busy||!canPreview())return;busy=true;unlock();const run=previewRun;c.querySelectorAll('button').forEach(b=>b.disabled=true);
  if(!reduced()){const start=performance.now(),initial=p;trace=trace.length?trace:[[0,12]];await new Promise(resolve=>{function tick(n){if(run!==previewRun)return resolve();const k=Math.min(1,(n-start)/Math.max(120,320*(1-initial)));cut(initial+(1-initial)*k);k<1?requestAnimationFrame(tick):resolve()}requestAnimationFrame(tick)});if(run!==previewRun)return;burst(shell,dialog);previewFoil?.open();const animations=[];for(let i=0;i<5;i++){const card=document.createElement('span');card.className='inaugural-flight-card';card.style.background=['#4197fb','#ff6b00','#ffc700','#ff005c','#4197fb'][i];card.textContent=String(i+1);box.append(card);animations.push(card.animate([{opacity:0,transform:'translate(-50%,0) scale(.55)'},{opacity:1,transform:'translate(calc(-50% + '+((i-2)*28)+'px),-110px) rotate('+((i-2)*13)+'deg) scale(1)',offset:.65},{opacity:0,transform:'translate(calc(-50% + '+((i-2)*45)+'px),-170px) rotate('+((i-2)*17)+'deg) scale(.85)'}],{duration:1000,delay:45*i,easing:'cubic-bezier(.18,.77,.24,1)',fill:'both'}))}animations.push(shell.animate([{opacity:1},{opacity:1,offset:.4},{opacity:0}],{duration:900,fill:'forwards'}));await Promise.all(animations.map(a=>a.finished.catch(()=>{})))}
  if(run===previewRun&&dialog.open&&preview&&step===0&&canPreview()){disposePreview();welcome()}
 }
 c.querySelector('.inaugural-flip').onclick=flip;c.querySelector('.inaugural-primary').onclick=open;hit.onclick=open;
 hit.addEventListener('pointerdown',e=>{if(busy||e.button!==0)return;unlock();e.preventDefault();e.stopPropagation();hit.setPointerCapture(e.pointerId);drag=e.pointerId;trace=[[0,12]];cut(0)});
 hit.addEventListener('pointermove',e=>{if(drag!==e.pointerId||busy)return;const r=shell.getBoundingClientRect();cut(Math.max(p,(e.clientX-r.left)/r.width));if(p>=.96){drag=null;open()}});
 hit.addEventListener('pointerup',e=>{if(drag!==e.pointerId)return;drag=null;if(p>=.85)open();else if(p<.03){resetCut();open()}else resetCut()});hit.addEventListener('pointercancel',()=>{drag=null;if(!busy)resetCut()});
 shell.addEventListener('pointerdown',e=>{if(busy||e.target===hit||e.button!==0)return;e.preventDefault();orbit={id:e.pointerId,x:e.clientX,y:e.clientY};shell.setPointerCapture(e.pointerId);shell.classList.add('orbiting')});
 shell.addEventListener('pointermove',e=>{if(busy||drag!==null)return;const r=shell.getBoundingClientRect();if(orbit?.id===e.pointerId)pose(yaw+clamp((e.clientX-orbit.x)*1.25,-175,175),clamp((orbit.y-e.clientY)*.15,-15,15));else if(e.pointerType==='mouse')pose(yaw+clamp((e.clientX-r.left-r.width/2)/r.width*15,-8,8),clamp((r.top+r.height/2-e.clientY)/r.height*10,-6,6))});
 function end(e){if(orbit?.id!==e.pointerId)return;const dx=e.clientX-orbit.x;orbit=null;shell.classList.remove('orbiting');if(e.type==='pointerup'&&Math.abs(dx)>45)yaw+=Math.sign(dx)*180;shell.classList.add('turning');pose(yaw);setTimeout(()=>shell.classList.remove('turning'),420)}
 shell.addEventListener('pointerup',end);shell.addEventListener('pointercancel',end);shell.addEventListener('pointerleave',()=>{if(!orbit&&!busy&&!drag)pose(yaw)});
}
function updateOwner(){const p=$('profileDashboard');if(!p)return;if(!ownerButton){ownerButton=document.createElement('button');ownerButton.type='button';ownerButton.className='glass-btn inaugural-owner';ownerButton.textContent='✦ Visionneuse du 25 décembre';ownerButton.hidden=true;ownerButton.onclick=()=>{if(!canPreview())return;preview=true;ensure().showModal();pack()};p.prepend(ownerButton)}ownerButton.hidden=!canPreview();if(!canPreview()&&preview&&dialog?.open)dialog.close()}
let finaleCelebrated=false;
function refreshReal(){if(eligible())ambient($('packShell'));else $('packShell')?.querySelector('.inaugural-ambient')?.remove()}
function finale(){const f=$('firstDayFinale'),d=$('seriesFinale');if(!eligible()||!d?.open||!f||f.hidden||finaleCelebrated)return;finaleCelebrated=true;try{if(sessionStorage.getItem('tivi5-first-day-celebrated')==='yes')return;sessionStorage.setItem('tivi5-first-day-celebrated','yes')}catch{}const medal=f.querySelector('.first-day-medal');if(!medal)return;if(!reduced()){medal.animate([{transform:'perspective(650px) translateY(12px) rotateY(-28deg) scale(.92)',opacity:0},{transform:'perspective(650px) rotateY(4deg)',opacity:1,offset:.78},{transform:'none',opacity:1}],{duration:1050,easing:'cubic-bezier(.18,.8,.25,1)'})}chime('badge')}
// Cosmetic effects must never interrupt the real reader if a device lacks an animation/audio capability.
const safe=fn=>(...args)=>{try{return fn(...args)}catch(e){console.warn('TIVI5 inaugural effect:',e?.message||e)}};
window.TIVI5_INAUGURAL={prepare:safe(refreshReal),unlock:safe(()=>{if(eligible())unlock()}),trail:safe((shell,x,y)=>{if(eligible())trail(shell,x,y)}),burst:safe(shell=>{if(eligible())burst(shell)}),welcome:safe(()=>{if(!eligible())return;const d=ensure();if(d.open)return;preview=false;welcome();d.showModal()}),finale:safe(finale)};
window.addEventListener('tivi5-series-state',()=>requestAnimationFrame(finale));
document.addEventListener('DOMContentLoaded',()=>{const d=$('seriesFinale');if(d)new MutationObserver(finale).observe(d,{attributes:true,attributeFilter:['open']});refreshReal()},{once:true});
window.addEventListener('tivi5-launch-account',updateOwner);window.addEventListener('pageshow',updateOwner);document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateOwner()});setInterval(()=>{updateOwner();refreshReal()},60000);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',updateOwner,{once:true});else updateOwner();
})();

