(()=>{'use strict';const s=window.TIVI5_LAUNCH;if(!s)return;const root=document.documentElement,$=id=>document.getElementById(id);let install=null,setup=false,opened=false;
function status(text){const e=$('launchState');if(e&&e.textContent!==text)e.textContent=text}
function gate(){
 if(Date.now()>=s.launch)return false;
 const a=s.account,c=Date.parse(a?.createdAt||'');
 return !(s.resolved&&a?.signedIn&&a.verified&&Number.isFinite(c)&&c<s.cutoff);
}
function tick(){
 if(Date.now()>=s.launch){if(root.dataset.prelaunch&&!opened){opened=true;location.reload();}return;}
 const sec=Math.max(0,Math.ceil((s.launch-Date.now())/1000));const nums=[Math.floor(sec/86400),Math.floor(sec%86400/3600),Math.floor(sec%3600/60),sec%60];['launchDays','launchHours','launchMinutes','launchSeconds'].forEach((id,i)=>{const e=$(id);if(e)e.textContent=String(nums[i]).padStart(2,'0')});
}
function render(){
 if(!gate()){delete root.dataset.prelaunch;$('launchCurtain')?.setAttribute('hidden','');$('launchSetupHelp')?.setAttribute('hidden','');return}
 if(!s.resolved){status('Vérification de votre session…')}else if(!s.account?.signedIn){status('');}else if(s.account.verified){status('Votre compte est prêt. Configurez vos notifications.')}else status('Confirmez votre adresse e-mail pour préparer votre accès.');
 root.dataset.prelaunch=setup?'setup':'waiting';
 $('launchCurtain')?.removeAttribute('hidden');$('launchSetupHelp')?.removeAttribute('hidden');
 if(setup&&s.account?.verified&&$('profileNotifications'))$('profileNotifications').open=true;
 if($('launchAccountHelp'))$('launchAccountHelp').textContent=s.account?.verified?'Votre compte est créé. Préparez vos notifications pour le 25 décembre.':s.account?.signedIn?'Confirmez votre adresse avec le lien reçu par e-mail.':'Créez un compte ou connectez-vous pour préparer votre accès.';
}
function openSetup(){setup=true;render();window.scrollTo(0,0);setTimeout(()=>{if(!s.account?.signedIn&&!$('authEmail')?.disabled)$('authEmail')?.focus({preventScroll:true})},100)}
function init(){
 if(Date.now()>=s.launch){delete root.dataset.prelaunch;return;}
 $('launchSignup')?.addEventListener('click',openSetup);$('launchLogin')?.addEventListener('click',openSetup);$('launchBack')?.addEventListener('click',e=>{e.preventDefault();setup=false;render();window.scrollTo(0,0)});
 $('launchInstall')?.addEventListener('click',async()=>{if(!install)return;const prompt=install;install=null;$('launchInstall').hidden=true;try{await prompt.prompt();await prompt.userChoice}catch{}});
 s.render=()=>{if(s.account?.signedIn&&gate())setup=true;render()};
 if(s.account?.signedIn&&gate())setup=true;
 render();tick();setInterval(tick,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();render()}});window.addEventListener('pageshow',()=>{tick();render()});
}
window.addEventListener('beforeinstallprompt',e=>{if(!root.dataset.prelaunch)return;e.preventDefault();install=e;if($('launchInstall'))$('launchInstall').hidden=false});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();