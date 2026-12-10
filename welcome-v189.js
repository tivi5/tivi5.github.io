(()=>{'use strict';
const d=document.getElementById('firstVisit');if(!d)return;
const by=id=>document.getElementById(id);
const steps=[
 {eyebrow:'01 / 05 · BONJOUR',title:'L’actualité, autrement.',text:'Chaque matin à 6 h, cinq informations vous attendent. Votre booster n’attend que vous.',art:'<span class="welcome-five">5</span>',action:'Je découvre →'},
 {eyebrow:'02 / 05 · LE GESTE',title:'À vous de déchirer !',text:'Faites glisser votre doigt sur la couture du booster, puis découvrez vos cinq cartes.',art:'<div class="welcome-pack"><span>tivi5<span style="color:#ff005c">.</span></span><b>5</b><i>⇢</i></div>',action:'Compris !'},
 {eyebrow:'03 / 05 · VOTRE COMPTE',title:'Votre série, partout.',text:'Créez un compte ou connectez-vous ici, sans quitter le tutoriel. C’est gratuit et facultatif.',art:'<span class="welcome-symbol">🔥</span>',action:'Continuer',secondary:'Pas maintenant'},
 {eyebrow:'04 / 05 · NOTIFICATIONS',title:'L’info vient à vous.',text:'Activez les alertes sur cet appareil, ou choisissez de le faire plus tard. Sur iPhone, ouvrez le site depuis l’écran d’accueil.',art:'<span class="welcome-symbol">🔔</span>',action:'Continuer',secondary:'Plus tard'},
 {eyebrow:'05 / 05 · MÉTÉO',title:'Le ciel de votre ville.',text:'Autorisez votre position ou recherchez directement votre commune. Aucun choix n’est obligatoire.',art:'<span class="welcome-symbol">☀️</span>',action:'Terminer',secondary:'Sans météo'}
];
let i=0,finished=false;
const original=new Map(),moving=['localLogin','authStatus','verifyPanel','enablePush','pushStatus','weatherLocate','weatherSearch','weatherResults','weatherStatus'];
function park(){for(const id of moving){const node=by(id);if(node&&!original.has(id)){const anchor=document.createComment('welcome restore '+id);node.before(anchor);original.set(id,anchor);}}}
function restore(){for(const [id,anchor] of original){const node=by(id);if(node&&anchor.parentNode)anchor.after(node);anchor.remove()}original.clear()}
function move(id){const node=by(id);if(node){const slot=by('welcomeInline');if(slot)slot.append(node)}}
function stop(){if(finished)return;finished=true;restore();try{localStorage.setItem('tivi5-welcome-v3','1')}catch(e){}if(d.open)d.close()}
function next(){if(i>=4){stop();return}i++;draw()}
function draw(){
 const s=steps[i];by('welcomeStep').textContent=s.eyebrow;by('welcomeTitle').textContent=s.title;by('welcomeText').textContent=s.text;by('welcomeArt').innerHTML=s.art;
 by('welcomeDots').replaceChildren(...steps.map((_,j)=>{const dot=document.createElement('span');dot.className=j===i?'on':'';return dot}));
 restore();park();const slot=by('welcomeInline');slot.replaceChildren();if(i===2){move('localLogin');move('verifyPanel');move('authStatus');}
 if(i===3){move('enablePush');move('pushStatus');}
 if(i===4){move('weatherLocate');move('weatherSearch');move('weatherResults');move('weatherStatus');}
 const signedIn=by('localLogin')?.hidden===true;
 by('welcomeNext').textContent=i===2&&signedIn?'Mon compte est prêt →':s.action;
 by('welcomeSkip').textContent=s.secondary||'Passer';by('welcomeNext').hidden=i===2&&!signedIn;
 const stage=d.querySelector('.welcome-stage');stage.classList.remove('welcome-enter');void stage.offsetWidth;stage.classList.add('welcome-enter');d.scrollTop=0;
}
by('welcomeNext').addEventListener('click',()=>next());
by('welcomeSkip').addEventListener('click',()=>{if(i<2)stop();else next()});
window.addEventListener('tivi5-account-changed',e=>{if(!d.open||i!==2)return;if(e.detail?.signedIn){by('welcomeNext').hidden=false;by('welcomeNext').textContent='Mon compte est prêt →';by('welcomeText').textContent='Compte connecté ! Vous pouvez continuer le tutoriel.';setTimeout(()=>{if(d.open&&i===2)next()},1000)}});
window.addEventListener('tivi5-push-ready',()=>{if(d.open&&i===3){by('welcomeText').textContent='Notifications activées sur cet appareil !';setTimeout(()=>{if(d.open&&i===3)next()},1100)}});
window.addEventListener('tivi5-weather-chosen',e=>{if(d.open&&i===4){by('welcomeText').textContent='Météo configurée pour '+(e.detail?.city||'votre ville')+'.';setTimeout(()=>{if(d.open&&i===4)stop()},1300)}});

/* Swipe horizontally on the presentation itself, never hijack controls or form fields. */
let swipeStart=null;
const stage=d.querySelector('.welcome-stage');
stage.addEventListener('touchstart',e=>{
 if(e.touches.length!==1||e.target.closest('button,input,textarea,select,form,a,.welcome-inline'))return;
 const t=e.touches[0];swipeStart={x:t.clientX,y:t.clientY,at:Date.now()};
},{passive:true});
stage.addEventListener('touchend',e=>{
 if(!swipeStart||!e.changedTouches.length)return;
 const t=e.changedTouches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y;swipeStart=null;
 if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.25)return;
 const target=i+(dx<0?1:-1);
 if(target<0||target>=steps.length)return;
 i=target;draw();
},{passive:true});
stage.addEventListener('touchcancel',()=>{swipeStart=null},{passive:true});
stage.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'||e.target.closest('button,input,textarea,select,form,a,.welcome-inline'))return;
 swipeStart={x:e.clientX,y:e.clientY,at:Date.now(),pointer:e.pointerId};
});
stage.addEventListener('pointerup',e=>{
 if(!swipeStart||swipeStart.pointer!==e.pointerId)return;
 const dx=e.clientX-swipeStart.x,dy=e.clientY-swipeStart.y;swipeStart=null;
 if(Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.25)return;
 const target=i+(dx<0?1:-1);
 if(target<0||target>=steps.length)return;
 i=target;draw();
});
stage.addEventListener('pointercancel',()=>{swipeStart=null});

d.addEventListener('cancel',e=>{e.preventDefault();stop()});
d.addEventListener('close',()=>{if(!finished)stop()});
let seen=false;try{seen=!!localStorage.getItem('tivi5-welcome-v3')}catch(e){}
if(!seen){let attempts=0;const timer=setInterval(()=>{if(++attempts>120){clearInterval(timer);return;}if(!document.getElementById('intro')?.hidden||document.querySelector('dialog[open]'))return;clearInterval(timer);park();draw();d.showModal()},400)}
})();