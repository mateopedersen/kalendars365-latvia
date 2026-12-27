import {previewEdition} from './rounds.mjs';
import {enrichSports} from './official.mjs';
import {weatherStory} from './weather.mjs';
import {withinEditionRange} from '../../lib/edition/reading.mjs';
import {pulse} from './pulse.mjs';
import {H,sources,byId,loadFeed} from './inputs.mjs';
import {groupLinks,overlap} from './signals.mjs';
import {eligible,evidence,corroborate,publicPage,writeBrief} from './editor.mjs';
import {officialMatch} from './floorball.mjs';
import {coverage} from './press.mjs';

import {sportTable,resultTable,calendarHealth,updateCalendars,gameCards} from './sports.mjs';

const init=[sportTable,resultTable,
 'CREATE TABLE IF NOT EXISTS feeds (id TEXT PRIMARY KEY, last INTEGER, ok INTEGER, due INTEGER, n INTEGER, fail INTEGER, code TEXT, validators TEXT)',
 'CREATE TABLE IF NOT EXISTS entries (url TEXT PRIMARY KEY, id TEXT, first INTEGER, at INTEGER, title TEXT, item TEXT, mark TEXT)',
 'CREATE INDEX IF NOT EXISTS outlets ON entries(id, first DESC)',
 'CREATE INDEX IF NOT EXISTS arrivals ON entries(at DESC)',
 'CREATE INDEX IF NOT EXISTS pending ON entries(mark,at DESC)',
 'CREATE INDEX IF NOT EXISTS undated ON entries(first DESC) WHERE at=0',
 'CREATE INDEX IF NOT EXISTS expiry ON entries(first)',
 'CREATE TABLE IF NOT EXISTS stories (slug TEXT PRIMARY KEY, url TEXT UNIQUE, section TEXT, published INTEGER, updated INTEGER, item TEXT, brief TEXT)',
 'CREATE INDEX IF NOT EXISTS publications ON stories(published DESC)',
 'CREATE INDEX IF NOT EXISTS additions ON stories(updated DESC)',
 'CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER)',
 'CREATE TABLE IF NOT EXISTS checks (t INTEGER PRIMARY KEY, id TEXT, code TEXT)'
];
const j=JSON.stringify,parse=JSON.parse;
const unit=s=>s.primary?18:4;
function toPublic(a){
 const {title,slug,section,beat,lead,links,updated,published,announced,auto,location,tags,photo,kind}=a;
 return {kicker:a.kicker,games:a.games,title,slug,section,beat,lead,links,updated,published,announced,auto,location,tags,photo,kind};
}
const active=new Set(['stage','test','live']);
export class Edition {
 constructor(sql,env={}){
   this.sql=sql;this.env=env;
   this.usage={read:0,written:0,snapshots:0,hits:0};
   for(const query of init)sql.exec(query);
   if(!this.one("SELECT n FROM limits WHERE k='sources_v2'")){
     this.run("UPDATE feeds SET due=0,validators=NULL,fail=0 WHERE id in ('inbox','basket','tv3','csp','lhf')");
     this.run("INSERT INTO limits VALUES('sources_v2',1)");
   }
   if(!this.one("SELECT n FROM limits WHERE k='evidence_v3'")){
     // Re-read dated feeds lazily on their normal slot so that previously
     // title-only items can be assessed. Preserve existing releases and backoff.
     this.run("UPDATE feeds SET validators=NULL WHERE fail=0");
     this.run("INSERT INTO limits VALUES('evidence_v3',1)");
   }
 }
 backfill(now){
   if(this.env.EDITION_MODE!=='live'||this.one("SELECT n FROM limits WHERE k='features_v3'"))return;
   // Only expand the actual snapshots kept with the original reports.
   // A newer forecast must never be substituted for a past day.
   for(const entry of this.all("SELECT url,item FROM stories WHERE url LIKE 'met:%'")){
    const old=parse(entry.item),v=old.met;
    if(!v?.rows||!v.from)continue;
    const next=weatherStory(v.rows,v.from,old.published);
    if(next&&withinEditionRange(next))this.save(next,entry.url,now);
    else this.record('laikapstakli','jāpārskata arhīvs');
   }
   this.run("DELETE FROM limits WHERE k IN ('pressSlot','pressCheck','metPeriod','metDue')");
   this.run("UPDATE entries SET mark='fixture' WHERE id='floor' AND mark IN ('lead','queue','done') AND at>?",now-30*H);
   this.run("INSERT INTO limits VALUES('features_v3',1)");
 }
 measure(cursor){
  this.usage.read+=cursor.rowsRead||0;
  this.usage.written+=cursor.rowsWritten||0;
 }
 all(query,...args){
  const cursor=this.sql.exec(query,...args),rows=[...cursor];
  this.measure(cursor);
  return rows;
 }
 one(query,...args){return this.all(query,...args)[0];}
 run(query,...args){this.measure(this.sql.exec(query,...args));}
 status(full=true){
  const rows=this.all('SELECT id,last,ok,n,fail,code FROM feeds ORDER BY id').filter(f=>byId.has(f.id));
  const checks=this.all('SELECT t,id,code FROM checks ORDER BY t DESC LIMIT 10');
  // The intake runs every two minutes. Do not recount an entire day's
  // worth of candidates for each routine log entry.
  const queue=full?this.all("SELECT mark,count(*) n FROM entries WHERE at>? GROUP BY mark",Date.now()-30*H):[];
  return {sources:rows,calendars:calendarHealth(this),latest:checks,queue:Object.fromEntries(queue.map(r=>[r.mark,r.n])),active:rows.filter(s=>s.ok>0&&!s.fail).length,records:this.one('SELECT count(*) n FROM stories').n,
    latestRelease:this.one('SELECT max(updated) t FROM stories').t,mode:this.env.EDITION_MODE||'off'};
 }
 record(id,code,now=Date.now()){this.run('INSERT OR REPLACE INTO checks VALUES(?,?,?)',now,id,code);}
 async collect(s,now,http){
  const old=this.one('SELECT * FROM feeds WHERE id=?',s.id);
  if(old?.due>now)return;
  const due=now+(unit(s)-.55)*60000;
  try{
   const r=await loadFeed(s,old?.validators?parse(old.validators):{},http);
   let count=old?.n||0;
   if(!r.same){
    // Look up only links present in this response, including older feed
    // entries. Stay under SQLite's parameter limit for large publisher maps.
    const known=new Map();
    for(let i=0;i<r.items.length;i+=90){
     const urls=r.items.slice(i,i+90).map(r=>r.url);
     const viewed=this.all('SELECT url,id,item,mark FROM entries WHERE url IN ('+urls.map(()=>'?').join(',')+')',...urls);
     for(const x of viewed)if(x.id===s.id)known.set(x.url,x);
    }
    count=r.items.length;
    const reports=await enrichSports(s,r.items,known,this.env.blocked,now,url=>publicPage(url,http));
    for(const row of reports){
     const prev=known.get(row.url);
     const ok=!this.env.blocked?.has(row.url)&&eligible(row,now);
     // Never turn an unknown first-seen time into a publication date.
     const mark=!ok?'mention':s.id==='floor'?'fixture':s.primary?'queue':'lead';
     const serial=j(ok?row:{...row,intro:undefined});
     if(prev?.item===serial)continue;
     if(prev?.mark==='done'&&!ok)continue;
     this.run(`INSERT INTO entries VALUES(?,?,?,?,?,?,?) ON CONFLICT(url) DO UPDATE
       SET title=excluded.title,at=excluded.at,item=excluded.item,mark=excluded.mark
       WHERE entries.id=excluded.id AND entries.item<>excluded.item`,
       row.url,s.id,now,row.at||0,row.title,serial,mark);
    }
   }
   this.run('INSERT OR REPLACE INTO feeds VALUES(?,?,?,?,?,0,?,?)',s.id,now,now,due,count,r.same?'nemainīgs':'pieejams',
      r.same?old.validators:j({modified:r.modified,etag:r.etag}));
  }catch(err){
   const fail=(old?.fail||0)+1;
   const code=/^HTTP \d+$|^Nav aktuālu ierakstu$|^Izmērs$/.test(err.message)?err.message:'savienojums';
   this.run('INSERT OR REPLACE INTO feeds VALUES(?,?,?,?,?,?,?,?)',s.id,now,old?.ok||0,
     now+Math.min(180,unit(s)*2**Math.min(fail,5))*60000,old?.n||0,fail,code,old?.validators||'{}');
  }
 }
 save(story,source,now){
  if(story.auto&&!withinEditionRange(story))throw Error('apjoms');
  if(!story.slug||!/^[a-z0-9-]{4,124}$/.test(story.slug))throw Error('slug');
  const old=this.one('SELECT slug,published,section,item FROM stories WHERE url=?',source);
  const slug=old?.slug||story.slug;
  const x={...story,slug,section:old?.section||story.section,published:old?.published||now,updated:now};
  if(!old&&this.one('SELECT 1 FROM stories WHERE slug=?',slug))throw Error('adrešu sakritība');
  if(old&&j({...x,updated:0})===j({...parse(old.item),updated:0}))return false;
  this.run('INSERT OR REPLACE INTO stories VALUES(?,?,?,?,?,?,?)',slug,source,x.section,x.published,x.updated,j(x),j(toPublic(x)));
  this.cachedEdition=null;
  return true;
 }
 reserve(now){
   // Limit consumption before a request, including failures. A maximum
   // of 40,000 input bytes + 6,430 output tokens across both calls per attempt.
   // Never retry inference against a second provider or on public GET.
   const day=new Date(now).toISOString().slice(0,10),budget=this.env.EDITION_MODE==='live'?10:5;
   this.run('INSERT OR IGNORE INTO limits VALUES(?,0)',day);
   if(this.one('SELECT n FROM limits WHERE k=?',day).n>=budget)return false;
   const last=this.one("SELECT n FROM limits WHERE k='last'")?.n;
   if(last&&now-last<(this.env.EDITION_MODE==='live'?12:3)*60000)return false;
   this.run('UPDATE limits SET n=n+1 WHERE k=?',day);
   this.run("INSERT OR REPLACE INTO limits VALUES('last',?)",now);
   return true;
 }
 marked(url,mark){this.run('UPDATE entries SET mark=? WHERE url=?',mark,url);}
 publish(doc,item,now){
  if(this.env.EDITION_MODE!=='live'){
   this.run("INSERT OR REPLACE INTO limits VALUES('lastPreview',?)",j(doc));
   return 'pārbaudīts';
  }
  return this.save(doc,item.url,now)?'publicēts':'nemainīgs';
 }
 async match(now,http){
  if(!active.has(this.env.EDITION_MODE))return;
  const r=this.one("SELECT item FROM entries WHERE mark='fixture' AND at>? ORDER BY at DESC LIMIT 1",now-30*H);
  if(!r)return;
  const item=parse(r.item);
  if(!eligible(item,now)||this.env.blocked?.has(item.url))return this.marked(item.url,'related');
  let status='nav protokola';
  try{
   const article=await officialMatch(item,u=>publicPage(u,http));
   if(article){
    const other=this.one('SELECT url FROM stories WHERE slug=?',article.slug);
    if((other&&other.url!==item.url)||article.links.some(([u])=>this.env.blocked?.has(u)))status='atkārtojums';
    else status=this.publish(article,item,Date.now());
   }
  }catch{
   // Only retry transient transport failures, never bypass a failed score check.
   const key='game:'+item.url;
   const retry=this.one('SELECT n FROM limits WHERE k=?',key)?.n;
   if(!retry){
    this.run('INSERT OR REPLACE INTO limits VALUES(?,?)',key,now);
    this.record(item.source,'atkārtot');return;
   }
   status='avots';
  }
  this.record(item.source,status);
  this.marked(item.url,['publicēts','nemainīgs'].includes(status)?'done':'held');
 }
 async process(now,http){
  if(!this.env.AI||!active.has(this.env.EDITION_MODE))return;
  const day=new Date(now).toISOString().slice(0,10);
  if(this.one('SELECT n FROM limits WHERE k=?',day)?.n>=(this.env.EDITION_MODE==='live'?10:5))return;
  const last=this.one("SELECT n FROM limits WHERE k='last'")?.n;
  if(last&&now-last<(this.env.EDITION_MODE==='live'?12:3)*60000)return;
  const rows=this.all("SELECT item FROM entries WHERE mark IN ('queue','lead') AND at>? ORDER BY at DESC LIMIT 240",now-30*H)
    .map(r=>parse(r.item)).filter(r=>!this.env.blocked?.has(r.url)&&eligible(r,now));
  if(!rows.length)return;
  const recent=this.all('SELECT url,brief FROM stories ORDER BY updated DESC LIMIT 110').map(x=>({url:x.url,...parse(x.brief)}));
  const candidates=rows.filter(r=>byId.get(r.source).primary);
  // Assess each secondary item when a different outlet has also covered
  // this event. Titles, syndicated copies and preview/result pairs do not qualify.
  for(const r of rows){
   if(candidates.length>=5)break;
   if(byId.get(r.source).primary)continue;
   const peers=corroborate(r,rows,now);
   if(peers.length&&peers.reduce((n,t)=>n+t.intro.length,r.intro.length)>=960)candidates.push(r);
  }
  for(const item of candidates.slice(0,5)){
   const related=recent.filter(s=>s.url!==item.url);
   if(related.some(s=>s.links.some(([u])=>u===item.url)||overlap(s.title,item.title)>.58)){
    this.marked(item.url,'related');continue;
   }
   let status='pārbaude',stage='evidence',bundle;
   try{
    bundle=await evidence(item,http,rows,now);
    if(!this.reserve(now))return;
    stage='article';
    const doc=await writeBrief(this.env.AI,item,bundle);
    stage='storage';
    if(related.some(s=>overlap(s.title,doc.title)>=.62||doc.slug===s.slug))throw Error('atkārtojums');
    status=this.publish(doc,item,Date.now());
   }catch(e){
    status=/^(?:authority|URL|avots|avota atlase|apjoms|nav teksta|nepilnīgs teksts|atkārtojums|pārbaude|valoda|skaitļi|saites|slug|adrešu sakritība)$/.test(e.message)?e.message:stage+':'+(String(e.message).match(/(?:\b\d{3,5}\b|timeout|neuron|quota|model|unauthorized)/i)?.[0]||'kļūda');
   }
   const done=['publicēts','nemainīgs'].includes(status);
   this.record(item.source,status);
   this.marked(item.url,done?'done':'held');
   if(done)for(const peer of bundle.entries.slice(1))this.marked(peer.url,'related');
   if(stage!=='evidence')return;
  }
 }
 async tick(now,options={}){
  const next=this.one("SELECT n FROM limits WHERE k='tick'")?.n||0;
  if(next>now)return;
  this.run("INSERT OR REPLACE INTO limits VALUES('tick',?)",now+90000);
  const idx=Math.floor(now/120000);
  const due=sources.filter((s,i)=>s.primary?(i+idx)%9===0:(i+idx)%2===0);
  for(let i=0;i<due.length;i+=5)await Promise.all(due.slice(i,i+5).map(s=>this.collect(s,now,options.http)));
  if(idx%15===0){
   this.run('DELETE FROM entries WHERE first<?',now-6*24*H);
   this.run('DELETE FROM checks WHERE t<?',now-24*7*H);
   this.run("DELETE FROM limits WHERE (k LIKE 'game:%' OR k LIKE 'preview:%') AND n<?",now-7*24*H);
   this.run("DELETE FROM limits WHERE k LIKE '20__-__-__' AND k<?",new Date(now-10*24*H).toISOString().slice(0,10));
  }
  this.backfill(now);
  if(options.regions)try{await options.regions(this,now);}catch{this.record('laikapstakli','nav datu');}
  try{coverage(this,now);}catch{this.record('mediji','nav datu');}
  if(active.has(this.env.EDITION_MODE))await updateCalendars(this,now,options.http);
  await this.match(now,options.http);
  if(idx%5===0)try{await previewEdition(this,now);}catch{this.record('spēles','nav apskata');}
  await this.process(now,options.http);
  this.cachedEdition=null;
  return this.status(false);
 }
 // The public feed is shared by every edge location. Cache it in the
 // singleton between intake cycles. A publication invalidates it immediately.
 publicSnapshot(now){
  if(this.cachedEdition?.until>now){
   this.usage.hits++;
   return this.cachedEdition.value;
  }
  this.usage.snapshots++;
  const value=this.snapshot(now);
  this.cachedEdition={value,until:now+120000};
  return value;
 }
 snapshot(now){
  const rows=this.all('SELECT published,brief FROM stories ORDER BY published DESC LIMIT 271');
  const items=rows.slice(0,270).map(r=>parse(r.brief));
  // Do not truncate the Google News window at the archive's UI limit.
  if(rows[270]?.published>now-48*H){
   const extra=this.all('SELECT brief FROM stories WHERE published>? ORDER BY published DESC LIMIT 730 OFFSET 270',now-48*H);
   items.push(...extra.map(r=>parse(r.brief)));
  }
  const last=this.all('SELECT item FROM entries WHERE at>? ORDER BY at DESC LIMIT 360',now-24*H).map(r=>parse(r.item));
  const groups=groupLinks(last,now);
  const recent=this.all('SELECT item FROM entries INDEXED BY undated WHERE at=0 AND first>? ORDER BY first DESC LIMIT 150',now-48*H).map(r=>parse(r.item));
  const links=groupLinks(recent.map(r=>({...r,at:now})),now).map(g=>({key:g.key,label:g.label,section:g.section,beat:g.beat,links:g.links.map(v=>v.slice(0,2))}));
  const polled=this.one('SELECT max(ok) t FROM feeds').t||null;
  return {items,complete:rows.length<=270,groups,links,polled,pulse:pulse(last,now),games:gameCards(this,now)};
 }
 get(slug){const row=this.one('SELECT item FROM stories WHERE slug=?',slug);return row?parse(row.item):null;}
 sitemap(before=Number.MAX_SAFE_INTEGER){
   return this.all('SELECT slug,section,published,updated FROM stories WHERE published<? ORDER BY published DESC LIMIT 40000',before);
 }
}

