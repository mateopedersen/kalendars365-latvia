import {topics,iconPath} from './content.mjs';
import {officialLinks} from './federations.mjs';
import {beats,topicUrl,dayKey,timeZone} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

const sections=[
 ['Latvijā',['latvija','novadi','sabiedriba','drosiba','satiksme']],
 ['Pasaulē un biznesā',['pasaule','ukraina','ekonomika','tehnologijas','zinatne']],
 ['Ikdienai',['laikapstakli','vide','veseliba','izglitiba','noderigi']],
 ['Kultūra un atpūta',['kultura','izklaide','brivais-laiks','svetki','sports']]
];
const competitions=[
 ['Komandu spēles',['hokejs','futbols','handbols','volejbols','florbols']],
 ['Laukumā un pie galda',['basketbols','nba','teniss','sahs']],
 ['Trasē un sniegā',['biatlons','renes-sports','ziemas-sports','motoru-sports','ritenbrauksana']],
 ['Individuālie sporta veidi',['vieglatletika','peldesana','cinas-sports','citi-sporta-veidi']]
];
const quick=['jaunakas','latvija','sports','pasaule','ekonomika','satiksme','kultura','laikapstakli'];
const sportQuick=['basketbols','nba','futbols','handbols','hokejs','volejbols','florbols'];
const icons={
 grid:'<g stroke="none" fill="currentColor"><rect x="2" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="9" height="3" rx="1.3"/><rect x="13" y="8" width="9" height="3" rx="1.3"/><rect x="2" y="14" width="20" height="2.6" rx="1.3"/><rect x="2" y="19" width="14" height="2.6" rx="1.3"/></g>',
 close:'<path d="M5 5l14 14M5 19 19 5"/>',
 home:'<path fill="#f4e0dc" d="M5 10v10h5v-6h4v6h5V10L12 4Z"/><path d="M2 12 12 3l10 9M17 7V4"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'
};
const symbol=k=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9">${icons[k]}</svg>`;
const icon=(k,lazy=false)=>`<img src="${iconPath(k)}" width="34" height="34" alt=""${lazy?' loading="lazy"':''}>`;
function counts(d){
 const result=Object.fromEntries(Object.keys(topics).map(k=>[k,0]));
 for(const a of d.all){
  const categories=new Set([a.section,a.beat,...(a.tags||[])]);
  if(a.beat==='nba')categories.add('basketbols');
  for(const k of categories)if(Object.hasOwn(result,k))result[k]++;
 }
 result.jaunakas=result.arhivs=d.all.length;
 result.noderigi=d.all.reduce((n,a)=>n+Number(a.kind==='guide'),0);
 return result;
}
function groups(key,label,list,n,current){
 return `<div class="zn-section-set" data-topic-set="${key}"><p>${label}</p>
 <div class="zn-columns">${list.map(([name,keys])=>`<div data-topic-group><strong>${name}</strong>
 ${keys.filter(k=>n[k]).map(k=>`<a href="${topicUrl(k)}" data-topic="${k}"${current(k)}>${icon(k,true)}<span>${topics[k]}</span><small>${n[k]||0}</small></a>`).join('')}</div>`).join('')}</div>${key==='sport'?officialLinks():''}</div>`;
}
const paperDay=new Intl.DateTimeFormat('lv-LV',{timeZone,weekday:'long',year:'numeric',month:'long',day:'numeric'});
function masthead(title,d){
 const date=paperDay.format(d.now);
 return `<header class="zn-top zn-titlepage">
 <div><time datetime="${dayKey(d.now)}">${e(date[0].toLocaleUpperCase('lv-LV')+date.slice(1))}</time>
 <h1>${e(title)}</h1></div>
 <img alt="" width="520" height="102" src="/assets/zinas/riga.svg" decoding="async">
 <label for="meklet-zinas">${symbol('search')}<input id="meklet-zinas" type="search" data-zn-search placeholder="Meklēt ziņās" aria-label="Meklēt visās ziņās"></label>
 </header>`;
}
export function header(t,title,d,beat){
 const front=!t&&!!title;
 const sports=t==='sports'||Object.hasOwn(beats,t),key=beat||t;
 const current=k=>k===key?` aria-current="${title?'page':'location'}"`:'';
 const show=k=>k==='sports'&&sports&&k!==key?' class="zn-parent"':current(k);
 const tally=counts(d);
 const crumbs=title&&t&&t!=='sports'&&!beats[t]?e(topics[t]):'';
 const separator='<span aria-hidden="true">/</span>';
 const nav=sports?`<a href="/zinas/sports/">Sports</a>${beat||beats[t]?separator+e(topics[key]):''}`:crumbs;
 const picks=sportQuick.includes(key)||!beats[key]?sportQuick:[key,...sportQuick.slice(0,-1)];
 return `<div class="zn-mast">
 <nav class="zn-breadcrumbs" aria-label="Ziņu navigācija"><a href="/">${symbol('home')}Sākums</a>${separator}<a href="/zinas/">Ziņas</a>${nav?separator+nav:!title&&t?separator+'<a href="'+topicUrl(t)+'">'+e(topics[t])+'</a>':''}</nav>
 <div class="zn-utilities"><a href="/zinas/dienas-kopsavilkums/"${current('dienas-kopsavilkums')}>${icon('dienas-kopsavilkums')}<span>Dienas kopsavilkums</span></a>
 <a href="/zinas/saglabatie/"${current('saglabatie')}>${icon('saglabatie')}<span>Lasīt vēlāk</span><b data-saved-count hidden></b></a></div>
 </div>
 ${front?masthead(title,d):''}
 <nav class="zn-departments" aria-label="Ziņu sadaļas">
 <div class="zn-quick">${quick.map(k=>`<a href="${topicUrl(k)}"${show(k)}>${icon(k)}<span>${topics[k]}</span></a>`).join('')}</div>
 <details class="zn-all" data-topics id="sporta-veidi">
 <summary>${symbol('grid')}${symbol('close')}<span><span>Visas </span>tēmas</span></summary>
 <div class="zn-menu" data-open-set="${sports?'sport':'main'}">
 <div class="zn-menu-row"><div data-topic-tabs role="group" aria-label="Tēmu grupas" hidden>
 <button type="button" data-topic-tab="main">Ziņu tēmas</button>
 <button type="button" data-topic-tab="sport">Sporta veidi</button></div>
 <label hidden data-topic-field>${symbol('search')}<input type="search" data-topic-search autocomplete="off" placeholder="Meklēt tēmu vai sporta veidu" aria-label="Meklēt tēmu vai sporta veidu"></label>
 <a href="/zinas/arhivs/">Visi raksti</a></div>
 ${groups('main','Ziņu tēmas',sections,tally,current)}
 ${groups('sport','Sporta veidi',competitions,tally,current)}
 <p hidden data-topic-empty role="status">Tēma nav atrasta. Pamēģini īsāku nosaukumu.</p>
 </div></details>
 </nav>
 ${title&&!front?`<header class="zn-top"><h1>${e(title)}</h1></header>`:''}
 ${sports&&title?`<nav class="zn-sports" aria-label="Sporta veidi">
 <a href="/zinas/sports/"${current('sports')}>Viss sports</a>
 ${picks.map(k=>`<a href="${topicUrl(k)}"${current(k)}>${icon(k)}${topics[k]}</a>`).join('')}
 <a href="/zinas/sports/#sporta-veidi" data-sport-list>Visi sporta veidi</a></nav>`:''}`;
}
