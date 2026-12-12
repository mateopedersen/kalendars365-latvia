import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../tooling/critical-css/package.json',import.meta.url));
const {parseDocument}=require('htmlparser2');
const {findAll,nextElementSibling,textContent}=require('domutils');
import {citySky,formatTime} from '../assets/sky-core.mjs';
const load=name=>JSON.parse(fs.readFileSync(new URL('../'+name,import.meta.url),'utf8'));
const cities=new Map(load('_data/cities.json').cities.map(c=>[c.id,c]));
const notes=load('_data/page-guides.json').pages;
const moon=load('assets/calendar-data.json').moon;
const routes=load('docs/route-manifest.json').filter(r=>r.indexable);
test('every 2027–2030 calendar, print, holiday, work and lunar guide includes a distinct worked question',()=>{
  const seen=new Set(),answers=new Set();
  const pages=routes.filter(r=>['year','calendar_month','print_index','print_month','holiday_year','holiday_month','work_year','work_month','lunar_year','lunar_month'].includes(r.family));
  assert.equal(pages.length,260);
  for(const {url} of pages){
    const {caseHeading,caseLinks,paragraphs}=notes[url];
    assert.ok(caseHeading?.endsWith('?'),url);
    assert.ok(!seen.has(caseHeading),url);seen.add(caseHeading);
    const text=paragraphs.at(-1);
    assert.ok(text.length>115 && !answers.has(text),url);
    answers.add(text);
    assert.ok(caseLinks.length>0 && caseLinks.every(x=>text.includes(x.text)),url);
  }
});
test('monthly sky examples open the stated city and date and match the local calculator and phase tables',()=>{
  const months=routes.filter(r=>r.family==='lunar_month');
  assert.equal(months.length,48);
  for(const {url} of months){
    const {caseLinks,paragraphs,basis}=notes[url];
    const month=[basis.year,String(basis.month).padStart(2,'0')].join('-');
    const times=new Set(moon.filter(m=>m.date.startsWith(month)).map(m=>m.time));
    const example=paragraphs.at(-1);
    const dated=caseLinks.filter(t=>t.url.includes('?date='));
    assert.ok(dated.length>=1,url);
    for(const {url:href} of dated){
      const target=new URL(href,'https://kalendars365.lv');
      const id=target.pathname.split('/')[2];
      const date=target.searchParams.get('date');
      assert.equal(date.slice(0,7),month,href);
      const sky=citySky(date,cities.get(id));
      const values=[...sky.moon.rises,...sky.moon.sets,sky.sun.sunrise,sky.sun.sunset];
      for(const v of values)times.add(formatTime(v));
    }
    for(const time of example.match(/\b\d\d:\d\d\b/g)??[]){
      if(times.has(time) || time.endsWith(':00'))continue;
      // Deliberate times chosen by an observer, separate from predicted events.
      assert.ok(['22:35'].includes(time)&&url==='/meness-kalendars/2027/maijs/',url+' '+time);
    }
  }
});

test('all 209 ISO week guides have individual exercises with correct week and comparison dates',()=>{
  const pages=routes.filter(r=>r.family==='iso_week');
  assert.equal(pages.length,209);
  const questions=new Set(),answers=new Set();
  const day=86400000;
  for(const {url} of pages){
    const {caseHeading,caseLinks,paragraphs,basis}=notes[url];
    const text=paragraphs.at(-1);
    assert.ok(caseHeading?.endsWith('?') && text.length>115,url);
    assert.ok(!questions.has(caseHeading) && !answers.has(text),url);
    questions.add(caseHeading);answers.add(text);
    assert.ok(caseLinks.length>0 && caseLinks.every(t=>text.includes(t.text)),url);
    assert.equal(new Date(basis.first).getUTCDay(),1,url);
    assert.equal(Date.parse(basis.last)-Date.parse(basis.first),6*day,url);
    const dates=caseLinks.map(t=>new URL(t.url,'https://kalendars365.lv').searchParams.get('date')).filter(Boolean);
    if(dates.length){
      assert.ok(dates.some(d=>d>=basis.first&&d<=basis.last),url+' '+dates);
      for(const date of dates)assert.ok(Date.parse(date)>=Date.parse(basis.first)-14*day && Date.parse(date)<=Date.parse(basis.last)+14*day,url+' '+date);
    }
  }
});

