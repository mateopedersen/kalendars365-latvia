import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {ageAt,calendarFile,convert,duration,gmi,move,weeksBetween} from '../assets/lv-dates.mjs';

const require=createRequire(new URL('../tooling/critical-css/package.json',import.meta.url));
const {parseDocument}=require('htmlparser2');
const {findAll,textContent}=require('domutils');
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const json=file=>JSON.parse(read(file));
const {pages}=json('_data/lv-topics.json');
const catalog=Object.values(pages);
const render=url=>read('_site'+url+'index.html');
const page=id=>parseDocument(render(pages[id].url)).children;

test('all Latvian planning topics are discoverable, with their own source content and one canonical URL',()=>{
  const paths=new Set(json('docs/route-manifest.json').filter(r=>r.indexable).map(r=>r.url));
  const entries=json('assets/search-index.json');
  const index=new Set(entries.map(r=>r.url));
  for(const item of entries) {
    assert.doesNotMatch([item.title,item.description,item.keywords].join(' '),/\b2026\b/,item.url);
  }
  const directory=render('/visi-riki/'),sitemap=read('_site/sitemap.xml');
  assert.equal(catalog.filter(r=>r.kind!=='hub').length,40);
  for(const key of ['url','title','description','intro'])assert.equal(new Set(catalog.map(r=>r[key])).size,catalog.length,key);
  for(const t of catalog){
    const nodes=page(t.id);
    assert(paths.has(t.url)&&index.has(t.url)&&sitemap.includes('https://kalendars365.lv'+t.url+'<'),t.url);
    assert(directory.includes('href="'+t.url+'"'),t.url);
    const title=findAll(e=>e.name==='h1',nodes);
    assert.equal(title.length,1,t.id);
    assert.equal(textContent(title[0]),t.title);
    const links=findAll(e=>e.name==='link'&&e.attribs.rel==='canonical',nodes);
    assert.deepEqual(links.map(e=>e.attribs.href),['https://kalendars365.lv'+t.url]);
    const subject=findAll(e=>e.attribs['data-lv-topic']===t.id,nodes);
    assert.equal(subject.length,1);
    assert.ok(textContent(subject[0]).includes(t.intro));
    assert.doesNotMatch(t.title+' '+t.description+' '+textContent(subject[0]),/\b2026\b/);
    for(const path of [t.parent,...t.related])assert(paths.has(path),t.url+' -> '+path);
    for(const anchor of findAll(e=>e.name==='a'&&e.attribs.href?.startsWith('/'),subject)){
      const path=anchor.attribs.href.split(/[?#]/)[0];
      assert(path.endsWith('/')?paths.has(path):fs.existsSync('_site'+path),t.url+' -> '+path);
    }
    if(['raise','gmi','hourly','age','nameday','birthday','budget'].includes(t.id)){
      assert.ok(render(t.url).includes('data-context-only="true"'),t.url);
    }
  }
});

test('40 topic pages keep a useful outline, working jump links and relevant, unique answers',()=>{
  const detail=json('_data/lv-answers.json');
  const known=new Set(Object.values({...json('_data/lv-topics.json').sources,...detail.sources}).map(v=>v[1]));
  const paths=new Set(json('docs/route-manifest.json').filter(r=>r.indexable).map(r=>r.url));
  const questions=new Set(), answers=new Set();
  const members=catalog.filter(t=>t.kind!=='hub');
  assert.deepEqual(Object.keys(detail.topics).sort(),members.map(t=>t.id).sort());
  const cls=(e,name)=>e.attribs.class?.split(/\s+/).includes(name);
  const inside=(nodes,name)=>findAll(e=>cls(e,name),nodes);
  for(const t of members){
    const nodes=page(t.id), data=detail.topics[t.id];
    const headings=findAll(e=>/^h[1-6]$/.test(e.name),nodes);
    assert.equal(headings[0].name,'h1',t.url);
    let level=0;
    for(const e of headings){
      const next=Number(e.name[1]);
      assert(next<=3&&next<=level+1&&textContent(e).trim(),t.url+' '+e.name);
      level=next;
    }
    assert.equal(inside(nodes,'lv-topic-art').length,1,t.url);
    assert(fs.existsSync('_site/assets/'+data.art+'.svg'),t.url);
    assert.equal(inside(nodes,'fieldbook').length,1,t.url);
    assert.equal(inside(nodes,'page-reading').length,1,t.url);
    const nav=inside(nodes,'lv-topic-nav');
    assert.equal(nav.length,1,t.url);
    const jumps=findAll(e=>e.name==='a',nav);
    assert(jumps.length>=3,t.url);
    for(const link of jumps){
      const id=link.attribs.href.slice(1);
      assert.equal(findAll(e=>e.attribs.id===id,nodes).length,1,t.url+' #'+id);
    }
    const section=inside(nodes,'lv-faq');
    assert.equal(section.length,1,t.url);
    const items=findAll(e=>e.name==='details',section);
    assert.equal(items.length,3,t.url);
    for(const [i,item] of items.entries()){
      const summary=findAll(e=>e.name==='summary',[item]);
      assert.equal(summary.length,1,t.url);
      const headings=findAll(e=>e.name==='h3',summary);
      assert.equal(headings.length,1,t.url);
      const question=textContent(headings[0]).trim();
      const paragraphs=findAll(e=>e.name==='p',[item]);
      assert.equal(paragraphs.length,1,t.url);
      const answer=textContent(paragraphs[0]).trim();
      assert.equal(question,data.faq[i].question);
      assert.equal(answer,data.faq[i].answer.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1'));
      assert(!questions.has(question)&&!answers.has(answer),t.url);
      assert.doesNotMatch(question+' '+answer,/\b2026\b/);
      questions.add(question);answers.add(answer);
    }
    const prose=[...inside(nodes,'lv-context'),...inside(nodes,'lv-lookup')];
    assert.equal(prose.length,1,t.url);
    const external=findAll(e=>e.name==='a'&&e.attribs.href?.startsWith('https://'),prose);
    assert(external.length,t.url);
    for(const a of external)assert(known.has(a.attribs.href),t.url+' '+a.attribs.href);
    const links=findAll(e=>e.name==='a'&&e.attribs.href?.startsWith('/'),prose.concat(section));
    assert(new Set(links.map(l=>l.attribs.href)).size>=2,t.url);
    for(const link of links){
      const destination=link.attribs.href;
      assert(paths.has(destination)&&destination!==t.url&&textContent(link).trim(),t.url+' -> '+destination);
    }
  }
  assert.equal(questions.size,120);
});

test('the Advent shortcut leads to all 24 activities in the same order as the printable',()=>{
  const pageNodes=page('advent');
  const [summary]=findAll(e=>e.name==='summary'&&e.attribs.id==='kartites',pageNodes);
  assert.equal(summary.parent.name,'details');
  const entries=findAll(e=>e.name==='li',[summary.parent]);
  assert.equal(entries.length,24);
  assert.deepEqual(entries.map(e=>textContent(e)),json('_data/lv-activities.json').tasks);
});

test('A4 files and web previews correspond to accepted pages, and the annual workbook is served',()=>{
  const files=json('downloads/veidnes/manifest.json');
  assert.equal(Object.values(files).flat().length,49);
  assert.equal(Object.values(files).flat().reduce((n,f)=>n+f.pages,0),50);
  assert.equal(catalog.filter(t=>t.kind==='print').length,14);
  for(const key of ['timesheet','leave','habits'])assert.equal(files[key].length,12);
  for(const [id,versions] of Object.entries(files)){
    const html=render(pages[id].url);
    for(const file of versions){
      assert(Math.abs(Math.min(file.width,file.height)-595.28)<.1&&Math.abs(Math.max(file.width,file.height)-841.89)<.1);
      assert.equal(file.images.length,file.pages);
      for(const item of [file,...file.images]){
        const path=item.src||item.pdf;
        const bytes=fs.readFileSync('_site'+path);
        assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256);
        assert(html.includes('"'+path+'"'),path);
        assert.equal(bytes.toString('ascii',0,4),item.src?'RIFF':'%PDF');
      }
    }
  }
  assert.equal(fs.readFileSync('_site/downloads/veidnes/timesheet/darba-laiks-2027.xlsx').toString('ascii',0,2),'PK');
});

test('school seasons and class-specific exams follow the correct calendar and academic years',()=>{
  const cal=render('/skolas-brivlaiki/2027/'),term=render('/skolas-brivlaiki/2027-28/');
  for(const [label,from,end] of [['Pavasara','03-08','03-12'],['Vasaras','06-01','08-31'],['Rudens','10-18','10-22'],['Ziemas','12-20','12-31']]){
    assert(cal.includes(label+' brīvlaiks 2027'));
    for(const day of [from,end])assert.ok(cal.includes('datetime="2027-'+day+'"'));
  }
  for(const date of ['2027-10-18','2027-12-20','2028-03-13','2028-06-01','2028-06-09','2028-06-16'])assert(term.includes(date),date);
  for (const [year,markup,ends] of [[2027,cal,['11','18']],[2028,term,['09','16']],[2028,render('/skolas-brivlaiki/2028/'),['09','16']]]) {
    const season=id=>findAll(e=>e.attribs.id===id+'-brivlaiks-'+year,parseDocument(markup).children)[0];
    const dates=findAll(e=>e.name==='time',season('vasaras').children).map(e=>e.attribs.datetime);
    for(const day of ends)assert.ok(dates.includes(year+'-06-'+day));
    assert.match(textContent(season('pavasara')),/1\.–12\. klasei/);
    assert.match(textContent(season('pavasara')),/papildu brīvdienu nedēļu 1\. klasei/);
  }
  assert.match(textContent(parseDocument(render(pages.school.url))),/visām klasēm, arī pirmklasniekiem/);
  for(const [id,all,count] of [['grade9',7,7],['grade12',49,45],['monitor',30,30]]){
    const rows=findAll(e=>Object.hasOwn(e.attribs,'data-exam-row'),page(id));
    assert.equal(rows.length,all);
    const events=rows.filter(e=>e.attribs['data-lv-event']);
    assert.equal(events.length,count);
    for(const row of rows)assert.equal(textContent(row).includes(' vai '),!row.attribs['data-lv-event']);
    const entries=events.map(e=>JSON.parse(e.attribs['data-lv-event']));
    assert.equal(new Set(entries.map(e=>e.title+' '+e.day)).size,count);
    for(const item of entries)assert.match(item.day,/^2027-\d\d-\d\d$/);
    if(id==='grade9')assert(entries.some(e=>e.day==='2027-05-25'&&e.title.includes('Matemātika')));
  }
});

test('dates, leap birthdays, shifts and Riga daylight saving boundaries',()=>{
  assert.equal(move('2027-05-20',-90),'2027-02-19');
  assert.throws(()=>move('2027-02-29',1));
  assert.deepEqual(weeksBetween('2027-03-01','2027-03-15',true),{days:15,weeks:2,extra:1});
  assert.throws(()=>weeksBetween('2027-04-01','2027-03-31'));
  assert.equal(ageAt('2000-02-29','2027-02-28').years,27);
  assert.equal(ageAt('2000-02-29','2027-02-28').next,'2028-02-29');
  assert.equal(ageAt('2000-01-31','2027-03-30').days,30);
  assert.throws(()=>ageAt('2027-03-02','2027-03-01'));
  assert.equal(duration('22:00','06:00',true,30).net,450);
  assert.throws(()=>duration('09:00','10:00',false,61));
  assert.deepEqual(gmi(3,350),{threshold:497,gap:147});
  assert.deepEqual(gmi(1,260),{threshold:207,gap:0});
  assert.throws(()=>convert('2027-03-28','03:30','Europe/London'));
  assert.deepEqual(convert('2027-10-31','03:30','Europe/London').map(o=>o.offset),[180,120]);
  assert.equal(convert('2027-01-01','00:30','America/New_York')[0].day,'2026-12-31');
  assert.equal(convert('2027-07-22','11:20','Asia/Kolkata')[0].time,'13:50');
});

test('event exports use local start times, exclusive all-day end dates and folded UTF-8 lines',()=>{
  const fixtures=json('_data/lv-activities.json').events;
  const games=fixtures.hockey.map(([day,end,title,place,,time])=>({day,end,title,place,time}));
  const url='https://kalendars365.lv/hokejs/2027/';
  const text=calendarFile(games,url);
  assert.equal(text.match(/BEGIN:VEVENT/g)?.length,7);
  assert(text.includes('DTSTART:20270514T182000Z'));
  const extra=calendarFile([{day:'2027-03-08',end:'2027-03-12',title:'Ķīpsala, A; B\r\n'+('ā'.repeat(76))}],url);
  assert(extra.includes('DTEND;VALUE=DATE:20270313'));
  assert(extra.includes('Ķīpsala\\, A\\; B\\n'));
  for(const l of (text+extra).split('\r\n'))assert(Buffer.byteLength(l)<=75);
  assert.throws(()=>calendarFile([],url));
  assert.throws(()=>calendarFile([{day:'2027-10-31',title:'A',time:'03:30'}],url));
  const payments=findAll(e=>e.attribs['data-account'],page('accounting')).map(e=>JSON.parse(e.attribs['data-lv-event']));
  assert.equal(payments.length,48);
  assert(payments.some(e=>e.day==='2027-01-18'&&e.title==='Darba devēja ziņojums · par iepriekšējo periodu'));
  assert.equal(payments.filter(e=>e.day==='2027-06-25').length,2);
});
