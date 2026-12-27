// Each square is one Riga civil date. The provider's daily values can go
// beyond the compact 15-day view. Never invent weather beyond those data.
import {addDays,dateKey,daylight,shortDate,dayName,shortTime,duration,finite,temp,mm,pct,et} from './core.mjs';
import {icon} from './ui.mjs';

const fullDate=key=>key<'2027-01-01'?shortDate(key):key.slice(0,4)+'. gada '+shortDate(key);
const valid=value=>finite(value?.min)&&finite(value?.max)&&value.min<=value.max;
const monthLength=key=>new Date(Date.UTC(+key.slice(0,4),+key.slice(5,7),0)).getUTCDate();
export function outlook({data,days,meta},count){
  const daily=new Map();
  for(const d of data?.daily?.values||[]){
    if(finite(d.t)&&valid(d))daily.set(dateKey(new Date(d.t)),d);
  }
  const groups=[];
  const today=days[0].key,station=meta.station;
  for(let i=15;i<count;i++){
    const key=addDays(today,i),m=Number(key.slice(5,7))-1;
    const period=Math.min(2,Math.floor((Number(key.slice(8))-1)/10));
    const at=m*3+period;
    const ten=station.decades;
    const reading=daily.get(key);
    const source=reading?'model':'climate';
    const id=reading?'model':key.slice(0,7)+'-'+(ten?period:0);
    let group=groups.at(-1);
    if(group?.id!==id){
      const values=ten||station,index=ten?at:m;
      const from=ten?period*10+1:1;
      const until=ten&&period<2?(period+1)*10:monthLength(key);
      group={id,source,dates:[],min:values.ATMN?.[index],max:values.ATMX?.[index],
        avg:values.TDRY[index],rain:values.PRAB[index],from:key.slice(0,8)+String(from).padStart(2,'0'),until:key.slice(0,8)+until};
      groups.push(group);
    }
    group.dates.push({key,number:i+1,reading,sun:daylight(key,meta.place)});
  }
  return groups;
}
function dayCell({key,number,reading:d,sun},group){
  const estimated=!!d;
  const low=estimated?d.min:group.min,high=estimated?d.max:group.max;
  const timing=estimated?`<div class="wx-prob"><span>Nokrišņi</span><b>${mm(d.rain)}</b>${finite(d.chance)?`<span>Varbūtība</span><b>${pct(d.chance)}</b>`:''}</div>`:'';
  return `<article class="wx-card wx-calendar-day" data-day-key="${key}" data-kind="${group.source}" id="wx-day-${number}" tabindex="-1">
    <header><h4>${et(dayName(key))}</h4><span>${number}. diena</span></header>
    <time datetime="${key}">${et(shortDate(key))}</time>
    <small>${estimated?'Modeļa aplēse':'Klimata norma'}</small>
    <div class="wx-thermal"><strong class="wx-hi" aria-label="Augstākā ${temp(high)}">${temp(high)}</strong>
    <strong class="wx-lo" aria-label="Zemākā ${temp(low)}">${temp(low)}</strong></div>
    ${timing}
    <div class="wx-daylight-line">${icon('sun')}<span><span class="wx-light-hours">${shortTime(sun.rise)} – ${shortTime(sun.set)}</span><small>${duration(sun.minutes)}</small></span></div>
  </article>`;
}
export function horizon(model,count){
  if(count<=15)return {header:'',cells:''};
  const groups=outlook(model,count),end=groups.at(-1).dates.at(-1).key;
  const city=model.meta.place.name;
  const missing=model.days.filter(d=>!d.available).length;
  const available=model.days.length-missing+groups.reduce((n,g)=>n+(g.source==='model'?g.dates.length:0),0);
  const targets=[16,30,45,60,75,90].filter(v=>v<=count);
  const firstClimate=groups.find(g=>g.source==='climate')?.dates[0].number;
  if(firstClimate&&!targets.includes(firstClimate)&&targets.every(v=>Math.abs(v-firstClimate)>3))targets.push(firstClimate);
  const header=`<div class="wx-horizon">
    <div><h3>${count} dienu kalendārs · ${et(city)}</h3>
    <p>${fullDate(model.days[0].key)} – ${fullDate(end)}</p></div>
    <div class="wx-key"><span>Prognoze un modeļa aplēses (${available})</span>${firstClimate?`<span>Klimata normas (${groups.filter(g=>g.source==='climate').reduce((s,g)=>s+g.dates.length,0)})</span>`:''}${missing?`<span class="wx-key-missing">Bez prognozes (${missing})</span>`:''}</div>
    <div class="wx-day-jump" role="group" aria-label="Pāriet uz dienu">${targets.sort((a,b)=>a-b).map(i=>`<button type="button" data-wx-jump="${i}">${i}. diena</button>`).join('')}<a href="#stundas">Pa stundām ↓</a></div>
  </div>`;
  const cells=groups.map((g,i)=>{
    const a=g.dates[0],b=g.dates.at(-1),climate=g.source==='climate';
    const range=a.key===b.key?fullDate(a.key):fullDate(a.key)+' – '+fullDate(b.key);
    const caption=climate?
      `<p>Stacija “${et(model.meta.station.name)}” · ${shortDate(g.from)} – ${shortDate(g.until)} · 1991–2020</p>
       <p>Vidējā temperatūra <strong>${temp(g.avg)}</strong>. Nokrišņi visā šajā periodā <strong>${mm(g.rain)}</strong>.</p>`:
      '<p>Temperatūras un nokrišņu aplēses aptver 24 stundas no pusnakts pēc UTC. Jo tālāka diena, jo lielāka nenoteiktība.</p>';
    const warning=climate&&i===groups.findIndex(b=>b.source==='climate')?
      '<p class="wx-plan-notice">Klimata normas rāda ilggadējo vidējo maksimālo un minimālo temperatūru attiecīgajā periodā. Tās nerāda konkrētās dienas laikapstākļus. Saullēkts un saulriets aprēķināti katram datumam.</p>':'';
    return `<div class="wx-run wx-run-${g.source}">
       <div><h3>${climate?'Klimata normas':'Ilgtermiņa aplēse'} · ${range}</h3>${warning}${caption}</div>
       <a href="#prognoze" data-plan-top>Uz sākumu ↑</a></div>
       ${g.dates.map(d=>dayCell(d,g)).join('')}`;
  }).join('');
  return {header,cells};
}
