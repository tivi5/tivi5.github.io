/* Shared Paris-time greeting for reader and Studio. */
(function(root){
  'use strict';
  function hour(date=new Date()){
    const part=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'}).formatToParts(date).find(p=>p.type==='hour');
    return Number(part.value)%24;
  }
  function word(date=new Date()){const h=hour(date);return h>=18||h<5?'Bonsoir':'Bonjour';}
  function text(name='',date=new Date()){return word(date)+(name?' '+name:'')+' !';}
  root.TIVI5_GREETING=Object.freeze({hour,word,text});
})(globalThis);
