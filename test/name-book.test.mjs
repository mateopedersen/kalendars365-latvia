import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const rows=read('_data/name-days-current.json').records;
const notes=read('_data/page-guides.json').pages;
const book=Object.entries(notes).filter(([_,n])=>Object.hasOwn(n.basis||{},'traditionalRecords'));
const html=url=>fs.readFileSync((process.env.K365_SITE||'_site')+url+'index.html','utf8');
const alphabetical=(a,b)=>a.localeCompare(b,'lv');

test('every VVC spelling occurs on its actual day and in one visible group, even without scripts',()=>{
 const all=[],questions=new Set();
 for(const [url,note] of book.filter(([_,n])=>n.basis.month&&!n.basis.name)){
  const page=html(url),m=note.basis.month;
  questions.add(note.heading);
  assert.ok(page.includes(`data-name-book="${m}"`),url);
  assert.ok(!page.includes('data-widget="names"'),url);
  const days=[...page.matchAll(/<article class="name-book-day" data-book-day="(\d+)">([\s\S]*?)<\/article>/g)];
  assert.equal(days.length,new Date(Date.UTC(2027,m,0)).getUTCDate(),url);
  for (const [,d,row] of days) {
    const groups=row.split('<details data-book-extra>');
    for(const [i,kind] of ['traditional','extended'].entries()){
      const names=[...(groups[i]||'').matchAll(/<span data-book-name>([^<]+)<\/span>/g)].map(a=>a[1]);
      assert.deepEqual(names.sort(alphabetical),rows.filter(x=>x.day===Number(d)&&x.month===m&&x.kind===kind).map(x=>x.name).sort(alphabetical),url+' '+d+' '+kind);
      all.push(...names);
    }
  }
  if(m===2)assert.ok(page.includes('29. februārim'),url);
 }
 assert.equal(questions.size,12);
 assert.deepEqual(all.sort(alphabetical),rows.map(x=>x.name).sort(alphabetical));
});
test('personal calendars link to the exact day, with a distinct greeting and the printed spelling',()=>{
 const messages=new Set();
 for(const [url,note] of book.filter(([_,n])=>n.basis.name)){
  const page=html(url),name=note.basis.name,row=rows.find(r=>r.name===name);
  assert.ok(page.includes(`data-name-book="${row.month}" data-book-person="${name}" data-book-person-day="${row.day}"`),url);
  assert.ok(page.includes(`?day=${row.day}#vardadienas`),url);
  assert.ok(page.includes(`data-print-name="${name}"`),url);
  const copy=page.match(/<p data-book-message>([^<]+)<\/p>/)?.[1];
  assert.ok(copy?.includes(','),url);
  messages.add(copy);
 }
 assert.equal(messages.size,20);
});

test('shared tools contain all five visible VVC fields without thousands of repeated source URLs',()=>{
 const data=read('assets/category-data.json');
 assert.deepEqual(data.names,read('assets/calendar-data.json').names.map(({name,day,month,kind,language})=>({name,day,month,kind,language})));
 assert.equal(data.names.length,5652);
 assert(data.names.some(n=>n.language==='ltg'));
 assert(data.namesSource.checkedAt);
});
