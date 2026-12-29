// Conductor: each show has its own formats, not just a theme. Times are Paris local.
export const SHOWS={
 morning:{name:'de bon matin.',hours:'6 h — 9 h',tag:'Un nouveau jour, l’essentiel dès le réveil.',accent:'#ffb12b',from:'#bb3d14',to:'#f6aa29'},
 essential:{name:'le live essentiel.',hours:'12 h — 17 h',tag:'L’actualité au moment où elle se passe.',accent:'#30e4c9',from:'#063b57',to:'#087c88'},
 carrefour:{name:'le carrefour.',hours:'21 h — minuit',tag:'Toute l’actualité. Tout ce qu’il fallait retenir.',accent:'#ff005c',from:'#06235b',to:'#235fba'}
};
// Format, seconds, title. Each 10-minute sequence has a distinct editorial purpose.
const cycles={
 morning:[
 [['titles',42,'Le réveil info'],['wire',88,'Pendant votre sommeil'],['agenda',65,'Votre journée en vue'],['context',100,'Le décryptage du matin'],['wire',102,'Le monde au réveil'],['agenda',75,'Les rendez-vous'],['recap',98,'Les cinq à retenir'],['promo',30,'Dans un instant']],
 [['titles',45,'Le réveil info'],['context',100,'Comprendre en deux minutes'],['wire',95,'Le fil du matin'],['agenda',75,'Ce qui vous attend'],['recap',105,'Le tour des essentiels'],['wire',85,'Les dernières minutes'],['agenda',65,'À surveiller'],['promo',30,'Dans un instant']]
 ],
 essential:[
 [['titles',42,'L’essentiel maintenant'],['wire',100,'Le fil des dernières minutes'],['agenda',85,'Les directs à venir'],['context',85,'Le point sur un sujet'],['wire',100,'La vigie'],['agenda',80,'Le radar des directs'],['recap',78,'Les faits à retenir'],['promo',30,'Dans un instant']],
 [['titles',45,'L’essentiel maintenant'],['agenda',95,'Le radar des directs'],['wire',100,'Ça vient de tomber'],['context',80,'L’enjeu'],['wire',95,'Le fil des dernières minutes'],['recap',85,'Le point à cette heure'],['agenda',70,'Les prochains signaux'],['promo',30,'Dans un instant']]
 ],
 carrefour:[
 [['titles',50,'Les grandes lignes'],['recap',100,'Le film de la journée'],['context',110,'Le grand angle'],['wire',90,'Le dernier tour du monde'],['agenda',75,'Demain se prépare'],['recap',85,'Le rattrapage'],['wire',60,'Les dernières nouvelles'],['promo',30,'Dans un instant']],
 [['titles',45,'Les grandes lignes'],['wire',95,'Le monde ce soir'],['context',110,'Le grand angle'],['recap',100,'L’essentiel en cinq temps'],['agenda',70,'Les rendez-vous de demain'],['wire',80,'Le dernier mot de l’actualité'],['recap',70,'Le rattrapage'],['promo',30,'Dans un instant']]
 ]
};
export function showAt(hour,weekday){return hour>=6&&hour<9?'morning':hour>=12&&hour<17?'essential':hour>=21&&weekday!=='Sat'?'carrefour':''}
export function showSlot(show,h,m,sec,promo=true){
 const plan=cycles[show];if(!plan)return null;
 const cycle=Math.floor((m%30)/10),offset=(m%10)*60+sec,seq=h*6+Math.floor(m/10);
 const opening=(h===6||h===12||h===21)&&m===0, intro=opening? (show==='carrefour'?30:18):0;
 const source=plan[seq%plan.length];let start=0;
 if(intro&&offset<intro)return {id:show==='carrefour'?'carrefour-intro':'opening',format:'intro',name:SHOWS[show].name,show,seq,elapsed:offset,duration:intro,next:source[0][2]};
 for(let i=0;i<source.length;i++){
  const [type,length,title]=source[i],end=start+length;
  if(offset<end){const from=i===0&&intro?intro:start,format=type==='promo'&&!promo?'wire':type;
   return {id:format==='wire'?'headlines':format==='context'?'dossier':format==='recap'?'journal':format,format,show,seq,segment:i,cycle,name:type==='promo'&&!promo?'Le fil de l’actualité':title,elapsed:offset-from,duration:end-from,next:source[i+1]?.[2]||plan[(seq+1)%plan.length][0][2]};}
  start=end;
 }
 return null;
}
