(()=>{'use strict';
const $=id=>document.getElementById(id),pill=$('weatherPill'),panel=$('weatherPanel');if(!pill||!panel)return;
const store='tivi5-weather-city-v1',autoKey='tivi5-weather-auto-v1';let autoEnabled=true,locating=false,locationSeq=0;try{autoEnabled=localStorage.getItem(autoKey)!=='off'}catch(e){}const REFRESH_MS=5*60000;let place=null,data=null,loaded=0,seq=0,inflight=null,lastAttempt=0;try{const p=JSON.parse(localStorage.getItem(store));if(p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&typeof p.name==='string')place=p;}catch(e){}
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
function kind(code,day){if(code===0)return day?'sun':'moon';if(code<=2)return day?'part':'nightcloud';if(code===3)return 'cloud';if(code<=48)return 'fog';if(code>=95)return 'storm';if((code>=71&&code<=77)||code===85||code===86)return 'snow';return 'rain'}
const themes={sun:['#ffda79','#ff9d42','#603a0a','Ensoleillé'],moon:['#9baceb','#435b99','#ffffff','Nuit claire'],part:['#a4d8ff','#f6d279','#183d65','Éclaircies'],nightcloud:['#a1b3e2','#526a9d','#fff','Nuit nuageuse'],cloud:['#dce7f0','#a2b8ce','#28445c','Nuageux'],fog:['#e0e6ea','#afbdc9','#374c5e','Brouillard'],rain:['#a8c9ef','#587eac','#fff','Pluie'],snow:['#e8f5ff','#b3d8ef','#21496d','Neige'],storm:['#a0a8c7','#526187','#fff','Orage']};let iconCount=0;
function icon(type){const id='wx'+(++iconCount),cloud='<path class="wx-cloud" d="M12 32c-5 0-8-4-7-8 1-4 4-6 8-6 1-7 11-11 17-4 5-1 10 2 10 8 5 1 7 4 6 8-1 4-4 5-8 5H13Z" fill="url(#'+id+'c)"/>';const sun='<g class="wx-sun-rays" stroke="#ffbe47" stroke-width="2.4" stroke-linecap="round"><path d="M25 4v5m0 32v5M4 25h5m32 0h5M10 10l4 4m22 22 4 4m0-30-4 4M14 36l-4 4"/></g><circle cx="25" cy="25" r="13" fill="url(#'+id+'s)"/>';const moon='<path d="M31 7C15 9 10 27 21 37c7 6 16 4 22-2-15 2-23-15-12-28Z" fill="url(#'+id+'m)"/>';let shape=type==='sun'?sun:type==='moon'?moon:type==='part'?'<g transform="translate(-5 -8) scale(.8)">'+sun+'</g>'+cloud:type==='nightcloud'?'<g transform="translate(-7 -8) scale(.8)">'+moon+'</g>'+cloud:cloud;if(type==='rain')shape+='<g class="wx-falling" stroke="#3695e8" stroke-width="3" stroke-linecap="round"><path d="m16 38-3 6m14-6-3 6m14-6-3 6"/></g>';if(type==='snow')shape+='<g class="wx-falling" fill="#eaf9ff" stroke="#88bce3"><circle cx="15" cy="42" r="2.5"/><circle cx="26" cy="46" r="2.5"/><circle cx="37" cy="41" r="2.5"/></g>';if(type==='storm')shape+='<path class="wx-flash" d="m25 31-7 11h7l-2 8 12-15h-9l3-4" fill="#ffd04f"/>';if(type==='fog')shape+='<path d="M6 38h38M12 44h27" stroke="#e9f1f8" stroke-width="3" stroke-linecap="round"/>';return '<svg viewBox="-5 -5 60 60" aria-hidden="true"><defs><linearGradient id="'+id+'c" x2=".3" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#a9c5de"/></linearGradient><radialGradient id="'+id+'s" cx=".35" cy=".25"><stop stop-color="#fff3a1"/><stop offset=".65" stop-color="#ffce54"/><stop offset="1" stop-color="#ff9c24"/></radialGradient><linearGradient id="'+id+'m" x2=".6" y2="1"><stop stop-color="#fff5c3"/><stop offset="1" stop-color="#c1c9ee"/></linearGradient></defs>'+shape+'</svg>'}
// Temperature motion: preserve minus/degree glyphs; animate only numeric wheels.
function motion(target,temp,previous,force=false){
 const value=Number.isFinite(temp)?Math.round(temp)+'°':'—',old=previous??target.dataset.wxDigits??'';
 if(!force&&target.dataset.wxDigits===value&&target.childElementCount)return;
 target.dataset.wxDigits=value;target.setAttribute('aria-label',value);target.classList.add('wx-motion-value');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const cells=Array.from(value,(c,i)=>{const slot=el('span',null,'wx-digit');slot.setAttribute('aria-hidden','true');
 if(!/\d/.test(c)){slot.classList.add('wx-digit-symbol');slot.textContent=c;return slot}
 const track=el('span',null,'wx-digit-track'),prev=!force&&old.length===value.length&&/\d/.test(old[i])?old[i]:'0';slot.append(track);
 if(reduce||(!force&&old===value)||!track.animate||prev===c){track.append(el('span',c));return slot}
 const from=Number(prev),to=Number(c),direction=to>=from?1:-1,length=Math.abs(to-from),seq=Array.from({length:length+1},(_,n)=>String(from+n*direction));track.append(...seq.map(d=>el('span',d)));
 requestAnimationFrame(()=>{if(!slot.isConnected)return;const anim=track.animate([{transform:'translateY(0)'},{transform:'translateY(-'+100*length/(length+1)+'%)'}],{duration:480+length*35+i*50,easing:'cubic-bezier(.15,.8,.2,1)',fill:'forwards'});anim.onfinish=()=>{track.replaceChildren(el('span',c));anim.cancel()}});
 return slot});
 target.replaceChildren(...cells)
}
const conditionNames={0:'Ciel dégagé',1:'Quelques nuages',2:'Éclaircies',3:'Ciel couvert',45:'Brouillard',48:'Brouillard givrant',51:'Bruine légère',53:'Bruine',55:'Bruine dense',56:'Bruine verglaçante',57:'Forte bruine verglaçante',61:'Pluie légère',63:'Pluie modérée',65:'Forte pluie',66:'Pluie verglaçante',67:'Forte pluie verglaçante',71:'Neige légère',73:'Neige',75:'Fortes chutes de neige',77:'Neige en grains',80:'Averses légères',81:'Averses',82:'Averses violentes',85:'Averses de neige',86:'Fortes averses de neige',95:'Orage',96:'Orage avec grêle',97:'Orage violent',99:'Orage avec forte grêle'};
const condition=(code,day)=>code===0?(day?'Ensoleillé':'Nuit claire'):conditionNames[code]||themes[kind(code,day)][3];
function intensity(c){const code=c.weather_code;if([65,67,75,82,86,97,99].includes(code))return 'heavy';if([51,56,61,66,71,77,80,85].includes(code))return 'light';return 'medium'}
function windLevel(c){const speed=Number(c.wind_speed_10m)||0,gust=Number(c.wind_gusts_10m)||0;return speed>=45||gust>=70?'strong':speed>=27||gust>=45?'breezy':'calm'}
function setPill(type,temp){const t=themes[type];pill.style.setProperty('--wx1',t[0]);pill.style.setProperty('--wx2',t[1]);pill.style.setProperty('--wxink',t[2]);if($('weatherIcon').dataset.kind!==type){$('weatherIcon').innerHTML=icon(type);$('weatherIcon').dataset.kind=type;}if(temp==null){$('weatherTemp').textContent='météo';delete $('weatherTemp').dataset.wxDigits}else motion($('weatherTemp'),temp);pill.setAttribute('aria-label',temp==null?'Ouvrir la météo':t[3]+', '+Math.round(temp)+' degrés, ouvrir la météo')}
window.TIVI5_WEATHER={motion,icon(type){return icon(Object.hasOwn(themes,type)?type:'part')},snapshot(){if(!data||!place)return null;const c=data.current,d=data.daily,h=data.hourly,type=kind(c.weather_code,c.is_day);let start=h.time.findIndex(t=>t>=c.time);if(start<0)start=0;const rain=h.precipitation_probability?.[h.time.findIndex(t=>t>=c.time.slice(0,13)+':00')];return {type,city:place.name,temp:Math.round(c.temperature_2m),condition:condition(c.weather_code,c.is_day),vigilance:currentVigilance(),max:Math.round(d.temperature_2m_max[0]),min:Math.round(d.temperature_2m_min[0]),wind:Math.round(c.wind_speed_10m),rain:Number.isFinite(rain)?Math.round(rain):null,hourly:Array.from({length:3},(_,n)=>start+n*3).filter(i=>i<h.time.length).map(i=>({hour:h.time[i].slice(11,16),temp:Math.round(h.temperature_2m[i]),type:kind(h.weather_code[i],h.is_day[i])}))}}};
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
for(let i=0;i<48;i++){const p=el('i');p.style.setProperty('--x',((i*37+7)%100)+'%');p.style.setProperty('--duration',(1.2+(i%6)*.32)+'s');p.style.setProperty('--delay',(-i*.37)+'s');p.style.setProperty('--size',(2+i%4)+'px');p.style.setProperty('--still',((i*19+3)%100)+'%');p.style.setProperty('--layer',i<16?'1':i<32?'2':'3');fall.append(p)}
// Procedural cloud volume: textured layers generated locally, no image requests.
function cloudTexture(target,seed){
 const canvas=el('canvas');canvas.width=360;canvas.height=170;const ctx=canvas.getContext?.('2d');if(!ctx)return;
 const w=canvas.width,h=canvas.height,img=ctx.createImageData(w,h),pixels=img.data;
 const hash=(x,y)=>{const k=Math.sin(x*127.1+y*311.7+seed*79.3)*43758.5453;return k-Math.floor(k)};
 const mix=(a,b,t)=>a+(b-a)*t,sm=t=>t*t*(3-2*t);
 function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),u=sm(x-X),v=sm(y-Y);return mix(mix(hash(X,Y),hash(X+1,Y),u),mix(hash(X,Y+1),hash(X+1,Y+1),u),v)}
 const cloud=(x,y)=>{let n=0,f=1,a=.52;for(let i=0;i<5;i++){n+=a*noise(x*f,y*f);f*=2.02;a*=.5}return n};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/w,v=y/h,n=cloud(u*7,v*5),shape=Math.max(0,1-Math.hypot((u-.54)*1.8,(v-.57)*2.1));
  const density=Math.max(0,Math.min(1,(n+shape*.75-.64)*3.1)),alpha=sm(density)*Math.min(1,shape*3.5);
  const light=Math.max(0,Math.min(1,.83-v*.36+cloud((u+.014)*8,(v-.018)*6)*.3));
  const k=(y*w+x)*4;pixels[k]=Math.round(182+73*light);pixels[k+1]=Math.round(199+56*light);pixels[k+2]=Math.round(218+37*light);pixels[k+3]=Math.round(alpha*255);
 }
 ctx.putImageData(img,0,0);target.replaceChildren(canvas);target.classList.add('wx-textured')
}
let cloudReady=false;function ensureClouds(){if(cloudReady)return;cloudReady=true;try{cloudTexture(sky.querySelector('.wx-sky-cloud-back'),3);cloudTexture(sky.querySelector('.wx-sky-cloud-front'),8)}catch{}}
const gusts=sky.querySelector('.wx-sky-wind');for(let i=0;i<12;i++){const p=el('i');p.style.setProperty('--y',((i*23+10)%90)+'%');p.style.setProperty('--delay',(-i*.76)+'s');p.style.setProperty('--length',(12+i%5*7)+'%');gusts.append(p)}
const demos={sun:[0,1,26,8,15],part:[2,1,18,14,24],cloud:[3,1,12,16,27],moon:[0,0,5,8,12],nightcloud:[2,0,9,10,20],fog:[45,1,6,6,12],drizzle:[51,1,11,12,19],rain:[63,1,12,19,32],heavy:[65,1,10,38,61],snow:[75,1,-3,15,28],storm:[95,0,19,35,65],wind:[2,1,14,52,84]};
let demoMode='';
function paintSky(real,force=false){
 const sample=demoMode&&demos[demoMode],c=sample?{weather_code:sample[0],is_day:sample[1],temperature_2m:sample[2],wind_speed_10m:sample[3],wind_gusts_10m:sample[4]}:real;
 if(!c)return;
 const type=kind(c.weather_code,c.is_day),wind=windLevel(c);sky.dataset.kind=type;sky.dataset.night=String(!c.is_day);sky.dataset.intensity=intensity(c);sky.dataset.wind=wind;
 motion($('weatherBigTemp'),c.temperature_2m,undefined,force);$('weatherCondition').textContent=condition(c.weather_code,c.is_day);
 const windLabel=$('weatherSkyWind');windLabel.hidden=wind==='calm';windLabel.textContent=wind==='strong'?'Vent fort · '+Math.round(c.wind_speed_10m)+' km/h':'Vent · '+Math.round(c.wind_speed_10m)+' km/h';
 $('weatherDemoMark').hidden=!sample;$('weatherRange').hidden=!!sample;
}
const demo=$('weatherDemo'),lab=$('weatherLab');
function refreshLab(){const owner=window.TIVI5_LAUNCH?.account?.owner===true;lab.hidden=!owner;if(!owner){demoMode='';demo.value='';if(data)paintSky(data.current)}}
window.addEventListener('tivi5-launch-account',refreshLab);refreshLab();
demo.onchange=()=>{demoMode=Object.hasOwn(demos,demo.value)?demo.value:'';if(data)paintSky(data.current,true)};
panel.addEventListener('close',()=>{if(demoMode){demoMode='';demo.value='';if(data)paintSky(data.current)}});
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
// Official departmental vigilance, never inferred from wind or rain.
let vigilanceFeed=null,vigilanceAt=0,vigilanceBusy=false,dept=null,deptPlace=null,deptChecked=false;
const phenomenon={'1':'Vent','2':'Pluie-inondation','3':'Orages','4':'Crues','5':'Neige-verglas','6':'Canicule','7':'Grand froid','8':'Avalanches','9':'Vagues-submersion'};
function currentVigilance(){
 if(!dept||deptPlace!==place||!vigilanceFeed?.periods||vigilanceFeed.source!=='Météo-France')return null;
 const n=Date.now(),issued=Date.parse(vigilanceFeed.issuedAt);if(!Number.isFinite(issued)||issued>n+300000||n-issued>18*3600000)return null;
 const candidates=vigilanceFeed.periods.filter(p=>Date.parse(p.end)>n&&Date.parse(p.begin)<=n+36*3600000).map(p=>({p,entry:p.departments?.[dept]})).filter(x=>x.entry&&[2,3,4].includes(x.entry.level));
 candidates.sort((a,b)=>b.entry.level-a.entry.level||Date.parse(a.p.begin)-Date.parse(b.p.begin));const x=candidates[0];if(!x)return null;
 const names=(x.entry.events||[]).filter(e=>e.level===x.entry.level).map(e=>phenomenon[String(e.id)]).filter(Boolean);
 return {level:x.entry.level,label:['','','Jaune','Orange','Rouge'][x.entry.level],when:Date.parse(x.p.begin)>n?'Demain':'Aujourd’hui',names,dept};
}
function drawVigilance(){
 const a=currentVigilance(),banner=$('weatherVigilance');banner.hidden=!a;
 if(a){banner.dataset.level=String(a.level);$('weatherVigilanceTitle').textContent='Vigilance '+a.label.toLowerCase()+' · '+a.when;$('weatherVigilanceDetail').textContent=(a.names.length?a.names.join(' · ')+' · ':'')+'Météo-France · dép. '+a.dept}
}
async function refreshVigilance(){
 if(!place||vigilanceBusy||document.hidden)return;
 const p=place;vigilanceBusy=true;
 try{
  if(Date.now()-vigilanceAt>5*60000){
   vigilanceAt=Date.now();
   try{vigilanceFeed=await json('https://raw.githubusercontent.com/tivi5/tivi5.github.io/main/weather-vigilance.json?t='+Math.floor(Date.now()/300000))}catch{try{vigilanceFeed=await json('/weather-vigilance.json?t='+Math.floor(Date.now()/300000))}catch{}}
  }
  if(place!==p)return;
  if(deptPlace!==p){deptPlace=p;dept=null;deptChecked=false}
  if(!deptChecked&&vigilanceFeed?.issuedAt&&p.country!=='XX'&&(!p.country||p.country==='FR')){
   // Coordinates already rounded by the existing weather settings.
   try{const rows=await json('https://geo.api.gouv.fr/communes?'+new URLSearchParams({lat:p.lat,lon:p.lon,fields:'codeDepartement',format:'json'}));if(place!==p)return;const code=rows?.[0]?.codeDepartement;dept=typeof code==='string'&&/^(?:[0-9]{2}|2A|2B)$/.test(code)?code:null;deptChecked=true}catch{}
  }
 }finally{vigilanceBusy=false;if(place===p){drawVigilance();notifyWeather()}else setTimeout(refreshVigilance,0)}
}
function render(){
 if(!data||!place)return;
 const c=data.current,d=data.daily,h=data.hourly,type=kind(c.weather_code,c.is_day),start=hourIndex(h,c);
 setPill(type,c.temperature_2m);$('weatherCity').textContent=place.name;$('weatherDetails').hidden=false;
 paintSky(c);$('weatherRange').textContent='Max. '+round(d.temperature_2m_max?.[0])+' · Min. '+round(d.temperature_2m_min?.[0]);
 $('weatherWind').textContent=round(c.wind_speed_10m,' km/h');$('weatherGust').textContent=finite(c.wind_gusts_10m)?'Rafales '+round(c.wind_gusts_10m,' km/h'):'Rafales indisponibles';
 $('weatherRain').textContent=round(h.precipitation_probability?.[start],' %');$('weatherFeels').textContent=round(c.apparent_temperature);$('weatherHumidity').textContent=round(c.relative_humidity_2m,' %');
 $('weatherSunrise').textContent=d.sunrise?.[0]?.slice(11,16)||'—';$('weatherSunset').textContent=d.sunset?.[0]?.slice(11,16)||'—';
 renderHours(c,h);renderDays(d);drawVigilance();
 status((place.gps?'Localisation GPS : ':'Ville choisie : ')+place.name+' · données de '+String(c.time||'').slice(11,16)+'.');notifyWeather();
}
async function load(force=false){
 if(!place)return;
 if(inflight?.place===place)return inflight.promise;
 if(!force&&data&&Date.now()-loaded<REFRESH_MS){render();return}
 const p=place,token=++seq;lastAttempt=Date.now();if(!data)status('Chargement…');
 const promise=(async()=>{try{const q=new URLSearchParams({latitude:p.lat,longitude:p.lon,current:'temperature_2m,weather_code,is_day,wind_speed_10m,wind_gusts_10m,apparent_temperature,relative_humidity_2m',hourly:'temperature_2m,weather_code,is_day,precipitation_probability',daily:'temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset',timezone:'auto',forecast_days:'5'});const d=await json('https://api.open-meteo.com/v1/forecast?'+q);if(token!==seq||place!==p)return;if(!d.current||!d.daily||!Array.isArray(d.hourly?.time)||!Array.isArray(d.hourly?.temperature_2m)||!Array.isArray(d.hourly?.weather_code)||!Array.isArray(d.hourly?.is_day)||!Array.isArray(d.daily.temperature_2m_max)||!Array.isArray(d.daily.temperature_2m_min))throw Error('Incomplete forecast');data=d;loaded=Date.now();render();refreshVigilance()}catch(e){if(token===seq)status(data?'Dernière météo disponible · actualisation en attente.':'Météo indisponible. Réessayez.');}finally{if(inflight?.token===token)inflight=null}})();
 inflight={place:p,token,promise};return promise;
}
function choose(p){place={name:p.name,lat:Math.round(p.lat*100)/100,lon:Math.round(p.lon*100)/100,approx:!!p.approx,gps:!!p.gps,country:p.country||''};try{localStorage.setItem(store,JSON.stringify(place))}catch(e){}data=null;loaded=0;demoMode='';demo.value='';hourly.scrollLeft=0;$('weatherDetails').hidden=true;$('weatherVigilance').hidden=true;$('weatherCity').textContent=place.name;setPill('part',null);notifyWeather();$('weatherResults').replaceChildren();window.dispatchEvent(new CustomEvent('tivi5-weather-chosen',{detail:{city:place.name}}));load(true)}
pill.onclick=()=>{if(panel.open)return;panel.showModal();ensureClouds();panel.querySelector('.wx-settings').open=!place;load();requestAnimationFrame(()=>{updateScroll();if(data)paintSky(data.current,true)})};$('weatherClose').onclick=()=>panel.close();panel.addEventListener('click',e=>{if(e.target===panel)panel.close()});
function setAuto(enabled){autoEnabled=enabled;$('weatherAuto').checked=enabled;try{localStorage.setItem(autoKey,enabled?'on':'off')}catch(e){}}
let lastLocationCheck=0;
async function locate(quiet=false){if(locating)return;locating=true;lastLocationCheck=Date.now();const token=++locationSeq;if(!quiet)status('Recherche de votre position…');try{if(!navigator.geolocation)throw Error('GPS indisponible');const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:false,timeout:12000,maximumAge:quiet?0:300000}));if(token!==locationSeq)return;const lat=pos.coords.latitude,lon=pos.coords.longitude;let name='';
try{const p=await json('https://geo.api.gouv.fr/communes?'+new URLSearchParams({lat:String(lat),lon:String(lon),fields:'nom,code',format:'json'}));name=Array.isArray(p)?p[0]?.nom||'':'';}catch(e){}
if(!name){try{const p=await json('https://data.geopf.fr/geocodage/reverse?'+new URLSearchParams({lat:String(lat),lon:String(lon),type:'municipality'}));name=p.features?.[0]?.properties?.city||p.features?.[0]?.properties?.name||'';}catch(e){}}
if(token!==locationSeq)return;
if(!name){if(quiet)return;status('Position détectée, mais commune introuvable. Choisissez votre ville manuellement.');$('weatherCity').textContent='Ville à préciser';$('weatherDetails').hidden=true;$('weatherResults').replaceChildren();return;}
const old=place;
if(quiet&&old?.gps&&old.name===name&&Math.abs(old.lat-lat)<.02&&Math.abs(old.lon-lon)<.02){load();return;}
choose({name,lat,lon,gps:true,country:'FR'});}catch(e){if(token===locationSeq&&!quiet){panel.querySelector('.wx-settings').open=true;status('Position indisponible. Choisissez votre ville manuellement.');}}finally{locating=false}}
function checkLocationOnReturn(){
 // Automatic position checks are only for readers who previously selected GPS,
 // never for a manually selected city or a reader who turned auto GPS off.
 if(!autoEnabled||!place?.gps||document.hidden||Date.now()-lastLocationCheck<20000)return;
 locate(true);
}
$('weatherLocate').onclick=()=>{setAuto(true);locate()};
$('weatherAuto').checked=autoEnabled;$('weatherAuto').onchange=()=>{setAuto($('weatherAuto').checked);if(autoEnabled)locate();else{locationSeq++;status(place?'Localisation automatique désactivée.':'Choisissez une ville.')}};
$('weatherSearch').onsubmit=async e=>{e.preventDefault();const name=$('weatherInput').value.trim();if(name.length<2)return;status('Recherche…');try{const d=await json('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name,count:6,language:'fr',format:'json'}));const r=$('weatherResults');r.replaceChildren();for(const p of d.results||[]){const b=el('button',[p.name,p.admin1,p.country].filter(Boolean).join(' · '),'wx-result');b.type='button';b.onclick=()=>{locationSeq++;setAuto(false);choose({name:p.name,lat:p.latitude,lon:p.longitude,country:p.country_code||''})};r.append(b)}status(r.childElementCount?'Choisissez votre ville.':'Aucune ville trouvée.')}catch(e){status('Recherche indisponible.')}};
$('weatherForget').onclick=()=>{seq++;locationSeq++;setAuto(false);try{localStorage.removeItem(store)}catch(e){}place=null;data=null;loaded=0;$('weatherDetails').hidden=true;$('weatherCity').textContent='Votre météo';$('weatherResults').replaceChildren();setPill('part',null);status('Choisissez une ville.');notifyWeather();};
setPill('part',null);if(place&&!place.approx&&place.name!=='Ma position'){load()}else{place=null;status('Choisissez votre ville ou utilisez votre position.');}function refreshVisible(force=false){if(document.hidden||!place)return;if(force||Date.now()-loaded>=REFRESH_MS){if(force||Date.now()-lastAttempt>=60000)load(force)}}
function resumeWeather(){refreshVisible();checkLocationOnReturn();refreshVigilance()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeWeather()});
window.addEventListener('pageshow',resumeWeather);
window.addEventListener('focus',resumeWeather);
window.addEventListener('online',()=>refreshVisible(true));
setTimeout(resumeWeather,1200);
setInterval(refreshVisible,30000);
setInterval(checkLocationOnReturn,15*60000);setInterval(refreshVigilance,5*60000);
})();