import {weatherSprite} from './sprite.mjs';
import {comparison} from './compare.mjs';
import {et,forecastDays,shortDate,shortTime,temp,mm,units,finite,daylight,longDirection,stamp} from './core.mjs';
import {url,kindName,outside,serialise,search,icon,link} from './ui.mjs';
import {current,forecastSection,rainfall,weekendSection,indicators} from './forecast.mjs';
import {climate,tripForm,sunlight,airSection,roads,nearby,visit} from './travel.mjs';

export const modelFor=(meta,data,now=Date.now())=>({meta,data,now,days:forecastDays(data,now)});
const context=meta=>meta.parents.slice(meta.parents.length===2&&meta.place.slug.endsWith('-'+meta.parents[0].slug)?-2:-1).reverse().map(p=>p.name);
export const docTitle=meta=>meta.loc?'Laikapstākļi '+meta.loc+' šodien un rīt · 15 dienu prognoze':meta.place.name+(meta.parents.length?' ('+context(meta).join(', ')+')':'')+' – laika prognoze 15 dienām';
export function description({meta,days}) {
  const {place:p,parents}=meta,d=days[0],sun=daylight(d.key,p);
  const today=d.available?`${shortDate(d.key)} · ${d.partial?'no plkst. '+shortTime(d.from)+' ':''}temperatūra no ${temp(d.low)} līdz ${temp(d.high)}${finite(d.amounts)?', nokrišņi '+mm(d.amounts):''}.`:'Laikapstākļi šodien un rīt.';
  return `${[p.name,...context(meta)].join(', ')}. ${today} Saule riet plkst. ${shortTime(sun.set)}. Prognoze pa stundām un 15 dienām, gaisa kvalitāte un ceļu stāvoklis.`;
}
export function crumbs(meta) {
  return [['/','Sākums'],['/laikapstakli/','Laikapstākļi'],...[...meta.parents,meta.place].map(p=>[url(p),p.name])];
}
export const breadcrumbs=links=>`<nav class="wx-breadcrumb wx-breadcrumbs" aria-label="Lapas ceļš">${links.map(([href,label],i)=>i===links.length-1?`<span aria-current="page">${et(label)}</span>`:`<a href="${et(href)}">${et(label)}</a> <span aria-hidden="true">›</span>`).join(' ')}</nav>`;
function location({meta,days}) {
  const {place:p,parents,closest,station:s}=meta;
  const xy=(n,letter)=>n.toFixed(4).replace('.',',')+'° '+letter;
  const next=closest[0],sun=daylight(days[0].key,p),nextSun=daylight(days[0].key,next);
  const diff=Math.round((nextSun.set-sun.set)/60000);
  const related=parents.length?`<p>${parents.map(k=>`<a href="${url(k)}">${et(k.name)}</a>`).join(' · ')}</p>`:'';
  return `<div class="wx-box wx-local"><h3>Kur atrodas prognozes punkts?</h3><p>${et(p.name)} · ${xy(p.lat,'Z')}, ${xy(p.lon,'A')}. ${kindName[p.kind]}${p.kind==='n'||p.kind==='a'?' ir plaša teritorija. Šeit parādīta prognoze vienam atskaites punktam. Izvēlies savu apdzīvoto vietu, lai precizētu prognozi.':'.'}</p>
    <p><a href="${url(next)}">${et(next.name)}</a> ir ${units(next.km,'km')} ${longDirection(next.bearing)} no šī punkta. ${diff===0?'Abās vietās šovakar saule riet ap plkst. '+shortTime(sun.set)+'.':'Tur šovakar saule riet plkst. '+shortTime(nextSun.set)+', bet šeit plkst. '+shortTime(sun.set)+'.'}</p>${related}</div>`;
}
export function sources(model) {
  const year=model.days[0].key.slice(0,4);
  return `<section class="wx-block" id="avoti"><h2>Kā lasīt prognozi?</h2>
    ${location(model)}
    <details><summary>Dati, laika josla un atjaunošana</summary>
    <p>Visi laiki norādīti pēc Latvijas laika. Tuvākajām stundām izmantojam MET Norway “Locationforecast”. Dienas kartītē redzama temperatūras amplitūda un nokrišņu summa pieejamajā posmā. Ja ir nokrišņi, attēls atbilst intensīvākajam intervālam. Citādi tas raksturo apstākļus tuvāk dienas vidum.</p>
    <p>Tālākām dienām izmantojam MET Norway “Subseasonal”. Diennakts nokrišņus un temperatūras robežas modelis aprēķina 24 stundām no pusnakts pēc UTC. Stundu un diennakts modeļi var atšķirties. Svītra nozīmē, ka rādītājs nav pieejams. Jaunākā prognoze tiek pārbaudīta, ievērojot datu sniedzēja norādīto atjaunošanas laiku.</p>
    <p>30, 45 un 90 dienu kalendārā ilgtermiņa aplēse sniedzas līdz pēdējam datumam, par kuru saņemti modeļa dati. Pārējām dienām parādām tuvākās stacijas klimata normas (1991–2020) mēneša pirmajām desmit dienām, nākamajām desmit vai laikam no 21. datuma līdz mēneša beigām. Nokrišņu summa attiecas uz visu norādīto posmu. Saules laiki aprēķināti katram datumam un vietai atsevišķi. Gaisa kvalitātes dati un ziedputekšņu aplēses attiecas uz modeļa režģa punktu.</p>
    </details>
    <p class="wx-note">Prognozes pamatā ir ${outside('https://api.met.no/weatherapi/locationforecast/2.0/documentation','MET Norway')} un ${outside('https://api.met.no/weatherapi/subseasonal/1.0/documentation','Subseasonal')} dati (${outside('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}). Kalendārs365 apvieno prognozes un aprēķina dienu kopsavilkumus.</p>
    <p class="wx-note">Gaisa rādītāji aprēķināti, izmantojot Copernicus Atmosphere Monitoring Service informāciju (${year}). Par apstrādes rezultātiem neatbild Eiropas Komisija vai ECMWF.</p>
    <div class="wx-inline">${outside('https://data.gov.lv/dati/dataset/varis-atvertie-dati','Valsts adrešu reģistrs')}${outside('https://data.gov.lv/dati/dataset/hidrometeorologiskie-noverojumi','LVĢMC')}${outside('https://data.gov.lv/dati/dataset/klimatiskie-dati','LVĢMC klimata normas')}<a href="/pilsetas-un-fotografijas/">Attēli un licences</a><a href="/kontakti/">Ziņot par neprecizitāti</a></div>
  </section>`;
}
export function forecastMarkup(model,period=5) {
  return current(model)+forecastSection(model,period)+rainfall(model)+comparison(model)+climate(model)+tripForm(model)+sunlight(model)+weekendSection(model)+indicators(model)+airSection(model.conditions)+roads(model);
}
function directoryLink(p,media) {
  let art='';
  if(media){
    const photo=media.counties[p.slug]||media.portraits[p.slug],xy=media.geo.points[p.slug];
    if(photo){
      art=`<img src="/assets/laiks/vietu-foto/${p.slug}.webp" width="216" height="162" alt="${et(photo.alt)}" loading="lazy" decoding="async">`;
    }else if(xy){
      art=`<svg class="wx-locator" viewBox="0 0 740 ${media.geo.height}" aria-hidden="true"><use href="#wx-country"/><circle cx="${xy[0]}" cy="${xy[1]}" r="47" fill="#8c1b37" stroke="white" stroke-width="19"/></svg>`;
    }
  }
  return `<li><a href="${url(p)}" aria-label="${et(p.name)}">${art}<span>${et(p.name)}</span></a></li>`;
}
export function directory(list,media) {
  if(!list?.length)return '';
  const group=['n','a','p','c','m'].map(type=>{
    const places=list.filter(p=>p.kind===type).sort((a,b)=>a.name.localeCompare(b.name,'lv'));
    const label={n:'Novadi',a:'Pagasti',p:'Pilsētas',c:'Ciemi',m:'Mazciemi'}[type];
    return !places.length?'':`<h3>${label} · ${places.length}</h3><ul class="wx-index${media?('pn'.includes(type)?' wx-photos':' wx-points'):''}">${places.map(p=>directoryLink(p,media)).join('')}</ul>`;
  }).join('');
  const outline=media&&list.some(p=>!'pn'.includes(p.kind))?`<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><path id="wx-country" fill="#b1cbc8" stroke="#719998" stroke-width="7" d="${media.geo.land}"/></defs></svg>`:'';
  return `<section class="wx-block wx-directory">${outline}<h2>Vietas šajā teritorijā</h2>${group}</section>`;
}
export function detailPage(model,children=[],news='',media,period=5) {
  const {meta,data,now}=model;
  return `<div class="wx" data-weather>${weatherSprite}
    <div class="wx-line wx-where">${breadcrumbs(crumbs(meta))}
    <button class="wx-action wx-choose" hidden data-choose-place type="button" aria-pressed="false"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 15 9l7 .5-5.3 4.8 1.6 7-6.3-3.7-6.3 3.7 1.6-7L2 9.5 9 9Z" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8" fill="none"/></svg><span>Rādīt sākumlapā</span></button></div>
    <p class="wx-choice-state" data-choose-result role="status"></p>
    <div class="wx-place-top">${search('vieta')}<a href="/laikapstakli/">Visas vietas Latvijā →</a></div>
    <div data-live>${forecastMarkup(model,period)}</div>
    <!--edition-slot-->
    ${directory(children,media)}${nearby(meta)}${visit(meta)}${news}${sources(model)}
    <script type="application/json" id="weather-data">${serialise({meta,data,now})}</script>
  </div>`;
}

