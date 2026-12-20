import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const catalog=read('_data/page-guides.json'),notes=catalog.pages,manifest=read('docs/route-manifest.json');
const data=read('assets/calendar-data.json'),trustPages=read('_data/trust-pages.json').pages;
const dates=(first,last)=>{let days=[];for(let d=new Date(first+'T12:00:00Z'),end=new Date(last+'T12:00:00Z');d<=end;d.setUTCDate(d.getUTCDate()+1))days.push(d.toISOString().slice(0,10));return days;};
const isWeekday=date=>![0,6].includes(new Date(date+'T12:00:00Z').getUTCDay());
const offDates=new Set(data.holidays.filter(x=>x.dayOff).map(x=>x.date));
const isoWeek=value=>{let d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const year=d.getUTCFullYear(),start=new Date(Date.UTC(year,0,1,12));return{year,week:Math.ceil((((d-start)/86400000)+1)/7)};};

test('every published page has two or three substantive notes with no duplicated paragraph',()=>{
  const expected=new Set([...manifest.filter(x=>!x.family.startsWith('blog_')).map(x=>x.url),'/nedelas-kalendars/2031/01/','/404.html','/500.html']);
  assert.deepEqual(new Set(Object.keys(notes)),expected);
  assert.equal(Object.keys(notes).length,expected.size);
  const paragraphs=new Set();
  for(const [url,note] of Object.entries(notes)){
    const coreLength=note.paragraphs.length-(note.caseHeading ? 1 : 0);
    assert.ok([2,3].includes(coreLength),url);
    if(note.caseHeading){
      assert.ok(note.caseHeading.endsWith('?'),url);
      assert.ok(note.paragraphs.at(-1).length>=95,url);
      assert.deepEqual(note.linkedParagraphs.at(-1).filter(x=>x.url).map(x=>x.url).sort(),
        note.caseLinks.map(x=>x.url).sort(),url);
    }
    assert.ok(note.heading.trim(),url);
    for(const resource of note.resources||[]){
      assert.ok(resource.title,url);
      const pathname=new URL(resource.url,'https://kalendars365.lv').pathname;
      if(pathname.endsWith('.pdf'))assert.ok(fs.existsSync(path.join(root,pathname)),url);
      else assert.ok(expected.has(pathname),url+' -> '+pathname);
    }
    for(const text of note.paragraphs){
      assert.ok(text.trim(),url);
      assert.ok(!paragraphs.has(text),'duplicate paragraph: '+url);paragraphs.add(text);
      assert.doesNotMatch(text,/<[^>]+>|lorem ipsum|takvima|gezgininde|yerine|AdSense|koledar365|Slovenija|Slovenia/i,url);
    }
    assert.ok(fs.existsSync(path.join(root,'assets/category-vector',note.icon+'.svg')),url);
    for(const link of [...note.related,...note.sources]){
      assert.ok(link.title&&link.url,url);
      if(link.url.startsWith('/'))assert.ok(expected.has(link.url),url+' -> '+link.url);
      else assert.equal(new URL(link.url).protocol,'https:',url);
    }
  }
  assert.equal(catalog.editorial.nativeEditorReviewed,false);
});

test('calendar, work and ISO-week notes use actual date boundaries and deduplicated holiday dates',()=>{
  for(const [url,note] of Object.entries(notes)){
    const b=note.basis;if(!b?.first||!Object.hasOwn(b,'workdays'))continue;
    const span=dates(b.first,b.last);
    if(b.workdays===null){assert.equal(url,'/nedelas-kalendars/2031/01/');continue;}
    assert.equal(b.workdays,span.filter(d=>isWeekday(d)&&!offDates.has(d)).length,url);
    if(b.days)assert.equal(b.days,span.length,url);
    if(b.isoYear){
      assert.equal(span.length,7,url);assert.equal(new Date(span[0]+'T12:00:00Z').getUTCDay(),1,url);
      for(const d of span)assert.deepEqual(isoWeek(d),{year:b.isoYear,week:b.week},url);
    }
  }
  assert.equal(notes['/kalendars/2028/februaris/'].basis.days,29);
  assert.match(notes['/kalendars/2028/februaris/'].paragraphs.join(' '),/2028\. gada 29\. februāris/);
  assert.equal(notes['/kalendars/2027/'].basis.workdays,252);
});

