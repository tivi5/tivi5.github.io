// TIVI5 V154 — automatic, source-faithful alert carousel.
import {alertDates} from '../breaking-format.js?v=1';
const W=1080,H=1350,PINK='#ff005c',CREAM='#f5f5ef',NAVY='#06235b',DARK='#a60043';
const clean=s=>String(s||'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
const norm=s=>clean(s).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const stamp=ms=>ms?new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(new Date(ms)):'';
const day=ms=>ms?new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'long'}).format(new Date(ms)):'';
const headingPattern=/^#{1,3}\s+(.+)$|^\*\*([^*]+)\*\*$/;
const boiler=/^(?:la rédaction de tivi5|cet article sera|cette édition spéciale|dernière mise à jour|sources?\s*:)/i;
function sentences(s){try{return [...new Intl.Segmenter('fr',{granularity:'sentence'}).segment(s)].map(x=>clean(x.segment)).filter(Boolean)}catch{return [clean(s)]}}
function excerpt(s){s=clean(s);if(s.length<=280)return s;const parts=sentences(s);let out='';for(const p of parts){if((out+' '+p).trim().length>280)break;out=(out+' '+p).trim()}return out||''}
export function identifyNumber(s){
 // Explicit quantity + unit, not dates, unsupported counts, or ambiguous/conditional announcements.
 if(/\b(?:environ|près de|plus de|moins de|au moins|au maximum|jusqu[’']à|entre|pourrait|pourraient|estimé|estimée|non confirmé|selon|affirme|aucun|pas de|bilan|morts?|blessés?|victimes?)\b/i.test(s))return '';
 const matches=[...s.matchAll(/(?:^|[^\p{L}\p{N}])(\d+(?:[ \u00a0\u202f]\d{3})*(?:[,.]\d+)?\s*(?:%|€|euros?|dollars?|millions?(?:\s+d['’]euros?)?|milliards?(?:\s+d['’]euros?)?|km(?:\/h)?|heures?|jours?|minutes?|semaines?|mois|ans|personnes|habitants|logements|places|sièges))(?![\p{L}\p{N}])/giu)];
 return matches.length===1&&matches[0][1].length<=25?clean(matches[0][1]):'';
}
export function buildCarousel(data){
 const {published,updated}=alertDates(data),title=clean(data?.title),summary=clean(data?.summary),sections=[],intro=[];
 let group={heading:'',items:[],key:false};sections.push(group);
 for(const raw of String(data?.body||'').split(/\r?\n/)){
 const line=raw.trim();if(!line)continue;
 const heading=line.match(headingPattern);
 if(heading){const h=clean(heading[1]||heading[2]);group={heading:h,items:[],key:/retenir|faits essentiels|ce que l.on sait|en bref/i.test(h)};sections.push(group);continue}
 const bullet=/^[-•]\s+/.test(line);const text=excerpt(line.replace(/^[-•]\s+/,''));if(!text||boiler.test(text)||text.length<16)continue;
 group.items.push({text,bullet});
 }
 const slides=[{kind:'cover',heading:title,body:summary,number:''}],used=[norm(title),norm(summary)].filter(Boolean);
 function distinct(s){const n=norm(s);if(!n||used.some(v=>v===n||(Math.min(n.length,v.length)>35&&(n.includes(v)||v.includes(n)))))return false;used.push(n);return true;}
 function add(h,t){if(slides.length>=8||!distinct(t))return;const number=identifyNumber(t);slides.push({kind:number?'number':'detail',heading:h||'Ce que l’on sait',body:t,number})}
 // Prioritise the explicit editorial key facts, then the original article sections.
 for(const g of sections.filter(x=>x.key)){for(const item of g.items.slice(0,3))add(g.heading,item.text)}
 for(const g of sections.filter(x=>!x.key&&x.heading&&!/^mise à jour/i.test(x.heading))){if(slides.length>=8)break;for(const item of g.items){const n=slides.length;add(g.heading,item.text);if(slides.length>n)break}}
 for(const g of sections.filter(x=>!x.heading||/^mise à jour/i.test(x.heading))){for(const item of g.items){if(slides.length>=8)break;add(g.heading||'Ce que l’on sait',item.text)}}
 if(slides.length===1&&summary)slides.push({kind:'detail',heading:'Ce que l’on sait',body:summary,number:''});
 return {id:String(data?.id||''),active:data?.active===true,title,summary,source:clean(data?.source),published,updated,slides};
}
function font(c,size,w=900){c.font=w+' '+size+'px Poppins, Arial, sans-serif'}
function wrap(c,value,width){const lines=[];let line='';for(const word of String(value||'').split(/\s+/)){if(!word)continue;const combined=line?line+' '+word:word;if(c.measureText(combined).width<=width){line=combined;continue}if(line){lines.push(line);line=''}if(c.measureText(word).width<=width){line=word;continue}for(const ch of Array.from(word)){if(line&&c.measureText(line+ch).width>width){lines.push(line);line=''}line+=ch}}if(line)lines.push(line);return lines}
function fit(c,text,x,y,w,h,max,min,weight,color,leading=1.08){let size=max,lines;for(;size>=min;size-=2){font(c,size,weight);lines=wrap(c,text,w);if(lines.length*size*leading<=h)break}if(size<min)throw Error('Texte trop long pour cette diapositive.');c.fillStyle=color;c.textAlign='left';c.textBaseline='top';for(let i=0;i<lines.length;i++)c.fillText(lines[i],x,y+i*size*leading);return lines.length*size*leading}
function label(c,text,x,y,size,color,weight=700,align='left'){font(c,size,weight);c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;c.fillText(text,x,y)}
function disc(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
function logo(c,color,dot){label(c,'tivi5',70,84,66,color,900);font(c,66);disc(c,70+c.measureText('tivi5').width+8,104,8,dot)}
function waves(c,x,y,r,colors){colors.forEach((v,i)=>disc(c,x,y,r*(1-i*.20),v))}
export function renderSlide(c,model,slide,index,total){
 const cover=slide.kind==='cover',number=slide.kind==='number'&&slide.number;
 const isCream=!cover&&index%3===2;
 const main=isCream?NAVY:CREAM,accent=isCream?PINK:CREAM;
 c.fillStyle=isCream?CREAM:PINK;c.fillRect(0,0,W,H);
 // Thick concentric shapes matching the Essentials visual system, cropped hard at the edge.
 if(cover){waves(c,1080,180,510,['#ff2b76','#ff488a','#ff6b9f']);c.fillStyle=DARK;c.fillRect(0,630,W,720);waves(c,1050,1370,470,['#bd0046','#cd004c','#e00052'])}
 else if(isCream){waves(c,1100,1150,480,['#f8d7e3','#f6b7cd','#f19bb9'])}
 else {waves(c,index%2?1080:0,1280,520,['#e60055','#d50050','#c70049']);}
 logo(c,main,isCream?PINK:CREAM);
 label(c,'ALERTE INFO',1010,91,31,main,800,'right');
 if(cover){
 // Editorial identity as oversized type, then the actual news headline.
 fit(c,'alerte',66,155,950,220,218,156,900,CREAM,.94);
 fit(c,'info.',64,348,950,220,218,156,900,NAVY,.94);
 const h=fit(c,slide.heading,72,686,936,440,108,52,900,CREAM,1.05);
 if(slide.body&&h<240){try{fit(c,slide.body,72,686+h+28,936,1120-686-h-28,40,25,600,CREAM,1.23)}catch{}}
 }else if(number){
 const top=fit(c,slide.heading,72,190,936,205,76,45,900,main,1.05);
 const nY=190+top+36;const nh=fit(c,slide.number,68,nY,942,332,246,74,900,isCream?PINK:NAVY,.96);
 fit(c,slide.body,72,nY+nh+42,936,1140-(nY+nh+42),55,34,700,main,1.22);
 }else if(/retenir|faits essentiels|ce que l.on sait|en bref/i.test(slide.heading)){
 const h=fit(c,slide.heading,72,190,936,145,55,35,800,main,1.08);const y=190+h+45;c.fillStyle=accent;c.fillRect(72,y-24,112,10);fit(c,slide.body,72,y+12,936,1140-y-12,112,44,900,NAVY,1.06);
 }else{
 const h=fit(c,slide.heading,72,190,936,420,145,55,900,isCream?PINK:NAVY,1.03);
 const y=190+h+52;c.fillStyle=accent;c.fillRect(72,y-24,112,10);
 fit(c,slide.body,72,y+12,936,1140-y-12,65,35,700,main,1.21);
 }
 c.fillStyle=isCream?NAVY:CREAM;c.fillRect(72,1190,936,2);
 label(c,'les 5 essentiels.',72,1243,44,main,900);
 label(c,String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0'),1008,1243,32,main,800,'right');
 const ts=model.updated||model.published;label(c,day(ts)+(ts?' · '+stamp(ts):''),72,1295,26,main,600);
 if(index===total-1)label(c,'tivi5.github.io',1008,1295,27,main,700,'right');else{label(c,'glisser',968,1295,27,main,700,'right');c.strokeStyle=main;c.lineWidth=3;c.beginPath();c.moveTo(978,1295);c.lineTo(1007,1295);c.moveTo(997,1285);c.lineTo(1007,1295);c.lineTo(997,1305);c.stroke()}
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc(a){let c=0xffffffff;for(const b of a)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
export function zipFiles(files){
 const chunks=[],central=[];let offset=0,centralSize=0;const te=new TextEncoder();
 for(const file of files){const name=te.encode(file.name),data=file.data,sum=crc(data),local=new Uint8Array(30+name.length),l=new DataView(local.buffer);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint32(14,sum,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,name.length,true);local.set(name,30);chunks.push(local,data);
 const dir=new Uint8Array(46+name.length),d=new DataView(dir.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint32(16,sum,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);dir.set(name,46);central.push(dir);centralSize+=dir.length;offset+=local.length+data.length}
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/zip'});
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
export function mountCarousel(parent,subscribe){
 const root=document.createElement('div');root.className='panel alert-carousel';parent.append(root);
 const el=(tag,txt,cls,par=root)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;par.append(n);return n};
 const btn=(txt,par)=>{const b=el('button',txt,'quiet-btn',par);b.type='button';return b};
 const field=(txt,par)=>{const l=el('label',txt,'studio-field',par);return el('textarea',null,'',l)};
 const status=el('p','Connexion à l’alerte publique…','muted');status.setAttribute('role','status');
 const grid=el('div',null,'com-grid'),left=el('div',null,'',grid),screen=el('div',null,'com-screen',left),canvas=el('canvas',null,'',screen);canvas.width=W;canvas.height=H;
 const nav=el('div',null,'alert-carousel-nav',left),prev=btn('‹',nav),position=el('span','—','',nav),next=btn('›',nav);prev.setAttribute('aria-label','Slide précédente');next.setAttribute('aria-label','Slide suivante');
 const list=el('div',null,'alert-carousel-list',left),settings=el('div',null,'com-controls',grid);
 const slideLabel=el('h3','Carrousel automatique',null,settings),title=field('Titre',settings),body=field('Texte',settings),number=field('Chiffre mis en avant (facultatif)',settings);title.maxLength=110;body.maxLength=300;number.maxLength=25;title.rows=2;body.rows=4;number.rows=1;
 const note=el('p','Les informations proviennent de l’article publié, sans réécriture automatique. Vérifie le sens et le contexte avant diffusion.','muted',settings);
 const tools=el('div',null,'com-formats',settings),up=btn('← Déplacer',tools),down=btn('Déplacer →',tools),remove=btn('Supprimer',tools),reset=btn('Recréer le carrousel',settings);
 const actions=el('div',null,'com-formats',settings),one=btn('Préparer cette slide',actions),all=btn('Préparer le carrousel ZIP',actions);
 const progress=el('progress',null,'',settings);progress.max=100;progress.hidden=true;const feedback=el('p','','muted',settings);feedback.setAttribute('role','status');
 const save=btn('Télécharger',settings),share=btn('Partager les images',settings);save.hidden=share.hidden=true;
 let data=null,slides=[],idx=0,key='',revision=0,disposed=false,busy=false,result=null,shareFiles=[],name='',valid=false,fonts=false,unsubscribe=null;
 const live=()=>root.isConnected&&!disposed,c=canvas.getContext('2d',{alpha:false});
 function clear(){result=null;shareFiles=[];save.hidden=share.hidden=true;revision++;feedback.textContent=''}
 function show(refill=true){const s=slides[idx];valid=false;prev.disabled=idx<=0||busy;next.disabled=idx>=slides.length-1||busy;position.textContent=slides.length?(idx+1)+' / '+slides.length:'—';
 list.replaceChildren();slides.forEach((x,i)=>{const b=btn(String(i+1),list);b.setAttribute('aria-pressed',String(i===idx));b.setAttribute('aria-label','Slide '+(i+1)+' · '+x.heading);b.disabled=busy;b.onclick=()=>{idx=i;show()}});
 if(refill){title.value=s?.heading||'';body.value=s?.body||'';number.value=s?.number||''}
 slideLabel.textContent=s?(idx===0?'Couverture':'Slide '+(idx+1)):'Aucune alerte';
 number.parentElement.hidden=idx===0;up.disabled=busy||idx<=1;down.disabled=busy||idx===0||idx>=slides.length-1;remove.disabled=busy||idx===0||slides.length<=2;
 title.disabled=body.disabled=number.disabled=busy||!s;reset.disabled=busy||!data?.active;
 try{if(!data?.active||!s||!fonts)throw Error(!fonts?'Chargement de la typographie…':'Aucune alerte active.');for(const v of slides){if(!v.heading.trim()||v.kind!=='cover'&&!v.body.trim())throw Error('Complète les textes de chaque slide.');if(v.number&&!v.body.includes(v.number))throw Error('Le chiffre doit figurer dans son contexte, sans modification.')}renderSlide(c,data,s,idx,slides.length);valid=true}
 catch(e){c.fillStyle=PINK;c.fillRect(0,0,W,H);fit(c,e.message,72,490,936,350,68,35,900,CREAM);if(data?.active)feedback.textContent=e.message}
 one.disabled=all.disabled=!valid||busy;
 }
 function rebuild(){slides=data?.active?data.slides.map(s=>({...s})):[];idx=0;clear();show()}
 function receive(raw){if(!live())return;const fresh=buildCarousel(raw),sig=JSON.stringify(fresh);if(sig===key)return;key=sig;data=fresh;status.textContent=data.active?(data.updated?'Alerte actualisée · ':'Alerte publiée · ')+data.slides.length+' slides préparées automatiquement.':'Aucune alerte info active.';rebuild()}
 function error(e){if(!live())return;data=null;slides=[];idx=0;clear();status.textContent='Lecture impossible : '+(e.message||e);show()}
 for(const f of [title,body,number])f.addEventListener('input',()=>{if(busy||!slides[idx])return;Object.assign(slides[idx],{heading:title.value,body:body.value,number:idx===0?'':number.value,kind:idx===0?'cover':number.value.trim()?'number':'detail'});clear();show(false)});
 prev.onclick=()=>{if(idx>0){idx--;show()}};next.onclick=()=>{if(idx<slides.length-1){idx++;show()}};
 let touchX=null;screen.addEventListener('touchstart',e=>{touchX=e.touches[0]?.clientX??null},{passive:true});screen.addEventListener('touchend',e=>{if(touchX===null||busy)return;const d=e.changedTouches[0].clientX-touchX;touchX=null;if(d<-45&&idx<slides.length-1){idx++;show()}else if(d>45&&idx>0){idx--;show()}},{passive:true});
 function move(delta){if(busy||idx===0||idx+delta<1||idx+delta>=slides.length)return;[slides[idx],slides[idx+delta]]=[slides[idx+delta],slides[idx]];idx+=delta;clear();show()}
 up.onclick=()=>move(-1);down.onclick=()=>move(1);remove.onclick=()=>{if(idx&&slides.length>2){slides.splice(idx,1);idx=Math.min(idx,slides.length-1);clear();show()}};reset.onclick=()=>{if(confirm('Reprendre les textes de l’alerte publiée ?'))rebuild()};
 const png=(cv)=>new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(Error('PNG vide')),'image/png'));
 async function prepare(multi){if(!valid||busy)return;clear();busy=true;const r=revision;show(false);progress.hidden=false;progress.value=0;feedback.textContent='Préparation des visuels HD…';try{
 const picked=multi?slides.map((s,i)=>[s,i]):[[slides[idx],idx]],files=[],cv=document.createElement('canvas');cv.width=W;cv.height=H;
 for(const [s,i] of picked){if(!live()||revision!==r)throw Error('Alerte modifiée, relance la préparation.');renderSlide(cv.getContext('2d'),data,s,i,slides.length);const b=await png(cv);const filename='TIVI5-alerte-'+String(i+1).padStart(2,'0')+'.png';files.push({name:filename,blob:b,data:new Uint8Array(await b.arrayBuffer())});progress.value=Math.round(files.length/picked.length*100)}
 if(!live()||revision!==r)throw Error('Alerte modifiée, relance la préparation.');result=multi?zipFiles(files):files[0].blob;name=multi?'TIVI5-alerte-carrousel.zip':files[0].name;shareFiles=files.map(f=>new File([f.blob],f.name,{type:'image/png'}));save.hidden=false;save.textContent=multi?'Télécharger le ZIP':'Télécharger le PNG';try{share.hidden=!navigator.canShare?.({files:shareFiles})}catch{share.hidden=true}feedback.textContent=multi?'Carrousel prêt : '+files.length+' PNG numérotés dans l’ordre.':'Visuel prêt.';cv.width=1;cv.height=1;
 }catch(e){if(live())feedback.textContent=e.message}finally{busy=false;if(live()){progress.hidden=true;show(false)}}}
 one.onclick=()=>prepare(false);all.onclick=()=>prepare(true);save.onclick=()=>{if(result)download(result,name)};share.onclick=async()=>{if(!shareFiles.length)return;try{await navigator.share({files:shareFiles})}catch(e){if(e.name!=='AbortError')feedback.textContent='Partage indisponible : télécharge les fichiers.'}};
 const disposal=new MutationObserver(()=>{if(!root.isConnected){disposed=true;revision++;unsubscribe?.();disposal.disconnect()}});disposal.observe(parent,{childList:true});
 try{unsubscribe=subscribe(receive,error)}catch(e){error(e)}
 Promise.race([Promise.all([document.fonts?.load('900 80px Poppins'),document.fonts?.load('700 40px Poppins')]),new Promise(resolve=>setTimeout(resolve,4500))]).catch(()=>{}).then(()=>{if(live()){fonts=true;show(false)}});show();
}
