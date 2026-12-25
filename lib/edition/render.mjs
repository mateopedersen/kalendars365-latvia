import datasets from './datasets.cjs';
const {fed}=datasets;
import {weatherScene,motion} from '../../assets/laiks/ui.mjs';
import {conditions} from '../../assets/laiks/core.mjs';
import {topics,newsName,combine,iconPath,cover,isIn,toolsFor,related} from './content.mjs';
import {topicUrl,articleUrl,focus,beats,dayShort,hour,dayTitle} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';
const chips=keys=>keys.map(k=>`<a href="${topicUrl(k)}"><img src="${iconPath(k)}?v=20261225" alt="" width="30" height="30">${topics[k]||'Ziņas'}</a>`).join('');
const top=['','jaunakas','dienas-kopsavilkums','latvija','sports','pasaule','ukraina','saglabatie'];
const header=(t,title)=>`<nav class="zn-breadcrumbs breadcrumbs"><a href="/">Sākums</a> › ${t?'<a href="/zinas/">Ziņas</a> › '+topics[t]:'Ziņas'}</nav>
<nav class="zn-bar" aria-label="Ziņu sadaļas">${chips(top)}<details><summary>Visas tēmas</summary><div class="zn-bar">${chips(Object.keys(topics).filter(k=>!top.includes(k)&&!beats[k]))}</div></details></nav>
${title?`<header class="zn-top"><h1>${e(title)}</h1></header>`:''}`;
const save=a=>`<button type="button" data-save="${articleUrl(a)}" data-title="${e(a.title)}" aria-pressed="false"><svg width="17" height="20" viewBox="0 0 18 22" aria-hidden="true"><path d="M2 2H16V20L9 15L2 20Z" stroke="currentColor" stroke-width="2"/></svg><span>Lasīt vēlāk</span></button>`;
const stamp=a=>`<time datetime="${new Date(a.updated).toISOString()}">${dayShort(a.updated)} · ${hour(a.updated)}</time>`;
function card(a,i){
 const p=cover(a),k=a.beat||a.section;
 return `<article class="zn-card"><a href="${articleUrl(a)}"><img src="${e(p.src)}" alt="${e(p.alt)}" width="${p.width}" height="${p.height}" loading="${i?'lazy':'eager'}"><small>${topics[k]} · ${e(a.kicker||dayShort(a.updated))}</small><h2>${e(a.title)}</h2></a><p>${e(a.lead)}</p><footer>${stamp(a)}${save(a)}</footer></article>`;
}
const grid=list=>`<div class="zn-grid">${list.map(card).join('')}</div>`;
const refs=links=>links.map(([u,l])=>`<a href="${e(u)}">${e(l)} ↗</a>`).join(' ');
const digest=groups=>groups.slice(0,25).map(g=>`<section><h3>${e(g.label)}</h3>${refs(g.links)}</section>`).join('');
export function newsHub(d=combine(),t=''){
 const daily=t==='dienas-kopsavilkums',saved=t==='saglabatie',sport=t==='sports'||beats[t];
 const list=daily?d.daily:(t==='jaunakas'?d.latest:d.all.filter(a=>isIn(a,t)));
 const title=topics[t]||newsName;
 const intro=focus[t]||({saglabatie:'Raksti glabājas tikai šajā pārlūkā. Dzēšot vietnes datus, saraksts pazudīs.',noderigi:'Atbildes uz ikdienas jautājumiem par darbu, mācībām un brīvdienām.'})[t];
 return `<div class="zn">${header(t,title)}
 ${intro?'<p>'+intro+'</p>':''}
 ${sport?'<nav class="zn-bar">'+chips(['sports',...Object.keys(beats)])+'</nav>':''}
 ${saved?'<div data-saved></div>':`<div class="zn-bar"><input type="search" data-zn-search placeholder="Meklēt rakstos" aria-label="Meklēt šajā sadaļā"><a href="/zinas/arhivs/">Visi raksti</a><a href="/zinas/noderigi/">Noderīgi</a><a href="/zinas/rss.xml">RSS</a><span data-matches role="status"></span></div>
 ${daily?'<h2>'+dayTitle(d.now)+'</h2>':''}
 <div data-refresh></div>
 ${list.length?grid(list.slice(0,3)):'<p>Šajā sadaļā vēl nav jaunu rakstu. <a href="/zinas/jaunakas/">Lasīt jaunākās ziņas</a></p>'}
 <!--edition-slot-->
 ${t==='jaunakas'&&d.groups.length?'<details><summary>Latvijas mediju apskats</summary>'+digest(d.groups)+'</details>':''}
 ${grid(list.slice(3))}`}
 ${t==='sports'?`<details id="federacijas"><summary>Latvijā atzītās sporta federācijas</summary><div class="zn-grid">${refs(fed.map(([name,id])=>['https://lsfp.lv/sporta_registrs/atzitas_federacijas/'+id,name]))}</div></details>`:''}
 <p role="status" data-save-status></p></div>`;
}
export function story(a,d){
 const p=cover(a),u=encodeURIComponent('https://kalendars365.lv'+articleUrl(a)),txt=encodeURIComponent(a.title+' ')+u;
 const more=related(a,d.all,3);
 const table=a.met?`<div class="zn-table"><table><caption>MET Norway · ${dayShort(a.met.from)} ${hour(a.met.from)} līdz ${dayShort(a.met.end)} ${hour(a.met.end)}</caption><thead><tr><th>Pilsēta</th><th>Min. °C</th><th>Maks. °C</th><th>Nokrišņi (mm)</th><th>Brāzmas (m/s)</th></tr></thead><tbody>${a.met.rows.map(r=>`<tr><th><a href="/laikapstakli/${e(r.slug)}/">${e(r.name)}</a></th>${[r.min,r.max,r.rain,r.gust].map(x=>'<td>'+(x==null?'—':x.toLocaleString('lv-LV',{maximumFractionDigits:1}))+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`:'';
 return `<div class="zn">${header(a.section)}<article class="zn-story"><small>${e(a.kicker)}</small><h1>${e(a.title)}</h1>
 <p>Kalendārs365 · Vietnes īpašnieks Silvis Balodis · ${stamp(a)}</p>
 <div class="zn-bar">${save(a)}<a href="https://wa.me/?text=${txt}">WhatsApp</a><a href="https://t.me/share/url?url=${u}&amp;text=${encodeURIComponent(a.title)}">Telegram</a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}">Facebook</a><button type="button" class="share-inline-button" data-share-open="topic">Dalīties</button></div>
 <span role="status" data-save-status></span><p class="zn-lead">${e(a.lead)}</p><img src="${e(p.src)}" width="${p.width}" height="${p.height}" alt="${e(p.alt)}">
 ${a.body.map(([h,...ps])=>'<h2>'+e(h)+'</h2>'+ps.map(x=>'<p>'+e(x)+'</p>').join('')).join('')}${a.met?.rows.some(r=>r.scene?.symbol)?`<section class="zn-sky"><h3>Laiks pilsētās · ${hour(a.met.from)}</h3><div class="zn-grid">${a.met.rows.filter(r=>r.scene?.symbol).map(r=>`<a href="/laikapstakli/${e(r.slug)}/">${weatherScene(r.scene)}<span>${e(r.name)} · ${conditions(r.scene.symbol).label}</span></a>`).join('')}</div>${motion}</section>`:''}${table}
 <nav class="zn-bar">${refs(toolsFor(a))}</nav>
 <h2>Avoti</h2>${refs(a.links)}<p>${a.auto?'Raksts sagatavots automātiski. ':''}<a href="/pilsetas-un-fotografijas/">Attēli un licences</a></p></article>
 <!--edition-slot-->${more.length?'<h2>Lasi arī</h2>'+grid(more):''}</div>`;
}
