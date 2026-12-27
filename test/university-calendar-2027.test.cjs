const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const U=require('../assets/school-core.js')
const overview=require('../_data/university-calendars.json')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f))
const data=overview.stateUniversities.flatMap(inst=>{
  const base=overview.calendars.filter(c=>c.id===inst.id||c.id.startsWith(inst.id+'-'))
  if(!inst.programmes)return base
  const [file,v]=inst.programmes.url.split('?v=')
  const raw=read(file)
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex').slice(0,12),v)
  const bundle=JSON.parse(raw)
  assert.equal(bundle.institution,inst.id)
  assert.equal(bundle.calendars.length,inst.programmes.count)
  for(const a of bundle.calendars){
    assert(a.id.startsWith(inst.id+'-')&&a.variantLabel)
    assert(bundle.sources[a.sourceIndex])
  }
  return [...base,...bundle.calendars.map(a=>({...a,institution:inst.name,sources:bundle.sources}))]
})
const kinds=['exam','study','registration','holiday','graduation','consultation']
const timed=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const local=s=>timed.format(new Date(s.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/,'$1-$2-$3T$4:$5:$6Z')))
test('each institution has a real photo with credit, and a sourced timetable',()=>{
  assert.equal(overview.planningYear,2027)
  assert.equal(overview.stateUniversities.length,11)
  const cards=require('../_data/university-card-images.json').photos
  const originals=new Set()
  for(const inst of overview.stateUniversities){
    const main=data.find(c=>c.id===inst.calendarId)
    assert.equal(main.institution,inst.name)
    const photo=main.photo
    assert.match(photo.src,/\.jpg$/)
    assert(photo.alt&&photo.caption&&photo.author&&photo.pageUrl.startsWith('https://')&&photo.license&&photo.licenseUrl.startsWith('https://'))
    const media=cards.find(m=>m.source===photo.src)
    assert(media.src.endsWith('.webp')&&media.width>=480)
    assert.equal(crypto.createHash('sha256').update(read(media.source)).digest('hex'),media.sourceSha256)
    originals.add(media.sourceSha256)
    for(const file of media.files)assert.equal(crypto.createHash('sha256').update(read(file.src)).digest('hex'),file.sha256)
  }
  assert.equal(originals.size,11)
})
test('programme IDs are unique, shareable and scoped to one university',()=>{
  assert(data.length>=222)
  assert.equal(new Set(data.map(c=>c.id)).size,data.length)
  assert.equal(data.filter(c=>c.id.startsWith('du-')).length,148)
  for(const c of data){
    assert.match(c.id,/^[a-z][a-z0-9-]{0,60}$/)
    assert(c.events.length, c.id)
    assert.doesNotMatch(c.scope+(c.variantLabel||''),/\b2026\b/,c.id)
    for(const item of c.events){
      assert.doesNotMatch(item.label+(item.scope||''),/\b2026\b/,c.id)
      assert(item.label&&item.start)
      assert(kinds.includes(item.kind),c.id+item.kind)
      assert((item.end||item.start)>='2027-01-01')
      const source=c.sources[item.sourceIndex]
      assert(source.title&&new URL(source.url).protocol==='https:',c.id)
    }
    for(const kind of kinds){
      const events=U.universityEvents(c,kind)
      assert.equal(events.length,c.events.filter(e=>e.kind===kind).length)
      assert.deepEqual(events.map(e=>e.id),U.universityEvents(c).filter(e=>e.kind===kind).map(e=>e.id))
    }
  }
  assert(data.find(c=>c.id==='naa').events.every(e=>e.kind==='registration'))
})
test('all downloadable entries have their source and original Riga dates, also over New Year and during DST',()=>{
  const ids=new Set()
  let count=0,withTimes=0
  for(const c of data){
    const events=U.universityEvents(c)
    const text=U.makeICS(events,c.institution)
    assert(text.split('\r\n').every(line=>Buffer.byteLength(line)<=75))
    const entries=text.replace(/\r\n /g,'').split('BEGIN:VEVENT\r\n').slice(1).map(v=>v.split('\r\nEND:VEVENT')[0])
    assert.equal(events.length,entries.length)
    for(const [i,block] of entries.entries()){
      const e=events[i]
      count++
      assert(!ids.has(e.id));ids.add(e.id)
      assert(block.includes('UID:'+e.id+'@kalendars365.lv'))
      assert(block.includes('URL:'+c.sources[e.sourceIndex].url),c.id)
      if(e.timeStart){
        withTimes++
        assert.equal(local(block.match(/^DTSTART:(.*)$/m)[1]),e.start+' '+e.timeStart,c.id)
        if(e.timeEnd)assert.equal(local(block.match(/^DTEND:(.*)$/m)[1]),(e.end||e.start)+' '+e.timeEnd)
        else assert.doesNotMatch(block,/^DTEND/m)
      }else{
        assert(!e.timeEnd)
        assert(block.includes('DTSTART;VALUE=DATE:'+e.start.replaceAll('-','')))
        assert(block.includes('DTEND;VALUE=DATE:'+U.add(e.end||e.start,1).replaceAll('-','')))
      }
    }
  }
  assert(count>=1700&&withTimes>=460)
  assert.throws(()=>U.makeICS([{start:'2027-03-28',timeStart:'03:30',label:'Pāreja'}],'Tests'))
})
test('two user entry pages share the same complete, searchable timetable and real photo grid',()=>{
  const signatures=[]
  for(const slug of ['skolas-brivlaiki','studiju-kalendars']){
    const page=read('_site/'+slug+'/index.html').toString()
    const markup=page.split('data-university-explorer')[1].split('data-university-data>')[0]
    assert.equal((markup.match(/class="school-campus"/g)||[]).length,11)
    assert.equal((markup.match(/class="uni-evidence\b/g)||[]).length,overview.calendars.flatMap(c=>c.events).length)
    assert.equal((markup.match(/data-uni-choice/g)||[]).length,1)
    assert(!markup.includes('school-campus--identity'))
    assert(markup.includes(slug==='studiju-kalendars'?'href="/skolas-brivlaiki/"':'href="/studiju-kalendars/"'))
    const controls=markup.slice(markup.indexOf('<div class="school-uni-toolbar">'))
    assert(controls.includes('data-uni-back'))
    signatures.push(crypto.createHash('sha256').update(controls).digest('hex'))
  }
  assert.equal(signatures[0],signatures[1])
})
