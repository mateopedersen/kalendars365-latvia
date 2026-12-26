import {topics,iconPath} from './content.mjs';
import {art} from './press-art.mjs';
import {beats,topicUrl,dayKey,timeZone} from './topics.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

const sections=[
 ['Latvijā',['latvija','novadi','sabiedriba','drosiba','satiksme']],
 ['Pasaulē un biznesā',['pasaule','ukraina','ekonomika','tehnologijas','zinatne']],
 ['Ikdienai',['laikapstakli','vide','veseliba','izglitiba','noderigi']],
 ['Kultūra un atpūta',['kultura','izklaide','brivais-laiks','svetki','sports']]
];
const competitions=[
 ['Komandu sports',['hokejs','basketbols','nba','futbols','handbols','volejbols','florbols']],
 ['Ziemas sporta veidi',['biatlons','renes-sports','ziemas-sports']],
 ['Individuālie sporta veidi',['teniss','vieglatletika','peldesana','cinas-sports','sahs']],
 ['Trasē un ārpus tās',['ritenbrauksana','motoru-sports','citi-sporta-veidi']]
];
const quick=['jaunakas','latvija','sports','pasaule','ekonomika','satiksme','kultura','laikapstakli'];
const sportQuick=['basketbols','nba','futbols','handbols','hokejs','volejbols','florbols'];
const icons={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
 save:'<path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z"/>',
 digest:'<path d="M4 19V4h14v15a2 2 0 0 0 4 0V8h-4m2 13H6a2 2 0 0 1-2-2M8 9h6M8 13h6M8 17h3"/>',
 arrow:'<path d="m6 9 6 6 6-6"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'
};
const symbol=k=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9">${icons[k]}</svg>`;
const icon=(k,lazy=false)=>`<img src="${iconPath(k)}?v=20261225" width="28" height="28" alt=""${lazy?' loading="lazy"':''}>`;
function counts(d){
 const n=Object.create(null);
 for(const a of d.all){
  for(const k of new Set([a.section,a.beat,...(a.tags||[])]))if(k)n[k]=(n[k]||0)+1;
  if(a.kind==='guide')n.noderigi=(n.noderigi||0)+1;
 }
 return n;
}
function groups(key,label,list,n,current){
 return `<div class="zn-section-set" data-topic-set="${key}"><p>${label}</p>
 <div class="zn-columns">${list.map(([name,keys])=>`<div data-topic-group><strong>${name}</strong>
 ${keys.filter(k=>n[k]).map(k=>`<a href="${topicUrl(k)}" data-topic="${k}"${current(k)}>${icon(k,true)}<span>${topics[k]}</span><small>${n[k]||0}</small></a>`).join('')}</div>`).join('')}</div></div>`;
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
 const nav=sports?`<a href="/zinas/sports/">Sports</a>${beat||beats[t]?' › '+e(topics[key]):''}`:crumbs;
 const picks=sportQuick.includes(key)||!beats[key]?sportQuick:[key,...sportQuick.slice(0,-1)];
 return `<div class="zn-mast">
 <nav class="zn-breadcrumbs" aria-label="Ziņu navigācija"><a href="/">Sākums</a> › <a href="/zinas/">Ziņas</a>${nav?' › '+nav:!title&&t?' › <a href="'+topicUrl(t)+'">'+e(topics[t])+'</a>':''}</nav>
 <div class="zn-utilities"><a href="/zinas/dienas-kopsavilkums/"${current('dienas-kopsavilkums')}>${symbol('digest')}<span>Dienas kopsavilkums</span></a>
 <a href="/zinas/saglabatie/"${current('saglabatie')}>${symbol('save')}<span>Lasīt vēlāk</span><b data-saved-count hidden></b></a></div>
 </div>
 ${front?masthead(title,d):''}
 <nav class="zn-departments" aria-label="Ziņu sadaļas">
 <div class="zn-quick">${quick.map(k=>`<a href="${topicUrl(k)}"${show(k)}>${k==='jaunakas'?'<img src="/assets/category-art/clock.svg" alt="" width="26" height="26">':front?art(k,23):icon(k)}<span>${topics[k]}</span></a>`).join('')}</div>
 <details class="zn-all" data-topics id="sporta-veidi">
 <summary>${symbol('grid')}<span><span>Visas </span>tēmas</span>${symbol('arrow')}</summary>
 <div class="zn-menu"><div class="zn-menu-row"><label hidden data-topic-field>${symbol('search')}<input type="search" data-topic-search autocomplete="off" placeholder="Meklēt tēmu vai sporta veidu" aria-label="Meklēt tēmu vai sporta veidu"></label>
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
 <a href="/zinas/sports/#sporta-veidi" data-sport-list>Visi sporta veidi ${symbol('arrow')}</a></nav>`:''}`;
}