test('work explanations match the calculator and print recommendations match the real file inventory',()=>{
  const schedule=JSON.parse(execFileSync(process.execPath,['scripts/render_work_calendar.cjs'],{cwd:root,encoding:'utf8'}));
  for(const [url,note] of Object.entries(notes)){
    const basis=note.basis;
    if(!Object.hasOwn(basis||{},'hours'))continue;
    const annual=schedule[basis.year];
    const model=basis.month?annual.months[basis.month-1]:annual;
    assert.deepEqual([basis.hours,basis.workdays,basis.shortened],[model.hours,model.work,model.shortened],url);
    assert.ok(note.paragraphs[0].includes('= '+model.hours+' stundas'),url);
  }
  for(const scope of ['gada-a3','menesa-a3']){
    const items=read('downloads/'+scope+'/manifest.json').items;
    for(const [url,note] of Object.entries(notes)){
      const basis=note.basis;
      if(!url.startsWith('/pdf-kalendari/')||!basis?.designs||(scope==='menesa-a3')!==!!basis.month)continue;
      const art=items.filter(x=>x.year===basis.year&&(!basis.month||x.month===basis.month));
      assert.equal(basis.designs,art.length,url);
      assert.equal(basis.landscape,art.filter(x=>x.orientation==='landscape').length,url);
      assert.equal(basis.markedHolidays,art.filter(x=>x.holidays).length,url);
      assert.ok(art.some(x=>x.holidays&&note.resources.some(y=>y.url===x.pdf)),url);
    }
  }
});

test('lunar notes retain the precise local source dates and phase counts',()=>{
  for(const [url,note] of Object.entries(notes)){
    const b=note.basis;if(!Object.hasOwn(b||{},'phaseCount'))continue;
    const prefix=String(b.year)+(b.month?'-'+String(b.month).padStart(2,'0'):'');
    const rows=data.moon.filter(x=>x.date.startsWith(prefix));
    assert.equal(b.phaseCount,rows.length,url);
    assert.equal(b.fullMoonCount,rows.filter(x=>x.phaseKey==='Full Moon').length,url);
    assert.equal(b.newMoonCount,rows.filter(x=>x.phaseKey==='New Moon').length,url);
    for(const row of rows.slice(0,b.month?5:2))assert.ok(note.paragraphs[0].includes(row.time),url);
  }
  assert.match(notes['/meness-kalendars/2028/februaris/'].paragraphs[0],/2028\. gada 10\. februārī plkst\. 17:04/);
});

test('all 164 city explanations match the same astronomy model and catalog coordinates',()=>{
  const sky=JSON.parse(execFileSync(process.execPath,['scripts/render_reading_sky.mjs'],{cwd:root,encoding:'utf8'}));
  const cities=read('_data/cities.json').cities;
  for(const city of cities)for(const prefix of ['saullekts-saulriets','meness-lekts-un-riets']){
    const url=`/${prefix}/${city.id}/`,note=notes[url],b=note.basis;
    assert.equal(b.lat,city.lat,url);assert.equal(b.lon,city.lon,url);
    assert.ok(note.paragraphs[0].includes(city.name),url);
    for(const date of b.exampleDates){
      const sample=sky[city.id][date];
      const values=prefix==='saullekts-saulriets'?[sample.sunrise,sample.sunset]:[...sample.moonrise,...sample.moonset];
      for(const value of values)assert.ok(note.paragraphs[1].includes(value),url+' '+date+' '+value);
    }
  }
});

test('name notes preserve traditional and extended source scopes',()=>{
  for(const [url,note] of Object.entries(notes)){
    const b=note.basis;if(!Object.hasOwn(b||{},'traditionalRecords'))continue;
    const rows=data.names.filter(r=>b.name?r.name===b.name:Number(r.month)===b.month);
    assert.equal(b.traditionalRecords,rows.filter(r=>r.kind==='traditional').length,url);
    assert.equal(b.extendedRecords,rows.filter(r=>r.kind!=='traditional').length,url);
    const expected = ['names-traditional','names-extended'].map(id=>data.sources.find(s=>s.id===id).url);
    if(b.name==='Olivers'){
      const closing = data.holidays.find(h=>h.date==='2028-07-09' && h.dateSource);
      assert.match(note.paragraphs.join(' '), /2028\. gada 10\. jūlijs/);
      expected.push(closing.dateSource);
    }
    assert.deepEqual(note.sources.map(source=>source.url),expected,url);
  }
});