test('each local exercise opens its date and describes a measured event at the selected coordinates',()=>{
  const local=routes.filter(r=>['sun_city','moon_city'].includes(r.family));
  assert.equal(local.length,164);
  for(const {url} of local){
    const {basis,caseDate,caseHeading,caseLinks,paragraphs}=notes[url];
    const id=basis.cityId;
    assert.match(caseDate,/^2027-\d\d-\d\d$/,url);
    const sky=citySky(caseDate,cities.get(id));
    const {sun,moon:orb}=sky;
    const events=[sun.dawn,sun.sunrise,sun.solarNoon,sun.sunset,sun.dusk,...orb.rises,...orb.sets];
    const calculated=events.map(t=>formatTime(t));
    const mentioned=[...(caseHeading+' '+paragraphs.at(-1)).matchAll(/\b(\d{1,2})[:.](\d\d)\b/g)].map(m=>m[1].padStart(2,'0')+':'+m[2]);
    assert.ok(mentioned.some(t=>calculated.includes(t)),url+' '+caseDate+' '+mentioned.join());
    for(const link of caseLinks.filter(t=>t.url.includes('?date'))){
      const u=new URL(link.url,'https://kalendars365.lv');
      assert.equal(u.pathname.split('/')[2],id,url);
      assert.equal(u.searchParams.get('date'),caseDate,url);
    }
    assert.ok(fs.readFileSync('_site'+url+'index.html','utf8').includes('data-example-date="'+caseDate+'"'),url);
  }
});

test('each public non-blog route shows its own question, complete worked answer and destination links once',()=>{
  const pages=routes.filter(({url})=>!url.startsWith('/blogs/'));
  assert.equal(pages.length,914);
  const destinations=new Set(routes.map(r=>r.url)),titles=new Set(),answers=new Set();
  // Source copy is plain text. Let the HTML parser interpret entities once,
  // including literal &amp; strings which would otherwise be decoded twice.
  const normalize=s=>s.replace(/\s+/g,' ').trim();
  const text=node=>normalize(textContent(node));
  const problems=[];
  for(const {url} of pages){
    const {caseHeading,caseLinks,paragraphs}=notes[url]??{};
    assert.ok(caseHeading?.endsWith('?') && caseLinks?.length && paragraphs?.length,url);
    const answer=normalize(paragraphs.at(-1));
    assert.ok(!titles.has(caseHeading) && !answers.has(answer),'repeated case '+url);
    titles.add(caseHeading);answers.add(answer);
    const html=fs.readFileSync('_site'+url+'index.html','utf8');
    const doc=parseDocument(html);
    const hits=findAll(n=>n.name==='h3' && text(n)===normalize(caseHeading),doc.children);
    if(hits.length!==1){problems.push([url,'headings',hits.length]);continue;}
    const paragraph=nextElementSibling(hits[0]);
    if(paragraph?.name!=='p'){problems.push([url,'missing answer paragraph']);continue;}
    const rendered=findAll(n=>n.name==='a' && n.attribs.href,paragraph.children);
    if(!text(paragraph).includes(answer))problems.push([url,'incomplete answer']);
    for(const {text:anchor,url:to} of caseLinks){
      assert.ok(destinations.has(to.split('?')[0]),to);
      if(!rendered.some(a=>a.attribs.href===to && text(a)===normalize(anchor)))problems.push([url,to,'link']);
    }
  }
  assert.equal(problems.length,0,JSON.stringify(problems.slice(0,10)));
});
