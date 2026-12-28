import {clean,https,parisDate,parisClock,availableDirects} from '../live-engine.mjs?v=160';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s-]/g,' ');
const tokens=v=>norm(v).split(/\s+/).filter(w=>w.length>=3&&!STOP.has(w));
const STOP=new Set('les des une un dans pour avec sur qui que quoi quel quels quelles quelle est sont aux par mais ces ses son leur leurs du tu peux peut veut voudrais veux demande faire fait mettre mode edition speciale special recherche rechercher cherche actualite actualites actu actualisation info infos information informations concernant contexte situation sujet point nouvelles nouveau derniers dernier derniere dernieres aujourd hui ce matin soir pays jour plusieurs defilantes defilant riviere titre titres souhaites souhaite image images direct live antenne passe bascule lance lancer prepare preparer fais moi donne raconte parle savoir explique comment pourquoi quoi quel peut etre tivi5 control veuillez maintenant stp merci depuis matinee soiree ensuite nouveau nouvelle quoi celui celle cela cette notre votre est il elle veut veut bien aussi'.split(' '));
const clip=(v,n=180)=>{const s=clean(v,5000);if(s.length<=n)return s;const cut=s.slice(0,n-1),last=cut.lastIndexOf(' ');return cut.slice(0,last>n*.6?last:n-1)+'…'};
const time=v=>{if(typeof v==='number')return v;if(typeof v?.toMillis==='function')return v.toMillis();const n=Date.parse(v);return Number.isFinite(n)?n:0};
function textOnly(v){return String(v||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;|&gt;/g,' ')}
export function isNewsRequest(q){const n=norm(q);if(/(?:édition spéciale|spéciale)\s*[:—–]/i.test(q)&&!/\b(?:recherche|actualité|actu|informations|nouvelles)\b/i.test(q))return false;if(/\b(?:riviere|ticker|scroll|bandeau)\b/.test(n)&&/\b(?:ajoute|masque|cache|efface|retire|rotation|intervalle)\b/.test(n)&&!/\b(?:recherche|actu|actualite|speciale)\b/.test(n))return false;return /\b(?:actu|actualite|actualites|recherche|infos|informations|nouvelles|situation|actualisation|derniere|dernieres|sources)\b/.test(n)&&!/\b(?:bandeau|riviere|ticker)\b.*\b(?:masquer|masque|cache|effacer|efface)\b/.test(n)||/\b(?:edition speciale|speciale)\b/.test(n)&&!/\s[:—–]\s/.test(q)}
export function specialRequest(q){return /\b(?:edition speciale|speciale|special)\b/.test(norm(q))&&/\b(?:passe|passer|bascule|basculer|mode|lance|lancer|prepare|preparer|mettre|mets|edition)\b/.test(norm(q))&&!/^(?:pourquoi|comment|c est quoi|que veut dire)\b/.test(norm(q))}
export function queryTerms(q,previous=''){
 let n=norm(q);const after=n.match(/(?:concernant|au sujet de|a propos de|sur|situation a|situation en|actu de|actu du|actu a|actu en|actualite de)\s+([^.;!?]+)/);
 if(after)n=after[1].split(/\b(?:avec|si tu|puis|et puis|pour que|en ajoutant)\b/)[0];
 let ts=/^(?:et depuis|et maintenant|du nouveau|et la suite|et sur ce sujet|des nouvelles|actualise|mets a jour)/.test(n)&&previous?[...new Set(tokens(previous))].slice(0,7):[...new Set(tokens(n))].slice(0,7);if(!ts.length&&previous)ts=[...new Set(tokens(previous))].slice(0,7);
 return ts;
}
export function searchNews(q,{feed,alert,editions=[],now=Date.now(),previous=''}={}){
 const terms=queryTerms(q,previous), pool=[], seen=new Set(), day=parisDate(now);
 const add=(title,detail,source,url,published,kind,topics='')=>{title=clip(textOnly(title),180);detail=clip(textOnly(detail),380);source=clip(source,100);if(!title||!source)return;const key=norm(title);if(seen.has(key))return;seen.add(key);pool.push({title,detail,source,url:https(url),published:time(published),kind,topics:clean(topics,200)});};
 if(alert?.title){const at=time(alert.updatedAt)||time(alert.publishedAt)||time(alert.at);add(alert.title,alert.detail||alert.summary,'TIVI5 · '+(alert.source||'alerte publiée'),alert.sourceUrl,at,'alert',alert.title);
 // Extract existing published section headings and paragraphs, never invent headlines or details.
 const body=String(alert.body||'').replace(/<\/h[1-6]>/gi,'\n').replace(/<h[1-6][^>]*>/gi,'\n## ').replace(/<\/(?:p|li)>/gi,'\n').replace(/<li[^>]*>/gi,'- ');
 const chunks=body.split(/\n\s*(?=#{1,6}\s)/).slice(0,20);
 for(const ch of chunks){const lines=ch.split(/\n+/).map(x=>textOnly(x).trim()).filter(Boolean);if(!lines.length)continue;const heading=lines[0].match(/^#{1,6}\s+(.+)/)?.[1];if(heading&&!/ce qu il faut retenir|et maintenant|redaction de|sources|derniere mise a jour/.test(norm(heading)))add(heading,lines.slice(1).join(' '),'TIVI5 · '+(alert.source||'alerte publiée'),alert.sourceUrl,at,'alert-section',alert.title);}
 }
 for(const e of editions.filter(x=>x?.date&&x.date<=day).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,7)){
  for(const s of e.stories||[]){const src=s.sources?.[0];add(s.title,s.fact||s.why||'','TIVI5 · '+(Array.isArray(src)?src[0]:src?.name||'édition'),Array.isArray(src)?src[1]:src?.url,Date.parse(e.date+'T06:00:00+01:00'),'edition');}
 }
 for(const h of feed?.headlines||[]){if(h.published<=now+120000&&h.published>=now-48*3600e3)add(h.title,'',h.source,h.url,h.published,'rss');}
 const scored=pool.map(x=>{const title=norm(x.title),body=norm(x.detail),topic=norm(x.topics);let relevance=terms.reduce((a,t)=>a+(title.includes(t)?6:body.includes(t)?3:topic.includes(t)?2:0),0);let score=relevance*10+(x.kind==='alert'?8:x.kind==='rss'?5:0)+(x.published?Math.max(0,4-(now-x.published)/86400000):0);return {x,relevance,score};}).filter(r=>!terms.length||r.relevance>0).sort((a,b)=>b.score-a.score).slice(0,7).map(r=>r.x);
 return {terms,topic:terms.join(' '),items:scored,lastScan:feed?.scannedAt||0,sourceCount:new Set(scored.map(x=>x.source)).size};
}
export function formatEvidence(result,now=Date.now()){
 if(!result.items.length)return 'Je n’ai trouvé aucune information correspondante dans les éditions, l’alerte et la veille disponibles. Je préfère ne rien inventer. Donne-moi une source ou attends la prochaine collecte.';
 const head=result.topic?'Voici ce que j’ai retrouvé sur '+result.topic+' dans les sources disponibles.':'Voici les informations disponibles pour l’antenne.';
 return head+'\n'+result.items.slice(0,5).map(x=>'• '+x.title+(x.detail?' — '+clip(x.detail,220):'')+'\n  '+x.source+(x.published?' · '+parisDate(x.published)+' '+parisClock(x.published).slice(0,5):'')).join('\n')+'\nLa recherche porte sur les contenus déjà publiés et la dernière veille RSS ; elle ne confirme pas de nouvelles informations en temps réel.';
}
export function buildSpecial(result,state,feed,now=Date.now()){
 if(!result.items.length)return null;
 const items=result.items.slice(0,6),first=items[0],detail=first.detail||'Information publiée par '+first.source+'. Consulte la source pour le détail.';
 const plan=[{kind:'special',title:first.title,detail,source:first.source,items:items.map(x=>({title:x.title,detail:x.detail,source:x.source,url:x.url,at:x.published}))},{kind:'theme',theme:'special'},{kind:'headline',text:''},{kind:'graphic',target:'band',visible:true},{kind:'graphic',target:'river',visible:true},{kind:'riverClear'}];
 // The special's own sourced items supply the ticker, not duplicate manual copies.
 const eligible=availableDirects(state,feed,now).filter(e=>e.status==='confirmed'&&e.start<=now&&result.terms.some(t=>norm(e.title).includes(t)));
 return {commands:plan,reply:'Je te propose une spéciale à partir de '+items.length+' éléments sourcés. La régie affichera les informations une par une dans la rivière. '+(eligible.length?'J’ai repéré un signal annoncé actif ; il reste à vérifier dans le lecteur avant de le prendre à l’antenne.':'Je n’ai pas identifié de direct confirmé correspondant au sujet : je ne mettrai pas de fausses images en direct.'),sources:items};
}
