// Shared, deliberately limited markup: no HTML injection, links remain in the source field.
export function alertTime(value){
 if(value==null)return null;
 const n=typeof value.toMillis==='function'?value.toMillis():typeof value==='number'?value:typeof value==='string'?(/^\d+$/.test(value)?Number(value):Date.parse(value)):NaN;
 return Number.isFinite(n)&&n>0?n:null;
}
export function alertDates(data){
 const published=alertTime(data?.publishedAt),updated=alertTime(data?.updatedAt);
 // Initial publication uses the client clock, while updatedAt is a server timestamp.
 return {published,updated:published&&updated&&updated-published>10000?updated:null};
}
export function renderAlertBody(root,body){
 root.replaceChildren();
 const d=root.ownerDocument,lines=String(body||'').replace(/\r\n?/g,'\n').split('\n');let paragraph=[],list=null;
 const inline=(node,text)=>{for(const [i,t] of text.split(/\*\*([^*\n]+)\*\*/g).entries()){if(i%2){const strong=d.createElement('strong');strong.textContent=t;node.append(strong)}else if(t)node.append(d.createTextNode(t))}};
 const flush=()=>{if(!paragraph.length)return;const p=d.createElement('p');inline(p,paragraph.join('\n'));root.append(p);paragraph=[]};
 for(const raw of lines){const line=raw.trim();if(!line){flush();list=null;continue}
 const heading=line.match(/^#{1,3}\s+(.+)$/)||line.match(/^\*\*([^*]+)\*\*$/);
 if(heading){flush();list=null;const h=d.createElement('h3');inline(h,heading[1]);root.append(h);continue}
 const bullet=line.match(/^[-•]\s+(.+)$/);
 if(bullet){flush();if(!list){list=d.createElement('ul');root.append(list)}const li=d.createElement('li');inline(li,bullet[1]);list.append(li);continue}
 list=null;paragraph.push(raw);
 }flush();
}

// A presentation belongs to one alert only. Missing/stale settings always fall back to the full alert.
export function alertDisplayMode(id,setting){
 return Boolean(id)&&setting?.alertId===id&&setting.mode==='compact'?'compact':'full';
}
