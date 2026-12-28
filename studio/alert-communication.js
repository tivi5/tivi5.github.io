// TIVI5 Studio — artwork generated exclusively from the published alert or explicit editorial choices.
import {alertDates} from '../breaking-format.js?v=1';
import {mountCarousel} from './alert-carousel.js?v=1';
const W=1080,H=1920,DURATION=7;
const PALETTES={
 raspberry:{bg:'#ff005c',deep:'#a60043',bright:'#ff005c',light:'#ffd0e1',ink:'#f5f5ef',muted:'#ffd2e2'},
 cream:{bg:'#f5f5ef',deep:'#eee3e6',bright:'#ff005c',light:'#f6c6d6',ink:'#06235b',muted:'#566781'},
 night:{bg:'#06235b',deep:'#07152f',bright:'#ff005c',light:'#ff85b4',ink:'#f5f5ef',muted:'#c0cce3'}
};
const TEMPLATES=[['headline','Annonce'],['facts','Les faits'],['number','Chiffre clé'],['update','Actualisation']];
const clean=s=>String(s||'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const ease=n=>1-Math.pow(1-clamp(n),3);
const time=ms=>ms?new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(new Date(ms)):'';
const day=ms=>ms?new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'long',year:'numeric'}).format(new Date(ms)):'';
export function extractAlert(data){
 const {published,updated}=alertDates(data),body=String(data?.body||''),lines=body.split(/\r?\n/),facts=[];
 let inKey=false;
 for(const raw of lines){const line=raw.trim();const heading=line.match(/^#{1,3}\s+(.+)$/)||line.match(/^\*\*([^*]+)\*\*$/);
 if(heading){if(inKey)break;inKey=/retenir|faits essentiels|ce que l.on sait|en bref/i.test(heading[1]);continue}
 if(inKey&&/^[-•]\s+/.test(line))facts.push(clean(line.replace(/^[-•]\s+/,'')));
 }
 const paragraphs=lines.filter(x=>x.trim()&&!/^\s*(?:#|[-•]\s|\*\*[^*]+\*\*$)/.test(x)).map(clean);
 const allBullets=lines.filter(x=>/^\s*[-•]\s+/.test(x)).map(x=>clean(x.replace(/^\s*[-•]\s+/,'')));
 const exact=[...new Set([...facts,...allBullets,...paragraphs])].filter(x=>x.length>=15&&x.length<=200);
 // Only pre-existing key facts are automatically shown. Never synthesize claims from the article.
 const keyFacts=[...new Set(facts)].filter(x=>x.length<=180).slice(0,3);
 return {id:String(data?.id||''),active:data?.active===true,title:clean(data?.title),summary:clean(data?.summary),facts:keyFacts,candidates:exact.slice(0,30),source:clean(data?.source),published,updated};
}
function font(c,size,weight=800){c.font=weight+' '+size+'px Poppins, Arial, sans-serif'}
function wrap(c,value,width){
 const lines=[];let line='';
 for(const word of String(value||'').split(/\s+/)){if(!word)continue;const combined=line?line+' '+word:word;if(c.measureText(combined).width<=width){line=combined;continue}if(line){lines.push(line);line=''}if(c.measureText(word).width<=width){line=word;continue}for(const ch of Array.from(word)){if(line&&c.measureText(line+ch).width>width){lines.push(line);line=''}line+=ch}}
 if(line)lines.push(line);return lines;
}
function block(c,value,x,y,width,height,max,min,weight,color,leading=1.15){
 let size=max,lines;for(;size>=min;size-=2){font(c,size,weight);lines=wrap(c,value,width);if(lines.length*size*leading<=height&&lines.every(l=>c.measureText(l).width<=width))break}
 if(size<min){size=min;font(c,size,weight);lines=wrap(c,value,width);if(lines.length*size*leading>height)throw Error('Texte trop long pour ce visuel. Raccourcis-le sans modifier les faits.')}
 c.fillStyle=color;c.textAlign='left';c.textBaseline='top';for(let i=0;i<lines.length;i++)c.fillText(lines[i],x,y+i*size*leading);return lines.length*size*leading;
}
function label(c,value,x,y,color,size=30,weight=700,align='left'){font(c,size,weight);c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;c.fillText(value,x,y)}
function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
function gradient(c,p,h,t,story){
 c.fillStyle=p.bg;c.fillRect(0,0,W,h);
 const raspberry=p.bg==='#ff005c',cream=p.bg==='#f5f5ef';
 const colors=raspberry?['#ff2b76','#ff488a','#ff6b9f']:cream?['#f8d7e3','#f6b7cd','#f19bb9']:['#112f6a','#263974','#4b3876'];
 const x=1080+Math.sin(t*.8)*24,y=130+Math.cos(t*.8)*20;
 c.save();c.beginPath();c.rect(560,0,520,story?1380:1100);c.clip();for(let i=0;i<colors.length;i++){c.beginPath();c.arc(x,y,520-i*112,0,Math.PI*2);c.fillStyle=colors[i];c.fill()}c.restore();
 if(raspberry){const g=c.createLinearGradient(0,h*.48,0,h);g.addColorStop(0,'#a6004300');g.addColorStop(1,p.deep);c.fillStyle=g;c.fillRect(0,h*.48,W,h*.52)}
}
export function renderAlert(c,model,options,t=null){
 const story=options.format!=='post',h=story?H:1350,p=PALETTES[options.palette]||PALETTES.raspberry,kind=options.template,anim=t!==null;
 const clock=anim?t:3,enter=ease(clock/.85),entry=ease((clock-.18)/.85),detail=ease((clock-.62)/.85);
 gradient(c,p,h,anim?t:0,story);
 const margin=82,wide=916,top=story?204:125,contentY=top+142,foot=story?1730:1240;
 // Clear breathing room for the story link sticker (not rendered as an instruction).
 if(story){const g=c.createLinearGradient(0,1390,0,1550);g.addColorStop(0,p.deep+'00');g.addColorStop(1,p.deep);c.fillStyle=g;c.fillRect(0,1390,W,340);c.fillStyle=p.deep;c.fillRect(0,1550,W,370)}
 c.save();c.globalAlpha=enter;dot(c,margin+12,top,10,options.palette==='cream'?p.bright:'#fff');label(c,'ALERTE INFO',margin+40,top,p.ink,31,800);label(c,'tivi5',W-margin-19,top,p.ink,58,900,'right');dot(c,W-margin-5,top+15,7,options.palette==='raspberry'?'#ff8cb4':p.bright);c.restore();
 c.save();c.globalAlpha=entry;c.translate(0,(1-entry)*30);
 const maxBottom=story?1390:1150;
 if(kind==='headline'){
 const used=block(c,options.title,margin,contentY,wide,story?550:440,102,56,900,p.ink,1.08);
 c.globalAlpha=entry*detail;const lineY=contentY+used+32;c.fillStyle=options.palette==='cream'?p.bright:p.light;c.fillRect(margin,lineY,90,7);
 if(options.summary)block(c,options.summary,margin,lineY+45,wide,maxBottom-lineY-70,44,28,600,p.ink,1.32);
 }else if(kind==='facts'){
 const used=block(c,options.title,margin,contentY,wide,story?260:230,68,40,900,p.ink,1.11);
 const rows=options.facts.filter(Boolean);const start=contentY+used+26,available=maxBottom-start;const height=available/Math.max(1,rows.length);
 for(let i=0;i<rows.length;i++){const f=anim?ease((clock-.34-i*.16)/.8):1;c.save();c.globalAlpha=f;c.translate(0,(1-f)*22);const y=start+i*height;c.strokeStyle=p.light+'80';c.lineWidth=2;c.beginPath();c.moveTo(margin,y);c.lineTo(W-margin,y);c.stroke();label(c,String(i+1).padStart(2,'0'),margin,y+48,options.palette==='cream'?p.bright:p.light,44,900);block(c,rows[i],margin+103,y+22,wide-103,height-35,40,25,600,p.ink,1.24);c.restore()}
 }else if(kind==='number'){
 const used=block(c,options.title,margin,contentY,wide,210,61,36,800,p.ink,1.12);
 const y=contentY+used+44;
 const nHeight=block(c,options.number,margin,y,wide,story?300:235,235,74,900,options.palette==='cream'?p.bright:p.light,1.02);
 c.globalAlpha=entry*detail;block(c,options.context,margin,y+nHeight+30,wide,maxBottom-y-nHeight-45,49,28,600,p.ink,1.25);
 }else{
 const stamp=time(model.updated);const used=block(c,stamp,margin,contentY,wide,story?260:200,190,100,900,options.palette==='cream'?p.bright:p.light,1.03);
 const y=contentY+used+40;label(c,'MISE À JOUR',margin,y,p.muted,30,800);
 const titleH=block(c,options.title,margin,y+44,wide,story?360:290,78,43,900,p.ink,1.08);
 c.globalAlpha=entry*detail;if(options.summary)block(c,options.summary,margin,y+titleH+70,wide,maxBottom-y-titleH-90,38,25,600,p.ink,1.23);
 }
 c.restore();c.save();c.globalAlpha=enter;const stamp=model.updated||model.published;
 c.strokeStyle=p.light+'70';c.lineWidth=2;c.beginPath();c.moveTo(margin,foot-38);c.lineTo(W-margin,foot-38);c.stroke();
 label(c,'les 5 essentiels.',margin,foot,p.ink,40,900);
 label(c,(model.updated?'Mis à jour · ':'')+time(stamp),W-margin,foot,p.ink,27,600,'right');
 label(c,day(stamp),margin,foot+47,p.muted,25,500);
 label(c,'tivi5.github.io',W-margin,foot+47,p.muted,25,500,'right');c.restore();
}
function mountSingle(parent,subscribe,video){
 const root=document.createElement('div');root.className='panel com-panel alert-com';parent.append(root);
 const el=(tag,txt,cls,par=root)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;par.append(n);return n};
 const btn=(txt,par)=>{const b=el('button',txt,'quiet-btn',par);b.type='button';return b};
 const field=(txt,par,tag='textarea')=>{const l=el('label',txt,'studio-field',par);return el(tag,null,'',l)};
 el('h2','Communication · Alerte info');const status=el('p','Connexion à l’alerte publique…','muted');status.setAttribute('role','status');
 const controls=el('div',null,'com-formats'),formats=[['post','Post 4:5'],['story','Story fixe'],['motion','Story animée']].map(([key,title])=>{const b=btn(title,controls);b.dataset.key=key;return b});
 const grid=el('div',null,'com-grid'),screen=el('div',null,'com-screen',grid),canvas=el('canvas',null,'',screen),guide=el('div','Emplacement sticker lien','alert-com-sticker',screen),settings=el('div',null,'com-controls',grid);
 canvas.width=W;canvas.height=1350;canvas.setAttribute('aria-label','Aperçu du visuel d’alerte');
 const template=field('Composition',settings,'select');for(const [v,t] of TEMPLATES){const opt=el('option',t,'',template);opt.value=v}
 const palette=field('Fond',settings,'select');for(const [v,t] of [['raspberry','Framboise'],['cream','Blanc crème'],['night','Bleu nuit']]){const opt=el('option',t,'',palette);opt.value=v}
 const title=field('Titre du visuel',settings);title.maxLength=110;title.rows=2;
 const summary=field('Résumé du visuel',settings);summary.maxLength=260;summary.rows=3;
 const factFields=el('div',null,'',settings);const facts=[1,2,3].map(n=>{const f=field('Fait '+n,factFields);f.maxLength=180;f.rows=2;return f});
 const candidates=field('Extraits de l’article publié',factFields,'select');const useCandidate=btn('Ajouter au premier emplacement libre',factFields);
 const numberFields=el('div',null,'',settings),number=field('Chiffre exact (à valider)',numberFields,'input'),context=field('Contexte et unité du chiffre',numberFields);number.maxLength=24;context.maxLength=180;context.rows=3;
 const updateInfo=el('p','','muted',settings);
 const source=el('p','','muted',settings);
 const reset=btn('Reprendre les textes publiés',settings),play=btn('Rejouer',settings),prepare=btn('Préparer le PNG HD',settings);
 const progress=el('progress',null,'',settings);progress.max=100;progress.hidden=true;
 const exportStatus=el('p','','muted',settings);exportStatus.setAttribute('role','status');
 const actions=el('div',null,'com-formats',settings),download=btn('Télécharger',actions),share=btn('Partager / enregistrer',actions),cancel=btn('Annuler',settings);actions.hidden=true;cancel.hidden=true;
 let model=null,signature='',format='post',raf=0,blob=null,name='',busy=false,cancelled=false,disposed=false,valid=false,unsubscribe=null,fontsReady=false,generation=0;
 const live=()=>root.isConnected&&!disposed;
 const ctx=canvas.getContext('2d',{alpha:false});
 function opts(){return {format,template:template.value,palette:palette.value,title:clean(title.value),summary:clean(summary.value),facts:facts.map(f=>clean(f.value)),number:clean(number.value),context:clean(context.value)}}
 function clear(){blob=null;actions.hidden=true;generation++;exportStatus.textContent=''}
 function validate(o){if(!model?.active||!o.title)throw Error('Aucune alerte active.');if(o.template==='facts'&&!o.facts.some(Boolean))throw Error('Sélectionne au moins un fait de l’article.');if(o.template==='number'&&(!o.number||!o.context))throw Error('Renseigne le chiffre exact, son unité et son contexte.');if(o.template==='update'&&!model.updated)throw Error('Cette alerte n’a pas encore été actualisée.')}
 function show(){cancelAnimationFrame(raf);const o=opts();formats.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===format)));factFields.hidden=o.template!=='facts';summary.parentElement.hidden=!['headline','update'].includes(o.template);numberFields.hidden=o.template!=='number';guide.hidden=format==='post';play.hidden=format!=='motion';prepare.textContent=format==='motion'?'Générer le MP4':'Préparer le PNG HD';canvas.height=format==='post'?1350:H;valid=false;
 try{validate(o);if(!fontsReady)throw Error('Chargement de la typographie…');renderAlert(ctx,model,o);valid=true;updateInfo.textContent=(format==='post'?'1080 × 1350':format==='story'?'1080 × 1920':'1080 × 1920 · 7 s · MP4 sans son');}
 catch(e){ctx.fillStyle='#061d48';ctx.fillRect(0,0,W,canvas.height);block(ctx,e.message,82,canvas.height*.36,916,360,64,30,700,'#f5f5ef');updateInfo.textContent=e.message}
 prepare.disabled=!valid||busy;play.disabled=!valid||busy;reset.disabled=!model?.active||busy;
 }
 function fill(){if(!model)return;title.value=model.title;summary.value=model.summary;facts.forEach((f,i)=>f.value=model.facts[i]||'');number.value='';context.value='';candidates.replaceChildren();let empty=el('option','Choisir un extrait…','',candidates);empty.value='';model.candidates.forEach((v,i)=>{let o=el('option',v,'',candidates);o.value=String(i)});source.textContent=model.source?'Source publiée : '+model.source:''}
 function receive(data){if(!live())return;const next=extractAlert(data);const key=JSON.stringify(next);if(key===signature)return;signature=key;cancelled=true;clear();model=next;fill();if(model.active){status.textContent=(model.updated?'Alerte actualisée à '+time(model.updated):'Alerte publiée à '+time(model.published))+' · visuels prêts à personnaliser.'}else status.textContent='Aucune alerte info active.';show()}
 function error(e){if(!live())return;status.textContent='Lecture de l’alerte impossible : '+(e.message||e);cancelled=true;model=null;clear();show()}
 function change(){if(busy)return;clear();show()}
 formats.forEach(b=>b.onclick=()=>{if(busy)return;format=b.dataset.key;change()});
 for(const f of [template,palette,title,summary,...facts,number,context])f.addEventListener('input',change);
 useCandidate.onclick=()=>{if(busy||!model||candidates.value==='')return;const target=facts.find(f=>!f.value.trim())||facts[2];if(target.value.trim()&&!confirm('Remplacer le troisième fait ?'))return;const val=model.candidates[Number(candidates.value)];if(val.length>target.maxLength){exportStatus.textContent='Extrait trop long pour une carte. Raccourcis-le en conservant son sens.';return}target.value=val;change()};
 reset.onclick=()=>{if(!busy){fill();change()}};
 play.onclick=()=>{if(!valid||busy)return;cancelAnimationFrame(raf);const data=model,o=opts(),start=performance.now();const tick=now=>{if(!live()||busy)return;let t=(now-start)/1000;renderAlert(ctx,data,o,Math.min(t,DURATION));if(t<DURATION)raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick)};
 function lock(value){busy=value;for(const f of [...formats,template,palette,title,summary,...facts,number,context,candidates,useCandidate,reset,play,prepare])f.disabled=value;cancel.hidden=!value;progress.hidden=!value;if(!value)show()}
 cancel.onclick=()=>{cancelled=true;exportStatus.textContent='Annulation…'};
 prepare.onclick=async()=>{if(!valid||busy)return;cancelAnimationFrame(raf);clear();cancelled=false;const o=opts(),data=model,g=generation;try{validate(o);lock(true);exportStatus.textContent='Génération…';progress.value=0;
 const abort=()=>cancelled||!live()||g!==generation;const notify=f=>{if(live())progress.value=Math.round(f*100)};
 let result;
 if(format==='motion'){result=await video((c,t)=>renderAlert(c,data,o,t),DURATION,notify,abort)}
 else {renderAlert(ctx,data,o);result=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('PNG vide')),'image/png'))}
 if(abort())throw Error('L’alerte a changé ou l’export a été annulé.');blob=result;name='TIVI5-alerte-'+(data.updated||data.published||Date.now())+'-'+o.template+'-'+o.palette+'.'+(o.format==='motion'?'mp4':'png');actions.hidden=false;let can=false;try{can=!!navigator.canShare?.({files:[new File([blob],name,{type:blob.type})]})}catch{}share.hidden=!can;exportStatus.textContent='Visuel HD prêt. Vérifie-le avant diffusion.'}
 catch(e){if(live())exportStatus.textContent=e.message||String(e)}finally{if(live())lock(false)}};
 download.onclick=()=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)};
 share.onclick=async()=>{if(!blob)return;try{await navigator.share({files:[new File([blob],name,{type:blob.type})]})}catch(e){if(e.name!=='AbortError')exportStatus.textContent='Partage indisponible : utilise Télécharger.'}};
 const disposal=new MutationObserver(()=>{if(!root.isConnected){disposed=true;cancelled=true;cancelAnimationFrame(raf);unsubscribe?.();disposal.disconnect()}});disposal.observe(parent,{childList:true});
 try{unsubscribe=subscribe(receive,error)}catch(e){error(e)}
 Promise.race([Promise.all([document.fonts?.load('900 80px Poppins'),document.fonts?.load('600 40px Poppins')]),new Promise(resolve=>setTimeout(resolve,4500))]).then(()=>{if(live()){fontsReady=true;show()}}).catch(()=>{if(live()){fontsReady=true;show()}});
 show();
}

export function mountAlertCommunication(parent,subscribe,video){
 const shell=document.createElement('div'),bar=document.createElement('div'),host=document.createElement('div');shell.className='alert-com-shell';bar.className='com-formats';shell.append(bar,host);parent.append(shell);
 const choices=[['carousel','Carrousel automatique'],['single','Visuel unique / story']];let mode='';
 const buttons=choices.map(([id,label])=>{const b=document.createElement('button');b.type='button';b.className='quiet-btn';b.textContent=label;b.onclick=()=>select(id);bar.append(b);return b});
 function select(id){if(mode===id)return;mode=id;host.replaceChildren();buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(choices[i][0]===id)));if(id==='carousel')mountCarousel(host,subscribe);else mountSingle(host,subscribe,video)}
 const cleanup=new MutationObserver(()=>{if(!shell.isConnected){host.replaceChildren();cleanup.disconnect()}});cleanup.observe(parent,{childList:true});
 select('carousel');
}