test('garden month notes follow resolved source windows, including protected winter production',()=>{
  const garden=JSON.parse(execFileSync(process.execPath,['scripts/render_garden_calendar.cjs'],{cwd:root,encoding:'utf8'}));
  for(const note of Object.values(notes)){
    const b=note.basis;if(!b?.sowingCropIds)continue;
    const sow=garden.crops.filter(c=>c.actions.some(a=>['sow','plant'].includes(a.task)&&a.months.includes(b.month))).map(x=>x.id);
    const harvest=garden.crops.filter(c=>c.actions.some(a=>a.task==='harvest'&&a.months.includes(b.month))).map(x=>x.id);
    assert.deepEqual(b.sowingCropIds,sow);assert.deepEqual(b.harvestCropIds,harvest);
  }
  assert.match(notes['/sejas-kalendars/menesis/decembris/'].paragraphs[1],/siltumnīcas/);
  assert.match(notes['/sejas-kalendars/menesis/decembris/'].paragraphs[1],/nevis lauka ražas/);
});

test('unpublished school pages and the 2031 boundary stay indexable without fabricating confirmed schedules',()=>{
  const pending=Object.entries(notes).filter(([,n])=>n.basis?.status==='not-published');
  assert.equal(pending.length,5);
  const partial='/skolas-brivlaiki/2028/';
  assert.equal(notes[partial].basis.status,'partially-published');
  assert.equal(manifest.find(x=>x.url===partial).status,'school_dates_partial');
  for(const [slug,dates] of Object.entries({
    '2027':['2027-03-08','2027-03-12','2027-06-01','2027-06-11','2027-06-18','2027-08-31','2027-10-18','2027-10-22','2027-12-20','2027-12-31'],
    '2027-28':['2027-10-18','2027-10-22','2027-12-20','2027-12-31','2028-03-13','2028-03-17','2028-06-01','2028-06-09','2028-06-16','2028-08-31']
  })){
    const url='/skolas-brivlaiki/'+slug+'/';
    assert.equal(notes[url].basis.status,'published');
    assert.equal(manifest.find(x=>x.url===url).status,'ready');
    const html=fs.readFileSync(path.join(root,'_site',url,'index.html'),'utf8');
    assert.ok(html.includes('data-school-confirmed'));
    for(const date of dates)assert.ok(html.includes('datetime="'+date+'"'), date);
    assert.ok(html.includes('372979-par-2027-2028-'));
  }
  for(const [url,note] of pending){
    const page=manifest.find(x=>x.url===url);
    assert.equal(page.indexable,true,url);
    assert.equal(page.status,'school_dates_pending',url);
    assert.match(note.paragraphs[0],/vēl nav publicēts/,url);
  }
  assert.equal(notes['/nedelas-kalendars/2031/01/'].basis.workdays,null);
  assert(manifest.find(x=>x.url==='/nedelas-kalendars/2031/01/').indexable);
});

