import {art} from './press-art.mjs';
import datasets from './datasets.cjs';
import {articleUrl,topicUrl,dayShort,allTopics} from './topics.mjs';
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
const illustrations={
 'Visi':'visi','Maciņš':'macins','Uzņēmumi':'uznemumi','Enerģētika':'energija','Mājoklis':'majoklis','Budžets':'budzets','Lauki':'lauki',
 'Mūzika':'muzika','Kino un TV':'kino','Skatuve':'skatuve','Muzeji':'muzeji','Literatūra':'literatura','Cilvēki':'izklaide','Ekrānā':'kino','Pasākumi':'pasakumi',
 'Autobusi':'autobusi','Vilcieni':'vilcieni','Autoceļi':'autoceli','Ierobežojumi':'ierobezojumi','Lidojumi':'lidojumi',
 'Pastaigas':'pastaigas','Ģimenei':'sabiedriba','Kultūra':'kultura','Sports':'sports','Ziemassvētki':'egle','Jaunais gads':'saluts','Svētku transports':'satiksme',
 'Kosmoss':'kosmoss','Pētniecība':'petnieciba','Atklājumi':'atklajumi','Rīga':'riga','Kurzeme':'kurzeme','Vidzeme':'vidzeme','Zemgale':'zemgale','Latgale':'latgale'
};
const tile=(label,id,count)=>`<button type="button" data-lane="${id}" aria-pressed="${id===''}"><img src="/assets/zinas/temas/${illustrations[label]}.svg" width="36" height="36" alt=""><span>${label}</span><small>${count}</small></button>`;
// Cropping follows the original photo, since thumbnail URLs are hashed.
const highSubjects=new Set([
 'vija-celmina-2023.jpg','zerars-galans.jpg','antoniu-guterress-cop30.jpg','edgars-tavars.jpg',
 'dziedatajs-dons.jpg','ostapenko.jpg','zagars.jpg','lebrons.jpg','zemgus.jpg',
 'dzenifera-lopesa.jpg','intars-busulis.jpg','gints-zilbalodis-londona.jpg',
 'volejbola-piespele.jpg','tiesnesi.jpg','mobilo-sakaru-tornis.jpg',
 'tornis-800.webp','clock-960.webp','flowers-960.webp'
]);
function thumbnail(photo,large=false){
 if(!photo)return '';
 const copies=datasets.previews[photo.src];
 const mini=large&&copies?.length>1?copies[1]:copies?.[0];
 const src=mini?'/assets/zinas/kartites/'+mini[1]+'.webp':photo.preview||photo.src;
 const filename=photo.src.slice(photo.src.lastIndexOf('/')+1);
 const focus=highSubjects.has(filename)?'zn-portrait':filename==='doma-pulkstenis-1200.webp'?'zn-clock-face':'';
 return `<img${focus?' class="'+focus+'"':''} width="${large?236:86}" height="${large?163:70}" loading="lazy" decoding="async" alt="" src="${e(src)}">`;
}
export function finder(list,t,cover){
 const groups=(lanes[t]||[]).map(([label,re])=>[label,re,list.filter(a=>fits(a,re)).length]).filter(([, ,n])=>n);
 const labels=groups.map(([label,,count],i)=>tile(label,i,count));
 return `${t?`<div class="zn-find"><label><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/></svg><input type="search" data-zn-search placeholder="Meklēt šajā sadaļā" aria-label="Meklēt rakstos"></label><nav aria-label="Raksti un plūsmas"><a href="/zinas/arhivs/"><img src="/assets/zinas/temas/arhivs.svg" width="25" height="25" alt="">Visi raksti</a><a href="/zinas/noderigi/"><img src="/assets/zinas/temas/noderigi.svg" width="25" height="25" alt="">Noderīgi</a><a href="/zinas/rss.xml">${art('rss',20)}RSS</a></nav></div>`:''}
 ${labels.length?`<nav class="zn-lanes" aria-label="Atlasīt rakstus">${tile('Visi','',list.length)}${labels.join('')}</nav>`:''}
 <div data-results hidden><div class="zn-line"><h2 data-matches role="status"></h2><button type="button" data-cancel>Rādīt visu</button></div><div data-found></div></div>
 <template data-index>${list.map(a=>`<a data-days="${e([a.kicker,allTopics[a.section],allTopics[a.beat],a.slug,...(a.tags||[]).map(t=>allTopics[t]),...(a.body||[]).map(row=>row[0])].filter(Boolean).join(' '))}" data-tags="${groups.map(([,r],i)=>fits(a,r)?i:'').filter(i=>i!=='').join(' ')}" href="${articleUrl(a)}">${thumbnail(cover(a),true)}<span>${e(a.title)} <small>${e(a.lead)}</small></span></a>`).join('')}</template>`;
}
export function compact(a,topics,photo){
 const label=topics[a.beat||a.section];
 return `<li><div class="zn-entry"><span><small><b>${e(label)}</b><time datetime="${new Date(a.published).toISOString()}">${dayShort(a.published)}</time></small><a class="zn-title-link" href="${articleUrl(a)}">${e(a.title)}</a></span>${thumbnail(photo)}</div></li>`;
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
 <aside class="zn-rail" aria-labelledby="zn-latest"><h2 id="zn-latest">${art('news',32)}<a href="/zinas/jaunakas/">Jaunākās ziņas</a></h2><ol>${side.map(a=>compact(a,topics,cover(a))).join('')}</ol><a class="zn-more" href="/zinas/jaunakas/">Visas jaunākās ziņas</a></aside>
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
   <div class="zn-deskbar"><h2 id="desk-${main}"><a href="${topicUrl(main)}">${art(main,32)}${topics[main]}</a></h2>
   ${paths.map(k=>`<a href="${topicUrl(k)}"><img src="/assets/zinas/temas/${k}.svg" alt="" loading="lazy" width="24" height="24">${topics[k]}</a>`).join('')}</div>
   <div class="zn-columns-news">${batch.map((a,i)=>card(a,i+1,3,'auto, (max-width:760px) 94vw, 430px')).join('')}</div></section>`;
 }).join('');
 return issue+'<!--edition-slot-->'+departments+`<nav class="zn-more-links" aria-label="Ziņu arhīvs un plūsmas"><a href="/zinas/arhivs/">${art('news')}Visi raksti</a><a href="/zinas/noderigi/">${art('book')}Noderīgi</a><a href="/redakcijas-politika/#zinas">${art('book',22)}Kā veidojam ziņas</a><a href="/kontakti/">Kontakti</a><a href="/zinas/rss.xml">${art('rss',22)}RSS</a></nav>`;
}
