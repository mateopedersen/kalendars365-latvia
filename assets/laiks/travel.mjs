import {H,et,finite,num,units,temp,mm,pct,wind,shortDate,shortTime,readingTime,stamp,duration,longDirection,daylight,months,addDays,trip,dateKey,conditions,dayName,sunlightYear,dateChoices} from './core.mjs';
import {url,icon,outside,field,link,options,table,search,loading,kindName,roadsMap,chevron,instrument} from './ui.mjs';
import {climateFigure} from './visual.mjs';
import {next12} from './forecast.mjs';

export function volume(n,area) {
  return area>0&&area<=1e7?`${mm(n)} × ${units(area,'m²')} ≈ ${units(n*area,'l')}`:'Norādi platību kvadrātmetros.';
}
export function climate({meta,days}) {
  const {station:s,place:p}=meta,m=+days[0].key.slice(5,7)-1,snow=s.PRAB[m];
  return `<section class="wx-block" id="klimats">
    <div class="wx-line"><h2>Mēneša klimats · ${et(p.name)}</h2><span>1991–2020</span></div>
    <p>LVĢMC stacija <strong>${et(s.name)}</strong> atrodas ${units(s.km,'km')} taisnā līnijā no prognozes punkta.</p>
    <div class="wx-summary">${field(months[m]+' · vidējā temperatūra',temp(s.TDRY[m]))}${field(months[m]+' · nokrišņi mēnesī',mm(snow))}</div>
    <p>Šīs ir daudzu gadu vidējās vērtības. <a href="#prognoze">Dienas prognozē</a> redzams, cik silts un lietains varētu būt tuvākajās dienās.</p>
    ${climateFigure(meta)}
    <div class="wx-box wx-calc"><h3>Cik litru ūdens dod nokrišņi?</h3>
      <div class="wx-calc-controls"><label>Periods <select data-volume-month>${options(months.map((month,i)=>[i,month]),m)}</select></label>
      <label>Platība (m²) <input type="number" min="0.1" max="10000000" step="0.1" value="10" inputmode="decimal" data-area></label>
      <output data-litres>${volume(snow,10)}</output></div>
      <p>Uz horizontālas virsmas 1 mm nokrišņu atbilst 1 litram ūdens uz kvadrātmetru. Sniegam izmanto kušanas ūdens daudzumu. Daļa ūdens iztvaiko vai noplūst. <a href="/sejas-kalendars/">Dārza darbu kalendārs</a></p>
    </div>
    <details><summary>Visu mēnešu temperatūra un nokrišņi</summary>
    ${table('Mēneša vidējie rādītāji · '+s.name,['Mēnesis','Minimālā','Vidējā','Maksimālā','Nokrišņi'],months.map((month,i)=>[month,temp(s.ATMN?.[i]),temp(s.TDRY[i]),temp(s.ATMX?.[i]),mm(s.PRAB[i])]))}</details>
    ${outside('https://data.gov.lv/dati/dataset/klimatiskie-dati','LVĢMC klimata dati')}
  </section>`;
}
export function destinationList(meta) {
  const targets=new Map(meta.closest.map(c=>[c.slug,c]));
  if(meta.city.slug!==meta.place.slug)targets.set(meta.city.slug,meta.city);
  return [...targets.values()];
}
export function journey(model,dest,key,hour,dur,other) {
  const origin=model.meta.place;
  if(!key||!dest||!Number.isInteger(hour)||!Number.isInteger(dur)||key<model.days[0].key||key>addDays(model.days[0].key,365))return '<p>Izvēlies vietu, derīgu datumu un laiku nākamā gada laikā.</p>';
  const j=trip(key,origin,dest,hour,dur);
  if(!j)return '<p>Pulksteņa maiņas dēļ šis vietējais laiks nepastāv. Izvēlies citu stundu.</p>';
  const info=(data,place,t)=>{
    const s=data?.hourly?.values?.find(s=>s.step===1&&s.t===t);
    if(!s)return '';
    return `<p><b>${et(place.name)}</b> · ${readingTime(t)}–${readingTime(t+H)} · ${et(conditions(s.symbol).label.toLowerCase())}, ${temp(s.temp)}, nokrišņi ${mm(s.rain)}, vējš ${wind(s.wind)}.</p>`;
  };
  const margin=j.ok?`Pēc atgriešanās līdz agrākajam saulrietam paliks ${duration(j.margin)}.`:j.start<j.rise?'Izbraukšanas brīdī vismaz vienā vietā saule vēl nebūs uzlēkusi.':'Atgriešanās laiks ir pēc agrākā saulrieta.';
  const extra=j.latest>=j.rise?`Vēlākais sākums bez laika rezerves ir plkst. ${shortTime(j.latest)}.`:'Izbrauciens ir ilgāks par kopīgo gaišo laiku.';
  return `<p><strong>${et(origin.name)} ↔ ${et(dest.name)}</strong> · ${units(j.distance,'km')} taisnā līnijā vienā virzienā</p>
    <div class="wx-window">
    <div><h3>Gaišs abās vietās</h3><strong>${shortTime(j.rise)}–${shortTime(j.set)}</strong>
      <svg viewBox="0 0 360 25" role="img" aria-label="Dzeltena josla attēlo dienas gaismu, rāmītis — izbrauciena laiku">
        <rect width="360" height="20" y="2" rx="6" fill="#293b51"/><rect x="${j.a}%" width="${j.b-j.a}%" y="2" height="20" fill="#efbe5f"/>
        <rect x="${j.startX}%" width="${Math.max(0,j.endX-j.startX)}%" y="6" height="12" fill="#8b1636" stroke="#fff" stroke-width="1.6"/></svg>
      <div class="wx-scale"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
      <p class="wx-note">Dzeltenā josla rāda dienas gaismu, rāmītis — izbraucienu līdz pusnaktij.</p>
    </div>
    <div><h3>${shortDate(key)} · ${readingTime(j.start)}–${readingTime(j.finish)}${dateKey(new Date(j.finish))!==key?' (+1 diena)':''}</h3>
      <p><strong>${margin}</strong> ${extra}</p>
      ${info(model.data,origin,j.start)}${info(other,dest,j.start+Math.floor(dur/2)*H)}
      <a href="${url(dest)}">Prognoze galamērķī · ${et(dest.name)}</a>
    </div></div>`;
}
export function tripForm(model) {
  const {meta,days}=model,dests=destinationList(meta),day=days[1].key;
  return `<section class="wx-block" id="brauciens">
    <h2>Vai izbraucienam pietiks dienas gaismas?</h2>
    <div class="wx-trip">
      <label>Galamērķis<select data-dest>${options(dests.map(v=>[v.slug,v.name]),dests[0].slug)}</select></label>
      <label>Datums<select data-trip-quick>${options(dateChoices(days),day)}<option value="other">Cits datums…</option></select></label>
      <label hidden>Datums<input data-trip-day type="date" value="${day}" min="${days[0].key}" max="${addDays(days[0].key,365)}"></label>
      <label>Izbraukšana<select data-start>${options(Array.from({length:24},(_,h)=>[h,String(h).padStart(2,'0')+':00']),10)}</select></label>
      <label>Kopējais ilgums<select data-dur>${options(Array.from({length:16},(_,h)=>[h+1,(h+1)+' st.']),2)}</select></label>
    </div>
    <div aria-live="polite" data-journey>${journey(model,dests[0],day,10,2)}</div>
    <p class="wx-note">Iekļauj gan ceļā pavadīto laiku, gan apstāšanās un atpakaļceļu. Aprēķins salīdzina gaismu abos galapunktos. Tas neaprēķina braukšanas ilgumu.</p>
  </section>`;
}
function observation(saved,part,caption,render){
  if(!saved||!Object.hasOwn(saved,part))return loading(part,caption);
  return `<div data-observe="${part}" data-ready="1">${render(saved[part])}</div>`;
}
export function sunlight({meta,days,conditions:observed}) {
  const y=sunlightYear(days[0].key),p=meta.place;
  const seasons=['03-20','06-21','09-22','12-21'].map(d=>{const k=y+'-'+d;return {key:k,...daylight(k,p)};});
  return `<section class="wx-block" id="dienasgaisma"><h2>Dienas garums · ${et(p.name)}</h2>
    <p>21. jūnijā starp saullēktu un saulrietu ir par <strong>${duration(seasons[1].minutes-seasons[3].minutes)}</strong> vairāk gaismas nekā 21. decembrī.</p>
    ${table(y+'. gada saullēkts un saulriets · Latvijas laiks',['Datums','Saullēkts','Saulriets','Dienas garums'],seasons.map(s=>[shortDate(s.key),shortTime(s.rise),shortTime(s.set),duration(s.minutes)]))}
    <p>Laiki aprēķināti atklātam horizontam pēc vietas koordinātām. Reljefs, ēkas un mākoņi ietekmē to, kad sauli varēs ieraudzīt. <a href="/saullekts-saulriets/${meta.city.slug}/">Saules kalendārs · ${et(meta.city.name)}</a></p>
    <div class="wx-box wx-water"><h3>Ūdens līmenis un temperatūra tuvumā</h3>
      ${observation(observed,'udens','Tuvākā hidroloģiskā stacija – '+et(meta.water.name)+' ('+units(meta.water.km,'km')+').',water)}
      <p>Ūdens līmeni mēra centimetros pret stacijas atskaites punktu. Pēc tā nevar noteikt dziļumu pie krasta.</p>
      ${outside('https://data.gov.lv/dati/dataset/hidrometeorologiskie-noverojumi','Latvijas hidroloģiskie novērojumi')}
    </div>
    </section>`;
}
export function water(list) {
  if(!list?.length)return '<p>Tuvumā šobrīd nav pieejami svaigi ūdens mērījumi.</p>';
  return `<div class="wx-grid">${list.map(s=>`<article class="wx-box"><h4>${et(s.name)} · ${units(s.km,'km')}</h4>${Object.entries(s.values).map(([k,v])=>{
    const key={LIMEN:'Ūdens līmenis',WTEMD:'Ūdens temperatūra pie gultnes',SEHL:'Jūras līmenis',SEDUT:'Temperatūra pie jūras gultnes'}[k];
    return field(key+' · '+stamp(v.t),['SEHL','LIMEN'].includes(k)?units(v.v,'cm'):temp(v.v));
  }).join('')}</article>`).join('')}</div>`;
}


