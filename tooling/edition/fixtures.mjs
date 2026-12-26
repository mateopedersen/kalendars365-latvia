// Read only the match fields in public Latvian competition calendars. Clocks
// are Latvian wall times. Neither crawler time nor TV listings date a match.
import {dayKey,hour} from '../../lib/edition/topics.mjs';
import {clean} from './inputs.mjs';

export const DAY=86400000;
const sportacentrs='https://sportacentrs.com/kalendars/';
const lff='https://lff.lv';
const lhf='https://www.lhf.lv';
const hand='https://handball.lv';
const vb='https://volejbols.lv';
const two=n=>String(n).padStart(2,'0');
const monthKeys='jan feb mar apr mai jūn jūl aug sep okt nov dec'.split(' ');
const monthNames='january february march april may june july august september october november december'.split(' ');
const wdays='sunday monday tuesday wednesday thursday friday saturday'.split(' ');
const lvdays='svētdiena pirmdiena otrdiena trešdiena ceturtdiena piektdiena sestdiena'.split(' ');
const lvmonths='janvāris februāris marts aprīlis maijs jūnijs jūlijs augusts septembris oktobris novembris decembris'.split(' ');
const wall=ms=>dayKey(ms)+'T'+hour(ms);
const dateOf=(y,m,d)=>y+'-'+two(m)+'-'+two(d);
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const score=/^(?:0|[1-9]\d{0,2})$/;
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const club=/^[\p{L}\p{N}][\p{L}\p{M}\p{N} /&.,:()‘’'“”"–+_-]{1,66}$/u;
const named=label=>club.test(label)&&!/(?:TBD|\bTBA\b|winner|loser|[?@=]|https?|www\.|uzvarētāj|zaudētāj|finālist|pārcelt|atcelt|tiešraid)/i.test(label);
const localTeam=/(?:\bLatvija\b|Rīg|RĪG|Liepāj|Valmier|Ventspil|BK Ogre|Bauska|Jelgav|Prizma|Zemgale|MOGO|TTT juniore|Daugavpil|Jēkabpil|Salaspil|Vaiņode|Latgols|TENAX|ASK\/MSĢ|\bRSU\b|RVS\/LU|Team LAT\b|Ezerzeme|Robežsardze)/iu;
// Clubs with Latvian players in the December 2026 Latvian sports coverage.
// Scope this to one season. A team listing never implies a player will start.
const nhlLatvia=new Set(['Lightning','Panthers','Penguins','Maple Leafs','Rangers']);
const nhlClubs=new Set('Ducks|Bruins|Sabres|Flames|Hurricanes|Blackhawks|Avalanche|Blue Jackets|Stars|Red Wings|Oilers|Panthers|Kings|Wild|Canadiens|Predators|Devils|Islanders|Rangers|Senators|Flyers|Penguins|Sharks|Kraken|Blues|Lightning|Maple Leafs|Mammoth|Canucks|Golden Knights|Capitals|Jets'.split('|'));
const nbaNames=new Set('Hawks|Celtics|Nets|Hornets|Bulls|Cavaliers|Mavericks|Nuggets|Pistons|Warriors|Rockets|Pacers|Clippers|Lakers|Grizzlies|Heat|Bucks|Timberwolves|Pelicans|Knicks|Thunder|Magic|76ers|Suns|Trail Blazers|Kings|Spurs|Raptors|Jazz|Wizards'.split('|'));
const skipped=/atcelt|pārcelt|atlikt|pārtraukt|nenotik|cancelled|postponed|abandoned|spēle nenoti/i;
const addDate=(date,days)=>new Date(Date.parse(date)+DAY*days).toISOString().slice(0,10);
export const monday=date=>addDate(date,-((new Date(date).getUTCDay()+6)%7));
const scWeek=date=>sportacentrs+'nedela:'+date.split('-').reverse().join('.');
export const feedsAt=now=>{
 const today=dayKey(now),start=monday(today);
 return [
  {id:'sc',url:sportacentrs,start},
  {id:'scPrev',url:scWeek(addDate(start,-4)),start:addDate(start,-7)},
  {id:'scNext',url:scWeek(addDate(start,10)),start:addDate(start,7)},
  {id:'handNext',url:hand+'/calendar'},
  {id:'handLast',url:hand+'/calendar?date=previous&order=desc&youth_league=0'},
  {id:'ohl',url:lhf+'/lv/turniri/optibet-hokeja-liga'},
  {id:'futsal',url:lff+'/sacensibas/telpu-futbols/virsliga/',league:'Telpu futbola virslīga'},
  {id:'football',url:lff+'/sacensibas/viriesi/virsliga/',league:'Futbola virslīga'},
  {id:'women',url:lff+'/sacensibas/sievietes/sieviesu-futbola-liga/',league:'Sieviešu futbola līga'},
  {id:'volley',url:vb+'/kalendars/'}
 ];
};

function check(m,now){
 if(!m.id||!valid(m.date)||!m.league||!m.beat||!m.url||!named(m.a)||!named(m.b)||m.a===m.b)return false;
 if(!m.domestic&&!localTeam.test(m.a+' '+m.b))return false;
 if(m.league==='NHL'&&(![m.a,m.b].some(s=>nhlLatvia.has(s))||![m.a,m.b].every(s=>nhlClubs.has(s))))return false;
 if(m.beat==='nba'&&(!nbaNames.has(m.a)||!nbaNames.has(m.b)))return false;
 const today=dayKey(now);
 if(m.date<addDate(today,-20)||m.date>addDate(today,28))return false;
 if(m.time&&!clock.test(m.time))return false;
 if(m.x==null&&m.y==null)return !!m.time&&m.date+'T'+m.time>wall(now);
 // Some federation tables also show in-progress numbers. Wait past
 // normal game duration, then require repeated readings in the collector.
 if(m.time&&m.date===today&&!m.id.startsWith('sc:')){
  const mins=({futbols:m.league.startsWith('Telpu')?110:135,handbols:95,hokejs:145,volejbols:35})[m.beat]||0;
  const elapsed=Date.parse(wall(now)+'Z')-Date.parse(m.date+'T'+m.time+'Z');
  if(elapsed<mins*60000)return false;
 }
 if(!score.test(m.x)||!score.test(m.y)||m.date>today||m.time&&m.date+'T'+m.time>wall(now))return false;
 const x=Number(m.x),y=Number(m.y);
 if(m.beat==='nba'||m.beat==='basketbols')return x!==y&&Math.max(x,y)<=220&&Math.min(x,y)>0;
 if(m.beat==='hokejs'||m.beat==='florbols')return x!==y&&Math.max(x,y)<=40;
 if(m.beat==='volejbols')return Math.max(x,y)===3&&Math.min(x,y)<3;
 if(m.beat==='handbols')return Math.max(x,y)>0&&Math.max(x,y)<=85;
 return m.beat==='futbols'&&Math.max(x,y)<=40;
}
function leagueOf(title){
 if(/^Hokejs — NHL NHL 26\/27$/.test(title))return ['hokejs','NHL',true];
 if(/^Basketbols — NBA NBA \d\d\/\d\d$/.test(title))return ['nba','NBA',true];
 if(/^Basketbols — Latvijas-Igaunijas līga /.test(title))return ['basketbols','Latvijas un Igaunijas līga'];
 if(/^Basketbols — Latvijas turnīri Užavas kauss /.test(title))return ['basketbols','Latvijas kauss',true];
 if(/^Basketbols — Latvijas turnīri LBL /.test(title))return ['basketbols','Latvijas Basketbola līga',true];
 if(/^Basketbols — Dāmas LSBL /.test(title))return ['basketbols','Latvijas sieviešu līga',true];
 if(/^Basketbols — Dāmas LMKL /.test(title))return ['basketbols','LMKL'];
 const match=title.match(/^(Basketbols|Hokejs|Futbols|Volejbols|Handbols|Florbols) — (?:Eirokausi|Izlases) ([\p{L}\d .&/-]{3,46})$/u);
 if(match)return [match[1].toLowerCase(),match[2]];
}
function scRows(page,feed,add){
 let date='';
 for(const [,tr]of page.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  if(/class="wide-date"/.test(tr)){
   const t=tr.match(/\bname="(\d{4})(\d\d)(\d\d)"/);
   date=t?dateOf(t[1],t[2],t[3]):'';
   if(!valid(date)||monday(date)!==feed.start)date='';
   continue;
  }
  if(!date)continue;
  const info=leagueOf(clean(tr.match(/<td class="title">([\s\S]*?)<\/td>/)?.[1]));
  if(!info)continue;
  const [beat,league,domestic]=info;
  const id=tr.match(/ajax_game_relations\((\d{3,10})\)/)?.[1];
  const block=tr.match(/<td class="teams(?: colored)?">([\s\S]*?)<\/td>/)?.[1]?.split(/<div\b|<br\b/)[0];
  const result=tr.match(/<td class="(score|date)">([\s\S]*?)<\/td>/);
  if(!id||!block||!result||skipped.test(clean(tr,800)))continue;
  const teams=block.split(/\s+(?:—|&mdash;|&#8212;)\s+/),value=clean(result[2]);
  if(teams.length!==2)continue;
  const m={id:'sc:'+id,beat,league,date,domestic,url:scWeek(date),a:clean(teams[0]),b:clean(teams[1])};
  if(result[1]==='date'){
   if(value==='00:00'&&beat!=='nba'&&league!=='NHL')continue;
   m.time=value;
  }
  else{
   const v=value.match(/^(\d{1,3}):(\d{1,3})$/);
   if(!v)continue;
   m.x=v[1];m.y=v[2];
   // The winner must also be explicitly marked. Do not treat live numbers,
   // the clock, a secondary player statistic or a period score as a result.
   const winner=teams.map(t=>/<strong>[\s\S]+<\/strong>/.test(t));
   if(winner[0]!== (+m.x>+m.y)||winner[1]!== (+m.y>+m.x)||m.x===m.y)continue;
  }
  add(m);
 }
}
function lffRows(page,feed,add){
 for(const r of page.split(/<div class="tr match[^"]*"/).slice(1)){
  const id=r.match(/^\s+data-id="(\d+)"/)?.[1];
  const day=r.match(/class="date">\s*<h4>[^<]*<\/h4>\s*<h5>(\d+)<\/h5>\s*<h6>([^<]+)<\/h6>\s*<div class="h7">([^<]*)<\/div>\s*<div class="h8">(\d{4})<\/div>/);
  const names=[...r.matchAll(/<div class="club">\s*<div class="title">([\s\S]*?)<\/div>/g)].map(c=>clean(c[1]));
  if(!id||!day||names.length!==2||skipped.test(clean(r,260)))continue;
  const date=dateOf(day[4],monthKeys.indexOf(day[2].toLowerCase())+1,day[1]);
  const scores=[...r.matchAll(/<span class="res[12]">([^<]*)<\/span>/g)].map(t=>clean(t[1]));
  const href=r.match(/href="(\/speles\/[a-z0-9-]+-(\d+)\/)"/);
  const venue=clean(r.match(/<div class="stadium">([^<]*)<\/div>/)?.[1]);
  const m={id:'lff:'+id,date,venue,time:day[3],beat:'futbols',league:feed.league,a:names[0],b:names[1],domestic:true,url:href?.[2]===id?lff+href[1]:feed.url};
  if(scores.length!==2)continue;
  if(scores.some(s=>s!=='-')){
   if(!href||href[2]!==id||/\b(?:inplay|playing|live-score|ongoing)\b/i.test(r.slice(0,1300)))continue;
   [m.x,m.y]=scores;
  }
  add(m);
 }
}
function iceRows(page,feed,add){
 for(const part of page.split('<div class="game_box">').slice(1)){
  const r=part.split('</a>')[0];
  const href=r.match(/href="(\/lv\/turniri\/optibet-hokeja-liga\/[\d/-]+\/speles\/[a-z0-9-]+\/(\d{4})(\d\d)(\d\d)\/(\d+))"/);
  const names=[...r.matchAll(/<img\b[^>]+alt="([^"]+)logo"/gi)].map(t=>clean(t[1]));
  const time=clean(r.match(/<span class="time">([\s\S]*?)<\/span>/)?.[1]);
  if(!href||names.length!==2||skipped.test(clean(r)))continue;
  const venue=clean(r.match(/<span class="place">([^<]*)<\/span>/)?.[1]);
  const m={id:'lhf:'+href[5],venue,beat:'hokejs',league:'Optibet Hokeja līga',date:dateOf(href[2],href[3],href[4]),a:names[0],b:names[1],url:lhf+href[1],time};
  if(!r.includes('class="teams upcoming"')){
   const scores=[...r.matchAll(/<span class="score">(\d+)<\/span>/g)];
   if(!r.includes('class="teams"')||!r.includes('class="team gray"')||scores.length!==2)continue;
   m.x=scores[0][1];m.y=scores[1][1];
  }
  add(m);
 }
}

function handDate(part,season){
 const d=part.match(/^\s*<div>\s*(\p{L}+),?\s*<\/div>\s*<div>\s*(\d{1,2})\.\s*(\p{L}+)\s*<\/div>/iu);
 if(!d)return;
 const m=d[3].toLowerCase(),w=d[1].toLowerCase();
 const mn=Math.max(monthNames.indexOf(m),lvmonths.indexOf(m))+1;
 const date=dateOf(mn>=7?season[1]:season[2],mn,d[2]);
 return valid(date)&&Math.max(wdays.indexOf(w),lvdays.indexOf(w))===new Date(date).getUTCDay()?date:null;
}
function handRows(page,feed,add){
 const season=page.match(/<option[^>]*selected[^>]*>\s*(?:Season|Sezona)?\s*(20\d\d)\/(20\d\d)/i);
 if(!season||+season[2]!==+season[1]+1)return;
 const labels={1071:'Vīriešu virslīga',1072:'Sieviešu virslīga',1281:'Vīriešu 1. līga',1278:'Latvijas kauss vīriešiem',1279:'Latvijas kauss sievietēm',
  636:'Baltijas līga',637:'Igaunijas un Latvijas sieviešu līga'};
 for(const group of page.split('class="calendar-day">').slice(1)){
  const date=handDate(group,season);
  if(!date)continue;
  for(const row of group.split('class="row calendar-row">').slice(1)){
   const r=row.split('</a>').slice(0,2).join('</a>');
   const num=r.match(/href="https:\/\/handball\.lv\/league\/(\d+)"/)?.[1];
   const id=r.match(/href="https:\/\/handball\.lv\/calendar\/(\d+)"/)?.[1];
   const time=r.match(/<div>\s*(\d\d:\d\d)\s*·/)?.[1];
   if(!id||!labels[num]||skipped.test(clean(r))||time==='00:00')continue;
   const players=[...r.matchAll(/class="calendar-team">\s*<div>([^<]+)<\/div>\s*<div class="calendar-team-result">\s*(\d*)\s*<\/div>/g)];
   if(players.length!==2)continue;
   const [a,b]=players.map(p=>clean(p[1])),[x,y]=players.map(p=>p[2]);
   const venue=clean(r.match(/<div>\s*\d\d:\d\d\s*·\s*([^<,]+)/)?.[1]);
   const m={id:'hand:'+id,venue,beat:'handbols',date,league:labels[num],domestic:+num>1000,time,a,b,url:hand+'/calendar/'+id};
   if(feed.id==='handLast'){
    if(!x||!y)continue;
    m.x=x;m.y=y;
   }else if(x||y)continue;
   add(m);
  }
 }
}
function volleyballRows(page,feed,add){
 for(const [,attrs,r]of page.matchAll(/<li\s+data-kind="game"([^>]+)>([\s\S]*?)<\/li>/g)){
  const prop=k=>clean(attrs.match(new RegExp('data-'+k+'="([^"]+)"'))?.[1]);
  const id=r.match(/href="https:\/\/volejbols\.lv\/spele\/(\d+)\/"/)?.[1];
  const time=clean(r.match(/class="year-cal-item__time"[^>]*>([^<]*)</)?.[1]);
  const group=prop('group'),baltic=/Baltic League/.test(group);
  if(!id||!time||time==='00:00'||skipped.test(clean(r))||/jaunatnes|U\d\d|Beach/i.test(group))continue;
  if(!baltic&&!/^(Latvijas (?:Kauss|čempionāts)|LČ Nacionālā līga)/.test(group))continue;
  const league=baltic?(/Women/.test(group)?'Baltijas līga sievietēm':'Baltijas līga vīriešiem'):group;
  add({id:'vb:'+id,beat:'volejbols',date:prop('date'),time,league,a:prop('home'),b:prop('away'),url:vb+'/spele/'+id+'/',domestic:!baltic,detail:prop('status')==='past'});
 }
}
export function volleyResult(m,page){
 const names=[...page.matchAll(/class="game-card__team-name"[^>]*>([\s\S]*?)<\/span>/g)].slice(0,2).map(p=>clean(p[1]));
 const scores=[...page.matchAll(/class="h3 game-card__score"[^>]*>\s*(\d)\s*<\/div>/g)].slice(0,2).map(p=>p[1]);
 if(names[0]!==m.a||names[1]!==m.b||scores.length!==2||Math.max(...scores)!==3||Math.min(...scores)>2)return;
 return {...m,detail:false,x:Number(scores[0]),y:Number(scores[1])};
}
export function fixtures(feed,page,now){
 const found=new Map(),conflicts=new Set();
 const add=m=>{
  if(m.detail){
   const clockNow=wall(now);
   if(!m.time||m.date+'T'+m.time>clockNow||m.date<addDate(dayKey(now),-7))return;
   if(!check({...m,x:'3',y:'0'},now))return;
  }else if(!check(m,now))return;
  if(m.x!=null){m.x=+m.x;m.y=+m.y;}
  delete m.domestic;
  const last=found.get(m.id);
  if(last&&JSON.stringify(last)!==JSON.stringify(m))conflicts.add(m.id);
  found.set(m.id,m);
 };
 const parser=feed.start?scRows:feed.id.startsWith('hand')?handRows:feed.id==='ohl'?iceRows:feed.id==='volley'?volleyballRows:lffRows;
 const safe=page.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
 parser(safe,feed,add);
 return [...found.values()].filter(m=>!conflicts.has(m.id));
}
