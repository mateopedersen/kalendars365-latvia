// A standalone, script-free chart for each VZD reference point. No third-party
// image requests and no live API calls when a crawler requests an illustration.
import datasets from './datasets.cjs';
import {ancestors,nearest,portrait,kindName} from './places.mjs';
import {et,num,daylight,duration,dateKey,dayBounds,shortTime,sunlightYear} from '../../assets/laiks/core.mjs';
import {visualTitle,visualCaption,visualSize,visualPath} from '../../assets/laiks/visual.mjs';

const {geo,stations}=datasets;
const every=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
const monthNames=['Jan','Feb','Mar','Apr','Mai','Jūn','Jūl','Aug','Sep','Okt','Nov','Dec'];
const text=(x,y,s,font,fill='#182f40',weight=600,anchor='start')=>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${font}" font-weight="${weight}" text-anchor="${anchor}">${et(s)}</text>`;
const tile=(x,y,w,h,r,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const defs=`<defs>
 <linearGradient id="sky" x1="0%" y1="0%" x2="92%" y2="50%"><stop stop-color="#fff6e7"/><stop offset=".38" stop-color="#fee9d4"/><stop offset=".82" stop-color="#b8dede"/><stop offset="1" stop-color="#87bfce"/></linearGradient>
 <linearGradient id="lake" x2="0" y2="1"><stop stop-color="#5e9aad"/><stop offset="1" stop-color="#31617b"/></linearGradient>
 <linearGradient id="fall" x2=".2" y2="1"><stop stop-color="#4d9eb8"/><stop offset="1" stop-color="#166387"/></linearGradient>
 <radialGradient id="sun" cx=".32" cy=".27" r=".74"><stop stop-color="#fffbc5"/><stop offset=".58" stop-color="#ffc14a"/><stop offset="1" stop-color="#e96a28"/></radialGradient>
 <linearGradient id="cloud" x2="0" y2="1"><stop stop-color="white"/><stop offset=".5" stop-color="#f7fdfc"/><stop offset="1" stop-color="#afcfdd"/></linearGradient>
 <path id="pine" d="M0 0 -1 -4 -14 -4 -6 -16 -12 -16 -4 -29 -9 -29 0 -49 10 -29 5 -29 12 -16 7 -16 15 -4 2 -4 2 0Z"/>
 <path id="drop" d="M0 0Q-13 16-6 21C2 28 12 19 5 8Z"/>
 <path id="cloud-shape" d="M-87 26a32 32 0 0 1-2-64 56 56 0 0 1 107-11 39 39 0 0 1 56 19c49-10 56 56 12 56Z"/>
</defs>`;

function weatherIcon(){
 return `<g transform="translate(755 136)">
  ${dot(0,0,121,'#fff6d64d')}${dot(0,0,96,'#fff6d671')}
  ${every(14,i=>`<path transform="rotate(${(i*360/14).toFixed(2)})" d="M0 -87v-15" stroke="#f8a444" stroke-width="7" stroke-linecap="round"/>`)}
  ${dot(0,0,70,'url(#sun)')}
  <path d="M-47-29Q-19-64 21-45" stroke="#fff6c8" stroke-width="6" stroke-linecap="round" opacity=".85" fill="none"/>
  <g transform="translate(-49 62) scale(.89)">
   <use href="#cloud-shape" fill="#59889b" opacity=".24" y="7"/>
   <use href="#cloud-shape" fill="url(#cloud)" stroke="#fff" stroke-width="2"/>
   <path d="M-78 -36A46 46 0 0 1-2-61" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>
   ${every(3,i=>`<use transform="translate(${i*46-54} ${i===1?55:37}) rotate(22)" href="#drop" fill="url(#fall)"/>`)}
  </g>
 </g>`;
}

function locator(p) {
 const [x,y]=geo.points[p.slug];
 const coord=n=>n.toFixed(4).replace('.',',')+'°';
 return `<g transform="translate(903 19) scale(.448)">
  <path d="${geo.land}" fill="#448397" transform="translate(0 8)" opacity=".42"/>
  <path d="${geo.land}" fill="#26566a" stroke="#fbfff9" stroke-width="5"/>
  <g transform="translate(${x} ${y}) scale(1 ${y<96?-1:1})">
   ${dot(0,0,30,'#ffffff59')}${dot(0,0,11,'#fff9df')}
   <path d="M0 0C-9-14-47-43-47-74a47 47 0 1 1 94 0C47-43 9-14 0 0Z" fill="#a71f3a" stroke="#fff" stroke-width="6"/>
   ${dot(0,-75,17,'#fff5d9')}
  </g>
 </g>${text(1075,250,coord(p.lat)+' Z  ·  '+coord(p.lon)+' A',21,'#183e54',650,'middle')}`;
}

function riga(){
 // Daugava, the distinctive high spire of St Peter's and the railway bridge.
 return `<g transform="translate(672 352) scale(.9 .62)" fill="#24475b">
 <path d="M-219 0v-42h38l18-21h40v21h31v-32h57v74M-139 -41v-28h6v-16l4-30 4 30v16h6v28"/>
 <path d="M-72 0v-61l8-12v-15l-3-4 8-13v-9l-3-4 8-13 4-44 4 44 8 13-3 4v9l8 13-3 4v15l8 12v61"/>
 ${dot(-50,-173,3,'#ffc064')}
 <path d="M12 0v-76h20v-9q5-21 17-27l3-21 3 21q15 5 17 27v9h20v76M90 0v-43h21v-18h65l10 18h23v43"/>
 ${every(9,i=>tile(-205+i*21,-31,6,9,2,'#fdd694'))}${every(9,i=>tile(18+i*21,-35,6,8,2,'#fed995'))}
 <g transform="translate(184 -3)" fill="none" stroke="#273f53" stroke-width="5">
 ${every(4,i=>`<path d="M${i*117} 0q58-68 117 0h-117v18"/>`)}<path stroke-width="2" d="${every(4,i=>`M${i*117+10} 0l19 -24 15 24 15 -31 14 31 16 -25 18 25`)}"/>
 </g></g>`;
}


// Decorative landscape. Location and measurements come from the map and the
// station, independent of the silhouettes used to illustrate the seasons.
function landscape(p,nearWater){
 let state=p.code;
 const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor((state/4294967296)*n);};
 const capital=p.slug==='riga',city=p.kind==='p',water=capital||nearWater;
 const horizon=300+pick(26);
 const trees=(n,shade,y,scale)=>`<g fill="${shade}">${every(n,i=>{
  const x=Math.round(1280*i/(n-1))+pick(14)-7;
  return `<use href="#pine" transform="translate(${x} ${y-pick(9)}) scale(${(scale*(.38+pick(78)/100)).toFixed(2)})"/>`;
 })}</g>`;
 const houses=every(city?27:p.kind==='m'?4:10,i=>{
   const x=city?Math.round(i*49+pick(27)):88+pick(1110);
   const h=city?25+pick(30):14+pick(14),w=city?35+pick(18):28+pick(20);
   const face=['#f1c893','#f7dda7','#cf8067','#d8cec0','#719d95'][pick(5)];
   return `<g transform="translate(${x} ${354-h})">${tile(0,0,w,h,0,face)}<path d="M-4 0L${w/2} -${7+pick(15)} ${w+4} 0Z" fill="${i%2?'#87403f':'#375565'}"/>${every(3,j=>tile(4+j*(w-8)/3,4,4,7,1,'#24455b'))}</g>`;
 });
 return `<path d="M0 ${horizon}Q260 251 480 318T860 308T1280 281V393H0Z" fill="#80aaa6" opacity=".8"/>
 <path d="M0 329Q311 278 589 332T979 320T1280 303V389H0Z" fill="#578b91"/>
 ${trees(77,'#417580',343,.74)}
 ${tile(0,329,1280,49,0,'#417580')}
 ${capital?'':houses}${trees(41,'#2f5b65',364,city ? .52 : .72)}
 ${tile(0,352,1280,32,0,'#284852')}
 ${water?tile(0,355,1280,40,0,'url(#lake)')+every(33,()=>tile(pick(1280),359+pick(27),16+pick(79),2,1,'#ffebbd75')):`<path d="M0 358 Q370 329 684 367T1280 341V400H0Z" fill="#487361"/><path d="M0 379Q320 348 733 379T1280 359V400H0Z" fill="#32594e"/>`}
 ${capital?riga():''}
 ${[0,1280].map(x=>`<g transform="translate(${x} 0) scale(${x?-1:1} 1)" fill="#1f424a">${every(9,i=>`<use href="#pine" transform="translate(${i*14} 378) scale(${(1.63-i*.16+pick(6)*.085).toFixed(2)})"/>`)}<path d="M0 358q120 5 188 38H0Z"/></g>`).join('')}`;
}
function sunlight(days){
 return ['06','12'].map((month,i)=>{
  const sun=days[i], x=54+262*i;
  return tile(x,183,243,87,18,'#fffdf6cb')+
    text(x+16,215,'21. '+(i?'decembris':'jūnijs'),21,'#694641')+
    text(x+16,251,duration(sun.minutes),29,'#183b51',700);
 }).join('');
}
function plot(s) {
 const x=i=>90+100*i;
 const line=s.TDRY.map(v=>Math.round(606-v*4.56));
 const curve=line.map((y,i)=>(i?'L':'M')+x(i)+' '+y).join('');
 const values=s.TDRY.map((v,i)=>text(x(i),line[i]-20,num(v)+'°',24,'#962440',700,'middle')+dot(x(i),line[i],10,'white')+dot(x(i),line[i],6,'#aa2b48')).join('');
 const bars=s.PRAB.map((v,i)=>{
  const top=767-Math.round(v*.92);
  return tile(x(i)-32,top,64,767-top,8,'url(#fall)')+
    text(x(i),top-9,num(v),22,'#155772',650,'middle')+
    text(x(i),801,monthNames[i],24,'#253b4d',650,'middle');
 }).join('');
 return `${tile(0,389,1280,491,0,'#fffcf7')}
 ${text(53,443,'Vidējā temperatūra un nokrišņi',34,'#182f40',720)}
 <path d="M734 433H783" stroke="#a8203d" stroke-width="5"/>${dot(757,433,7,'#a8203d')}
 ${text(795,441,'Gaiss (°C)',23,'#84203b')}
 ${tile(969,414,19,27,4,'#277999')}${text(1000,441,'Nokrišņi (mm)',23,'#175772')}
 ${every(6,i=>tile(40+i*200,466,100,343,11,'#f2eee8'))}
 <path d="M40 606H1240" fill="none" stroke="#a5857d" stroke-width="1.6" stroke-dasharray="6 5"/>
 <path d="${curve}" fill="none" stroke-width="5" stroke="#a8203d" stroke-linejoin="round"/>${values}${bars}
 <path d="M40 767H1240" stroke="#225270" opacity=".7"/>
 ${tile(0,823,1280,57,0,'#1d3e54')}
 ${text(48,861,'LVĢMC · '+s.name+' · '+num(s.km)+' km · 1991–2020',22,'#fff',500)}
 ${text(1230,861,'Kalendārs365.lv',24,'#ffdeac',700,'end')}`;
}