const pollutants={pm25:'Smalkās daļiņas (PM₂,₅)',pm10:'Daļiņas (PM₁₀)',no2:'Slāpekļa dioksīds (NO₂)',o3:'Ozons (O₃)',so2:'Sēra dioksīds (SO₂)'};
const plants={alder:'Alksnis',birch:'Bērzs',grass:'Graudzāles',mugwort:'Vībotne',ragweed:'Ambrozija',olive:'Olīvkoks'};
const levels=['Laba','Diezgan laba','Vidēja','Slikta','Ļoti slikta','Īpaši slikta'];
export function airCards(data) {
  const air=data?.air?.[0],pollen=data?.pollen?.[0];
  const row=(isAir,d,labels)=>{
    const title=isAir?'Gaisa kvalitāte':'Ziedputekšņi',unit=isAir?'µg/m³':'graudi/m³';
    const all=Object.entries(labels);
    const records=all.map(([k,name])=>({name,v:d?.values[k]})).filter(r=>finite(r.v)).sort((a,b)=>b.v-a.v);
    const inconsistent=isAir&&d?.values.pm25>d?.values.pm10+.1;
    const top=records[0],level=inconsistent?'Rādītāji jāpārbauda':Number.isInteger(d?.level)?levels[d.level]:'';
    const number=v=>finite(v)&&v>0&&v<.1?'&lt;0,1 '+unit:units(v,unit);
    return `<article class="wx-box wx-${isAir?'air':'pollen'}">
    <div class="wx-line"><h3>${title}</h3>${instrument(isAir?'airquality':'pollen')}</div>
      ${d&&top?`<p class="wx-topreading">${isAir?level||'Pieejami daļēji dati':top.v<.1&&records.length===all.length?'Visiem augiem zem 0,1 grauda/m³':top.name+' · '+number(top.v)}</p>
      <p class="wx-note">CAMS · ${stamp(d.time)} · Modeļa aplēse</p>
      ${inconsistent?'<p class="wx-note">Modeļa aplēse smalkajām daļiņām ir lielāka par kopējo PM₁₀. Tāpēc kopējo vērtējumu nerādām.</p>':''}<details open><summary>${isAir?'Piesārņotāju koncentrācija':'Ziedputekšņi pa augu grupām'}</summary>
        <div class="wx-distribution">${all.map(([k,name])=>field(name,number(d.values[k]))).join('')}</div>
      </details>`:'<p>Pašlaik nav pieejami šīs stundas dati.</p>'}</article>`;
  };
  return `<div class="wx-split">${row(true,air,pollutants)}${row(false,pollen,plants)}</div>`;
}
export function airSection(observed) {
  return `<section class="wx-block" id="gaiss"><h2>Gaisa kvalitāte un ziedputekšņi</h2>
    ${observation(observed,'gaiss','Aprēķinam izmanto vietai atbilstošo Eiropas gaisa kvalitātes modeļa punktu.',airCards)}
    <p class="wx-note">Aptuveno gaisa kvalitāti nosaka sliktākais no pieciem pieejamajiem rādītājiem pēc Eiropas gaisa kvalitātes indeksa robežām. Vienā modeļa rūtiņā (0,1°) vairākām vietām prognoze var sakrist. Tie nav vietējie stacijas mērījumi.</p>
    <div class="wx-inline">${outside('https://atmosphere.copernicus.eu/','Copernicus CAMS')}${outside('https://airindex.eea.europa.eu/','Eiropas gaisa kvalitātes indekss')}</div></section>`;
}
export function roadCards(list) {
  if(!list?.length)return '<p>Šobrīd 100 km rādiusā nav pieejami aktuāli staciju dati. Skati ceļu stāvokļa karti.</p>';
  return `<div class="wx-road-list">${list.map(s=>`<article class="wx-road">
    <div><strong class="wx-roadnum">${et(s.road)}</strong><div><h3>${et(s.name)}</h3><small>${num(s.atKm)}. km · ${units(s.km,'km')} no vietas</small></div></div>
    ${s.status?`<span class="wx-tag">${et(s.status)}</span>`:'<span>Nav ziņu par segumu</span>'}
    <div class="wx-values">${field('Segums',temp(s.surface))}${field('Gaiss',temp(s.temp))}${field('Redzamība',units(s.visibility,'m'))}</div>${field('Mērījums',stamp(s.t))}</article>`).join('')}</div>`;
}
export function roads(model) {
  const rows=next12(model.data,model.now);
  return `<section class="wx-block" id="celi"><div class="wx-banner wx-road-banner">
    <div><span>Latvijas Valsts ceļi</span><h2>Apstākļi uz ceļiem · ${et(model.meta.place.name)}</h2></div>
    ${outside(roadsMap,'Ceļu stāvokļa karte','wx-action')}</div>
    ${observation(model.conditions,'celi','Tuvāko meteostaciju mērījumi un ceļu posmu stāvoklis.',roadCards)}
    <p class="wx-note">Seguma stāvokli norāda attiecīgajam ceļa posmam. Temperatūra un redzamība mērīta atsevišķā punktā. Attālums līdz stacijai norādīts taisnā līnijā.</p>
    <h3>Laika prognoze braucienam</h3>
    <p>Prognoze attiecas uz izvēlēto vietu. Ceļa seguma stāvokli braukšanas laikā pārbaudi LVC kartē.</p>
    ${rows.length?table('Tuvākās stundas',['Laiks','Gaiss','Nokrišņi','Vēja brāzmas','Mitrums'],rows.map(v=>[readingTime(v.t),temp(v.temp),mm(v.rain),wind(v.gust),pct(v.humidity)])):'<p>Stundu dati vēl nav pieejami.</p>'}
    </section>`;
}
export function nearby(meta) {
  const {place:p,closest:points,parents}=meta,max=Math.ceil(points.at(-1).km)||1,outer=parents.at(-1);
  return `<section id="tuvuma" class="wx-block"><div class="wx-line"><h2>Laikapstākļi tuvākajās vietās</h2>
    ${outer?link(url(outer),outer.name,'wx-next'):link('/laikapstakli/','Visas vietas','wx-next')}</div>
    <div class="wx-neighbors">
    <figure><svg viewBox="-106 -106 212 212" role="img" aria-label="Tuvāko vietu virziens un attālums">
      <g fill="none" stroke="#bb9ca4"><circle r="83"/><circle r="41.5" stroke-dasharray="3 4"/><path d="M0 -83V83 M-83 0H83"/></g>
      <g fill="#70283d" text-anchor="middle" font-size="11" font-weight="700"><text y="-90">Z</text><text y="98">D</text><text x="-95" y="4">R</text><text x="95" y="4">A</text></g>
      ${points.map((v,i)=>{const angle=v.bearing*Math.PI/180,r=83*v.km/max;
        return `<circle cx="${(r*Math.sin(angle)).toFixed(1)}" cy="${(-r*Math.cos(angle)).toFixed(1)}" r="4.5" stroke="white" stroke-width="1.5" fill="#941a38"><title>${et(v.name)} · ${units(v.km,'km')}</title></circle>`;}).join('')}
      <circle r="6" fill="#d8a034" stroke="#55331c" stroke-width="1.6"/></svg>
      <figcaption><b>${et(p.name)}</b><br>Ārējais aplis · ${units(max,'km')}</figcaption>
    </figure>
    <div>${points.map(v=>`<a href="${url(v)}"><strong>${et(v.name)}</strong><span>${units(v.km,'km')} ${longDirection(v.bearing)}</span></a>`).join('')}</div></div>
    <p>Attālums un virziens aprēķināts taisnā līnijā starp vietu atskaites punktiem.</p>
    ${search('tuvuma')}</section>`;
}
export function visit(meta) {
  const {photo,city,place:p}=meta;
  return `<section id="plans" class="wx-block"><div class="wx-banner wx-trip-banner"><h2>Vietas un izbrauciena plāns</h2></div>
    <div class="wx-split">
    <div class="wx-suggest">
      <h3>Kad dosies ceļā?</h3>
      ${[['sun','#stundas','Šodien','Prognoze pa stundām'],['rain','#15-dienam','Laika prognoze 15 dienām','Temperatūra, vējš un nokrišņi',15],['part','#90-dienam','Laikapstākļi 90 dienām','Prognoze, klimats un saules laiki',90]].map(([id,href,label,sub,n])=>`<a href="${href}"${n?' data-period="'+n+'"':''}>${icon(id)}<span><strong>${label}</strong><small>${sub}</small></span>${chevron}</a>`).join('')}
      <div class="wx-inline"><a href="/saullekts-saulriets/${city.slug}/">Saullēkts un saulriets · ${et(city.name)}</a><a href="/zinas/">Jaunākās ziņas</a></div>
    </div>
    <article class="wx-visit">
      <figure><img src="${et(photo.img)}" srcset="${et(photo.small)} 480w, ${et(photo.img)} 960w" sizes="(max-width: 740px) 95vw, 47vw" width="960" height="520" loading="lazy" decoding="async" alt="${et(photo.alt)}">
      <figcaption>${et(city.name)}${city.slug!==p.slug?' · '+units(city.km,'km')+' no vietas '+et(p.name):''}</figcaption></figure>
      <div><h3>${et(photo.sight)}</h3><p>${et(photo.plan)}</p><div class="wx-inline">${outside(photo.src,'Par apskates vietu')}${city.slug!==p.slug?link(url(city),'Prognoze · '+city.name,'wx-next'):''}</div></div>
    </article>
    </div></section>`;
}

