import datasets from './datasets.cjs';
import {dayKey,dayTitle} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

function when(day,time){
 return day?`<time datetime="${e(day)}">${dayTitle(Date.parse(day+'T12:00:00Z'))}${time?' · '+e(time):''}</time>`:'';
}
const link=(href,text)=>`<a href="${e(href)}"><strong>${e(text)}</strong></a>`;
function shows(rows,today){
 if(!rows.length)return '';
 const upcoming=rows.filter(s=>s.date>=today),past=rows.filter(s=>s.date<today);
 function table(events,ended=false){
  if(!events.length)return '';
  return `<table><caption>${ended?'Aizvadītie pasākumi':'Pasākumi un biļetes'} · ${events.length}</caption>
   <thead><tr><th scope="col">Datums un laiks</th><th scope="col">Pasākums un vieta</th><th scope="col">Cena</th><th scope="col">${ended?'Arhīvs':'Biļetes'}</th></tr></thead><tbody>
   ${events.map(item=>`<tr><th scope="row">${when(item.date,item.time)}</th><td><b>${e(item.name)}</b><span>${e(item.venue)}</span></td><td>${e(item.price)}</td><td>${link(ended?item.source:item.ticket,ended?'Apraksts':'Skatīt biļetes')}</td></tr>`).join('')}
   </tbody></table>`;
 }
 return `<section class="zn-showtimes" id="biletes"><h2>${upcoming.length?'Kad un kur notiks pasākumi?':'Pasākumu kalendārs'}</h2>
 ${upcoming.length?'<p>Cenas raksta publicēšanas dienā. Pirms pirkuma pārbaudi seansa laiku, brīvās vietas un gala summu pie tirgotāja.</p>':''}
 ${upcoming.length>5?'<label hidden data-show-field>Meklēt pēc pilsētas, vietas vai nosaukuma<input type="search" placeholder="Piemēram, Rīga" data-show-search></label><span role="status" data-show-count></span>':''}
 ${table(upcoming)}${past.length?'<details><summary>Aizvadītie pasākumi ('+past.length+')</summary>'+table(past,true)+'</details>':''}</section>`;
}
function watching(g,today){
 if(!g)return '';
 const items=g.streams.map(s=>{
  const replay=s.kind==='live'&&s.date&&s.date<today;
  const action=replay?'Pārraides programma':s.kind==='audio'?'Klausīties':s.kind==='vod'?'Skatīties ierakstu':'Skatīt kanālu';
  return `<li><b>${e(s.event)}</b><span>${e(s.channel)} ${when(s.date,s.time)}</span>
   ${replay?'':e(s.access)} ${link(replay?s.source:s.url,action)}</li>`;
 }).join('');
 if(!items&&!g.note)return '';
 return `<section class="zn-viewing" id="parraide"><h2>${g.streams[0]?.kind==='audio'?'Kur klausīties?':'Kur skatīties?'}</h2>
 ${g.note?'<p>'+e(g.note)+'</p>':''}${items?'<ul>'+items+'</ul>':''}</section>`;
}
export function programme(a,now=Date.now()){
 const p=datasets.programme[a.slug];
 if(!p)return '';
 const today=dayKey(now);
 return watching(p.broadcast,today)+shows(p.events||[],today);
}
