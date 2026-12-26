import {topSubjects,dailyBrief} from './digest.mjs';
import {paragraphs} from './links.mjs';
import {finder,newscast,compact} from './desk.mjs';
import datasets from './datasets.cjs';
const {fed}=datasets;
import {weatherScene,motion} from '../../assets/laiks/ui.mjs';
import {conditions} from '../../assets/laiks/core.mjs';
import {topics,newsName,combine,iconPath,cover,isIn,toolsFor,related} from './content.mjs';
import {topicUrl,articleUrl,focus,beats,dayShort,hour} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';
const chips=keys=>keys.map(k=>`<a href="${topicUrl(k)}"><img src="${iconPath(k)}?v=20261225" alt="" width="30" height="30">${topics[k]||'Ziņas'}</a>`).join('');
const top=['jaunakas','sports','saglabatie'],expanded=['dienas-kopsavilkums','latvija','pasaule','ekonomika','izklaide','ukraina'];
const header=(t,title)=>`<nav class="zn-breadcrumbs breadcrumbs"><a href="/">Sākums</a> › ${t?'<a href="/zinas/">Ziņas</a> › '+topics[t]:'Ziņas'}</nav>
<nav class="zn-bar zn-tabs" aria-label="Ziņu sadaļas">${chips(top.slice(0,1))}<div class="zn-expanded">${chips(expanded)}</div>${chips(top.slice(1))}<details><summary>Visas tēmas</summary><div class="zn-bar"><div class="zn-mobile">${chips(expanded)}</div>${chips(Object.keys(topics).filter(k=>!top.includes(k)&&!expanded.includes(k)&&!beats[k]))}</div></details></nav>
${title?`<header class="zn-top"><h1>${e(title)}</h1></header>`:''}`;
const save=a=>`<button type="button" data-save="${articleUrl(a)}" data-title="${e(a.title)}" aria-pressed="false"><svg width="17" height="20" viewBox="0 0 18 22" aria-hidden="true"><path d="M2 2H16V20L9 15L2 20Z" stroke="currentColor" stroke-width="2"/></svg><span>Lasīt vēlāk</span></button>`;
const stamp=(a,full=false)=>`<time datetime="${new Date(a.updated).toISOString()}">${dayShort(a.updated)}${full||a.auto?' · '+hour(a.updated):''}</time>`;
function card(a,i,depth=2){
 const p=cover(a),k=a.beat||a.section;
 return `<article class="zn-card"><a href="${articleUrl(a)}"><img src="${e(p.src)}" alt="${e(p.alt)}" width="${p.width}" height="${p.height}" loading="${i?'lazy':'eager'}"><small>${topics[k]} · ${e(a.kicker||dayShort(a.updated))}</small><h${depth}>${e(a.title)}</h${depth}></a><p>${e(a.lead)}</p><footer>${stamp(a)}${save(a)}</footer></article>`;
}
const grid=(list,depth=2)=>!list.length?'':`<div class="zn-grid">${list.map((a,i)=>card(a,i,depth)).join('')}</div>`;
const refs=links=>links.map(([u,l])=>`<a href="${e(u)}">${e(l)}${u.startsWith('https:')?' ↗':''}</a>`).join(' ');
const digest=groups=>groups.slice(0,24).map(g=>`<section><h3>${e(g.label)}${g.at?' · '+dayShort(g.at)+' '+hour(g.at):''}</h3>${refs(g.links)}</section>`).join('');
function listed(list,d,t){
 const recent=t==='jaunakas',archive=t==='arhivs',daily=t==='dienas-kopsavilkums';
 if(!t)return topSubjects(d)+newscast(d,topics,grid,card,cover,iconPath);
 if(!list.length)return '<p>Šajā sadaļā vēl nav jaunu rakstu. <a href="/zinas/jaunakas/">Lasīt jaunākās ziņas</a></p>';
 if(daily)return dailyBrief(d,topics,iconPath,card);
 const feeds=recent?[...d.groups,...d.links]:d.groups.filter(g=>g.section===t||g.beat===t);
 const overview=feeds.length?`<details class="zn-digest"${recent?' open':''}><summary>Latvijas mediju un iestāžu apskats</summary>
 <p>Ārējās saites sakārtotas pēc temata. Laiks pie tēmas rāda jaunākā datētā paziņojuma laiku Latvijā.</p><div class="zn-grid">${digest(feeds)}</div></details>`:'';
 const n=archive?3:recent?9:24;
 const rest=list.slice(n);
 const follow=rest.length?`<ol class="zn-briefs">${rest.map(a=>compact(a,topics,d.now)).join('')}</ol>`:'';
 return `${grid(list.slice(0,3))}<!--edition-slot-->${grid(list.slice(3,n))}${overview}${follow}`;
}
export function newsHub(d=combine(),t=''){
 const daily=t==='dienas-kopsavilkums',saved=t==='saglabatie',sport=t==='sports'||beats[t];
 const list=daily?d.daily:(t==='jaunakas'?d.latest:d.all.filter(a=>isIn(a,t)));
 const title=topics[t]||newsName;
 const intro=focus[t]||({saglabatie:'Raksti glabājas tikai šajā pārlūkā. Dzēšot vietnes datus, saraksts pazudīs.',noderigi:'Atbildes uz ikdienas jautājumiem par darbu, mācībām un brīvdienām.'})[t];
 return `<div class="zn">${header(t,title)}
 ${intro?'<p>'+intro+'</p>':''}
 ${sport?'<nav class="zn-bar">'+chips(['sports',...Object.keys(beats)])+'</nav>':''}
 ${saved?'<div data-saved></div>':`${finder(list,t)}<div data-refresh></div><div data-edition>${listed(list,d,t)}</div>`}
 ${t==='sports'?`<details id="federacijas"><summary>Latvijā atzītās sporta federācijas</summary><div class="zn-grid">${refs(fed.map(([name,id])=>['https://lsfp.lv/sporta_registrs/atzitas_federacijas/'+id,name]))}</div></details>`:''}
 <p role="status" data-save-status></p></div>`;
}
export function story(a,d){
 const p=cover(a),u=encodeURIComponent('https://kalendars365.lv'+articleUrl(a)),txt=encodeURIComponent(a.title+' ')+u;
 const more=related(a,d.all,3),inline=paragraphs(a);
 const table=a.met?`<div class="zn-table"><table><caption>MET Norway · ${dayShort(a.met.from)} ${hour(a.met.from)} līdz ${dayShort(a.met.end)} ${hour(a.met.end)}</caption><thead><tr><th>Pilsēta</th><th>Min. °C</th><th>Maks. °C</th><th>Nokrišņi (mm)</th><th>Brāzmas (m/s)</th></tr></thead><tbody>${a.met.rows.map(r=>`<tr><th><a href="/laikapstakli/${e(r.slug)}/">${e(r.name)}</a></th>${[r.min,r.max,r.rain,r.gust].map(x=>'<td>'+(x==null?'—':x.toLocaleString('lv-LV',{maximumFractionDigits:1}))+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`:'';
 return `<div class="zn">${header(a.section)}<article class="zn-story"><small>${e(a.kicker)}</small><h1>${e(a.title)}</h1>
 <p>Kalendārs365 · Vietnes īpašnieks Silvis Balodis · ${stamp(a,true)}</p>
 <div class="zn-bar">${save(a)}<a href="https://wa.me/?text=${txt}">WhatsApp</a><a href="https://t.me/share/url?url=${u}&amp;text=${encodeURIComponent(a.title)}">Telegram</a><a href="https://www.facebook.com/sharer/sharer.php?u=${u}">Facebook</a><button type="button" class="share-inline-button" data-share-open="topic">Dalīties</button></div>
 <span role="status" data-save-status></span><p class="zn-lead">${e(a.lead)}</p><img src="${e(p.src)}" width="${p.width}" height="${p.height}" alt="${e(p.alt)}">${p.archive?`<p class="zn-credit">Arhīva foto. ${e(p.alt)}</p>`:''}
 ${a.body.map(([h,...ps])=>'<h2>'+e(h)+'</h2>'+ps.map(x=>'<p>'+inline(x)+'</p>').join('')).join('')}${a.met?.rows.some(r=>r.scene?.symbol)?`<section class="zn-sky"><h3>Laiks pilsētās · ${hour(a.met.from)}</h3><div class="zn-grid">${a.met.rows.filter(r=>r.scene?.symbol).map(r=>`<a href="/laikapstakli/${e(r.slug)}/">${weatherScene(r.scene)}<span>${e(r.name)} · ${conditions(r.scene.symbol).label}</span></a>`).join('')}</div>${motion}</section>`:''}${table}
 <nav aria-label="Saistītās lapas" class="zn-bar">${refs(toolsFor(a))}</nav>
 <section class="zn-sources"><h2>Avoti</h2><div>${refs(a.links)}</div></section><p>${a.auto?'Raksts sagatavots automātiski. ':''}<a href="/pilsetas-un-fotografijas/${p.archive?'#zinas-'+e(a.photo):'#zinu-atteli'}">Attēli un licences</a></p></article>
 <!--edition-slot-->${more.length?'<h2>Lasi arī</h2>'+grid(more,3):''}</div>`;
}
