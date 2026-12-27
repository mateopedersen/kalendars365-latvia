import assert from "node:assert/strict";
import test from 'node:test';
import {readingTime,forecastDays,dayBounds,addDays,H,rainAnswer} from '../assets/laiks/core.mjs';
import {places,placeData} from '../lib/lv-weather/places.mjs';
import {detailPage,modelFor} from '../assets/laiks/page.mjs';
import {next12,total,dayCards,hoursList,rainDetail,rainfall} from '../assets/laiks/forecast.mjs';
import {comparisonResults} from '../assets/laiks/compare.mjs';
const meta=placeData(places.get('riga'));

for (const [day,expected] of [['2026-12-31',24],['2027-03-28',23],['2027-10-31',25],['2028-02-29',24]]){
 test('Rīga forecast periods, gaps and daylight saving on '+day,()=>{
 const now=+dayBounds(day).start;
 const one=(t)=>({step:1,t,temp:5,rain:1,wind:2.5,symbol:'lightrain'});
 const values=Array.from({length:48},(_,i)=>one(now+i*H));
 const data={hourly:{values,updated:now},daily:{updated:now,values:Array.from({length:27},(_,i)=>({t:Date.parse(addDays(day,i)+'T00:00:00Z'),rain:3,min:2,max:7}))}};
 let m=modelFor(meta,data,now), d=m.days[0];
 assert.equal(d.complete,true);
 assert.equal(d.amounts,expected);
 assert.equal(d.hourly.length,expected);
 assert.equal(new Set(d.list.map(v=>readingTime(v.t))).size,expected);
 if(expected===25){assert.match(hoursList(d),/UTC\+3/);
 assert.match(hoursList(d),/UTC\+2/);
 assert.match(rainDetail(d.list[3]),/03:00 \(UTC\+3\)–03:00 \(UTC\+2\)/);}
 const original=detailPage(m);
 assert(!original.includes('NaN'));
 assert(!original.includes('undefined'));
 assert.equal(total(next12(data,now)),12);
 for (const n of [1,3,5,7,10,15,30,45,90]){
 const markup=dayCards(m,n), dates=[...markup.matchAll(/data-day-key="([^"]+)"/g)].map(r=>r[1]);
 assert.deepEqual(dates,Array.from({length:n},(_,i)=>addDays(day,i)));
 }
 values.splice(0,2);
 const broken=modelFor(meta,data,now);
 assert.equal(broken.days[0].partial,false);
 assert.equal(broken.days[0].amounts,3);
 assert.equal(next12(data,now).length,10);
 assert.equal(total(next12(data,now)),undefined);
 assert(rainfall(broken).includes('trūkst datu'));
 assert(!dayCards(broken,5).includes('Šodienas aprēķinā'));
 assert(rainAnswer(broken.days[0]).includes('Diennakts'));
 const cmp=comparisonResults(meta.place,meta.closest[0],[[d,d]]);
 assert(cmp.includes('Salīdzināta viena diena')&&!cmp.includes('Šodienas nepilno'));
 const omitted=modelFor(meta,{daily:{updated:now,values:[{t:NaN,min:5,max:1}]}},now);
 assert.equal(omitted.days.filter(d=>d.available).length,0);
 assert(dayCards(omitted,90).includes('Bez prognozes (15)'));
 const late=+dayBounds(day).end-2*H;
 const six=forecastDays({hourly:{values:[{step:6,t:late,temp:1,min:-20,max:18,rain:9}]}},now)[0];
 assert.equal(six.high,1);
 assert.equal(six.low,1);
 assert.equal(six.amounts,undefined);
 });
}

test('forecast dates keep Riga time while the annual daylight reference opens on 2027',async()=>{
 const {dateChoices,sunlightYear}=await import('../assets/laiks/core.mjs');
 const {weatherVisual,visualData}=await import('../lib/lv-weather/visual.mjs');
 const {comparison}=await import('../assets/laiks/compare.mjs');
 const {tripForm,sunlight}=await import('../assets/laiks/travel.mjs');
 const m=modelFor(meta,null,Date.parse('2026-12-27T22:05:00Z'));
 assert.equal(m.days[0].key,'2026-12-28');
 const dates=dateChoices(m.days);
 assert.deepEqual(dates.map(([k])=>k),Array.from({length:15},(_,i)=>addDays('2026-12-28',i)));
 assert.equal(dates[4][1],'Pk. 01.01.');
 assert.equal(dates[7][1],'Pr. 04.01.');
 const c=comparison(m);
 assert(c.includes('data-range-from><option value="2026-12-28" selected'));
 assert(c.includes('value="2027-01-11" selected'));
 const trip=tripForm(m);
 assert(trip.includes('value="2026-12-29" selected'));
 assert(trip.includes('max="2027-12-28"'));
 assert.equal(sunlightYear(m.days[0].key),2027);
 assert.equal(sunlightYear('2028-01-01'),2028);
 assert(sunlight(m).includes('2027. gada saullēkts'));
 const svg=weatherVisual(visualData(m.meta.place),sunlightYear(m.days[0].key));
 assert(svg.includes('DIENAS GARUMS 2027. GADĀ'));
 assert(!svg.includes('2026. gada 21.'));
});

test('place graphics retain old links and expire at the Riga year boundary',async()=>{
 const {onRequest}=await import('../functions/laikapstakli/[[path]].js');
 const {visualPath,climateFigure}=await import('../assets/laiks/visual.mjs');
 const host='https://kalendars365.lv';
 const path=visualPath(meta.place);
 assert.equal(path,'/laikapstakli/atteli/klimats/riga.svg');
 const legacy=await onRequest({request:new Request(host+'/laikapstakli/atteli/riga.svg')});
 assert.equal(legacy.status,301);
 assert.equal(legacy.headers.get('Location'),host+path);
 const card=climateFigure(meta);
 assert(card.includes('src="'+path+'"'));
 assert.equal(card.split('href="'+path+'"').length-1,3);
 for(const [moment,year,seconds] of [
  ['2026-12-27T10:15:00Z',2027,86400],
  ['2027-12-31T21:58:57Z',2027,63],
  ['2027-12-31T21:59:59.999Z',2027,0],
  ['2027-12-31T22:00:00Z',2028,86400],
  ['2028-12-31T21:59:59Z',2028,1],
 ]){
  const res=await onRequest({request:new Request(host+path),now:Date.parse(moment)});
  assert.equal(res.status,200);
  assert.equal(res.headers.get('Link'),'<'+host+path+'>; rel="canonical"');
  assert.equal(res.headers.get('Cache-Control'),'public, max-age='+seconds+', must-revalidate');
  assert((await res.text()).includes('DIENAS GARUMS '+year+'. GADĀ'));
 }
 const head=await onRequest({request:new Request(host+path,{method:'HEAD'})});
 assert.equal(head.status,200);
 assert.equal(await head.text(),'');
});
