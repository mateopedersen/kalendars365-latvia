import {art} from './press-art.mjs';
import datasets from './datasets.cjs';
import {articleUrl,topicUrl,dayShort} from './topics.mjs';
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
 return `${t?`<div class="zn-find"><label><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/></svg><input type="search" data-zn-search placeholder="${t?'Meklēt šajā sadaļā':'Meklēt visās ziņās'}" aria-label="Meklēt rakstos"></label><a href="/zinas/arhivs/">Visi raksti</a><a href="/zinas/noderigi/">Noderīgi</a><a href="/zinas/rss.xml">RSS</a></div>`:''}
 ${labels.length?`<nav class="zn-bar zn-lanes" aria-label="Atlasīt rakstus"><button type="button" data-lane="" aria-pressed="true">Visi</button>${labels.join('')}</nav>`:''}
 <div data-results hidden><div class="zn-line"><h2 data-matches role="status"></h2><button type="button" data-cancel>Rādīt visu</button></div><div data-found></div></div>
 <template data-index>${list.map(a=>`<a data-days="${e(a.kicker||'')}" data-tags="${groups.map(([,r],i)=>fits(a,r)?i:'').filter(i=>i!=='').join(' ')}" href="${articleUrl(a)}">${e(a.title)}<small>${e(a.lead)}</small></a>`).join('')}</template>`;
}
export function compact(a,topics,photo){
 const label=topics[a.beat||a.section];
 const mini=photo&&datasets.previews[photo.src]?.[0];
 const portrait=photo&&/\/(?:dziedatajs-dons|ostapenko|zagars|lebrons|zemgus)\.jpg$/.test(photo.src);
 const thumb=mini?`<img${portrait?' class="zn-portrait"':''} width="86" height="70" loading="lazy" decoding="async" alt="" src="/assets/zinas/kartites/${mini[1]}.webp">`:'';
 return `<li><a href="${articleUrl(a)}"><span><small><b>${e(label)}</b><time datetime="${new Date(a.published).toISOString()}">${dayShort(a.published)}</time></small>${e(a.title)}</span>${thumb}</a></li>`;
}
export function newscast(d,topics,card,cover){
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
 const next=take(d.latest.filter(a=>a.section!==first[0]?.section),1);
 next.push(...take(d.latest.filter(a=>a.section!==first[0]?.section&&a.section!==next[0]?.section),1));
 if(next.length<2)next.push(...take(d.latest,2-next.length));
 const side=take(d.latest,6,false);
 const lineup=take(d.latest,4);
 const frontCard=(a,main=false)=>card(a,main?0:1,2,main?'(max-width:760px) 95vw, (max-width:1090px) 61vw, (max-width:1390px) 45vw, 615px':'auto, (max-width:760px) 32vw, 290px');
 const issue=`<div class="zn-front">
 <div class="zn-feature">${first.map(a=>frontCard(a,true)).join('')}</div>
 <div class="zn-support">${next.map(a=>frontCard(a)).join('')}</div>
 <aside class="zn-rail" aria-labelledby="zn-latest"><h2 id="zn-latest">${art('news',32)}Jaunākās ziņas</h2><ol>${side.map(a=>compact(a,topics,cover(a))).join('')}</ol><a class="zn-more" href="/zinas/jaunakas/">Visas jaunākās ziņas ${art('arrow',20)}</a></aside>
 </div>
 ${lineup.length?`<div class="zn-lineup">${lineup.map(a=>frontCard(a)).join('')}</div>`:''}`;
 const blocks=[['latvija','novadi','sabiedriba','drosiba'],['sports'],['pasaule','ukraina'],['ekonomika','satiksme'],['kultura','izklaide'],['zinatne','tehnologijas'],['svetki','brivais-laiks'],['vide','laikapstakli'],['izglitiba','veseliba']];
 const departments=blocks.map(keys=>{
  const batch=take(d.all.filter(a=>keys.includes(a.section)),3);
  if(!batch.length)return '';
  const active=keys.filter(k=>d.all.some(a=>a.section===k||a.tags?.includes(k)));
  const main=active[0];
  const paths=active.slice(1);
  if(main==='sports')paths.push(...['hokejs','basketbols','nba','futbols','handbols'].filter(k=>d.all.some(a=>a.beat===k)));
  return `<section class="zn-desk" aria-labelledby="desk-${main}">
   <div class="zn-deskbar"><h2 id="desk-${main}"><a href="${topicUrl(main)}">${art(main,32)}${topics[main]}${art('arrow',21)}</a></h2>
   ${paths.map(k=>`<a href="${topicUrl(k)}">${topics[k]}</a>`).join('')}</div>
   <div class="zn-columns-news">${batch.map((a,i)=>card(a,i+1,3,'auto, (max-width:760px) 94vw, 430px')).join('')}</div></section>`;
 }).join('');
 return issue+'<!--edition-slot-->'+departments+`<nav class="zn-more-links" aria-label="Ziņu arhīvs un plūsmas"><a href="/zinas/arhivs/">${art('news')}Visi raksti</a><a href="/zinas/noderigi/">${art('book')}Noderīgi</a><a href="/zinas/rss.xml">${art('rss',22)}RSS</a></nav>`;
}
