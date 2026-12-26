import {pulse} from './pulse.mjs';
import {H,sources,byId,loadFeed} from './inputs.mjs';
import {groupLinks,overlap,comparable} from './signals.mjs';
import {eligible,evidence,writeBrief} from './editor.mjs';
import {dayKey,articleUrl} from '../../lib/edition/topics.mjs';

const init=[
 'CREATE TABLE IF NOT EXISTS feeds (id TEXT PRIMARY KEY, last INTEGER, ok INTEGER, due INTEGER, n INTEGER, fail INTEGER, code TEXT, validators TEXT)',
 'CREATE TABLE IF NOT EXISTS entries (url TEXT PRIMARY KEY, id TEXT, first INTEGER, at INTEGER, title TEXT, item TEXT, mark TEXT)',
 'CREATE INDEX IF NOT EXISTS outlets ON entries(id, first DESC)',
 'CREATE INDEX IF NOT EXISTS arrivals ON entries(at DESC)',
 'CREATE INDEX IF NOT EXISTS pending ON entries(mark,at DESC)',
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
 return {kicker:a.kicker,title,slug,section,beat,lead,links,updated,published,announced,auto,location,tags,photo,kind};
}
const active=new Set(['stage','test','live']);
export class Edition {
 constructor(sql,env={}){
   this.sql=sql;this.env=env;
   for(const query of init)sql.exec(query);
   if(!this.one("SELECT n FROM limits WHERE k='sources_v2'")){
     this.run("UPDATE feeds SET due=0,validators=NULL,fail=0 WHERE id in ('inbox','basket','tv3','csp','lhf')");
     this.run("INSERT INTO limits VALUES('sources_v2',1)");
   }
 }
 all(query,...args){return [...this.sql.exec(query,...args)];}
 one(query,...args){return this.all(query,...args)[0];}
 run(query,...args){this.sql.exec(query,...args);}
 status(){
  const rows=this.all('SELECT id,last,ok,n,fail,code FROM feeds ORDER BY id');
  const checks=this.all('SELECT t,id,code FROM checks ORDER BY t DESC LIMIT 10');
  return {sources:rows,latest:checks,active:rows.filter(s=>s.ok>0&&!s.fail).length,records:this.one('SELECT count(*) n FROM stories').n,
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
    const viewed=this.all('SELECT url,title FROM entries WHERE id=? ORDER BY first DESC LIMIT 95',s.id);
    const known=new Map(viewed.map(x=>[x.url,x.title]));
    count=r.items.length;
    for(const row of r.items){
     if(known.get(row.url)===row.title)continue;
     // An undated link never appears to be new on first discovery.
     const at=row.at||null;
     const mark=!this.env.blocked?.has(row.url)&&eligible(row,now)?'queue':'mention';
     const serial=mark==='queue'?row:{...row,intro:undefined};
     this.run(`INSERT INTO entries VALUES(?,?,?,?,?,?,?) ON CONFLICT(url) DO UPDATE SET title=excluded.title,item=excluded.item,mark=excluded.mark WHERE entries.title<>excluded.title`,
       row.url,s.id,now,at??0,row.title,j(serial),mark);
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
  if(!story.slug||!/^[a-z0-9-]{4,124}$/.test(story.slug))throw Error('slug');
  const old=this.one('SELECT slug,published,section,item FROM stories WHERE url=?',source);
  const slug=old?.slug||story.slug;
  const x={...story,slug,section:old?.section||story.section,published:old?.published||now,updated:now};
  if(!old&&this.one('SELECT 1 FROM stories WHERE slug=?',slug))throw Error('adrešu sakritība');
  if(old&&j({...x,updated:0})===j({...parse(old.item),updated:0}))return false;
  this.run('INSERT OR REPLACE INTO stories VALUES(?,?,?,?,?,?,?)',slug,source,x.section,x.published,x.updated,j(x),j(toPublic(x)));
  return true;
 }
 reserve(now){
   // Limit consumption before a request, including failures. A maximum
   // of 2 calls × 4,800 input bytes + 1,140 output tokens per attempt.
   // Never retry inference against a second provider or on public GET.
   const day=new Date(now).toISOString().slice(0,10),budget=this.env.EDITION_MODE==='live'?76:5;
   this.run('INSERT OR IGNORE INTO limits VALUES(?,0)',day);
   if(this.one('SELECT n FROM limits WHERE k=?',day).n>=budget)return false;
   const last=this.one("SELECT n FROM limits WHERE k='last'")?.n;
   if(last&&now-last<(this.env.EDITION_MODE==='live'?12:3)*60000)return false;
   this.run('UPDATE limits SET n=n+1 WHERE k=?',day);
   this.run("INSERT OR REPLACE INTO limits VALUES('last',?)",now);
   return true;
 }
 async process(now,http){
  if(!this.env.AI||!active.has(this.env.EDITION_MODE))return;
  const pending=this.all("SELECT item FROM entries WHERE mark='queue' AND at>? ORDER BY at DESC LIMIT 25",now-30*H).map(r=>parse(r.item));
  if(!pending.length)return;
  const last=this.all('SELECT url,brief FROM stories ORDER BY updated DESC LIMIT 90').map(x=>({url:x.url,...parse(x.brief)}));
  for(const item of pending.slice(0,5)){
   if(!eligible(item,now)){
    this.run("UPDATE entries SET mark='mention' WHERE url=?",item.url);
    continue;
   }
   const match=last.find(s=>s.url!==item.url&&overlap(s.title,item.title)>.58);
   if(match||this.env.blocked?.has(item.url)){
    this.run("UPDATE entries SET mark='related' WHERE url=?",item.url);
    continue;
   }
   if(!this.reserve(now))return;
   let status='pārbaude',stage='evidence';
   try{
    const raw=await evidence(item,http);
    stage='article';
    const doc=await writeBrief(this.env.AI,item,raw);
    stage='storage';
    if(last.some(s=>s.url!==item.url&&overlap(s.title,doc.title)>=.62))throw Error('atkārtojums');
    if(this.env.EDITION_MODE==='live'){
     this.save(doc,item.url,Date.now());
     status='publicēts';
    }else{
     status='pārbaudīts';
     this.run("INSERT OR REPLACE INTO limits VALUES('lastPreview',?)",j(doc));
    }
   }catch(e){
    status=/^(?:authority|URL|avots|avota atlase|apjoms|nav teksta|nepilnīgs teksts|atkārtojums|pārbaude|valoda|skaitļi|slug|adrešu sakritība)$/.test(e.message)?e.message:stage+':'+(String(e.message).match(/(?:\b\d{3,5}\b|timeout|neuron|quota|model|unauthorized)/i)?.[0]||'kļūda');
   }
   this.record(item.source,status);
   this.run("UPDATE entries SET mark=? WHERE url=?",status==='publicēts'?'done':'held',item.url);
   return;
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
   this.run("DELETE FROM limits WHERE k LIKE '20__-__-__' AND k<?",new Date(now-10*24*H).toISOString().slice(0,10));
  }
  if(options.regions)try{await options.regions(this,now);}catch{this.record('laikapstakli','nav datu');}
  await this.process(now,options.http);
  return this.status();
 }
 snapshot(now){
  const items=this.all('SELECT brief FROM stories ORDER BY updated DESC LIMIT 270').map(r=>parse(r.brief));
  const last=this.all('SELECT item FROM entries WHERE at>? ORDER BY at DESC LIMIT 360',now-24*H).map(r=>parse(r.item));
  const groups=groupLinks(last,now);
  const recent=this.all('SELECT item FROM entries WHERE at=0 AND first>? ORDER BY first DESC LIMIT 150',now-48*H).map(r=>parse(r.item));
  const links=groupLinks(recent.map(r=>({...r,at:now})),now).map(g=>({key:g.key,label:g.label,section:g.section,beat:g.beat,links:g.links.map(v=>v.slice(0,2))}));
  const polled=this.one('SELECT max(ok) t FROM feeds').t||null;
  return {items,groups,links,polled,pulse:pulse(last,now)};
 }
 get(slug){const row=this.one('SELECT item FROM stories WHERE slug=?',slug);return row?parse(row.item):null;}
 sitemap(before=Number.MAX_SAFE_INTEGER){
   return this.all('SELECT slug,section,published,updated FROM stories WHERE published<? ORDER BY published DESC LIMIT 40000',before);
 }
}

