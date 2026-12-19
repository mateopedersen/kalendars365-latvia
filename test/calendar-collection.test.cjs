const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../assets/calendar-collection.js');
const previews=JSON.parse(fs.readFileSync('_data/preview-images.json')).images;
const months=['janvaris','februaris','marts','aprilis','maijs','junijs','julijs','augusts','septembris','oktobris','novembris','decembris'];
const kinds=['kalendars','pdf-kalendari','meness-kalendars'];

test('all 156 year/month pages put the correct downloads first and expose every month',()=>{
 let count=0;
 for(const kind of kinds)for(let year=2027;year<=2030;year++)for(const month of [null,...Array.from({length:12},(_,i)=>i+1)]){
  const url=core.path(kind,year,month),html=fs.readFileSync('_site'+url+'index.html','utf8');
  const main=html.slice(html.indexOf('<div class="calendar-collection-main">'));
  const gallery=kind==='meness-kalendars'?'moon-print-section':'a3-year-gallery';
  assert.match(main,new RegExp('^<div class="calendar-collection-main"><section class="'+gallery));
  assert(main.indexOf('<section class="calendar-period-content"')>main.indexOf(kind==='meness-kalendars'?'moon-print-card':'a3-design-card'),url);
  assert.equal((html.match(/class="collection-month-link/g)||[]).length,12,url);
  assert.equal((html.match(/<article class="(?:a3-design-card|moon-print-card)"/g)||[]).length,kind==='meness-kalendars'?4:15,url);
  assert.equal((html.match(/class="calendar-collection-layout"/g)||[]).length,1,url);
  assert(html.includes('data-collection-year="'+year+'"'));
  for(let number=1;number<=12;number++){
   const link=html.match(new RegExp('<a class="collection-month-link[^>]*data-month="'+number+'"[^>]*>'))?.[0];
   assert(link,url+' month '+number);
   assert(link.includes('href="'+core.path(kind,year,number)+'"'));
   assert.equal(link.includes('aria-current="page"'),month===number,url+' current month '+number);
  }
  assert(html.includes('/assets/calendar-collection.js?v='));count++;
 }
 assert.equal(count,156);
});

test('all download controls remain date-bound, complete and available on disk',()=>{
 for(const [file,kind] of [['downloads/gada-a3/manifest.json','kalendars'],['downloads/menesa-a3/manifest.json','kalendars'],['downloads/meness/manifest.json','meness-kalendars']]){
  const items=JSON.parse(fs.readFileSync(file)).items;
  for(const item of items.filter(row=>row.year>=2027&&row.year<=2030)){const html=fs.readFileSync('_site'+core.path(kind,item.year,item.month??null)+'index.html','utf8');for(const key of ['pdf','image']){assert(html.includes(item[key]));assert(fs.statSync('.'+item[key]).isFile());}assert(fs.statSync('.'+item.preview).isFile());assert(html.includes(previews[item.preview].src));assert(html.includes(previews[item.preview].srcset));}
 }
});

test('period stepping keeps leap days, ISO crossings and supported year boundaries correct',()=>{
 assert.equal(core.step('2027-12-28','week',1),'2028-01-04');
 assert.equal(core.step('2028-02-28','day',1),'2028-02-29');
 assert.equal(core.step('2028-02-29','day',1),'2028-03-01');
 assert.equal(core.step('2027-01-01','month',-1),null);
 assert.equal(core.step('2030-12-01','month',1),null);
 assert.equal(core.step('2030-12-31','day',1),null);
 assert.equal(core.step('2028-03-31','month',-1),'2028-02-01');
 assert.equal(core.step('2027-02-29','day',1),null);
 assert.equal(core.step('2027-12-15','year',1),'2028-01-01');
 assert.equal(core.destination('kalendars',{view:'month',shown:'2028-02-29'}),'/kalendars/2028/februaris/');
 assert.equal(core.destination('kalendars',{view:'year',shown:'2028-02-29'}),'/kalendars/2028/');
 assert.equal(core.path('kalendars',2026,12),null);assert.equal(core.path('meness-kalendars',2031,1),null);assert.equal(core.path('other',2027),null);
});

test('print shells keep the full annual calendar while navigation stays outside the sheet',()=>{
 for(const kind of ['kalendars','pdf-kalendari'])for(let year=2027;year<=2030;year++){
  const html=fs.readFileSync('_site'+core.path(kind,year)+'index.html','utf8');const printable=html.slice(html.indexOf('<section class="collection-print-year">'));
  assert.equal((printable.match(/<section class="mini-calendar">/g)||[]).length,12);
  assert(!printable.includes('collection-month-list'));
 }
});

test('all collections expose a visible first preview, direct downloads and the full grid without expanding anything',()=>{
  for(const year of [2027,2028,2029,2030])for(const month of [null,...Array.from({length:12},(_,i)=>i+1)]){
    const groups=month?'menesa-a3':'gada-a3';
    const sheets=JSON.parse(fs.readFileSync(`downloads/${groups}/manifest.json`)).items.filter(art=>art.year===year&&(art.month||null)===month);
    for(const k of kinds){
      const url=core.path(k,year,month);
      const doc=fs.readFileSync('_site'+url+'index.html','utf8');
      assert(!doc.includes('data-sheet-drawer'),url);
      assert(doc.includes('href="#veidnes-prieksskatijums"'),url);
      assert.equal(doc.split('id="veidnes-prieksskatijums"').length,2,url);
      const gallery=doc.split('<div class="calendar-collection-main">')[1].split('<section class="calendar-period-content"')[0];
      assert(!gallery.includes('<details'),url);
      const files=k==='meness-kalendars'
        ? JSON.parse(fs.readFileSync('downloads/meness/manifest.json')).items.filter(art=>art.year===year&&art.month===month)
        : sheets;
      const selected=files.find(art=>art.design===1);
      assert(gallery.includes('data-sheet-showcase'),url);
      assert(gallery.includes('data-sheet-image src="'+previews[selected.preview].src+'"'),url);
      assert.match(gallery,/<img data-sheet-image[^>]*loading="eager"[^>]*fetchpriority="high"/,url);
      assert(gallery.includes('data-sheet-pdf download href="'+selected.pdf+'"'),url);
      assert(gallery.includes('data-sheet-print href="'+selected.pdf+'"'),url);
      assert(gallery.includes('data-sheet-file download href="'+selected.image+'"'),url);
      assert.equal((gallery.match(/data-sheet-specs=/g)||[]).length,files.length,url);
      assert.equal((gallery.match(/id="visas-veidnes"/g)||[]).length,1,url);
      assert(gallery.indexOf('data-sheet-showcase')<gallery.indexOf('id="visas-veidnes"'),url);
      assert.equal(doc.includes('data-sheet-controls'),k!=='meness-kalendars',url);
      if(k==='meness-kalendars')continue;
      for(const art of sheets){
        const attrs=`id="veidne-${art.design}" data-sheet-format="${art.orientation}" data-sheet-holidays="${art.holidays?'yes':'no'}" href="${art.image}"`;
        assert(doc.includes(attrs),url+' '+art.design);
      }
      const pick=Number(doc.match(/data-sheet-suggestion href="#veidne-(\d+)"/)[1]);
      assert(sheets.some(s=>s.design===pick),url);
    }
  }
});

test('month and ISO week finders include leap day, days off, and days belonging to a different week year',()=>{
 const work=require('../assets/work-calendar-core.js');
 for(let y=2027;y<=2030;y++){
  const monthHtml=fs.readFileSync(`_site/menesa-kalendars/${y}/index.html`,'utf8');
  const weekHtml=fs.readFileSync(`_site/nedelas-kalendars/${y}/index.html`,'utf8');
  const annual=work.annual(y);
  const weeks=[...weekHtml.matchAll(/href="([^"]+)" data-week-from="([\d-]+)" data-week-to="([\d-]+)"/g)];
  for(const row of annual.rows){
    const hits=weeks.filter(([,url,start,end])=>row.date>=start&&row.date<=end);
    assert.equal(hits.length,1,row.date);
    assert(fs.existsSync('_site'+hits[0][1].split('?')[0]+'index.html'));
  }
  for(const period of annual.months){
    const last=period.rows.filter(d=>d.work).at(-1);
    assert.ok(monthHtml.includes(`?date=${last.date}#calendar-period-content" data-month-result="${period.month}"`),last.date);
    const row=monthHtml.match(new RegExp(`data-month-result="${period.month}"[^>]+`))[0];
    assert(row.includes('data-month-length="'+period.days+'"'));
    for(const field of ['short','off']){
      const days=period.rows.filter(d=>field==='short'?d.shortened:d.holiday.length).map(d=>Number(d.date.slice(-2)));
      assert.ok(row.includes(`data-month-${field}="${days.join(',')}"`));
    }
  }
 }
});

test('carry the chosen lunar city to a different period, never to a same-document print link',()=>{
 const base='https://kalendars365.lv/meness-kalendars/2028/februaris/?date=2028-02-29';
 assert.equal(core.lunarLink('#meness-drukai',base,'jelgava'),null);
 assert.equal(core.lunarLink('/kalendars/2028/',base,'jelgava'),null);
 assert.equal(core.lunarLink('https://example.org/meness-kalendars/',base,'jelgava'),null);
 const next=core.lunarLink('../marts/?date=2028-03-01&city=riga#dati',base,'jelgava');
 assert.equal(next,'https://kalendars365.lv/meness-kalendars/2028/marts/?date=2028-03-01&city=jelgava#dati');
});
