import {programme} from './programme.mjs';
import {application} from './application.mjs';
import {scoreboard,matchReport} from './scoreboard.mjs';
import {art} from './press-art.mjs';
import {topSubjects,dailyBrief} from './digest.mjs';
import {wordCount} from './reading.mjs';
import {paragraphs} from './links.mjs';
import {finder,newscast,compact} from './desk.mjs';
import datasets from './datasets.cjs';
const {fed}=datasets;
import {cityForecast} from './cities.mjs';
import {topics,newsName,combine,iconPath,cover,isIn,toolsFor,related} from './content.mjs';
import {topicUrl,articleUrl,focus,dayShort,dayTitle,hour} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';
import {header} from './navigation.mjs';
const save=a=>`<button type="button" data-save="${articleUrl(a)}" data-title="${e(a.title)}" aria-pressed="false"><svg width="17" height="20" viewBox="0 0 18 22" aria-hidden="true"><path d="M2 2H16V20L9 15L2 20Z" stroke="currentColor" stroke-width="2"/></svg><span>Lasīt vēlāk</span></button>`;
const stamp=a=>`<time datetime="${new Date(a.published).toISOString()}">${dayShort(a.published)}</time>`;
function responsive(p,large=false,lazy=false,slot=""){
 const copies=datasets.previews[p.src];
 // Match the actual slot for lazy cards. A three-column section must never
 // download the full article original just because it starts a new row.
 const sizes=slot||(large?'(max-width: 900px) 94vw, 820px':(lazy?'auto, ':'')+'(max-width: 750px) 94vw, (max-width: 1150px) 46vw, 450px');
 const variants=copies?.map(([w,key])=>`/assets/zinas/kartites/${key}.webp ${w}w`)||[];
 if(!copies&&p.preview)variants.push(`${e(p.preview)} ${p.previewWidth}w`);
 if(!variants.length)return '';
 if((!copies||large)&&(!copies||copies.at(-1)[0]<p.width))variants.push(`${e(p.src)} ${p.width}w`);
 return ` srcset="${variants.join(', ')}" sizes="${sizes}"`;
}
function card(a,i,depth=2,slot=""){
 const p=cover(a),k=a.beat||a.section;
 return `<article class="zn-card"><div class="zn-card-main"><img src="${e(p.src)}"${responsive(p,false,i!==0,slot)} alt="${e(p.alt)}" width="${p.width}" height="${p.height}" decoding="async" ${i?'loading="lazy"':'loading="eager" fetchpriority="high"'}><small>${topics[k]} · ${e(a.kicker||dayShort(a.published))}</small><h${depth}><a class="zn-title-link" href="${articleUrl(a)}">${e(a.title)}</a></h${depth}></div><p>${e(a.lead)}</p><footer>${stamp(a)}${save(a)}</footer></article>`;
}
const grid=(list,depth=2,lead=false)=>!list.length?'':`<div class="zn-grid">${list.map((a,i)=>card(a,lead?i:i+1,depth)).join('')}</div>`;
const refs=links=>links.map(([u,l])=>`<a href="${e(u)}">${e(l)}</a>`).join(' ');
const digest=groups=>groups.slice(0,24).map(g=>`<section><h3>${e(g.label)}${g.at?' · '+dayShort(g.at):''}</h3>${refs(g.links)}</section>`).join('');
function listed(list,d,t){
 const recent=t==='jaunakas',archive=t==='arhivs',daily=t==='dienas-kopsavilkums';
 if(!t)return topSubjects(d)+newscast(d,topics,card,cover);
 if(!list.length)return '<p>Šajā sadaļā vēl nav jaunu rakstu. <a href="/zinas/jaunakas/">Lasīt jaunākās ziņas</a></p>';
 if(daily)return dailyBrief(d,topics,iconPath,card,cover,responsive,compact);
 const feeds=recent?[...d.groups,...d.links]:d.groups.filter(g=>g.section===t||g.beat===t);
 const overview=feeds.length?`<details class="zn-digest"${recent?' open':''}><summary>Latvijas mediju un iestāžu apskats</summary>
 <p>Ārējās saites sakārtotas pēc temata. Laiks pie tēmas rāda jaunākā datētā paziņojuma laiku Latvijā.</p><div class="zn-grid">${digest(feeds)}</div></details>`:'';
 const n=archive?3:recent?9:24;
 const rest=list.slice(n);
 const follow=rest.length?`<ol class="zn-briefs">${rest.map(a=>compact(a,topics,cover(a))).join('')}</ol>`:'';
 return `${grid(list.slice(0,3),2,true)}<!--edition-slot-->${grid(list.slice(3,n))}${overview}${follow}`;
}
export function newsHub(d=combine(),t=''){
 const daily=t==='dienas-kopsavilkums',saved=t==='saglabatie';
 const list=daily?d.daily:(t==='jaunakas'?d.latest:d.all.filter(a=>isIn(a,t)));
 const title=t==='jaunakas'?'Jaunākās ziņas':topics[t]||newsName;
 const intro=focus[t];
 return `<div class="zn${t?'':' zn-paper'}">${header(t,title,d)}
 ${intro?'<p>'+intro+'</p>':''}
 ${scoreboard(d,t)}
 ${saved?`<div data-saved data-nosnippet></div>
 <p>Pie raksta izvēlies “Lasīt vēlāk”. Lai izņemtu rakstu no saraksta, spied “Noņemt”. Ja izdzēsīsi šīs vietnes datus pārlūkā, pazudīs arī saraksts.</p>
 <p><a href="/zinas/jaunakas/">Jaunākās ziņas</a> · <a href="/zinas/arhivs/">Visi raksti</a></p>`:
 `${finder(list,t,cover)}<div data-refresh></div><div data-edition>${listed(list,d,t)}</div>`}
 ${t==='sports'?`<details id="federacijas"><summary>Latvijā atzītās sporta federācijas</summary><div class="zn-grid">${refs(fed.map(([name,id])=>['https://lsfp.lv/sporta_registrs/atzitas_federacijas/'+id,name]))}</div></details>`:''}
 <p role="status" data-save-status></p></div>`;
}
function byline(a){
 const revised=Math.floor(a.updated/60000)>Math.floor(a.published/60000);
 const length=wordCount(a);
 const date=t=>`<time datetime="${new Date(t).toISOString()}" title="Pēc Latvijas laika">${dayTitle(t)}, plkst.&nbsp;${hour(t)}</time>`;
 return `<div class="zn-byline" data-nosnippet>
 <div class="zn-person"><span class="zn-initial" aria-hidden="true">K</span><span><b><a rel="author" href="/redakcijas-politika/#zinas">Kalendārs365</a></b><span>Vietnes īpašnieks <a href="/par-projektu/#silvis-balodis">Silvis Balodis</a></span></span></div>
 <div class="zn-published"><div>Publicēts ${date(a.published)}</div>${revised?'<div>Atjaunināts '+date(a.updated)+'</div>':''}
 <span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>${Math.max(1,Math.ceil(length/200))} min lasīšanai</span></div></div>`;
}
function shareRow(a,u,txt){
 const networks=[
  ['whatsapp','WhatsApp','https://wa.me/?text='+txt],
  ['telegram','Telegram','https://t.me/share/url?url='+u+'&text='+encodeURIComponent(a.title)],
  ['facebook','Facebook','https://www.facebook.com/sharer/sharer.php?u='+u],
 ];
 return `<div class="zn-actions" data-nosnippet role="group" aria-label="Saglabāt vai kopīgot rakstu">
 ${save(a)}
 ${networks.map(([id,label,href])=>`<a class="zn-channel" href="${e(href)}" title="Dalīties · ${label}" aria-label="Dalīties · ${label}" rel="noopener noreferrer" target="_blank"><img src="/assets/zinas/brands/${id}.svg" width="24" height="24" alt="" aria-hidden="true"><span translate="no">${label}</span></a>`).join('')}
 <button type="button" class="share-inline-button" data-share-open="topic" data-share-kind="topic" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/></svg><span>Dalīties</span></button></div>`;
}
function contents(a){
 if(a.body.length<4)return '';
 return `<details class="zn-contents"><summary>Raksta saturs</summary><ol>${a.body.map(([heading],i)=>`<li><a href="#temats-${i+1}">${e(heading)}</a></li>`).join('')}</ol></details>`;
}
// Comparison cells are text, never markup from a feed. Header associations
// survive horizontal scrolling and words in cells don't inflate reading time.
function comparison(table,index){
 if(!table||table.after!==index)return '';
 const {caption,columns,rows,numeric}=table;
 const label=x=>typeof x==='string'&&x.trim()&&x.length<=180;
 const cell=x=>label(x)||Number.isFinite(x);
 if(!label(caption)||!Array.isArray(columns)||columns.length<2||columns.length>6||
  !columns.every(label)||!Array.isArray(rows)||!rows.length||rows.length>32||
  !rows.every(r=>Array.isArray(r)&&r.length===columns.length&&r.every(cell)))return '';
 const head=columns.map(x=>'<th scope="col">'+e(x)+'</th>').join('');
 // Keep native headers for assistive technology. Only the mobile layout needs
 // a visible copy of a column label next to each value.
 const stack=columns.length>=3&&!table.compact;
 const labelFor=i=>stack?'<span class="zn-cell-label" aria-hidden="true" data-column="'+e(columns[i])+'"></span>':'';
 const body=rows.map(([name,...vs])=>'<tr><th scope="row">'+labelFor(0)+e(String(name))+'</th>'+vs.map((x,i)=>'<td>'+labelFor(i+1)+e(String(x))+'</td>').join('')+'</tr>').join('');
 return '<div class="zn-table zn-compare'+(numeric?' zn-numeric':'')+(stack?' zn-stack':table.compact?' zn-compact':'')+'" tabindex="0" role="region" aria-labelledby="zn-data-title"><table><caption id="zn-data-title">'+e(caption)+'</caption><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function utilityIcon(url){
 if(url.includes('laikapstakli'))return 'weather';
 if(url.includes('ziemassvetki'))return 'tree';
 if(url.includes('gada-diena')||url.includes('jaungads'))return 'star';
 if(url.includes('/zinas/sports/'))return 'cup';
 if(url.includes('/zinas/'))return 'news';
 if(/nodoklu|izmaksas/.test(url))return 'wallet';
 return 'calendar';
}
function sourceList(a,photo){
 const tools=toolsFor(a).map(([href,label])=>`<a href="${e(href)}">${art(utilityIcon(href),26)}<span>${e(label)}</span></a>`);
 const references=a.links.map(([href,label])=>{
  const [name,...rest]=label.split(' · '),caption=rest.join(' · ');
  const link=caption?`<b>${e(name)}</b><span>${e(caption)}</span>`:e(name);
  return `<li><a href="${e(href)}"><span>${link}</span></a></li>`;
 });
 return `<section class="zn-sources" aria-labelledby="zn-useful">
 <h2 id="zn-useful">${art('book',30)}Saistītā informācija</h2>
 <div class="zn-reading">
 <nav aria-label="Saistītās lapas">${tools.join('')}</nav>
 <h3 id="zn-citations">Avoti</h3>
 <ol class="zn-references" aria-labelledby="zn-citations">${references.join('')}</ol>
 <div class="zn-source-actions">
 <a href="/labojumi/">${art('report',20)}Ziņot par kļūdu</a>
 <a href="/pilsetas-un-fotografijas/#${e(photo.credit)}">${art('photo',21)}Attēli un licences</a>
 </div></div>${a.auto?'<p class="zn-automation">Raksts sagatavots automātiski.</p>':''}</section>`;
}
function photoCaption(p){
 const label=p.illustration?'Ilustrācija':'Arhīva foto';
 const description=p.alt.replace(/, ilustratīvs foto\.$/iu,'.').replace(/\s*Ilustratīvs foto\.$/iu,'').trim();
 const credit=p.author?` <a href="/pilsetas-un-fotografijas/#${e(p.credit)}">${e(p.author)}</a>`:'';
 return `<p class="zn-credit" id="zn-caption">${label}. ${e(description)}${/[.!?]$/u.test(description)?'':'.'}${credit}</p>`;
}
// Only the immutable editorial copy is prepared. The release time, scores,
// applications, events and nearby stories still use the current snapshot.
export function storyParts(a){
 const inline=paragraphs(a);
 return {lead:inline(a.lead),body:`${contents(a)}${a.body.map(([h,...ps],i)=>'<h2 id="temats-'+(i+1)+'">'+e(h)+'</h2>'+ps.map(x=>'<p>'+inline(x)+'</p>').join('')+comparison(a.comparison,i+1)).join('')}${a.detail?`<section class="zn-detail"><h3>${e(a.detail[0])}</h3><p>${inline(a.detail[1])}</p></section>`:''}`};
}
export function story(a,d,prepared){
 const p=cover(a),u=encodeURIComponent('https://kalendars365.lv'+articleUrl(a)),txt=encodeURIComponent(a.title+' ')+u;
 const more=related(a,d.all,3,prepared?.weights),parts=prepared||storyParts(a);
 return `<div class="zn">${header(a.section,null,d,a.beat)}<article class="zn-story"><small>${e(a.kicker)}</small><h1>${e(a.title)}</h1>
 ${byline(a)}${shareRow(a,u,txt)}
 <span role="status" data-save-status></span><p class="zn-lead">${parts.lead}</p><img src="${e(p.src)}"${responsive(p,true)} fetchpriority="high" width="${p.width}" height="${p.height}" alt="${e(p.alt)}" aria-describedby="zn-caption">${photoCaption(p)}
 ${matchReport(a,d)}${application(a,d.now)}${programme(a,d.now)}${parts.body}${cityForecast(a.met)}
 ${sourceList(a,p)}</article>
 <!--edition-slot-->${more.length?'<h2>Lasi arī</h2>'+grid(more,3):''}</div>`;
}
