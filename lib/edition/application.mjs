import datasets from './datasets.cjs';
import {dayKey} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

const date=new Intl.DateTimeFormat('lv-LV',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Riga'});
function dateLabel(key){
 return `<time datetime="${e(key)}">${e(date.format(new Date(key+'T12:00:00Z')))}</time>`;
}

// Only the links checked for this particular story can become actions.
export function application(a,now=Date.now()){
 const g=datasets.applications[a.slug];
 if(!g?.links?.length)return '';
 const today=dayKey(now);
 const expired=g.deadline&&today>g.deadline,ended=g.end&&today>g.end;
 const waiting=g.start&&today<g.start;
 const terms=g.dates?.length&&!expired&&!ended?`<dl class="zn-terms">${g.dates.map(([day,name])=>`<div><dt>${day<today?'Termiņš pagājis':'Jāpiesakās līdz'} · ${dateLabel(day)}</dt><dd>${e(name)}</dd></div>`).join('')}</dl>`:'';
 const when=g.deadline&&!terms?`<p class="zn-term">${expired?'Termiņš ir beidzies':'Termiņš'} · ${dateLabel(g.deadline)}</p>`:'';
 const source=`<a href="${e(g.source)}"><strong>Skatīt rīkotāja informāciju</strong></a>`;
 const body=expired||ended?
  `${when||'<p>Pasākums ir beidzies.</p>'}${source}`:
  `${when}${waiting?' <p>Pieteikšanās sāksies '+dateLabel(g.start)+'.</p>':''}
  <ol>${g.steps.map(s=>'<li>'+e(s)+'</li>').join('')}</ol>${terms}
  <div class="zn-actions">${waiting?source:g.links.map(([href,label])=>`<a href="${e(href)}"><strong>${e(label)}</strong></a>`).join('')}</div>`;
 return `<section id="pieteiksanas" class="zn-apply" aria-labelledby="zn-apply-title">
 <h2 id="zn-apply-title">${expired||ended?'Informācija par pieteikšanos':e(g.title)}</h2>${body}</section>`;
}
