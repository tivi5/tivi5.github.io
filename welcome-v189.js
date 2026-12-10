(()=>{'use strict';
const d=document.getElementById('firstVisit');if(!d)return;
const by=id=>document.getElementById(id);
const steps=[
 {eyebrow:'01 / 05 · BONJOUR',title:'L’actualité, autrement.',text:'Chaque matin à 6 h, cinq infos essentielles. Votre booster n’attend que vous.',art:'<span class="welcome-five">5</span>',action:'Je découvre →'},
 {eyebrow:'02 / 05 · LE GESTE',title:'À vous de déchirer !',text:'Faites glisser votre doigt sur la couture du booster, puis découvrez vos cinq cartes.',art:'<div class="welcome-pack"><span>tivi5<span style="color:#ff005c">.</span></span><b>5</b><i>⇢</i></div>',action:'Compris !'},
 {eyebrow:'03 / 05 · VOTRE COMPTE',title:'Gardez votre série.',text:'Un compte gratuit pour retrouver vos lectures et votre série quotidienne. Vous pouvez aussi continuer sans compte.',art:'<span class="welcome-symbol">🔥</span>',action:'Créer mon compte',secondary:'Pas maintenant'},
 {eyebrow:'04 / 05 · NOTIFICATIONS',title:'L’info vient à vous.',text:'Recevez votre booster du matin et, si vous le souhaitez, les éditions spéciales. Vous décidez.',art:'<span class="welcome-symbol">🔔</span>',action:'Voir mes notifications',secondary:'Plus tard'},
 {eyebrow:'05 / 05 · MÉTÉO',title:'Le ciel de votre ville.',text:'Choisissez votre commune ou autorisez votre position. La localisation reste facultative.',art:'<span class="welcome-symbol">☀️</span>',action:'Choisir ma ville',secondary:'Terminer sans localisation'}
];
let i=0;
function close(){try{localStorage.setItem('tivi5-welcome-v2','1')}catch(e){}if(d.open)d.close();}
function goNext(){if(++i>=steps.length)close();else draw();}
function draw(){const s=steps[i];by('welcomeStep').textContent=s.eyebrow;by('welcomeTitle').textContent=s.title;by('welcomeText').textContent=s.text;by('welcomeArt').innerHTML=s.art;by('welcomeNext').textContent=s.action;by('welcomeSkip').textContent=s.secondary||'Passer';by('welcomeDots').replaceChildren(...steps.map((_,j)=>{const dot=document.createElement('span');dot.className=j===i?'on':'';return dot}));d.querySelector('.welcome-stage').classList.remove('welcome-enter');void d.offsetWidth;d.querySelector('.welcome-stage').classList.add('welcome-enter');}
by('welcomeNext').addEventListener('click',()=>{if(i===2){close();document.querySelector('[data-tab="profil"]')?.click();return;}if(i===3){close();document.querySelector('[data-tab="profil"]')?.click();document.getElementById('enablePush')?.scrollIntoView({behavior:'smooth',block:'center'});return;}if(i===4){close();document.getElementById('weatherPill')?.click();return;}goNext()});
by('welcomeSkip').addEventListener('click',()=>{if(i>=2)goNext();else close()});
d.addEventListener('cancel',e=>{e.preventDefault();close()});
let seen=false;try{seen=!!localStorage.getItem('tivi5-welcome-v2')}catch(e){}
if(!seen){let attempts=0;const timer=setInterval(()=>{if(++attempts>100){clearInterval(timer);return;}if(!document.getElementById('intro')?.hidden||document.querySelector('dialog[open]'))return;clearInterval(timer);draw();d.showModal();},400);}
})();