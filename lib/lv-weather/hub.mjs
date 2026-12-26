import datasets from './datasets.cjs';
const {geo}=datasets;
import {cities,counties,places,url} from './places.mjs';
import {et} from '../../assets/laiks/core.mjs';
import {search,radarButton,warnings,outside,icon} from '../../assets/laiks/ui.mjs';
import {weatherSprite} from '../../assets/laiks/sprite.mjs';
import {choice} from '../../assets/laiks/compare.mjs';
import {breadcrumbs,directory} from '../../assets/laiks/page.mjs';
const markerNames=['riga','daugavpils','liepaja','ventspils','rezekne','jelgava','valmiera','aluksne','talsi','madona','saldus','jekabpils'];
const routePairs=[['riga','liepaja'],['ventspils','daugavpils'],['jelgava','valmiera'],['riga','jurmala']];
export function linkTo(a,b){return url(a)+'#salidzinat?a='+a.slug+'&b='+b.slug;}
export function weatherHub(){
  const markers=markerNames.map(id=>{
    const p=places.get(id),[x,y]=geo.points[id],offset=id==='liepaja'?36:0;
    return `<a href="${url(p)}" aria-label="Laikapstākļi – ${et(p.name)}"><g transform="translate(${x} ${y})"><circle r="11" fill="#952442" opacity=".14"/><circle r="6" fill="#8c1a35" stroke="white" stroke-width="2"/><rect x="${offset-53}" y="10" width="106" height="31" rx="9" fill="#fffefa" stroke="#d4b8b7"/><text x="${offset}" y="31.5" text-anchor="middle" font-size="18" font-weight="700" fill="#5d1022">${et(p.name)}</text></g></a>`;
  }).join('');
  const intro=`<header class="wx-hub-head"><div><h1>Laikapstākļi Latvijā</h1><p>Šodiena, nedēļas nogale un 15 dienu prognoze. Meklē starp 6 883 vietām vai izvēlies pilsētu kartē.</p></div>${radarButton}</header>`;
  return `<div class="wx" data-wx-hub>${weatherSprite}
  ${breadcrumbs([['/','Sākums'],['/laikapstakli/','Laikapstākļi']])}
  ${intro}
  <section class="wx-block">
    ${search('latvija','Piemēram, Cēsis, Salacgrīva, Kaltene…')}
    <div class="wx-atlas">
    <div class="wx-map">
      <svg viewBox="0 0 740 ${geo.height}" aria-labelledby="lv-wmap"><title id="lv-wmap">Latvijas karte. Izvēlies pilsētu, lai skatītu prognozi.</title>
      <defs>
        <linearGradient id="lv-map-ground" x1=".25" x2=".87" y2="1"><stop stop-color="#fffdfa"/><stop offset=".44" stop-color="#f9e8d4"/><stop offset="1" stop-color="#ecb3ab"/></linearGradient>
        <pattern id="lv-map-land" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#781735" opacity=".11"/></pattern>
        <path id="lv-map-shape" d="${geo.land}"/>
      </defs>
      <use href="#lv-map-shape" transform="translate(0 8)" fill="#773349" opacity=".25"/>
      <use href="#lv-map-shape" stroke="#ad6567" stroke-width="2" fill="url(#lv-map-ground)"/>
      <use href="#lv-map-shape" fill="url(#lv-map-land)"/>
      <text x="292" y="124" fill="#4a6a7b" text-anchor="middle" font-size="16" font-style="italic">Rīgas līcis</text>${markers}</svg>
    </div>
    <div class="wx-atlas-side">
      <label>Prognoze pilsētā<select data-quick-city>${markerNames.map(slug=>`<option value="${slug}">${et(places.get(slug).name)}</option>`).join('')}</select></label>
      <div data-wx-sample><a href="/laikapstakli/riga/" class="wx-action">${icon('part')} Prognoze Rīgā →</a></div>
      <div class="wx-inline">${outside(warnings,'Brīdinājumi')}<a href="#salidzinat">Salīdzināt vietas</a><a href="#vietas">Vietu saraksts</a></div>
    </div></div>
  </section>
  <section class="wx-block" id="salidzinat"><h2>Salīdzini divu vietu prognozi 15 dienām</h2>
    <div class="wx-route">${choice('Rīga','Pirmā vieta','from','riga')}<button type="button" class="wx-action wx-swap" aria-label="Samainīt vietas" data-hub-swap>⇄</button>${choice('Liepāja','Otrā vieta','to','liepaja')}</div>
    <div class="wx-line"><a data-show-pair class="wx-action wx-primary" href="${linkTo(places.get('riga'),places.get('liepaja'))}">Salīdzināt prognozes →</a>
      <div class="wx-inline">${routePairs.map(([a,b])=>`<a href="${linkTo(places.get(a),places.get(b))}">${et(places.get(a).name)} un ${et(places.get(b).name)}</a>`).join('')}</div>
    </div><p data-pair-error role="status"></p>
  </section>
  <div id="vietas">${directory([...cities,...counties],datasets).replace('Vietas šajā teritorijā','Latvijas pilsētas un novadi')}</div>
  <p class="wx-note">Novadu lapās atradīsi pagastus, ciemus un mazciemus. Vietvārdi un kartes pamatne – ${outside('https://data.gov.lv/dati/dataset/varis-atvertie-dati','Valsts adrešu reģistrs')}. Prognoze – ${outside('https://api.met.no/','MET Norway')} (${outside('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}).</p>
  </div>`;
}

