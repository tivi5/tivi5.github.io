(()=>{'use strict';
const $=id=>document.getElementById(id),pill=$('weatherPill'),panel=$('weatherPanel');if(!pill||!panel)return;
const store='tivi5-weather-city-v1',autoKey='tivi5-weather-auto-v1';let autoEnabled=true,locating=false,locationSeq=0;try{autoEnabled=localStorage.getItem(autoKey)!=='off'}catch(e){}const REFRESH_MS=5*60000;let place=null,data=null,loaded=0,seq=0,inflight=null,lastAttempt=0;try{const p=JSON.parse(localStorage.getItem(store));if(p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&typeof p.name==='string')place=p;}catch(e){}
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
function kind(code,day){if(code===0)return day?'sun':'moon';if(code<=2)return day?'part':'nightcloud';if(code===3)return 'cloud';if(code<=48)return 'fog';if(code>=95)return 'storm';if((code>=71&&code<=77)||code===85||code===86)return 'snow';return 'rain'}
const themes={sun:['#ffda79','#ff9d42','#603a0a','Ensoleillé'],moon:['#9baceb','#435b99','#ffffff','Nuit claire'],part:['#a4d8ff','#f6d279','#183d65','Éclaircies'],nightcloud:['#a1b3e2','#526a9d','#fff','Nuit nuageuse'],cloud:['#dce7f0','#a2b8ce','#28445c','Nuageux'],fog:['#e0e6ea','#afbdc9','#374c5e','Brouillard'],rain:['#a8c9ef','#587eac','#fff','Pluie'],snow:['#e8f5ff','#b3d8ef','#21496d','Neige'],storm:['#a0a8c7','#526187','#fff','Orage']};let iconCount=0;
function icon(type){const id='wx'+(++iconCount),cloud='<path class="wx-cloud" d="M12 32c-5 0-8-4-7-8 1-4 4-6 8-6 1-7 11-11 17-4 5-1 10 2 10 8 5 1 7 4 6 8-1 4-4 5-8 5H13Z" fill="url(#'+id+'c)"/>';const sun='<g class="wx-sun-rays" stroke="#ffbe47" stroke-width="2.4" stroke-linecap="round"><path d="M25 4v5m0 32v5M4 25h5m32 0h5M10 10l4 4m22 22 4 4m0-30-4 4M14 36l-4 4"/></g><circle cx="25" cy="25" r="13" fill="url(#'+id+'s)"/>';const moon='<path d="M31 7C15 9 10 27 21 37c7 6 16 4 22-2-15 2-23-15-12-28Z" fill="url(#'+id+'m)"/>';let shape=type==='sun'?sun:type==='moon'?moon:type==='part'?'<g transform="translate(-5 -8) scale(.8)">'+sun+'</g>'+cloud:type==='nightcloud'?'<g transform="translate(-7 -8) scale(.8)">'+moon+'</g>'+cloud:cloud;if(type==='rain')shape+='<g class="wx-falling" stroke="#3695e8" stroke-width="3" stroke-linecap="round"><path d="m16 38-3 6m14-6-3 6m14-6-3 6"/></g>';if(type==='snow')shape+='<g class="wx-falling" fill="#eaf9ff" stroke="#88bce3"><circle cx="15" cy="42" r="2.5"/><circle cx="26" cy="46" r="2.5"/><circle cx="37" cy="41" r="2.5"/></g>';if(type==='storm')shape+='<path class="wx-flash" d="m25 31-7 11h7l-2 8 12-15h-9l3-4" fill="#ffd04f"/>';if(type==='fog')shape+='<path d="M6 38h38M12 44h27" stroke="#e9f1f8" stroke-width="3" stroke-linecap="round"/>';return '<svg viewBox="-5 -5 60 60" aria-hidden="true"><defs><linearGradient id="'+id+'c" x2=".3" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#a9c5de"/></linearGradient><radialGradient id="'+id+'s" cx=".35" cy=".25"><stop stop-color="#fff3a1"/><stop offset=".65" stop-color="#ffce54"/><stop offset="1" stop-color="#ff9c24"/></radialGradient><linearGradient id="'+id+'m" x2=".6" y2="1"><stop stop-color="#fff5c3"/><stop offset="1" stop-color="#c1c9ee"/></linearGradient></defs>'+shape+'</svg>'}
function setPill(type,temp){const t=themes[type];pill.style.setProperty('--wx1',t[0]);pill.style.setProperty('--wx2',t[1]);pill.style.setProperty('--wxink',t[2]);if($('weatherIcon').dataset.kind!==type){$('weatherIcon').innerHTML=icon(type);$('weatherIcon').dataset.kind=type;}$('weatherTemp').textContent=temp==null?'météo':Math.round(temp)+'°';pill.setAttribute('aria-label',temp==null?'Ouvrir la météo':t[3]+', '+Math.round(temp)+' degrés, ouvrir la météo')}
window.TIVI5_WEATHER={icon(type){return icon(Object.hasOwn(themes,type)?type:'part')},snapshot(){if(!data||!place)return null;const c=data.current,d=data.daily,h=data.hourly,type=kind(c.weather_code,c.is_day);let start=h.time.findIndex(t=>t>=c.time);if(start<0)start=0;const rain=h.precipitation_probability?.[h.time.findIndex(t=>t>=c.time.slice(0,13)+':00')];return {type,city:place.name,temp:Math.round(c.temperature_2m),condition:themes[type][3],max:Math.round(d.temperature_2m_max[0]),min:Math.round(d.temperature_2m_min[0]),wind:Math.round(c.wind_speed_10m),rain:Number.isFinite(rain)?Math.round(rain):null,hourly:Array.from({length:3},(_,n)=>start+n*3).filter(i=>i<h.time.length).map(i=>({hour:h.time[i].slice(11,16),temp:Math.round(h.temperature_2m[i]),type:kind(h.weather_code[i],h.is_day[i])}))}}};
function notifyWeather(){window.dispatchEvent(new Event('tivi5-weather-updated'))}
async function json(url){const c=new AbortController(),timer=setTimeout(()=>c.abort(),9000);try{const r=await fetch(url,{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(timer)}}
function status(t){$('weatherStatus').textContent=t}
const finite=v=>typeof v==='number'&&Number.isFinite(v),round=(v,suffix='°')=>finite(v)?Math.round(v)+suffix:'—';
const hourIndex=(h,c)=>{const hour=String(c.time||'').slice(0,13)+':00';const i=h.time.findIndex(t=>t>=hour);return i<0?0:i};
const hourly=$('weatherHourly'),prev=$('weatherPrev'),next=$('weatherNext');
function updateScroll(){prev.disabled=hourly.scrollLeft<2;next.disabled=hourly.scrollLeft+hourly.clientWidth>=hourly.scrollWidth-2}
function scrollHours(dir){hourly.scrollBy({left:dir*Math.max(65,Math.floor(hourly.clientWidth/66-1)*66),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
prev.onclick=()=>scrollHours(-1);next.onclick=()=>scrollHours(1);
hourly.addEventListener('scroll',updateScroll,{passive:true});window.addEventListener('resize',updateScroll,{passive:true});
if('ResizeObserver'in window)new ResizeObserver(updateScroll).observe(hourly);
const sky=$('weatherBigIcon'),fall=sky.querySelector('.wx-sky-fall');
for(let i=0;i<24;i++){const p=el('i');p.style.setProperty('--x',((i*37+7)%100)+'%');p.style.setProperty('--duration',(1.2+(i%6)*.32)+'s');p.style.setProperty('--delay',(-i*.37)+'s');p.style.setProperty('--size',(2+i%4)+'px');p.style.setProperty('--still',((i*19+3)%100)+'%');fall.append(p)}
function shortDate(t){if(!t)return '';const d=new Date(t.slice(0,10)+'T12:00:00Z');return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('fr-FR',{weekday:'short',timeZone:'UTC'}).format(d)}
function renderHours(c,h){
 const offset=hourly.scrollLeft,start=hourIndex(h,c),today=String(c.time).slice(0,10),cells=[];
 for(let i=start;i<Math.min(h.time.length,start+24);i++){
  const cur=i===start,t=h.time[i],type=cur?kind(c.weather_code,c.is_day):kind(h.weather_code[i],h.is_day[i]),temperature=cur?c.temperature_2m:h.temperature_2m[i],rain=h.precipitation_probability?.[i];
  const cell=el('div',null,'wx-hour'+(cur?' is-now':''));cell.setAttribute('aria-label',(cur?'Maintenant':t.slice(11,16))+' · '+themes[type][3]+' · '+round(temperature)+' · '+(finite(rain)?Math.round(rain)+' % de précipitations':'probabilité non disponible'));
  cell.append(el('small',cur?'Maintenant':t.slice(11,16)));
  const sym=el('span',null,'wx-hour-icon');sym.innerHTML=icon(type);cell.append(sym,el('b',round(temperature)),el('span',round(rain,' %'),'wx-hour-rain'),el('span',!cur&&t.slice(0,10)!==today&&t.slice(11,16)==='00:00'?shortDate(t):'','wx-hour-date'));cells.push(cell);
 }
 hourly.replaceChildren(...cells);hourly.scrollLeft=offset;requestAnimationFrame(updateScroll)
}
function renderDays(d){
 const days=$('weatherDays'),count=Math.min(5,d.time?.length||0),mins=d.temperature_2m_min||[],maxs=d.temperature_2m_max||[];
 const low=Math.min(...mins.slice(0,count).filter(finite)),high=Math.max(...maxs.slice(0,count).filter(finite)),span=Math.max(1,high-low),rows=[];
 for(let i=0;i<count;i++){
  const row=el('div',null,'wx-day-row'),type=kind(d.weather_code?.[i]??3,1),sym=el('span',null,'wx-day-icon');sym.innerHTML=icon(type);sym.title=themes[type][3];sym.setAttribute('role','img');sym.setAttribute('aria-label',themes[type][3]);
  const track=el('div',null,'wx-day-track');track.setAttribute('aria-hidden','true');
  if(finite(mins[i])&&finite(maxs[i])&&finite(low)){const bar=el('i');bar.style.setProperty('--lo',Math.max(0,(mins[i]-low)/span*100)+'%');bar.style.setProperty('--range',Math.max(4,(maxs[i]-mins[i])/span*100)+'%');track.append(bar)}
  row.append(el('span',i===0?'Aujourd’hui':shortDate(d.time[i]),'wx-day-label'),sym,el('span',round(mins[i]),'wx-day-low'),track,el('span',round(maxs[i]),'wx-day-high'));rows.push(row)
 }
 days.replaceChildren(...rows);days.closest('.wx-days-panel').hidden=!count;
}
function render(){
 if(!data||!place)return;
 const c=data.current,d=data.daily,h=data.hourly,type=kind(c.weather_code,c.is_day),start=hourIndex(h,c);
 setPill(type,c.temperature_2m);$('weatherCity').textContent=place.name;$('weatherDetails').hidden=false;
 sky.dataset.kind=type;sky.dataset.night=String(!c.is_day);
 $('weatherBigTemp').textContent=round(c.temperature_2m);$('weatherCondition').textContent=themes[type][3];$('weatherRange').textContent='Max. '+round(d.temperature_2m_max?.[0])+' · Min. '+round(d.temperature_2m_min?.[0]);
 $('weatherWind').textContent=round(c.wind_speed_10m,' km/h');$('weatherGust').textContent=finite(c.wind_gusts_10m)?'Rafales '+round(c.wind_gusts_10m,' km/h'):'Rafales indisponibles';
 $('weatherRain').textContent=round(h.precipitation_probability?.[start],' %');$('weatherFeels').textContent=round(c.apparent_temperature);$('weatherHumidity').textContent=round(c.relative_humidity_2m,' %');
 $('weatherSunrise').textContent=d.sunrise?.[0]?.slice(11,16)||'—';$('weatherSunset').textContent=d.sunset?.[0]?.slice(11,16)||'—';
 renderHours(c,h);renderDays(d);
 status((place.gps?'Localisation GPS : ':'Ville choisie : ')+place.name+' · données de '+String(c.time||'').slice(11,16)+'.');notifyWeather();
}
async function load(force=false){
 if(!place)return;
 if(inflight?.place===place)return inflight.promise;
 if(!force&&data&&Date.now()-loaded<REFRESH_MS){render();return}
 const p=place,token=++seq;lastAttempt=Date.now();if(!data)status('Chargement…');
 const promise=(async()=>{try{const q=new URLSearchParams({latitude:p.lat,longitude:p.lon,current:'temperature_2m,weather_code,is_day,wind_speed_10m,wind_gusts_10m,apparent_temperature,relative_humidity_2m',hourly:'temperature_2m,weather_code,is_day,precipitation_probability',daily:'temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset',timezone:'auto',forecast_days:'5'});const d=await json('https://api.open-meteo.com/v1/forecast?'+q);if(token!==seq||place!==p)return;if(!d.current||!d.daily||!Array.isArray(d.hourly?.time)||!Array.isArray(d.hourly?.temperature_2m)||!Array.isArray(d.hourly?.weather_code)||!Array.isArray(d.hourly?.is_day)||!Array.isArray(d.daily.temperature_2m_max)||!Array.isArray(d.daily.temperature_2m_min))throw Error('Incomplete forecast');data=d;loaded=Date.now();render()}catch(e){if(token===seq)status(data?'Dernière météo disponible · actualisation en attente.':'Météo indisponible. Réessayez.');}finally{if(inflight?.token===token)inflight=null}})();
 inflight={place:p,token,promise};return promise;
}
function choose(p){place={name:p.name,lat:Math.round(p.lat*100)/100,lon:Math.round(p.lon*100)/100,approx:!!p.approx,gps:!!p.gps};try{localStorage.setItem(store,JSON.stringify(place))}catch(e){}data=null;loaded=0;hourly.scrollLeft=0;$('weatherDetails').hidden=true;$('weatherCity').textContent=place.name;setPill('part',null);notifyWeather();$('weatherResults').replaceChildren();window.dispatchEvent(new CustomEvent('tivi5-weather-chosen',{detail:{city:place.name}}));load(true)}
pill.onclick=()=>{if(panel.open)return;panel.showModal();panel.querySelector('.wx-settings').open=!place;load();requestAnimationFrame(updateScroll)};$('weatherClose').onclick=()=>panel.close();panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
function setAuto(enabled){autoEnabled=enabled;$('weatherAuto').checked=enabled;try{localStorage.setItem(autoKey,enabled?'on':'off')}catch(e){}}
let lastLocationCheck=0;
async function locate(quiet=false){if(locating)return;locating=true;lastLocationCheck=Date.now();const token=++locationSeq;if(!quiet)status('Recherche de votre position…');try{if(!navigator.geolocation)throw Error('GPS indisponible');const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:12000,maximumAge:quiet?0:300000}));if(token!==locationSeq)return;const lat=pos.coords.latitude,lon=pos.coords.longitude;let name='';
try{const p=await json('https://geo.api.gouv.fr/communes?'+new URLSearchParams({lat:String(lat),lon:String(lon),fields:'nom,code',format:'json'}));name=Array.isArray(p)?p[0]?.nom||'':'';}catch(e){}
if(!name){try{const p=await json('https://data.geopf.fr/geocodage/reverse?'+new URLSearchParams({lat:String(lat),lon:String(lon),type:'municipality'}));name=p.features?.[0]?.properties?.city||p.features?.[0]?.properties?.name||'';}catch(e){}}
if(token!==locationSeq)return;
if(!name){if(quiet)return;status('Position détectée, mais commune introuvable. Choisissez votre ville manuellement.');$('weatherCity').textContent='Ville à préciser';$('weatherDetails').hidden=true;$('weatherResults').replaceChildren();return;}
const old=place;
if(quiet&&old?.gps&&old.name===name&&Math.abs(old.lat-lat)<.02&&Math.abs(old.lon-lon)<.02){load();return;}
choose({name,lat,lon,gps:true});}catch(e){if(token===locationSeq&&!quiet){panel.querySelector('.wx-settings').open=true;status('Position indisponible. Choisissez votre ville manuellement.');}}finally{locating=false}}
function checkLocationOnReturn(){
 // Automatic position checks are only for readers who previously selected GPS,
 // never for a manually selected city or a reader who turned auto GPS off.
 if(!autoEnabled||!place?.gps||document.hidden||Date.now()-lastLocationCheck<20000)return;
 locate(true);
}
$('weatherLocate').onclick=()=>{setAuto(true);locate()};
$('weatherAuto').checked=autoEnabled;$('weatherAuto').onchange=()=>{setAuto($('weatherAuto').checked);if(autoEnabled)locate();else{locationSeq++;status(place?'Localisation automatique désactivée.':'Choisissez une ville.')}};
$('weatherSearch').onsubmit=async e=>{e.preventDefault();const name=$('weatherInput').value.trim();if(name.length<2)return;status('Recherche…');try{const d=await json('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name,count:6,language:'fr',format:'json'}));const r=$('weatherResults');r.replaceChildren();for(const p of d.results||[]){const b=el('button',[p.name,p.admin1,p.country].filter(Boolean).join(' · '),'wx-result');b.type='button';b.onclick=()=>{locationSeq++;setAuto(false);choose({name:p.name,lat:p.latitude,lon:p.longitude})};r.append(b)}status(r.childElementCount?'Choisissez votre ville.':'Aucune ville trouvée.')}catch(e){status('Recherche indisponible.')}};
$('weatherForget').onclick=()=>{seq++;locationSeq++;setAuto(false);try{localStorage.removeItem(store)}catch(e){}place=null;data=null;loaded=0;$('weatherDetails').hidden=true;$('weatherCity').textContent='Votre météo';$('weatherResults').replaceChildren();setPill('part',null);status('Choisissez une ville.');notifyWeather();};
setPill('part',null);if(place&&!place.approx&&place.name!=='Ma position'){load()}else{place=null;status('Choisissez votre ville ou utilisez votre position.');}function refreshVisible(force=false){if(document.hidden||!place)return;if(force||Date.now()-loaded>=REFRESH_MS){if(force||Date.now()-lastAttempt>=60000)load(force)}}
function resumeWeather(){refreshVisible();checkLocationOnReturn()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeWeather()});
window.addEventListener('pageshow',resumeWeather);
window.addEventListener('focus',resumeWeather);
window.addEventListener('online',()=>refreshVisible(true));
setTimeout(resumeWeather,1200);
setInterval(refreshVisible,30000);
setInterval(checkLocationOnReturn,15*60000);
})();