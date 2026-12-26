import {feedsAt,fixtures,volleyResult,DAY,monday} from './fixtures.mjs';
import {publicPage} from './editor.mjs';
import {dayKey,hour} from '../../lib/edition/topics.mjs';

export const sportTable='CREATE TABLE IF NOT EXISTS calendars (id TEXT PRIMARY KEY, url TEXT, ok INTEGER, due INTEGER, fail INTEGER, data TEXT)';
const minute=60000;
const read=state=>state?JSON.parse(state.data):[];
const times={sc:4,scPrev:24,scNext:24,handNext:16,handLast:12,ohl:12,futsal:14,football:14,women:16,volley:18};
const same=(a,b)=>a.date===b.date&&a.league===b.league&&a.beat===b.beat&&a.a===b.a&&a.b===b.b&&a.x===b.x&&a.y===b.y;
const sortGames=(a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))||a.id.localeCompare(b.id);
const eventKey=m=>m.beat+'|'+m.date+'|'+m.a+'|'+m.b;
export function calendarHealth(db){
 return db.all('SELECT id,ok,due,fail FROM calendars ORDER BY id');
}
export function mergeChecks(previous,rows,now){
 const known=new Map(previous.map(r=>[r.id,r]));
 return rows.map(m=>{
  const old=known.get(m.id);
  if(m.x==null){
   const first=old&&same(old,m)&&old.time===m.time&&old.venue===m.venue&&old.scan>=now-90*minute?old.first:now;
   return {...m,first:first||now,scan:now,scheduled:now-first>=90000};
  }
  // An intervening disappearance or score correction resets confirmation.
  // This is a stability check, never a claim of independent corroboration.
  // Only an actual second read can confirm a volleyball score.
  const checked=m.checked||now;
  // A settled score can be rechecked less often. A correction still
  // starts over, and an unconfirmed first observation expires in 90 minutes.
  const retain=old?.confirmed&&m.checked?12*60:90;
  const seen=old&&same(old,m)&&checked>=(old.scan||0)&&checked-(old.scan||0)<retain*minute?old.seen:checked;
  return {...m,seen,scan:checked,confirmed:checked-seen>=90*1000};
 });
}
async function volleyDetails(games,prior,now,http){
 const last=new Map(prior.map(m=>[m.id,m]));
 // Each new score needs a second read on a separate cycle. Fetching
 // every other detail first can let the first observation expire.
 const openCheck=m=>m?.x!=null&&!m.confirmed&&now-m.checked<90*minute;
 const needs=games.filter(m=>{
  if(!m.detail)return false;
  const old=last.get(m.id);
  return !old?.checked||now-old.checked>=(old.confirmed?80:2)*minute;
 }).sort((a,b)=>{
  const x=last.get(a.id),y=last.get(b.id);
  return Number(openCheck(y))-Number(openCheck(x))||
   (x?.checked||0)-(y?.checked||0)||sortGames(b,a);
 }).slice(0,3);
 const updated=new Map();
 await Promise.all(needs.map(async m=>{
  try{
   const match=volleyResult(m,await publicPage(m.url,http));
   updated.set(m.id,{...(match||m),checked:now});
  }catch{updated.set(m.id,{...m,checked:now});}
 }));
 return games.map(m=>{
  if(!m.detail)return m;
  if(updated.has(m.id))return updated.get(m.id);
  const old=last.get(m.id);
  return old&&old.time===m.time&&same({...old,x:undefined,y:undefined},m)?old:m;
 });
}
export async function readCalendar(db,feed,now,http){
 const state=db.one('SELECT * FROM calendars WHERE id=?',feed.id);
 if(state?.due>now&&state.url===feed.url)return;
 const prior=read(state);
 try{
  const body=await publicPage(feed.url,http);
  let games=fixtures(feed,body,now);
  if(!games.length){
   // Off-season league pages may be valid but have no games in the window.
   const template=feed.start?'wide-date':feed.id.startsWith('hand')?'calendar-day':feed.id==='ohl'?'game_box':feed.id==='volley'?'year-cal-item':'tr match';
   if(!body.includes(template))throw Error('kalendārs');
  }
  if(feed.id==='volley')games=await volleyDetails(games,prior,now,http);
  const merged=mergeChecks(state?.fail?[]:prior,games,now);
  rememberResults(db,state?.url===feed.url?prior:[],merged,now);
  const gap=games.length||feed.id==='sc'?times[feed.id]:30;
  db.run('INSERT OR REPLACE INTO calendars VALUES (?,?,?,?,?,?)',feed.id,feed.url,now,now+(gap-.5)*minute,0,JSON.stringify(merged));
 }catch{
  const fail=(state?.fail||0)+1;
  db.run('INSERT OR REPLACE INTO calendars VALUES (?,?,?,?,?,?)',feed.id,feed.url,state?.ok||0,now+Math.min(120,times[feed.id]*2**Math.min(fail,4))*minute,fail,state?.data||'[]');
  db.record('sports:'+feed.id,'kalendārs nav pieejams',now);
 }
}
export async function updateCalendars(db,now,http){
 // Bound the work per scheduled call. The rolling week always gets first
 // call when due. One other league may run alongside it, with a second when idle.
 const state=new Map(calendarHealth(db).map(r=>[r.id,r.due]));
 const due=feedsAt(now).filter(f=>!(state.get(f.id)>now));
 const rank=f=>f.id==='sc'?-1:(state.get(f.id)||0);
 await Promise.all(due.sort((a,b)=>rank(a)-rank(b)).slice(0,2).map(f=>readCalendar(db,f,now,http)));
}
export function verifiedGames(db,now){
 const events=new Map(),blocked=new Set(),byName=new Map(),current=dayKey(now)+'T'+hour(now);
 for(const row of db.all('SELECT id,ok,data FROM calendars WHERE ok>? ORDER BY ok DESC',now-120*minute)){
  for(const m of read(row)){
   if(events.has(m.id)||blocked.has(m.id))continue;
   // At a week boundary the same game can appear in two scans. Only the
   // latest scan counts, even if it retracts a previously confirmed score.
   if(m.detail||m.x!=null&&!m.confirmed||
     m.x==null&&(!m.time||m.date+'T'+m.time<=current||now-row.ok>45*minute)){
    blocked.add(m.id);continue;
   }
   const twin=byName.get(eventKey(m));
   if(twin){
    if(!same(twin,m)){blocked.add(twin.id);blocked.add(m.id);}
    continue;
   }
   byName.set(eventKey(m),m);
   events.set(m.id,{...m,asOf:m.checked||row.ok});
  }
 }
 return [...events.values()].filter(m=>!blocked.has(m.id)).sort(sortGames);
}
export function recentMeetings(history,m,side,limit=4){
 return history.filter(r=>r.confirmed&&r.beat===m.beat&&r.league===m.league&&r.id!==m.id&&r.date<m.date&&
  (r.a===side||r.b===side)).slice(-limit).reverse();
}
function recentScores(history,m){
 const games=new Map();
 for(const name of [m.a,m.b]){
  for(const g of recentMeetings(history,m,name,2)){
   const {id,date,a,b,x,y,url}=g;
   games.set(id,{date,a,b,x,y,url});
  }
 }
 return [...games.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
export function gameCards(db,now){
 const matches=verifiedGames(db,now);
 const past=dayKey(now-14*DAY),future=dayKey(now+17*DAY);
 const result=[];
 for(const sport of new Set(matches.map(m=>m.beat))){
  const rows=matches.filter(m=>m.beat===sport);
  const played=rows.filter(m=>m.x!=null&&m.date>=past).slice(-15).reverse();
  const next=rows.filter(m=>m.x==null&&m.date<=future).slice(0,15);
  for(const m of [...played,...next]){
   const {id,date,beat,league,url,a,b,time,x,y,asOf,venue}=m;
   result.push({id,date,beat,league,url,a,b,time,x,y,asOf,venue,...(x==null?{previous:recentScores(rows,m)}:{})});
  }
 }
 return result;
}

// Completed games outlive the short, rolling home-page snapshot. The article
// keeps its original URL and publication date. A correction replaces one
// row, not the preview. Never treat a postponed or withdrawn score as final.
export const resultTable='CREATE TABLE IF NOT EXISTS results (id TEXT PRIMARY KEY, day TEXT, changed INTEGER, game TEXT)';
export function rememberResults(db,previous,current,now){
 const byId=new Map(current.map(m=>[m.id,m]));
 for(const m of previous){
  if(!m.confirmed)continue;
  const keep=byId.get(m.id);
  if(keep?.confirmed&&same(m,keep))continue;
  // A rolling calendar loses a whole week on Monday. Keep the archive when
  // the scope itself has advanced; retractions inside it remove that score.
  if(!keep&&m.date<dayKey(now-14*DAY))continue;
  if(!keep&&m.id.startsWith('sc:')&&monday(m.date)!==monday(current[0]?.date||dayKey(now)))continue;
  if(!keep&&m.id.startsWith('vb:')&&m.date<dayKey(now-7*DAY))continue;
  db.run('DELETE FROM results WHERE id=?',m.id);
 }
 for(const m of current){
  if(!m.confirmed||m.x==null||m.y==null)continue;
  const old=previous.find(v=>v.id===m.id);
  if(old?.confirmed&&same(old,m))continue;
  const {id,date,a,b,x,y,league,beat,url}=m;
  const entry=JSON.stringify({id,date,a,b,x,y,league,beat,url});
  db.run('INSERT INTO results VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET day=excluded.day,changed=excluded.changed,game=excluded.game WHERE results.game<>excluded.game',id,date,now,entry);
 }
}
export function followGames(db,ids,now){
 if(!Array.isArray(ids)||!ids.length||ids.length>20||!ids.every(id=>/^(?:sc|hand|vb|lhf|lff):[0-9]{1,12}$/.test(id)))return [];
 const archived=db.all('SELECT game,changed FROM results WHERE id IN ('+ids.map(()=>'?').join(',')+')',...ids);
 const current=verifiedGames(db,now).filter(m=>ids.includes(m.id));
 const items=new Map(archived.map(r=>{
  const m=JSON.parse(r.game);
  return [m.id,{...m,changed:r.changed}];
 }));
 for(const m of current){
  if(m.x!=null&&!m.confirmed)continue;
  items.set(m.id,{...m,changed:m.confirmed?items.get(m.id)?.changed:null});
 }
 return [...items.values()].sort(sortGames);
}
