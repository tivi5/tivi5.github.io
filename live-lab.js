// V0.1: local visual preview only, no stream, private data or remote control.
let clockTimer;
export function mount(page){
 if(!page||page.dataset.mounted)return;
 page.dataset.mounted='true';
 page.innerHTML=`<div class="live-lab-heading"><h1 class="ptitle">live.</h1><span class="live-lab-private">Laboratoire privé</span></div>
 <div class="live-lab-screen" aria-label="Écran de prévisualisation, aucun signal vidéo"><span class="live-lab-status">HORS ANTENNE</span><div class="live-lab-brand">tivi5<b>.</b><em>live</em></div><p class="live-lab-caption">Antenne en préparation</p></div>
 <div class="live-lab-meta"><div><h2>Votre future antenne.</h2><p>Diffusion prévue de 6 h à minuit.</p></div><time class="live-lab-clock" aria-label="Heure de Paris"></time></div>`;
 const clock=page.querySelector('time'),format=new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'});
 function update(){if(!page.hidden&&page.classList.contains('active'))clock.textContent=format.format(new Date());}
 update();clearInterval(clockTimer);clockTimer=setInterval(update,1000);window.addEventListener('tivi5-route-changed',update);
}
