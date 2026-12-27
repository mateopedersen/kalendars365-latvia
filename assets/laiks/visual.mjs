import {et,units,months,mm,temp} from './core.mjs';

export const visualPath=p=>'/laikapstakli/atteli/klimats/'+p.slug+'.svg';
export const visualSize={width:1280,height:880};
export const visualTitle=meta=>(meta.loc?'Laikapstākļi '+meta.loc+' gada gaitā':'Laikapstākļi gada gaitā · '+meta.place.name)
  +(meta.parents.length?' ('+[...meta.parents].reverse().map(p=>p.name).join(', ')+')':'');
export const visualCaption=meta=>'Dienas garums, mēnešu vidējā temperatūra un nokrišņi. LVĢMC stacija '+meta.station.name+' ('+units(meta.station.km,'km')+'), 1991–2020.';

export function climateFigure(meta) {
 const src=visualPath(meta.place),title=visualTitle(meta);
 const s=meta.station;
 const peak=(name,values,metric)=>{
   const highest=Math.max(...values),labels=months.filter((_,i)=>values[i]===highest);
   return `<div><dt>${name}</dt><dd>${labels.join(' un ').toLocaleLowerCase('lv')} <b>${metric(highest)}</b></dd></div>`;
 };
 return `<figure class="wx-graphic">
  <a class="wx-poster" href="${src}" target="_blank" rel="noopener">
   <img width="${visualSize.width}" height="${visualSize.height}" loading="lazy" decoding="async" src="${src}" alt="${et(title)}. Vietas karte, dienas garums, temperatūra un nokrišņi pa mēnešiem.">
  </a>
  <figcaption>
   <div><h3>${et(title)}</h3><p>${et(visualCaption(meta))}</p></div>
   <dl>${peak('Augstākā vidējā temperatūra',s.TDRY,temp)}${peak('Visvairāk nokrišņu',s.PRAB,mm)}</dl>
   <div class="wx-inline"><a class="wx-action" href="${src}" target="_blank" rel="noopener">Palielināt <span aria-hidden="true">↗</span></a>
   <a class="wx-action" href="${src}" download="laikapstakli-${meta.place.slug}.svg">Lejupielādēt SVG</a></div>
  </figcaption>
 </figure>`;
}