export function visualData(p) {
 return {place:p,loc:portrait(p)?.loc,parents:ancestors(p),station:nearest(p,stations.normal)[0],water:nearest(p,stations.hydro)[0]};
}
export function weatherVisual(meta,year=sunlightYear(dateKey())){
 const {place:p,parents,station,water}=meta;
 const subtitle=[kindName[p.kind],...(parents.length?[...parents].reverse().map(a=>a.name):['Latvija'])].join(' · ');
 const title=visualTitle(meta);
 const {width,height}=visualSize;
 const days=['06','12'].map(m=>daylight(year+'-'+m+'-21',p));
 const desc=visualCaption(meta)+' '+['06','12'].map((m,i)=>{
   const sun=days[i];
   return year+'. gada 21. '+(i?'decembrī':'jūnijā')+' saule lec plkst. '+shortTime(sun.rise)+' un riet plkst. '+shortTime(sun.set)+'.';
 }).join(' ');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" lang="lv" role="img" aria-labelledby="title desc" font-family="Arial, Helvetica, sans-serif">
  <title id="title">${et(title)}</title><desc id="desc">${et(desc)}</desc>
  ${defs}${tile(0,0,width,395,0,'url(#sky)')}
  ${text(55,46,'LAIKAPSTĀKĻI  ·  DIENAS GARUMS '+year+'. GADĀ',20,'#83213a',700)}
  ${text(51,112,p.name,Math.min(63,Math.floor(825/p.name.length)),'#182f40',750)}
  ${text(55,155,subtitle,Math.min(25,Math.floor(940/subtitle.length)),'#344f5b')}
  ${sunlight(days)}${weatherIcon()}${locator(p)}${landscape(p,water.km<4)}${plot(station)}
 </svg>`;
}

export function imageResponse(ctx,p) {
 // A day of caching must never carry a daylight chart past midnight in Riga on New Year's Eve.
 const now=ctx.now??Date.now(), year=sunlightYear(dateKey(now));
 const cutoff=dayBounds(year+'-12-31').end;
 const ttl=Math.max(0,Math.min(86400,Math.floor((cutoff-now)/1000)));
 const headers={'Content-Type':'image/svg+xml; charset=utf-8','Cache-Control':'public, max-age='+ttl+', must-revalidate',
  'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'none'; sandbox",
  Link:'<https://kalendars365.lv'+visualPath(p)+'>; rel="canonical"'};
 return new Response(ctx.request.method==='HEAD'?null:weatherVisual(visualData(p),year),{headers});
}
