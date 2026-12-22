/* Permanent archive collector artwork and account badge. No new database fields. */
(()=>{'use strict';
const DAY='2026-12-25',START=Date.parse('2026-12-25T05:00:00Z');
function decorate(shell){
 if(!shell)return;shell.classList.add('first-day-collector');
 const date=shell.querySelector('.foil-edition b'),preview=shell.querySelector('.foil-preview'),stamp=shell.querySelector('.back-stamp'),back=shell.querySelector('.back-right b:nth-of-type(2)+p');
 if(date)date.textContent='25 décembre 2026';if(preview)preview.textContent='ÉDITION INAUGURALE · N° 001';if(stamp)stamp.textContent='N° 001 · TIVI5';if(back)back.textContent='25 décembre 2026';
}
function artwork(date){if(date!==DAY||Date.now()<START)return;decorate(document.getElementById('packShell'));window.TIVI5_FOIL?.artwork()}
function badge(earned){
 const p=document.getElementById('profileDashboard');if(!p)return;let b=document.getElementById('firstDayBadge');
 if(!b){b=document.createElement('div');b.id='firstDayBadge';b.className='first-day-badge';b.hidden=true;b.innerHTML='<div class="first-day-medal" aria-hidden="true"><small>ÉDITION INAUGURALE</small><b>tivi5<span>.</span></b><small>25.12.2026</small></div><div><strong>Membre fondateur</strong><p>Vous étiez là quand tout a commencé.</p></div>';const anchor=document.getElementById('seriesFreeze');anchor?anchor.after(b):p.append(b)}
 b.hidden=!(earned&&Date.now()>=START);
 const finale=document.getElementById('seriesFinale'),panel=finale?.querySelector('.finale-inner');if(panel){let f=document.getElementById('firstDayFinale');if(!f){f=b.cloneNode(true);f.id='firstDayFinale';f.classList.add('first-day-finale');panel.querySelector('#finaleReturn')?.before(f)}f.hidden=b.hidden||Date.now()>=Date.parse('2026-12-25T23:00:00Z')||window.TIVI5_READER_EDITION?.date!==DAY;}
}
window.TIVI5_FIRST_DAY=Object.freeze({decorate,artwork,badge});
})();
