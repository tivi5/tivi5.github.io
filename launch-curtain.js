(()=>{'use strict';const s=window.TIVI5_LAUNCH;if(!s)return;const root=document.documentElement,$=id=>document.getElementById(id);let install=null,setup=false,opened=false,originalTitle=document.title,originalPref=null,originalSummary=null;
function status(text){const e=$('launchState');if(e&&e.textContent!==text)e.textContent=text}
function gate(){
 if(Date.now()>=s.launch)return false;
 const a=s.account;
 return !(s.resolved&&a?.signedIn&&a.verified&&a.owner===true);
}
function roll(el,value){
 if(el.dataset.digits===value)return;
 const old=el.dataset.digits||'',reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(el.children.length!==value.length){el.replaceChildren(...Array.from(value,()=>{const wheel=document.createElement('span'),track=document.createElement('span');wheel.className='launch-wheel';track.className='launch-wheel-track';wheel.setAttribute('aria-hidden','true');wheel.append(track);return wheel}));}
 Array.from(value).forEach((digit,i)=>{
  const wheel=el.children[i],track=wheel.firstElementChild;
  if(old[i]===digit&&track.childElementCount)return;
  track.getAnimations?.().forEach(a=>a.cancel());
  const span=n=>Object.assign(document.createElement('span'),{textContent:n});
  if(!old[i]||reduce||!track.animate||!wheel.clientHeight){track.replaceChildren(span(digit));return}
  track.replaceChildren(span(old[i]),span(digit));
  const anim=track.animate([{transform:'translateY(0)'},{transform:'translateY(-1.24em)'}],{duration:380,easing:'cubic-bezier(.12,.75,.18,1)',fill:'forwards'});
  anim.onfinish=()=>{if(track.getAnimations().includes(anim)){track.replaceChildren(span(digit));anim.cancel()}};
 });
 el.dataset.digits=value;el.setAttribute('aria-label',value);
}
const parisHour=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'});
function tick(){
 if(Date.now()>=s.launch){if(root.dataset.prelaunch&&!opened){opened=true;if(window.TIVI5_OFFICIAL?.cross)window.TIVI5_OFFICIAL.cross();else location.reload();}return;}
 if(!root.dataset.prelaunch)return;root.toggleAttribute('data-launch-dawn',Number(parisHour.format(new Date()))===5);const sec=Math.max(0,Math.ceil((s.launch-Date.now())/1000));const nums=[Math.floor(sec/86400),Math.floor(sec%86400/3600),Math.floor(sec%3600/60),sec%60];['launchDays','launchHours','launchMinutes','launchSeconds'].forEach((id,i)=>{const e=$(id);if(e){const value=String(nums[i]).padStart(2,'0');roll(e,value);if(i>0)e.setAttribute('aria-label',value+' '+['','heures','minutes','secondes'][i])}});const label=$('launchDayLabel');if(label)label.textContent=nums[0]===1?'jour':'jours';
}
function setupCopy(active){
 const label=$('prefMorning')?.closest('label')?.querySelector('span'),summary=$('profileNotifications')?.querySelector('summary small');
 if(label){if(!originalPref)originalPref={text:label.firstChild?.nodeValue,sub:label.querySelector('small')?.textContent};if(label.firstChild)label.firstChild.nodeValue=active?'Notifications du matin':originalPref.text;const sub=label.querySelector('small');if(sub)sub.textContent=active?'Dès le 25 décembre, à 6 h':originalPref.sub}
 if(summary){if(originalSummary===null)originalSummary=summary.textContent;summary.textContent=active?'Préparer le lancement':originalSummary}
}
function guide(){
 const verified=!!s.account?.verified,box=$('launchGuide'),hint=$('launchInstallHint');
 if(box)box.hidden=!verified;if(!verified)return;
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),android=/Android/.test(navigator.userAgent),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 if(hint){hint.hidden=standalone||(!ios&&!android&&!install);hint.textContent=ios?'Sur iPhone : Safari → Partager → Sur l’écran d’accueil. Ouvrez ensuite l’icône TIVI5.':'Installez TIVI5 depuis le menu de votre navigateur, si vous le souhaitez.'}
 const button=$('launchInstall');if(button)button.hidden=!install||standalone;
 const p=$('launchNotificationHint');if(p)p.textContent=ios&&!standalone?'Puis, depuis l’icône TIVI5, activez les deux réglages de notifications ci-dessous.':'Activez les notifications du matin, puis celles de cet appareil.';
}
function render(){
 if(!gate()){document.title=originalTitle;setupCopy(false);delete root.dataset.prelaunch;$('launchCurtain')?.setAttribute('hidden','');$('launchSetupHelp')?.setAttribute('hidden','');return}
 if(!s.resolved){status('Vérification de votre session…')}else if(!s.account?.signedIn){status('');}else if(s.account.verified){status('Votre compte est prêt pour le 25 décembre.')}else status('Confirmez votre adresse e-mail pour préparer votre accès.');
 if($('launchSignup'))$('launchSignup').textContent=s.account?.signedIn?'Préparer mes notifications':'Créer un compte ou se connecter';
 document.title='Les 5 essentiels — première édition le 25 décembre';root.dataset.prelaunch=setup?'setup':'waiting';setupCopy(setup);
 $('launchCurtain')?.removeAttribute('hidden');$('launchSetupHelp')?.removeAttribute('hidden');
 if(setup&&s.account?.verified&&$('profileNotifications'))$('profileNotifications').open=true;
 if($('launchAccountHelp'))$('launchAccountHelp').textContent=s.account?.verified?'Dernière étape : les notifications.':s.account?.signedIn?'Vérifiez votre adresse e-mail.':'Préparez votre accès au lancement.';guide();
}
function openSetup(){setup=true;render();window.scrollTo(0,0);setTimeout(()=>{if(!s.account?.signedIn&&!$('authEmail')?.disabled)$('authEmail')?.focus({preventScroll:true})},100)}
function init(){
 if(Date.now()>=s.launch){delete root.dataset.prelaunch;return;}
 $('launchSignup')?.addEventListener('click',openSetup);$('launchBack')?.addEventListener('click',e=>{e.preventDefault();setup=false;render();window.scrollTo(0,0)});
 $('launchInstall')?.addEventListener('click',async()=>{if(!install)return;const prompt=install;install=null;$('launchInstall').hidden=true;try{await prompt.prompt();await prompt.userChoice}catch{}});
 s.render=()=>{render()};
 render();tick();setInterval(tick,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();render()}});window.addEventListener('pageshow',()=>{tick();render()});
}
window.addEventListener('beforeinstallprompt',e=>{if(!root.dataset.prelaunch)return;e.preventDefault();install=e;guide()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();