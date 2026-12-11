// Fixed examples for planning, in Latvian civil time. Do not infer weather or visibility.
import {readFileSync} from 'node:fs';
import {citySky, formatTime, SunCalc} from '../assets/sky-core.mjs';
const cities=JSON.parse(readFileSync(new URL('../_data/cities.json',import.meta.url))).cities;
const pad=n=>String(n).padStart(2,'0');
const registry={};
const riga={};
function observation(city,date,sky){
  if(!sky.sun.dusk)return null;
  const step=300000;
  let best=null,run=null;
  // Make no inference about the rest of the night. Samples stop at midnight.
  for(let t=Math.ceil(+sky.sun.dusk/step)*step; t<=+sky.end;t+=step){
    const {altitude}=SunCalc.getMoonPosition(new Date(t),city.lat,city.lon);
    if(altitude<10){ run=null;continue; }
    if(!run)run={start:t,end:t,highest:altitude};
    run.end=t;run.highest=Math.max(run.highest,altitude);
    if(!best || run.end-run.start>best.end-best.start)best=run;
  }
  if(!best||best.end-best.start<step)return null;
  return {date,from:formatTime(best.start),until:best.end===+sky.end?'24:00':formatTime(best.end),minutes:(best.end-best.start)/60000,
    peak:Math.round(best.highest),lit:Math.round(100*SunCalc.getMoonIllumination(new Date((best.start+best.end)/2)).fraction)};
}
for(const city of cities){
  const days=[],nights=[];
  for(let year=2027;year<=(city.id==='riga'?2030:2027);year++){
    for(let m=1;m<=12;m++){
      let chosen=null;
      for(let n=1;n<=new Date(Date.UTC(year,m,0)).getUTCDate();n++){
        const date=year+'-'+pad(m)+'-'+pad(n);
        const sky=citySky(date,city);
        const view=observation(city,date,sky);
        const base={date,rise:formatTime(sky.sun.sunrise),set:formatTime(sky.sun.sunset),dusk:formatTime(sky.sun.dusk),duration:sky.daylightMinutes};
        if(year===2027&&n===15)days.push(base);
        if(year===2027&&view&&(!chosen||view.minutes>chosen.minutes||view.minutes===chosen.minutes&&view.peak>chosen.peak))chosen=view;
        if(city.id==='riga')riga[date]={...base,view};
      }
      if(year===2027)nights.push(chosen);
    }
  }
  registry[city.id]={days,nights};
}
process.stdout.write(JSON.stringify({registry,riga}));
