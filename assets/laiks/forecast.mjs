import {H,et,finite,num,units,temp,mm,pct,wind,shortDate,shortTime,stamp,duration,direction,conditions,rainAnswer,daylight,driest,weekend,climateBlocks,periods,dateKey,dayName,rigaInstant,addDays} from './core.mjs';
import {outside,chevron,icon,instrument,field,link,options,table,scene,weatherScene,motion,identify,radarButton,warnings} from './ui.mjs';

const near=(data,now)=>data?.hourly?.values?.filter(v=>v.t>=Math.floor(now/H)*H&&v.step===1)??[];
export const next12=(data,now)=>near(data,now).slice(0,12);
export const total=slots=>slots.length===12&&slots.every((v,i)=>v.t===slots[0].t+i*H&&finite(v.rain))?slots.reduce((s,v)=>s+v.rain,0):undefined;
export function current(model) {
  const {meta,days,data,now}=model,{place,loc}=meta,today=days[0],s=near(data,now)[0],sun=daylight(today.key,place);
  const active=s?.t===Math.floor(now/H)*H?s:null;
  const how=conditions(active?.symbol);
  const heading=loc?'Laikapstākļi '+loc:'Laikapstākļi · '+place.name;
  const clock=active?`Prognoze plkst. ${shortTime(active.t)}`:'Dienas gaisma';
  const main=active?`<div class="wx-temp">${icon(how.kind)}<strong>${temp(active.temp)}</strong></div><div class="wx-sky-label">${et(how.label)}${finite(active.feels)?` <span>· Sajūtu temperatūra ${temp(active.feels)}</span>`:''}</div>`:
    `<div class="wx-temp wx-sun-times">${icon('sun')}<strong>${shortTime(sun.rise)}–${shortTime(sun.set)}</strong></div><div class="wx-sky-label">Saullēkts un saulriets pēc Latvijas laika</div>`;
  const line=active?[['Vējš',wind(active.wind)],['Brāzmas',wind(active.gust)],['Mitrums',pct(active.humidity)],['Nokrišņi stundā',mm(active.rain)]]:
    [['Gaismas ilgums',duration(sun.minutes)],['Datums',shortDate(today.key)]];
  return `<section class="wx-current">
    ${active?weatherScene(active):'<div class="wx-scene wx-bg-night" aria-hidden="true"></div>'}
    <div class="wx-present">
      <div class="wx-kicker">${identify(meta)} · ${et(shortDate(today.key))}</div>
      <h1>${et(heading)}</h1><p>${clock}</p>${main}
    </div>
    <div class="wx-now-data">
      <div>${line.map(([k,v])=>field(k,v)).join('')}</div>
      <p>${active?`MET Norway · Atjaunināts ${stamp(data.hourly.updated)}${data.hourly.delayed?' · Dati kavējas':''}`:'Pašreizējā stundas prognoze nav pieejama.'}</p>
      <div class="wx-inline">${outside(warnings,'Latvijas brīdinājumi') }${active?motion:''}</div>
    </div>
  </section>`;
}

