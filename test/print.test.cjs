const assert=require('node:assert/strict'),P=require('../assets/print.js');
let count=0;
for(const year of [2027,2028,2029,2030])for(let month=1;month<=12;month++)for(const type of P.types)for(let design=1;design<=15;design++){
  const scene=P.buildScene({type,year,month,design,name:'Emīlija Ģertrūde',date:`${year}-${String(month).padStart(2,'0')}-01`});
  assert.ok([210,297].includes(scene.width));assert.equal(scene.width+scene.height,507);
  assert.ok(scene.commands.some(c=>c.text?.includes('Kalendārs365 · kalendars365.lv')));
  for(const c of scene.commands)for(const key of ['x','y','w','h','size','r'])if(c[key]!==undefined)assert.ok(Number.isFinite(c[key]));
  assert.ok(scene.commands.filter(c=>c.op==='text').length>8);count++;
}
assert.equal(P.designs.filter(d=>d.mode==='melnbalts').length,5);
assert.throws(()=>P.buildScene({year:2030,month:2,date:'2030-02-29'}));
assert.throws(()=>P.buildScene({year:2029,design:16}));
assert.throws(()=>P.buildScene({name:'x'.repeat(81)}));
const feb=P.buildScene({year:2028,month:2,type:'monthly'});assert.ok(feb.commands.some(c=>c.text==='29'));
const nonleap=P.buildScene({year:2029,month:2,type:'monthly'});assert.equal(nonleap.commands.filter(c=>c.text==='29').length,0);
const data=require('../assets/calendar-data.json');
const festival=P.buildScene({year:2028,month:7,type:'monthly'},data);
assert.equal(festival.commands.find(c=>c.text==='10').color,'#8b1d34','2028 festival substitute day must be highlighted');
const currentName=P.buildScene({year:2028,type:'named',name:'Emīlija'},data);
assert.ok(currentName.commands.some(c=>c.text?.includes('22.05. (VVC 2026)')),'Verified name-day must include its current source edition');
for(const [name,date] of [['Jānis','24.06.'],['Janis','27.08.'],['Juoņs','24.06.'],['Daniēls','30.12.']]){
 const personal=P.buildScene({year:2028,type:'named',name},data);
 assert.ok(personal.commands.some(c=>c.text?.includes(date+' (VVC 2026)')),name);
}
const daily=P.buildScene({year:2028,month:2,type:'daily',date:'2028-02-29'});
assert.ok(daily.commands.some(c=>c.text==='2028. gada 29. februāris'));
const boundary=P.buildScene({type:'weekly',year:2027,week:53,date:'2027-01-01'});
assert.ok(boundary.commands.some(c=>c.text==='2026 · 53. nedēļa'));
assert.ok(boundary.commands.some(c=>c.text==='28.12.'));
const end=P.buildScene({type:'weekly',year:2030,date:'2030-12-31'});
assert.ok(end.commands.some(c=>c.text==='2031 · 1. nedēļa'));
assert.throws(()=>P.buildScene({type:'weekly',year:2030,week:53}));
const moonYear=P.buildScene({type:'lunar-year',year:2028},data);
assert.ok(moonYear.commands.filter(c=>c.op==='circle').length>=data.moon.filter(m=>m.date.startsWith('2028')).length);
assert.ok(moonYear.commands.some(c=>c.text==='Mēness fāzes · USNO · Europe/Riga'));
const workYear=P.buildScene({type:'work-year',year:2028},data);
assert.equal(workYear.commands.filter(c=>/ d\.d\.$/.test(c.text||'')).length,12);
assert.throws(()=>P.buildScene({name:'Test 😀'}));
// A quick-print tile must use the scene that its buttons will download.
// The previous sample gallery showed week 9 of 2028 in every other year.
{
  const app=require('node:fs').readFileSync(require.resolve('../assets/app.js'),'utf8');
  assert.ok(!app.includes("assetURL('/downloads/manifest.json')"));
  assert.match(app,/buildScene\(quickPrintOptions\(button\),calendar\)/);
  assert.match(app,/generatePrint\(quickPrintOptions\(b\),b\)/);
  const {printDateFor}=require('../assets/app.js');
  for(const year of [2027,2028,2029,2030])for(let week=1;week<=52;week++){
    const date=printDateFor({type:'weekly',year,isoYear:year,isoWeek:week},'2028-02-29');
    const scene=P.buildScene({type:'weekly',year,date,design:week%15+1});
    assert.ok(scene.filename.startsWith(year+'-gada-'+week+'-nedela-'),scene.filename);
  }
  const ctx={setTransform(){}},canvas={getContext:()=>ctx};
  const sheet={width:210,height:297,commands:[]};
  assert.deepEqual(P.canvasPaint(sheet,canvas,{},40),{width:331,height:468});
  assert.deepEqual(P.canvasPaint(sheet,canvas),{width:4961,height:7016});
}
console.log(`PASS ${count} print scenes, 15 designs, ${P.types.length} families, 4 years, 48 months; invalid-input, ISO boundary, leap-day, lunar and work-year checks.`);
