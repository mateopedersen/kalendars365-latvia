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