function qaAnswer(meta,days) {
  const [today,tomorrow]=days;
  const suffix=meta.loc?' '+meta.loc:'';
  const temps=tomorrow.available?` Rīt temperatūra būs robežās no ${temp(tomorrow.low)} līdz ${temp(tomorrow.high)}.${finite(tomorrow.amounts)?` Prognozētais nokrišņu daudzums ir ${mm(tomorrow.amounts)}.`:''}`:'';
  const available=days.filter(d=>d.available);
  const range=available.length>1?`<p>Laikā no ${shortDate(available[0].key)} līdz ${shortDate(available.at(-1).key)} prognozētā zemākā temperatūra ir ${temp(Math.min(...available.map(d=>d.low)))}, augstākā — ${temp(Math.max(...available.map(d=>d.high)))}. <a href="#15-dienam" data-period="15">Skatīt 15 dienu prognozi</a></p>`:'';
  return `<div class="wx-answers">
    <div><h2>Vai šodien${et(suffix)} līs?</h2><p>${et(rainAnswer(today))}</p></div>
    <div><h2>Kāds laiks gaidāms rīt?</h2><p>${temps||'Vēl gaidām rītdienas prognozi.'} Saule lēks plkst. ${shortTime(daylight(tomorrow.key,meta.place).rise)}.</p></div>
    ${range}</div>`;
}
function card(d,wide=false) {
  const info=d.summary,sky=d.list.find(s=>conditions(s.symbol).kind===info.kind)||d.list[0];
  const hr=d.list.length>0;
  const last=finite(d.gust)?['Brāzmas',wind(d.gust)]:finite(d.chance)?['Varbūtība',pct(d.chance)]:['Vējš',wind(d.speed)];
  return `<article class="wx-card${wide?' wx-card-wide':''}">
    <div class="wx-card-sky">${d.available?scene(info,sky?.wind,sky?.rain,sky?.bearing):'<div class="wx-scene wx-bg-night"></div>'}
      <h3>${et(wide?dayName(d.key):d.day)}</h3><time datetime="${d.key}">${shortDate(d.key)}</time>
      <div>${icon(info.kind)}${et(d.available?info.label:'Nav prognozes')}</div>
    </div>
    <div class="wx-card-data">
    ${d.available?`<div class="wx-pair">${field('Augstākā',temp(d.high),'wx-hi')}${field('Zemākā',temp(d.low),'wx-lo')}</div>
    <div class="wx-pair">${field('Nokrišņi',mm(d.amounts))}${field(...last)}</div>
    ${hr?`<a class="wx-action" data-date="${d.key}" href="#stundas">${d.hourly.length?'Pa stundām':'Pa 6 stundām'} ${chevron}</a>`:
    `<details><summary>Diennakts dati</summary><p>Prognoze no plkst. ${shortTime(d.daily.t)} līdz nākamās dienas plkst. ${shortTime(d.daily.t+24*H)}.${finite(d.daily.frost)?` Sala varbūtība ${pct(d.daily.frost)}.`:''}</p></details>`}`:'<p>Dienas dati vēl nav pieejami.</p>'}
    </div>
  </article>`;
}

