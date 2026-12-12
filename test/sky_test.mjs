import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {citySky,dayBounds,dateKey,rigaInstant,formatTime,monthSky,sunPosition} from '../assets/sky-core.mjs';
const {cities}=JSON.parse(readFileSync(new URL('../_data/cities.json',import.meta.url)));
const riga=cities.find(c=>c.id==='riga'),liepaja=cities.find(c=>c.id==='liepaja');
assert.equal((dayBounds('2027-03-28').end-dayBounds('2027-03-28').start)/3600000,23);
assert.equal((dayBounds('2027-10-31').end-dayBounds('2027-10-31').start)/3600000,25);
assert.equal(dateKey(new Date('2027-01-01T22:30:00Z')),'2027-01-02');
assert.equal(rigaInstant('2027-06-21',12).toISOString(),'2027-06-21T09:00:00.000Z');
assert.equal(rigaInstant('2027-12-21',12).toISOString(),'2027-12-21T10:00:00.000Z');
const winterNoon=sunPosition(rigaInstant('2026-11-10',12),riga);
const summerNoon=sunPosition(rigaInstant('2027-06-21',12),riga);
assert(winterNoon.altitude>10&&winterNoon.altitude<20,`Riga November noon altitude: ${winterNoon.altitude}`);
assert(summerNoon.altitude>50&&summerNoon.altitude<65,`Riga June noon altitude: ${summerNoon.altitude}`);
assert(winterNoon.azimuth>170&&winterNoon.azimuth<190,`Riga noon azimuth: ${winterNoon.azimuth}`);
for(const [date,rise,set] of [['2027-06-21','2027-06-21T01:29:00Z','2027-06-21T19:22:00Z'],['2027-12-21','2027-12-21T07:00:00Z','2027-12-21T13:43:00Z']]) {
 const result=citySky(date,riga);
 assert(Math.abs(result.sun.sunrise-Date.parse(rise))<90000, `${date} sunrise`);
 assert(Math.abs(result.sun.sunset-Date.parse(set))<90000, `${date} sunset`);
}
for(const city of cities)for(const date of ['2027-03-28','2027-06-21','2027-10-31','2027-12-21']) {
 const sky=citySky(date,city);
 assert(sky.sun.sunrise<sky.sun.sunset);
 assert(sky.moon.fraction>=0&&sky.moon.fraction<=1);
 for(const event of [...Object.values(sky.sun),...sky.moon.rises,...sky.moon.sets].filter(Boolean))assert(event>=sky.start&&event<sky.end,`${city.id} ${date}`);
}
assert.equal(monthSky(2028,2,riga).length,29);
assert.notEqual(formatTime(citySky('2027-12-21',riga).sun.sunset),formatTime(citySky('2027-12-21',liepaja).sun.sunset));
console.log('Sky: Riga IANA date/DST, USNO solar controls, all 82 cities and leap month passed.');

// An independent topocentric model catches a solar path on a lunar page, even
// when the two correctly calculated lunar event times remain unchanged.
const A = await import('../lib/vendor/astronomy.mjs');
const {chartHeight,chartPosition,horizonClock,horizonEvents,sortedPhases,nextMainPhase,SunCalc} = await import('../assets/sky-core.mjs');
let comparisons=0, above=0, below=0, single=0, moonsetFirst=0;
for (const city of cities) {
  const observer=new A.Observer(city.lat,city.lon,0);
  for(const date of ['2027-01-15','2027-03-28','2027-06-21','2027-10-31','2028-02-29','2030-12-31']){
    const sky=citySky(date,city);
    const events=horizonEvents(sky,'moon').filter(item=>item.time);
    if(events.length===1) single++;
    if(events[0]?.label==='Mēness riets')moonsetFirst++;
    for(const [i,row] of events.entries()){
      assert(row.time>=sky.start&&row.time<sky.end);
      if(i)assert(row.time>events[i-1].time);
      assert(Math.abs(chartPosition(row.time,city,'moon').altitude)<1.2,'Event marker near horizon');
    }
    for (const h of [0,6,12,18,22]) {
      const t=rigaInstant(date,h);
      const {altitude,azimuth}=chartPosition(t,city,'moon');
      const eq=A.Equator('Moon',t,observer,true,true);
      const check=A.Horizon(t,observer,eq.ra,eq.dec,'normal');
      const error=Math.abs(azimuth-check.azimuth);
      assert(Math.min(error,360-error)<.25, `${city.name} ${date} lunar azimuth ${azimuth} vs ${check.azimuth}`);
      if (altitude>5) {
        assert(Math.abs(altitude-check.altitude)<.25, 'Lunar altitude above horizon');
        above++;
      }
      if(altitude<-40)below++;
      assert(Math.abs(chartHeight(altitude)-(220-2.5*altitude))<.0001);
      assert.equal(chartPosition(t,city,'sun').altitude,SunCalc.getPosition(t,city.lat,city.lon).altitude);
      comparisons++;
    }
  }
}
assert(above&&below&&moonsetFirst);
for (const d of monthSky(2027,1,riga)) if(horizonEvents(d,'moon').some(e=>!e.time))single++;
assert(single);
const autumn=citySky('2027-10-31',riga);
assert.equal(horizonClock(new Date('2027-10-31T00:15:00Z'),autumn),'03:15 UTC+3');
assert.equal(horizonClock(new Date('2027-10-31T01:15:00Z'),autumn),'03:15 UTC+2');
assert.equal(horizonClock(new Date(+autumn.end-20000),autumn),'24:00');
const table=sortedPhases(JSON.parse(readFileSync(new URL('../_data/calendar.json',import.meta.url))).moon.map(r=>[r.utc,r.phase]));
for (const [idx,entry] of table.entries()) {
  assert.equal(nextMainPhase(table,entry.date),entry);
  assert.equal(nextMainPhase(table,new Date(+entry.date+1)),table[idx+1]||null);
}
assert.equal(nextMainPhase(table,rigaInstant('1997-01-01',0)),null);
console.log(`Sky chart: ${comparisons} city/time pairs, ${above} elevations above 5°, ${below} below -40°, ${table.length} phase boundaries verified.`);
