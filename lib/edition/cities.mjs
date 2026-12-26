import data from './datasets.cjs';
import {hour,dayShort} from './topics.mjs';
import {conditions,et as e,num,mm,temp,finite} from '../../assets/laiks/core.mjs';
import {icon} from '../../assets/laiks/ui.mjs';
import {weatherSprite} from '../../assets/laiks/sprite.mjs';

function city(row){
 const p=data.portraits[row.slug],wx=conditions(row.scene?.symbol);
 const photo=p?`<img loading="lazy" decoding="async" width="480" height="300" src="${e(p.small)}" alt="">`:'';
 const now=finite(row.start)?`<span class="zn-city-temp">${temp(row.start)}</span>`:'';
 return `<a class="zn-city" href="/laikapstakli/${e(row.slug)}/">
   <span class="zn-city-view">${photo}<span class="zn-city-badge">${icon(wx.kind)}${now}</span></span>
   <span class="zn-city-place"><b>${e(row.name)}</b><svg width="16" height="16" aria-hidden="true" viewBox="0 0 20 20"><path d="M4 16 16 4M5 4h11v11" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg></span>
   <span class="zn-city-sky">${e(wx.label)}</span>
   <span class="zn-city-values">
    <span><span>Min.</span><b>${num(row.min)}°</b></span>
    <span><span>Maks.</span><b>${num(row.max)}°</b></span>
    <span><span>Nokrišņi</span><b>${mm(row.rain)}</b></span>
   </span>
  </a>`;
}
export function cityForecast(met){
 if(!met?.rows?.length)return '';
 const {from,end,rows}=met;
 const period=dayShort(from)+' '+hour(from)+' – '+dayShort(end)+' '+hour(end);
 const table=`<div class="zn-table" role="region" aria-label="Prognožu salīdzinājums" tabindex="0"><table>
  <caption>MET Norway · ${period}</caption>
  <thead><tr><th scope="col">Pilsēta</th><th scope="col">Min. °C</th><th scope="col">Maks. °C</th><th scope="col">Nokrišņi (mm)</th><th scope="col">Brāzmas (m/s)</th></tr></thead>
  <tbody>${rows.map(r=>`<tr><th scope="row"><a href="/laikapstakli/${e(r.slug)}/">${e(r.name)}</a></th>${[r.min,r.max,r.rain,r.gust].map(x=>'<td>'+num(x)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`;
 if(!rows.some(r=>r.scene?.symbol))return table;
 return `<section class="zn-cities google-anno-skip" aria-labelledby="pilsetu-prognoze">${weatherSprite}
 <div class="zn-city-heading"><h2 id="pilsetu-prognoze">Laiks pilsētās</h2>
  <span><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.6"><circle cx="10" cy="10" r="8"/><path d="M10 5v5l4 2"/></svg>${dayShort(from)} · ${hour(from)}</span>
 </div>
 <p>${rows.some(r=>finite(r.start))?'Temperatūra un laikapstākļi':'Laikapstākļi'} plkst. ${hour(from)}. Zemākā un augstākā temperatūra un nokrišņu summa 12 stundās.</p>
 <div class="zn-city-grid">${rows.map(city).join('')}</div>
 <details><summary>Salīdzināt prognozes un vēja brāzmas</summary>${table}</details>
 <div class="zn-city-links"><a href="/laikapstakli/">Visas vietas Latvijā →</a><a href="/pilsetas-un-fotografijas/">Pilsētu arhīva foto</a></div>
 </section>`;
}
