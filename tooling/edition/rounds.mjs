import {dayKey,dayTitle,hour} from '../../lib/edition/topics.mjs';
import {DAY,feedsAt,monday} from './fixtures.mjs';
import {verifiedGames,recentMeetings} from './sports.mjs';
import {H,byId} from './inputs.mjs';
import {writeRound} from './editor.mjs';

const feed={sc:'sc',hand:'hand',vb:'volley',lhf:'lhf',lff:'lff'};
// The schedule and every box score come from one of the calendar parsers.
// Never mix the national cup with league form or combine different age groups.
function stamp(m){
 return m.date+'T'+m.time;
}
function windowOf(m){
 // In Latvia one North American programme often spans two dates.
 if((m.beat==='nba'||m.league==='NHL')&&m.time<'10:00')return new Date(Date.parse(m.date)-DAY).toISOString().slice(0,10);
 return m.date;
}
function scoreFact(g){
 return [dayTitle(Date.parse(g.date)),g.a,g.b,g.x+':'+g.y].join(' | ');
}
function trusted(g){
 const s=byId.get(feed[g.id.split(':')[0]]);
 if(!s||!g.url.startsWith('https://'+s.host+'/'))return false;
 if(g.beat==='nba')return s.id==='sc'&&g.league==='NBA'&&g.url.startsWith('https://sportacentrs.com/kalendars/');
 return s.id==='sc'||s.beat===g.beat;
}
const left=(m,now)=>Date.parse(stamp(m)+'Z')-Date.parse(dayKey(now)+'T'+hour(now)+'Z');
export function candidates(rows,now,covered=new Set()){
 const games=rows.filter(trusted);
 const sets=new Map();
 for(const g of games){
  if(g.x!=null||!g.time||!g.scheduled||g.asOf>now||now-g.asOf>45*60000||covered.has(g.id))continue;
  // NHL games are shown in the calendar. A standalone article needs a
  // sourced Latvian player angle beyond club names and box scores.
  if(g.league==='NHL')continue;
  const day=windowOf(g);
  const key='preview:'+g.beat+':'+encodeURIComponent(g.league)+':'+day;
  if(!sets.has(key))sets.set(key,[]);
  sets.get(key).push(g);
 }
 const candidates=[];
 for(const [key,list] of sets){
  const ms=list.sort((a,b)=>stamp(a).localeCompare(stamp(b)));
  // A single listing cannot support an in-depth feature. Keep it in the
  // live calendar, with its score, rather than inventing a full article.
  if(ms.length<3||ms.length>15||left(ms[0],now)<2*H||left(ms[0],now)>30*H)continue;
  const history=new Map();
  for(const m of ms){
   for(const name of [m.a,m.b]){
    for(const past of recentMeetings(games,m,name,3)){
     if(past.date<dayKey(now-20*DAY)||past.asOf>now||now-past.asOf>2*H)continue;
     history.set(past.id,past);
    }
   }
  }
  if(history.size<12||history.size<ms.length*2)continue;
  const facts=[...history.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,44);
  const links=new Map(),weekLinks=new Set(),calendars=feedsAt(now);
  const plans=ms.map(m=>[dayTitle(Date.parse(m.date)),m.time,m.league,m.a,m.b,m.venue||''].join(' | '));
  for(const g of [...ms,...facts]){
   const s=byId.get(feed[g.id.split(':')[0]]);
   if(s.id==='sc'){
    if(weekLinks.has(monday(g.date)))continue;
    weekLinks.add(monday(g.date));
    links.set(g.url,[g.url,s.name+' · spēļu nedēļa no '+dayTitle(Date.parse(monday(g.date)))]);
   }else{
    const f=calendars.find(f=>s.id==='hand'?f.id===(g.x==null?'handNext':'handLast'):s.id==='lhf'?f.id==='ohl':s.id==='volley'?f.id==='volley':f.league===g.league);
    if(!f)continue;
    links.set(f.url,[f.url,s.name+' · '+(g.x==null?'spēļu kalendārs':'spēļu rezultāti')]);
   }
  }
  if(!links.size)continue;
  if(links.size>10)continue;
  const past=facts.map(m=>m.league+' | '+scoreFact(m));
  const data={paredzēts:plans,iepriekšējo_spēļu_rezultāti:past,laiks:'Latvijas laiks'};
  candidates.push({key,beat:ms[0].beat,ms,links:[...links.values()],data,at:Math.min(...ms.map(m=>m.asOf))});
 }
 return candidates.sort((a,b)=>stamp(a.ms[0]).localeCompare(stamp(b.ms[0])));
}
export async function previewEdition(db,now){
 if(!db.env.AI||!['test','stage','live'].includes(db.env.EDITION_MODE))return;
 const last=db.one("SELECT n FROM limits WHERE k='last'")?.n;
 if(last&&now-last<12*60000)return;
 const day=dayKey(now);
 const attempts=db.all("SELECT n FROM limits WHERE k LIKE 'preview:%' AND n>?",now-26*H).filter(r=>dayKey(r.n)===day).length;
 if(attempts>=2)return;
 const rounds=candidates(verifiedGames(db,now),now,db.env.covered||new Set());
 for(const round of rounds){
  if(db.one('SELECT n FROM limits WHERE k=?',round.key)||db.one('SELECT slug FROM stories WHERE url=?',round.key))continue;
  if(!db.reserve(now))return;
  db.run('INSERT INTO limits VALUES(?,?)',round.key,now);
  try{
   const doc=await writeRound(db.env.AI,round);
   const status=db.publish(doc,{url:round.key},now);
   db.record('spēles:'+round.beat,status,Date.now());
  }catch(e){
   db.record('spēles:'+round.beat,['avots','apjoms','skaitļi','saites','atkārtojums','valoda','pārbaude','nav teksta','vietējā saikne'].includes(e.message)?e.message:'nav apstiprināts',Date.now());
  }
  return;
 }
}
