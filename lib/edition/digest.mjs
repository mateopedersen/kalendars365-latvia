import {art} from './press-art.mjs';
import {topicUrl,articleUrl,dayTitle,dayKey,slugOf} from './topics.mjs';
import {et as esc} from '../../assets/laiks/core.mjs';
// Several distinct subjects can share a section (e.g. Christmas and New Year).
// Make the headline rail and the digest use the same stable, human-readable id.
const subjectId=t=>'temats-'+(slugOf(t.label)||slugOf(t.key));
export function topSubjects(d){
 const p=d.pulse;
 if(!p?.topics?.length||p.last<d.now-6*3600000)return '';
 return `<nav class="zn-subjects" aria-label="Temati pēdējās 24 stundās">
 <a href="/zinas/dienas-kopsavilkums/#medijos" class="zn-report">${art('chart',24)}<span>Medijos <b>24 h</b></span></a>
 ${p.topics.slice(0,5).map(t=>`<a class="zn-subject" href="/zinas/dienas-kopsavilkums/#${subjectId(t)}">${art(t.label,28)}<span>${esc(t.label)}</span><small>${Number(t.count)}<span class="zn-visually"> virsrakstos</span></small></a>`).join('')}</nav>`;
}
export function mediaDigest(d){
 const p=d.pulse;
 if(!p?.topics?.length)return '';
 const top=p.topics[0].count;
 return `<section class="zn-pulse" id="medijos"><div class="zn-line"><h2>Par ko raksta Latvijas mediji?</h2><small>Pēdējās 24 stundas</small></div>
 <p class="zn-intro">Apskatīti ${p.count} dažādi virsraksti. Pēdējā publikācija izlasē <time datetime="${new Date(p.last).toISOString()}">${dayTitle(p.last)}</time>.</p>
 <ol>${p.topics.map(t=>`<li id="${subjectId(t)}"><div><h3>${art(t.label,28)}${esc(t.label)}</h3><small>Avotu grupas <b>${t.editors}</b></small></div><div class="zn-count"><meter min="0" max="${top}" value="${t.count}" aria-label="${esc(t.label)}"></meter><b>${t.count}</b> <span>virsrakstos</span></div>
 <div class="zn-open">${t.links.map(([u,label])=>`<a href="${esc(u)}">${esc(label)}</a>`).join(' ')}</div></li>`).join('')}</ol>
 <details><summary>Kā tiek atlasīti temati?</summary><p>Izlasē ir mediju publicētie virsraksti latviešu un krievu valodā ar zināmu publicēšanas laiku. Saskaitām katra temata pieminējumus, identiskus virsrakstus izlaižam. Vienā virsrakstā var būt vairāki temati. Viena izdevēja valodu versijas apvienojam. Rādām līdz sešiem tematiem, kas parādījušies vismaz trīs virsrakstos no divām vai vairākām izdevēju grupām.</p><p>Skaits raksturo mūsu mediju izlasi. Lasījumu un meklējumu skaitu šeit neizmantojam. Saites atver attiecīgā medija publikāciju.</p></details></section>`;
}
// A digest is a short reading list, not another full copy of the archive.
export function dailyBrief(d,topics,iconPath,card,cover,responsive,compact){
 const sections=new Set(),selected=[],remaining=[];
 for(const a of d.daily){
  if(sections.has(a.section)||selected.length===7)remaining.push(a);
  else{selected.push(a);sections.add(a.section);}
 }
 const last=dayKey(d.summaryDay)!==d.today;
 return `<div class="zn-line zn-day-head"><h2>${last?'Pēdējais apkopojums · ':''}${dayTitle(d.summaryDay)}</h2><a href="/zinas/jaunakas/">Jaunākās ziņas</a></div>
 <div class="zn-roundup">${selected.slice(0,1).map(a=>card(a,0,3,'(max-width:760px) 94vw, 530px')).join('')}<div>${selected.slice(1,4).map(a=>{
  const p=cover(a);
  return `<section><a class="zn-tag" href="${topicUrl(a.section)}"><img width="25" height="25" alt="" src="${iconPath(a.section)}">${topics[a.section]}</a>
   <h3><a href="${articleUrl(a)}"><img src="${esc(p.src)}"${responsive(p,false,true,'auto, (max-width:530px) 28vw, 195px')} width="${p.width}" height="${p.height}" loading="lazy" decoding="async" alt="${esc(p.alt)}">${esc(a.title)}</a></h3><p>${esc(a.lead)}</p></section>`;
 }).join('')}</div></div>
 ${selected.length>4?`<div class="zn-grid zn-day-grid">${selected.slice(4).map(a=>card(a,1,3)).join('')}</div>`:''}
 <!--edition-slot-->${mediaDigest(d)}
 ${remaining.length?`<details class="zn-more-day"><summary>Pārējās dienas ziņas (${remaining.length})</summary><ul class="zn-briefs">${remaining.map(a=>compact(a,topics,cover(a))).join('')}</ul></details>`:''}`;
}