test('built HTML contains the notes as visible, escaped main content without disturbing template order',()=>{
  for(const [url,note] of Object.entries(notes)){
    const file=url==='/'?'index.html':url.endsWith('.html')?url:url.slice(1)+'index.html';
    const html=fs.readFileSync(path.join(root,'_site',file.replace(/^\//,'')),'utf8');
    if(trustPages[url]){
      assert(html.includes('data-trust-page='),url+' has a purpose-built information page');
      assert(!html.includes('data-page-reading'),url+' must not append the superseded generic notes');
      assert.equal(html.includes('class="trust-directory"'),trustPages[url].kind!=='contact',url);
      continue;
    }
    if(url==='/pdf-kalendari/') {
      const guide=html.match(/<section class="print-library-guide"[\s\S]*?<\/section>/)?.[0];
      assert(guide&&guide.includes('id="print-guide-title"'),'PDF discovery has its own visible print guide');
      assert((guide.match(/<p>/g)||[]).length>=2);assert(guide.includes('/izveidot-kalendaru/'));assert(guide.includes('/svetku-dienas/'));
      assert.equal((html.match(/data-page-reading/g)||[]).length,0,'Avoid a second, duplicated guide below the custom print guide');
      continue;
    }
    if(url.startsWith('/svetki-un-tradicijas/') && url!='/svetki-un-tradicijas/' && url!='/svetki-un-tradicijas/staro-riga/') {
      assert(html.includes('data-occasion-guide='),url+' has a topic-specific guide');
      assert(html.includes('data-occasion-practical'),url+' explains participation and place');
      assert(html.includes('data-occasion-faq'),url+' answers date questions');
      assert(!html.includes('data-page-reading'),url+' avoids duplicate general prose');
      continue;
    }
    if(url==='/svetki-un-tradicijas/staro-riga/') {
      assert.match(html,/<article\b[^>]*class="[^"]*\bstaro-riga\b[^"]*"/,url+' has its purpose-built festival article');
      const overview=html.match(/<section class="staro-riga-overview"[\s\S]*?<\/section>/)?.[0];
      const evenings=html.match(/<section id="datumi"[\s\S]*?<\/section>/)?.[0];
      const questions=html.match(/<section class="staro-faq"[\s\S]*?<\/section>/)?.[0];
      assert(overview&&overview.includes('Staro Rīga 2027'),'The festival has an explicit introduction');
      assert((overview.match(/<p\b/g)||[]).length>=2,'The festival introduction explains its context and verification');
      for(const date of notes[url].basis.dates)assert(evenings?.includes('datetime="'+date+'"'),'Every confirmed festival evening is explained');
      assert(overview.includes('/kalendari/staro-riga-2027.ics') && evenings?.includes('/kalendari/staro-riga-2026.ics'),'The dedicated festival guide explains how to save its dates');
      assert(questions&&(questions.match(/<summary>/g)||[]).length>=3,'The festival answers practical visitor questions');
      assert(!html.includes('data-page-reading'),'Avoid a second generic guide below the complete festival article');
      continue;
    }
    if(url==='/adventes-kalendars/uzdevumi-berniem/') {
      assert(html.includes('data-lv-topic="advent"'));
      assert.equal((html.match(/<details class="lv-workbench">[\s\S]*?<\/details>/)?.[0].match(/<li>/g)??[]).length,24);
      assert(html.includes('/downloads/veidnes/advent/'));
    } else if(url.startsWith('/adventes-kalendars/')) {
      assert(html.includes('data-advent-calendar'));
      assert.equal((html.match(/data-advent-day=/g)||[]).length,24);
      assert(!html.includes('data-page-reading'));
      continue;
    }
    if(url==='/copes-kalendars/') {
      assert(html.includes('class="benefit-guide fishing-guide"'));
      assert(html.includes('data-fish-check'));
      assert(!html.includes('data-page-reading'));
      continue;
    }
    if(url==='/nodoklu-kalkulators/') {
      assert(html.includes('data-tax-salary'));
      assert(html.includes('data-tax-dates'));
      assert(!html.includes('data-page-reading'));
      continue;
    }
    if(url==='/pensiju-izmaksas/') {
      assert(html.includes('data-pension-guide'), 'Pension information has a complete custom guide');
      assert(html.includes('data-pension-calculator'));
      assert(html.includes('data-payment-reminder="pension"'));
      assert(!html.includes('data-page-reading'), 'Avoid duplicate generic pension prose');
      continue;
    }
    if(url.startsWith('/pabalstu-izmaksas/')) {
      assert(html.includes('benefit-guide'),url+' has its own benefit guide');
      assert(!html.includes('data-page-reading'),url+' avoids duplicate benefit prose');
      continue;
    }
    if (url.startsWith('/pasakumi/') || url==='/nozimigas-dienas/') {
      assert(html.includes('event-guide'),url+' provides its own detailed guide');
      assert(!html.includes('data-page-reading'),url+' avoids duplicate general reading notes');
      continue;
    }
    assert.equal((html.match(/data-page-reading/g)||[]).length,1,url);
    const start=html.indexOf('data-page-reading'),end=html.indexOf('</main>',start);
    assert.ok(start>html.indexOf('<main id="main">')&&end>start,url);
    // Recommendations follow the guide inside main and may have their own copy.
    // Count only the visible paragraphs in the guide being tested.
    const part=html.match(/<section class="page-reading"[\s\S]*?<\/section>/)?.[0];
    assert(part,url+' must render its own guide section');
    assert.equal((part.match(/<p>/g)||[]).length,note.paragraphs.length,url);
    assert.ok(!/\shidden(?:\s|>)/.test(part),url);
    if(url.startsWith('/kalendars/202')||url.startsWith('/pdf-kalendari/202'))assert.ok(html.indexOf('a3-year-gallery')<start,url);
  }
});

test('planning companions match the page, official days off and local ISO week boundaries',()=>{
  const plans=read('_data/practical.json');
  const calendar=read('_data/calendar.json');
  const holidays=new Set(calendar.holidays.filter(x=>x.type==='holiday').map(x=>x.date));
  const rest=new Set(calendar.holidays.filter(x=>x.dayOff).map(x=>x.date));
  const shift=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
  const basicHours=d=>rest.has(d)||!isWeekday(d)?0:holidays.has(shift(d,1))?7:8;
  const calendarDate=d=>d.slice(-2)+'.'+d.slice(5,7)+'.';
  const seen=new Set();
  assert.deepEqual(Object.keys(plans).sort(),manifest.map(row=>row.url).sort());
  for(const {url} of manifest){
    const plan=plans[url];
    assert.ok(plan.title&&plan.lead&&plan.kind,url);
    const fingerprint=JSON.stringify(plan);
    assert(!seen.has(fingerprint),url+' unintended identical result');
    seen.add(fingerprint);
    const file=path.join(root,'_site',url,'index.html');
    if(fs.existsSync(file)){
      const html=fs.readFileSync(file,'utf8');
      assert.equal((html.match(/<section class="fieldbook" data-practical="/g)||[]).length,1,url);
      assert(html.includes('data-practical="'+plan.kind+'"'),url);
      assert(html.includes('id="fieldbook-title"'),url);
      if(plan.kind==='week')assert(html.includes('href="#page-reading-title"')&&html.includes('id="page-reading-title"'),url);
    }
    const year=Number(url.split('/')[2]);
    if(plan.kind==='week'){
      const fourth=year+'-01-04';
      const start=shift(fourth,(Number(url.split('/')[3])-1)*7+1-(new Date(fourth+'T12:00:00Z').getUTCDay()||7));
      assert.equal(plan.rows.length,7,url);
      plan.rows.forEach((row,i)=>{
        const day=shift(start,i);
        assert(row.label.endsWith(calendarDate(day)),url+' '+day);
        assert.equal(row.amount,day<'2031-01-01'?basicHours(day):null,url+' '+day);
        const event=calendar.moon.find(r=>r.date===day);
        if(event)assert(row.detail.includes(event.time)&&row.detail.includes(event.phase),url+' '+day);
      });
    }else if(['work','course'].includes(plan.kind)){
      const month=['janvaris','februaris','marts','aprilis','maijs','junijs','julijs','augusts','septembris','oktobris','novembris','decembris'].indexOf(url.split('/')[3])+1;
      assert.equal(Boolean(month),url.split('/').length===5,url);
      const selected=dates(year+'-01-01',year+'-12-31').filter(d=>!month||Number(d.slice(5,7))===month);
      assert.equal(plan.total,selected.reduce((sum,d)=>sum+basicHours(d),0),url);
      assert.equal(plan.rows.length,plan.kind==='work'?5:7,url);
      plan.rows.forEach((row,i)=>{
        const weekday=selected.filter(day=>(new Date(day+'T12:00:00Z').getUTCDay()||7)===i+1);
        assert.equal(row.amount,weekday.filter(d=>!rest.has(d)).length,url+' weekday '+(i+1));
        if(plan.kind==='work')assert.equal(parseInt(row.main),weekday.reduce((sum,d)=>sum+basicHours(d),0),url);
      });
    }else if(plan.kind==='templates'){
      assert.equal(new Set(plan.cards.map(c=>c.pdf)).size,2,url);
      for(const card of plan.cards)for(const key of ['preview','pdf','image']){
        const file=path.join(root,card[key]);
        assert(fs.existsSync(file)&&fs.statSync(file).size>0,file);
      }
    }else if(plan.kind==='light'){
      assert.equal(plan.rows.length,12,url);
      for(const r of plan.rows)assert(r.start<r.amount && r.amount<1440,url);
    }else if(plan.kind==='view'){
      for(const r of plan.rows){
        if(r.amount===0){
          assert.equal(r.main,'Nav atbilstoša posma',url);
          assert(r.detail,url);
          continue;
        }
        const [start,end]=r.main.split(' līdz ').map(time=>time.split(':').map(Number).reduce((h,m)=>h*60+m));
        assert(r.amount>=5&&r.amount%5===0&&end<=1440,url);
        assert.equal(end-start,r.amount,url);
      }
    }else if(plan.kind==='check')assert(plan.items.length>=2,url);
  }
});

test('planning ahead never claims a future period is the current day, week or year',()=>{
  for(const name of fs.readdirSync(path.join(root,'scripts/fieldnotes'))){
    if(!/^(?:periods|weeks)-\d{4}\.psv$/.test(name))continue;
    const notes=fs.readFileSync(path.join(root,'scripts/fieldnotes',name),'utf8');
    for(const line of notes.trim().split('\n')){
      assert.doesNotMatch(line,/(?:^|[^\p{L}])(?:šodien|šonedēļ|šomēnes|šogad|nākamnedēļ|pērn)(?!\p{L})/iu,name+' '+line.slice(0,2));
    }
  }
  assert.ok(notes['/nedelas-kalendars/2031/01/'].paragraphs.some(p=>p.includes('2030')&&p.includes('2031')));
});

test('local observation notes resolve to the displayed ephemeris minute in all 82 cities', async () => {
  const {chartPosition,citySky,dateKey,formatTime} = await import('../assets/sky-core.mjs')
  const entries=read('_data/practical.json')
  const prose=new Set(),localSources=new Set()
  const cities=read('_data/cities.json').cities
  for (const c of cities) {
    for (const body of ['moon','sun']) {
      const prefix=body==='moon'?'meness-lekts-un-riets':'saullekts-saulriets'
      const path=`/${prefix}/${c.id}/`,plan=entries[path],slot=plan.sight
      const url=new URL(slot.jump,'https://kalendars365.lv')
      assert.equal(url.pathname,path)
      assert.equal(url.hash,'#sky-plot')
      assert.equal(slot.date,url.searchParams.get('date'))
      assert.equal(new URL(slot.source).protocol,'https:')
      assert(slot.place&&slot.direction&&slot.text&&slot.moment,path)
      assert(!prose.has(slot.text),path)
      prose.add(slot.text)
      localSources.add(slot.source)
      const at=new Date(url.searchParams.get('time'))
      assert.equal(dateKey(at),slot.date,path)
      assert(slot.clock.endsWith(formatTime(at)),path)
      const pos=chartPosition(at,c,body)
      assert.equal(Math.round(pos.azimuth)%360,slot.az,path)
      assert.equal(Math.round(pos.altitude),slot.alt,path)
      if(body==='moon'){
        assert(pos.altitude>=10,path)
        assert(at>=citySky(slot.date,c).sun.dusk,path)
        const month=+slot.date.slice(5,7)
        assert(plan.rows[month-1].amount>0,path)
        assert(slot.moment.includes(plan.rows[month-1].main),path)
      }else{
        const sun=citySky(slot.date,c).sun
        assert([sun.sunrise,sun.sunset].some(t=>Math.abs(Math.round(+t/60000) - +at/60000)===25),path)
        assert(at>sun.sunrise&&at<sun.sunset,path)
      }
    }
  }
  assert.equal(prose.size,164)
  assert.equal(localSources.size,82)
})
