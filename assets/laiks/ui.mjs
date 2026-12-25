import {et,finite,conditions} from './core.mjs';
export const url=p=>'/laikapstakli/'+p.slug+'/';
export const kindName={p:'Pilsēta',a:'Pagasts',n:'Novads',c:'Ciems',m:'Mazciems'};
export const outside=(href,label,cl='')=>`<a href="${et(href)}" class="${cl}" target="_blank" rel="noopener noreferrer">${et(label)} <span aria-hidden="true">↗</span></a>`;
export const chevron=`<svg class="wx-chevron" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const icon=(kind,extra='')=>!kind||kind==='unknown'?'':`<svg class="wx-icon ${extra}" aria-hidden="true" focusable="false" viewBox="0 0 64 64"><use href="#k365-wx-${et(kind)}"/></svg>`;
export const instrument=kind=>`<svg class="wx-inst" aria-hidden="true" focusable="false" viewBox="0 0 148 108"><use href="#k365-wx-wx-inst-${kind}"/></svg>`;
export const field=(label,content,cl='')=>`<div class="wx-value ${cl}"><span>${et(label)}</span><strong>${content}</strong></div>`;
export const link=(href,label,cl='')=>`<a href="${et(href)}" class="wx-action ${cl}">${et(label)} ${chevron}</a>`;
export const options=(items,selected)=>items.map(([value,label])=>`<option value="${et(value)}"${value===selected?' selected':''}>${et(label)}</option>`).join('');
export const table=(caption,heads,rows)=>`<div class="wx-table" tabindex="0" role="region" aria-label="${et(caption)}"><table><caption>${et(caption)}</caption><thead><tr>${heads.map(h=>`<th scope="col">${et(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([k,...cols])=>`<tr><th scope="row">${k}</th>${cols.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export const search=(id,placeholder='Rīga, Ādaži, Kaltene…')=>`<form class="wx-search" role="search" action="/laikapstakli/" data-wx-search>
<label for="wx-search-${id}">Atrodi pilsētu, novadu, pagastu vai ciemu</label>
<div><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input minlength="1" maxlength="96" id="wx-search-${id}" name="vieta" type="search" required autocomplete="off" placeholder="${et(placeholder)}" aria-controls="wx-results-${id}"><button type="submit" class="wx-action">Meklēt</button></div>
<p role="status" class="wx-search-status"></p><ul id="wx-results-${id}" hidden></ul></form>`;
export const scene=(summary,wind=1,rain=0,bearing=255)=>`<div class="wx-scene wx-bg-${summary.sky}" data-scene="${summary.kind}" data-speed="${finite(wind)?wind:1}" data-rain="${finite(rain)?rain:0}" data-from="${finite(bearing)?bearing:255}" aria-hidden="true"><i></i><canvas></canvas></div>`;
export const motion=`<button type="button" class="wx-motion" data-motion aria-pressed="true"><svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M4 3h4v14H4zm8 0h4v14h-4z"/></svg><span>Apturēt animāciju</span></button>`;
export const weatherScene=v=>scene(conditions(v?.symbol),v?.wind,v?.rain,v?.bearing);
export const serialise=obj=>JSON.stringify(obj).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
export const rootPath='/laikapstakli/';
export const radar='https://videscentrs.lvgmc.lv/noverojumi/radars';
export const warnings='https://bridinajumi.meteo.lv/';
export const roadsMap='https://map.transportdata.gov.lv/public?mode=winter';
export const radarButton=`<a class="wx-radar" target="_blank" rel="noopener noreferrer" href="${radar}"><img src="/assets/laiks/radars.svg" width="38" height="38" alt=""><span>Nokrišņu radars<small>LVĢMC</small></span><b aria-hidden="true">↗</b></a>`;
export const loading=(part,caption)=>`<div data-observe="${part}"><p class="wx-note">${caption}</p></div>`;
export const identify=({place,parents})=>[kindName[place.kind],...parents.slice().reverse().map(p=>p.name)].map(et).join(' · ');

