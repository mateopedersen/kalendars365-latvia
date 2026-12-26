import {articleUrl,topicUrl,dayShort,hour,dayKey} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

// Thematic shortcuts are only shown for real results in the current edition.
const lanes={
 ekonomika:[['Maciņš',/nodok|maksājum|alga|pensij|pabalst|cen[ua]|eiro mēnesī|kredīt/],['Uzņēmumi',/uzņēm|eksport|biznes|investīc|rūpniec/],['Enerģētika',/enerģ|elektr|siltum|gāz[ei]/],['Mājoklis',/mājok|dzīvok|nekustam|īrniek/],['Budžets',/budžet|ieņēmum|izdevum/],['Lauki',/lauksaim|zemniek|saimniecīb/]],
 kultura:[['Mūzika',/mūzik|koncert|dzied|dziesm|eirovīzij/],['Kino un TV',/kino|film|seriāl|televīzij|ekrān|raidījum/],['Skatuve',/izrād|teātr|balet|opera/],['Muzeji',/izstād|muzej|ekspozīcij/],['Literatūra',/grāmat|lasītāj|dzej|romān/]],
 izklaide:[['Cilvēki',/intervij|māksliniek|aktier|dzied|dzejnie|komponist|režisor/],['Mūzika',/mūzik|koncert|dziesm|eirovīzij/],['Ekrānā',/kino|film|seriāl|televīzij|ekrān|raidījum/],['Pasākumi',/rīk[ao]|ielūg|ielūdz|svin|izstād|ball[eē]/]],
 satiksme:[['Autobusi',/autobus|trolej/],['Vilcieni',/vilcien|dzelzceļ/],['Autoceļi',/autoceļ|remont|asfalt|segum|šosej/],['Ierobežojumi',/ierobežo|slēg[st]|satiksmes izmaiņ/],['Lidojumi',/lidost|avioreis|lidmašīn/]],
 'brivais-laiks':[['Pastaigas',/pastaig|pārgāj|tak[auā]|tūrism/],['Ģimenei',/ģimen|bērn/],['Kultūra',/izstād|muzej|koncert|teātr/],['Sports',/maraton|skrējien|spēl[eē]|sacensīb/]],
 svetki:[['Ziemassvētki',/ziemassvēt|ziemsvēt/],['Jaunais gads',/jaun[oaā] gad|jaungad|gadumij|vecgada/],['Svētku transports',/autobus|tramvaj|satiks|vilcien|pārvadā/]],
 zinatne:[['Kosmoss',/misij[auā]|kosmos|astronom|orbīt|mēness|planēt/],['Pētniecība',/zinātn|pētniek|laboratorij/],['Atklājumi',/atklāj|atklāt|atklās/]],
 novadi:[['Rīga',/\brīg(?:ā|as|a|u)(?:\s|[,.])/],['Kurzeme',/liepāj|ventspil|tals|tukum|kuldīg|kurzem/],['Vidzeme',/ogr[eē]|cēs[iu]|vidzem|valmier|siguld/],['Zemgale',/jelgav|bausk|iecav|zemgal|jēkabpil/],['Latgale',/rēzekn|daugavpil|latgal|rāzn/]],
};
export const fits=(a,re)=>re.test((a.title+' '+a.lead).toLowerCase());
export function finder(list,t){
 const groups=(lanes[t]||[]).filter(([,re])=>list.some(a=>fits(a,re)));
 const labels=groups.map(([label],i)=>`<button type="button" data-lane="${i}" aria-pressed="false">${label}</button>`);
 return `<div class="zn-find"><label><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/></svg><input type="search" data-zn-search placeholder="${t?'Meklēt šajā sadaļā':'Meklēt visās ziņās'}" aria-label="Meklēt rakstos"></label><a href="/zinas/arhivs/">Visi raksti</a><a href="/zinas/noderigi/">Noderīgi</a><a href="/zinas/rss.xml">RSS</a></div>
 ${labels.length?`<nav class="zn-bar zn-lanes" aria-label="Atlasīt rakstus"><button type="button" data-lane="" aria-pressed="true">Visi</button>${labels.join('')}</nav>`:''}
 <div data-results hidden><div class="zn-line"><h2 data-matches role="status"></h2><button type="button" data-cancel>Rādīt visu</button></div><div data-found></div></div>
 <template data-index>${list.map(a=>`<a data-days="${e(a.kicker||'')}" data-tags="${groups.map(([,r],i)=>fits(a,r)?i:'').filter(i=>i!=='').join(' ')}" href="${articleUrl(a)}">${e(a.title)}<small>${e(a.lead)}</small></a>`).join('')}</template>`;
}
export function compact(a,topics,now){
 const label=topics[a.beat||a.section],short=dayKey(a.updated)===dayKey(now)?hour(a.updated):dayShort(a.updated);
 return `<li><a href="${articleUrl(a)}"><small><time datetime="${new Date(a.updated).toISOString()}">${a.auto?short:dayShort(a.updated)}</time> · ${e(label)}</small>${e(a.title)}</a></li>`;
}
export function newscast(d,topics,grid,card,cover,iconPath){
 const used=new Set(),pictures=new Set();
 const take=(seq,n,pick=true)=>{
  const out=[];
  for(const unique of pick?[true,false]:[false]){
   for(const a of seq){
    if(out.length===n)break;
    if(used.has(a.slug))continue;
    const img=cover(a).src;
    if(unique&&pictures.has(img))continue;
    pictures.add(img);used.add(a.slug);out.push(a);
   }
  }
  return out;
 };
 const first=take(d.latest,1);
 // Lead with the newest update, then vary the photo and subject.
 const leads=[...first,...take(d.latest.filter(a=>a.section!==first[0]?.section),1)];
 const small=take(d.latest.filter(a=>!leads.some(b=>b.section===a.section)),3);
 const side=take(d.latest,7,false);
 const issue=`<div class="zn-front"><div><div class="zn-pair">${leads.map((a,i)=>card(a,i,2)).join('')}</div><div class="zn-trio">${small.map((a,i)=>card(a,i+2,2)).join('')}</div></div>
 <aside class="zn-rail"><h2><span></span> Jaunākās ziņas</h2><ol>${side.map(a=>compact(a,topics,d.now)).join('')}</ol><a href="/zinas/jaunakas/">Visas jaunākās ziņas →</a></aside></div>`;
 const blocks=[['latvija','novadi','sabiedriba','drosiba'],['sports'],['pasaule','ukraina'],['ekonomika','satiksme'],['kultura','izklaide'],['zinatne','tehnologijas'],['svetki','brivais-laiks'],['vide','laikapstakli'],['izglitiba','veseliba']];
 return issue+'<!--edition-slot-->'+blocks.map(keys=>{
  const batch=take(d.all.filter(a=>keys.includes(a.section)),3);
  if(!batch.length)return '';
  const active=keys.filter(k=>d.all.some(a=>a.section===k||a.tags?.includes(k)));
  return `<section class="zn-block"><div class="zn-line"><h2><a href="${topicUrl(active[0])}"><img src="${iconPath(active[0])}?v=20261225" alt="" width="40" height="40">${topics[active[0]]}</a></h2>${active.slice(1).map(k=>`<a href="${topicUrl(k)}">${topics[k]} →</a>`).join('')}<a href="${topicUrl(active[0])}">Vairāk →</a></div>${grid(batch,3)}</section>`;
 }).join('')+'<div class="zn-bar"><a href="/zinas/arhivs/">Skatīt visu ziņu arhīvu →</a></div>';
}

