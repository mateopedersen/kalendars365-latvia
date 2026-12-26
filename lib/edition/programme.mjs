import datasets from './datasets.cjs';
import {dayKey,dayTitle} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

function when(day,time){
 if(!day)return '';
 const label=dayTitle(Date.parse(day+'T12:00:00Z'));
 return `<time datetime="${e(day)}">${label}${time?' <span class="zn-event-time">plkst. '+e(time)+'</span>':''}</time>`;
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
 const heading=upcoming.length===1?'Kad un kur notiks pasākums?':upcoming.length?'Kad un kur notiks pasākumi?':'Pasākumu kalendārs';
 return `<section class="zn-showtimes" id="biletes"><h2>${heading}</h2>
 ${upcoming.length?'<p>Norādītas cenas raksta publicēšanas dienā. Pirms pirkuma pārbaudi pasākuma laiku, brīvās vietas un gala cenu pie biļešu tirgotāja.</p>':''}
 ${upcoming.length>5?'<label hidden data-show-field>Meklēt pēc pilsētas, vietas vai nosaukuma<input type="search" placeholder="Piemēram, Rīga" data-show-search></label><span role="status" data-show-count></span>':''}
 ${table(upcoming)}${past.length?'<details><summary>Aizvadītie pasākumi ('+past.length+')</summary>'+table(past,true)+'</details>':''}</section>`;
}
function watching(g,today){
 if(!g)return '';
 const radio=s=>s.kind==='audio'||(s.kind==='live'&&/\bradio\b/i.test(s.channel));
 const audioOnly=g.streams.length>0&&g.streams.every(radio);
 const items=g.streams.map(s=>{
  const replay=s.kind==='live'&&s.date&&s.date<today;
  const action=replay?'Pārraides programma':s.kind==='audio'?'Klausīties ierakstu':radio(s)?'Klausīties tiešraidi':s.kind==='vod'?'Skatīties ierakstu':'Skatīt kanālu';
  return `<li><b>${e(s.event)}</b><span>${e(s.channel)}${s.date?' · '+when(s.date,s.time):''}</span>
   ${replay?'':e(s.access)} ${link(replay?s.source:s.url,action)}</li>`;
 }).join('');
 if(!items&&!g.note)return '';
 return `<section class="zn-viewing" id="parraide"><h2>${audioOnly?'Kur klausīties?':'Kur skatīties?'}</h2>
 ${g.note?'<p>'+e(g.note)+'</p>':''}${items?'<ul>'+items+'</ul>':''}</section>`;
}
export function programme(a,now=Date.now()){
 const p=datasets.programme[a.slug];
 if(!p)return '';
 const today=dayKey(now);
 return watching(p.broadcast,today)+shows(p.events||[],today);
}