export function dayCards(model,n=5) {
  const {days,meta}=model,available=days.slice(0,n).filter(d=>d.available);
  let extra='';
  if(n>15) {
    const groups=climateBlocks(days[0].key,n,meta.station);
    extra=`<div class="wx-long"><h3>${n} dienu pārskats · no 16. dienas</h3>
    <p>Par laiku no ${shortDate(groups[0].from)} līdz ${shortDate(groups.at(-1).to)} norādītas stacijas “${et(meta.station.name)}” attiecīgo mēnešu klimata normas (1991–2020). Tās raksturo gadalaiku. Konkrētai dienai lietu vai sniegu pēc tām paredzēt nevar.</p>
    <div class="wx-grid">${groups.map(b=>`<div class="wx-box"><h4>${shortDate(b.from)} – ${shortDate(b.to)}</h4><div class="wx-pair">${field('Mēneša vidējā',temp(b.mean))}${field('Visa mēneša nokrišņi',mm(b.rain))}</div>
    <p>${shortDate(b.to)} · Gaišs no ${shortTime(daylight(b.to,meta.place).rise)} līdz ${shortTime(daylight(b.to,meta.place).set)}</p></div>`).join('')}</div>
    <details><summary>Saullēkts un saulriets katrai dienai</summary>${table('Dienas gaisma · '+meta.place.name,['Datums','Saullēkts','Saulriets','Ilgums'],Array.from({length:n-15},(_,i)=>{
      const key=addDays(days[0].key,i+15),sun=daylight(key,meta.place);
      return [shortDate(key),shortTime(sun.rise),shortTime(sun.set),duration(sun.minutes)];
    }))}</details></div>`;
  }
  const first=days[0];
  let note=first.partial&&first.available?`Šodienas aprēķins ietver tikai atlikušo dienas daļu, sākot no plkst. ${shortTime(first.from)}. `:'';
  if(days.slice(0,n).some(d=>d.daily))note+=`Diennakts prognoze aptver 24 stundas no plkst. 00.00 pēc UTC. Jo tālāks datums, jo lielāka nenoteiktība. Atjaunināts ${stamp(model.data.daily.updated)}. `;
  return `<div class="wx-cards" data-count="${n}">${available.length?days.slice(0,n).map(d=>card(d,n===1)).join(''):''}</div>
  ${available.length?`<p class="wx-note">${note}MET Norway · <a href="#avoti">Dati un aprēķini</a></p>`:`<p class="wx-box">Laika prognozes dati kavējas. <button type="button" class="wx-action" data-wx-refresh>Mēģināt vēlreiz</button></p>`}
  ${extra}`;
}
export function forecastSection(model,n=5) {
  const amount=total(next12(model.data,model.now));
  return `<section class="wx-block" id="prognoze"><div class="wx-line"><h2>Laika prognoze${et(model.meta.loc?' '+model.meta.loc:' · '+model.meta.place.name)}</h2>${radarButton}</div>
    <div class="wx-periods" role="group" aria-label="Prognozes ilgums">${periods.map(v=>`<button type="button" data-period="${v}" aria-label="${v===1?'1 diena':v+' dienas'}${v>15?' ar klimata pārskatu':''}" aria-pressed="${v===n}">${v} d.</button>`).join('')}</div>
    <nav class="wx-jumps" aria-label="Pāriet pie prognozes sadaļas">
    ${link('#nokrisni','Nokrišņi 12 st.'+(finite(amount)?' · '+mm(amount):''))}${link('#salidzinat','Salīdzināt vietas')}${link('#nedelas-nogale','Nedēļas nogale') }${link('#stundas','Pa stundām') }${link('#brauciens','Izbrauciens gaismā') }${link('#gaiss','Gaiss un putekšņi') }${link('#celi','Ceļu stāvoklis') }
    </nav>
    <div data-days>${dayCards(model,n)}</div>
    ${hourSection(model)}${qaAnswer(model.meta,model.days)}
  </section>`;
}
export function hourlyDetail(v) {
  const info=conditions(v.symbol);
  return `<div class="wx-condition">${icon(info.kind)}<strong>${shortTime(v.t)} · ${et(info.label)}</strong></div>${field('Temperatūra',temp(v.temp))}${field('Sajūtu',temp(v.feels))}${field('Nokrišņi '+v.step+' st.',mm(v.rain))}${field('Vējš',wind(v.wind))}${field('Mitrums',pct(v.humidity))}`;
}
export function hoursList(day,index=0) {
  if(!day?.list.length)return '<p>Stundu dati pagaidām nav pieejami.</p>';
  return `<div class="wx-hour-detail" aria-live="polite">${hourlyDetail(day.list[index])}</div>
  <div class="wx-slider">
    <button type="button" data-slide="-1" aria-label="Iepriekšējais laiks"${index?'':' disabled'}>${chevron}</button>
    <div class="wx-track">${day.list.map((v,i)=>`<button type="button" class="wx-slot" data-hour="${i}" aria-pressed="${i===index}" aria-label="${shortTime(v.t)}, ${et(conditions(v.symbol).label)}, ${temp(v.temp)}"><span>${shortTime(v.t)}</span>${icon(conditions(v.symbol).kind)}<strong>${num(v.temp)}°</strong></button>`).join('')}</div>
    <button type="button" data-slide="1" aria-label="Nākamais laiks"${day.list.length<2?' disabled':''}>${chevron}</button>
  </div>${day.list.some(v=>v.step===6)?'<p class="wx-note">Tālākās prognozes dotas ar sešu stundu soli. Temperatūra attiecas uz norādīto laiku, nokrišņi — uz visu norādīto intervālu.</p>':''}`;
}
function hourSection({days}) {
  const list=days.filter(d=>d.list.length);
  return `<div class="wx-hour" id="stundas"><div class="wx-line"><h3>Prognoze pa stundām</h3>${list.length?`<label>Diena <select data-wx-day>${options(list.map(d=>[d.key,shortDate(d.key)+' · '+dayName(d.key)]),list[0].key)}</select></label>`:''}</div>
  <div data-hourly>${hoursList(list[0])}</div></div>`;
}
export function weekendCards({days},offset) {
  const dates=weekend(days[0].key,offset);
  return dates.map(key=>{
    const d=days.find(v=>v.key===key);
    return d?card(d,true):`<div class="wx-box"><h3>${dayName(key)}, ${shortDate(key)}</h3><p>${key<days[0].key?'Šī diena ir pagājusi.':'Šai dienai vēl nav prognozes.'}</p></div>`;
  }).join('');
}
export function weekendSection(model) {
  return `<section id="nedelas-nogale" class="wx-block"><div class="wx-line"><h2>Laiks nedēļas nogalē</h2><div class="wx-inline"><button type="button" class="wx-action" aria-pressed="true" data-week="0">Šajā</button><button type="button" class="wx-action" aria-pressed="false" data-week="1">Nākamajā</button></div></div><div class="wx-week" data-weekends>${weekendCards(model,0)}</div></section>`;
}


export function rainDetail(v) {
  return `<strong>${shortTime(v.t)}–${shortTime(v.t+H)}</strong> · Nokrišņi ${mm(v.rain)}${finite(v.chance)?' · Nokrišņu varbūtība '+pct(v.chance):''}${finite(v.thunder)?' · Negaisa varbūtība '+pct(v.thunder):''}`;
}
export function rainfall(model) {
  const {meta,data,now}=model,slots=next12(data,now),amount=total(slots),best=driest(data?.hourly?.values||[],meta.place,now);
  const maxRain=Math.max(.2,...slots.map(v=>v.rain||0));
  const percent=t=>Math.round((t-best.sun.rise)/(best.sun.set-best.sun.rise)*1000)/10;
  const body=slots.length?`<div class="wx-rain-chart">${slots.map((v,i)=>{
    const kind=/snow/.test(v.symbol)?'precipitation-flake':'precipitation-drop';
    const h=finite(v.rain)&&v.rain>0?Math.max(6,Math.round(v.rain/maxRain*40)):0;
    return `<button type="button" class="wx-slot" data-rain-step="${i}" aria-pressed="${i===0}"><strong>${shortTime(v.t)}</strong>
    <svg viewBox="0 0 52 50" aria-hidden="true"><rect x="4" y="${46-h}" width="44" height="${h||2}" rx="3" fill="${h?'#4684a2':'#a0b3ba'}"/>${h?`<use href="#k365-wx-${kind}" width="25" height="25" x="14" y="1"/>`:''}</svg><span>${mm(v.rain)}</span></button>`;
  }).join('')}</div><p aria-live="polite" data-rain-detail>${rainDetail(slots[0])}</p>`:
  '<p>Stundas prognoze vēl nav pieejama. Apskati nokrišņu radaru.</p>';
  return `<section id="nokrisni" class="wx-block">
    <div class="wx-line"><h2>Nokrišņi nākamajās 12 stundās</h2>${radarButton}</div>
    ${finite(amount)?`<p class="wx-large">Kopā prognozēti ${mm(amount)} nokrišņu.</p>`:''}
    ${body}
    ${best?`<div class="wx-window"><div><h3>Kad dienas gaismā būs vismazāk nokrišņu?</h3>
    <strong>${shortDate(best.key)} · ${shortTime(best.t)}–${shortTime(best.end)}</strong><p>Šajās divās stundās gaidāmi ${mm(best.rain)} nokrišņu. Salīdzināti gaišie divu stundu posmi tuvāko 36 stundu laikā.</p>
    <a href="#brauciens" data-dry="${best.t}">Plānot izbraucienu šajā laikā</a></div>
    <div><b>Dienas gaisma</b><svg viewBox="0 0 300 34" role="img" aria-label="Izvēlētais laiks starp saullēktu un saulrietu"><path d="M2,28 Q150,-20 298,28" fill="none" stroke="#b37825" stroke-width="1"/><rect x="0" y="23" width="300" height="7" fill="#dfcca7" rx="4"/><rect x="${percent(best.t)}%" width="${percent(best.end)-percent(best.t)}%" y="19" height="14" fill="#861f37" rx="6"/></svg>
    <div class="wx-line"><span>Saullēkts ${shortTime(best.sun.rise)}</span><span>Saulriets ${shortTime(best.sun.set)}</span></div></div></div>`:''}
  </section>`;
}
const metric=(id,label,values)=>`<article class="wx-metric wx-${id}"><div class="wx-line"><h3>${label}</h3>${instrument(id)}</div>
  <div class="wx-values">${values.map(entry=>field(...entry)).join('')}</div></article>`;
export function indicators({data,meta,days,now}) {
  const s=near(data,now)[0],sun=daylight(days[0].key,meta.place);
  if(!s||s.t!==Math.floor(now/H)*H)return '';
  return `<section id="raditaji" class="wx-block"><div class="wx-line"><h2>Laikapstākļu rādītāji</h2><span>Prognoze · ${stamp(s.t)}</span></div><div class="wx-grid">
  ${metric('wind','Vējš',[['Ātrums',wind(s.wind)],['Brāzmas',wind(s.gust)],['Pūš no',direction(s.bearing)]])}
  ${metric('pressure','Gaisa spiediens',[['Jūras līmenī',units(s.pressure,'hPa')]])}
  ${metric('moisture','Gaisa mitrums',[['Relatīvais mitrums',pct(s.humidity)],['Rasas punkts',temp(s.dew)]])}
  ${metric('sky','Debesis',[['Mākoņainība',pct(s.cloud)],['Miglas īpatsvars',pct(s.fog)]])}
  ${metric('daylight','Dienas gaisma',[['Saullēkts',shortTime(sun.rise)],['Saulriets',shortTime(sun.set)],['Ilgums',duration(sun.minutes)]])}
  ${metric('rain','Nokrišņi',[['Stundā',mm(s.rain)],['Varbūtība',pct(s.chance)],['Negaiss',pct(s.thunder)]])}
  </div></section>`;
}

