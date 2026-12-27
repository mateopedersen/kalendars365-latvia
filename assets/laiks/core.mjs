import {dateKey,addDays,dayBounds,citySky,rigaInstant,formatTime} from '../sky-core.mjs';
export {dateKey,addDays,dayBounds,citySky,rigaInstant,formatTime};
export const H=3600000,periods=[1,3,5,7,10,15,30,45,90];
export const et=value=>String(value??'').replace(/[<>&"']/g,ch=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[ch]));
const fmt=new Intl.NumberFormat('lv-LV',{maximumFractionDigits:1,useGrouping:false});
export const finite=Number.isFinite,num=x=>finite(x)?fmt.format(x):'—';
export const units=(x,unit)=>finite(x)?num(x)+' '+unit:'—';
export const temp=x=>units(x,'°C'),mm=x=>units(x,'mm'),pct=x=>units(x,'%'),wind=x=>units(x,'m/s');
const dt=opts=>new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',...opts});
const dates=dt({day:'numeric',month:'long'}),week=dt({weekday:'long'}),brief=dt({day:'2-digit',month:'2-digit'}),hours=dt({hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const instant=s=>typeof s==='string'?new Date(s+'T12:00:00Z'):s;
export const dayName=s=>cap(week.format(instant(s)));
export const shortDate=s=>dates.format(instant(s));
// Annual daylight tables are a planning aid. Live readings and forecasts
// always use their own Riga civil day, including across New Year.
export const sunlightYear=key=>Math.max(2027,Number(key.slice(0,4)));
const weekdaysShort=['Sv.','Pr.','Ot.','Tr.','Ce.','Pk.','Se.'];
export const dateChoices=days=>days.map(({key},i)=>{
 const day=instant(key),label=i===0?'Šodien':i===1?'Rīt':weekdaysShort[day.getUTCDay()];
 return [key,label+' '+brief.format(day)];
});
export const shortTime=t=>hours.format(t);
// Latvia repeats one local hour in autumn. Keep the offset on readings
// for either occurrence, even if the first one has already passed.
export function readingTime(t) {
  const clock=shortTime(t);
  if(shortTime(t-H)!==clock&&shortTime(t+H)!==clock)return clock;
  const offset=(24+Number(clock.slice(0,2))-new Date(t).getUTCHours())%24;
  return `${clock} (UTC+${offset})`;
}
export const stamp=t=>finite(t)?brief.format(t)+' '+shortTime(t):'—';
export const duration=min=>Math.floor(min/60)+' st. '+min%60+' min.';
export const cap=s=>s.charAt(0).toLocaleUpperCase('lv')+s.slice(1);
export const months=['Janvāris','Februāris','Marts','Aprīlis','Maijs','Jūnijs','Jūlijs','Augusts','Septembris','Oktobris','Novembris','Decembris'];
export const direction=x=>finite(x)?['Z','ZA','A','DA','D','DR','R','ZR'][Math.round(x/45)%8]:'—';
export const longDirection=x=>['uz ziemeļiem','uz ziemeļaustrumiem','uz austrumiem','uz dienvidaustrumiem','uz dienvidiem','uz dienvidrietumiem','uz rietumiem','uz ziemeļrietumiem'][Math.round(x/45)%8];
export const normalize=s=>s.toLocaleLowerCase('lv').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
export function conditions(symbol) {
  if(!symbol)return {kind:'unknown',label:'Nav datu',sky:'overcast'};
  const night=symbol.includes('night');
  let key,label;
  if(symbol.includes('thunder'))[key,label]=['thunder','Pērkona negaiss'];
  else if(symbol.includes('snow'))[key,label]=['snow',symbol.includes('heavy')?'Stipra snigšana':'Sniegs'];
  else if(symbol.includes('sleet'))[key,label]=['sleet','Slapjš sniegs'];
  else if(symbol.includes('rain'))[key,label]=['rain',symbol.includes('heavy')?'Stiprs lietus':symbol.includes('light')?'Neliels lietus':'Lietus'];
  else if(symbol.includes('fog'))[key,label]=['fog','Migla'];
  else if(symbol.startsWith('cloudy'))[key,label]=['cloud','Apmācies'];
  else if(symbol.startsWith('partlycloudy')||symbol.startsWith('fair'))[key,label]=[night?'part-night':'part',symbol.includes('fair')?'Neliels mākoņu daudzums':'Daļēji mākoņains'];
  else if(symbol.startsWith('clearsky'))[key,label]=[night?'moon':'sun',night?'Skaidrs':'Saulains'];
  else return conditions('');
  const sky={moon:'night',sun:'clear','part-night':'night',part:'partly-cloudy',cloud:'overcast',snow:'snow',rain:'rain',sleet:'snow',fog:'overcast',thunder:'rain'}[key];
  return {kind:key,label,sky};
}
function extreme(list,mode) {
  const nums=list.filter(finite);
  return nums.length?Math[mode](...nums):undefined;
}
function representative(slots) {
  if(!slots.length)return conditions('');
  const peak=slots.filter(s=>s.rain>0).sort((a,b)=>b.rain-a.rain)[0];
  const midday=slots.reduce((a,b)=>Math.abs(+shortTime(a.t).slice(0,2)-13)<=Math.abs(+shortTime(b.t).slice(0,2)-13)?a:b);
  return conditions((peak??midday).symbol);
}
export function forecastDays(data,now=Date.now()) {
  const today=dateKey(new Date(now)),cut=Math.floor(now/H)*H;
  const slots=(data?.hourly?.values||[]).filter(v=>v.t>=cut&&v.step&&finite(v.temp));
  const byDay=new Map(), daily=new Map();
  for(const v of slots) {
    const k=dateKey(new Date(v.t));
    if(!byDay.has(k))byDay.set(k,[]);
    byDay.get(k).push(v);
  }
  for(const d of data?.daily?.values||[]){
    if(finite(d.t)&&finite(d.min)&&finite(d.max)&&d.min<=d.max)daily.set(dateKey(new Date(d.t)),d);
  }
  return Array.from({length:15},(_,i)=>{
    const key=addDays(today,i),list=byDay.get(key)||[],d=daily.get(key);
    const hourly=list.filter(v=>v.step===1), allHours=hourly.length===list.length;
    const {start,end}=dayBounds(key),from=Math.max(+start,cut);
    const complete=allHours&&hourly.length>0&&hourly.every((v,j)=>v.t===from+j*H&&finite(v.rain))&&hourly.at(-1).t+H===+end;
    const official=d&&!complete;
    const amounts=complete?hourly.reduce((s,v)=>s+v.rain,0):official?d.rain:undefined;
    // A six-hour interval can extend into tomorrow. Only its instantaneous
    // temperature belongs to this date when the full interval does not fit.
    const bounds=list.filter(v=>v.t+v.step*H<=+end);
    const temperatures=list.map(v=>v.temp);
    const high=official?d.max:extreme(temperatures.concat(bounds.map(v=>v.max)),'max');
    const low=official?d.min:extreme(temperatures.concat(bounds.map(v=>v.min)),'min');
    const chance=official?d.chance:undefined;
    const gust=extreme(list.map(v=>v.gust),'max'),speed=extreme(list.map(v=>v.wind),'max');
    const summary=list.length?representative(list):!official?conditions(''):
      {kind:d.rain>0?'precipitation-drop':'unknown',sky:d.rain>0?'rain':'partly-cloudy',
       label:!finite(d.rain)?'Diennakts aplēse':d.rain>0?'Iespējami nokrišņi':'Bez būtiskiem nokrišņiem'};
    return {i,key,day:i===0?'Šodien':i===1?'Rīt':dayName(key),list,hourly,summary,high,low,
      chance,amounts,gust,speed,daily:official?d:null,partial:!official&&i===0&&list.length>0&&list[0].t!==+start,
      available:finite(high)&&finite(low),complete,from:official?d.t:list[0]?.t??from,until:official?d.t+24*H:+end};
  });
}
export function rainAnswer(day) {
  if(!day?.complete){
    if(day?.daily&&finite(day.amounts))return `Diennakts aplēse no plkst. ${shortTime(day.from)} līdz nākamās dienas plkst. ${shortTime(day.until)} ir ${mm(day.amounts)} nokrišņu. Precīzs nokrišņu laiks nav zināms.`;
    return 'Prognoze pa stundām nav pieejama visam periodam. Nokrišņus var pārbaudīt radara kartē.';
  }
  const wet=day.hourly.filter(s=>s.rain>0),rain=wet.filter(s=>/rain|sleet/.test(s.symbol));
  const span=day.partial?'Līdz pusnaktij':'Dienas gaitā';
  const peak=extreme(day.hourly.map(v=>v.chance),'max');
  const likelihood=finite(peak)?` Lielākā nokrišņu varbūtība vienā stundā ir ${pct(peak)}.`:'';
  if(!wet.length)return span+' modelis neuzrāda nokrišņus.'+likelihood;
  const first=rain[0]||wet[0],label=first.symbol?conditions(first.symbol).label.toLocaleLowerCase('lv'):'nokrišņi';
  const max=wet.reduce((a,b)=>a.rain>=b.rain?a:b);
  return `Ap plkst. ${readingTime(first.t)} prognozēts šāds laiks – ${label}. ${span} prognozēti ${mm(day.amounts)} nokrišņu. Visvairāk nokrišņu no plkst. ${readingTime(max.t)} līdz ${readingTime(max.t+H)} (${mm(max.rain)}).`+likelihood;
}
export function daylight(key,p) {
  const {sun,daylightMinutes}=citySky(key,p);
  return {rise:+sun.sunrise,set:+sun.sunset,minutes:daylightMinutes};
}
export function driest(slots,p,now=Date.now()) {
  const pairs=[];
  for(let i=0;i<slots.length-1;i++){
    const a=slots[i],b=slots[i+1];
    if(a.step!==1||b.step!==1||a.t<now||b.t!==a.t+H||b.t+H>now+36*H||!finite(a.rain)||!finite(b.rain))continue;
    const key=dateKey(new Date(a.t)),sun=daylight(key,p);
    if(a.t<sun.rise||b.t+H>sun.set)continue;
    pairs.push({t:a.t,end:b.t+H,key,sun,rain:a.rain+b.rain,risk:Math.max(a.chance??101,b.chance??101)});
  }
  return pairs.sort((a,b)=>a.rain-b.rain||a.risk-b.risk||a.t-b.t)[0];
}
export function trip(key,source,dest,hour,durationHours) {
  const start=+rigaInstant(key,hour),finish=start+durationHours*H;
  if(+shortTime(start).slice(0,2)!==hour)return null;
  const a=daylight(key,source),b=daylight(key,dest),bounds=dayBounds(key);
  const rise=Math.max(a.rise,b.rise),set=Math.min(a.set,b.set);
  const distance=6371*2*Math.asin(Math.sqrt(Math.sin((source.lat-dest.lat)*Math.PI/360)**2+
    Math.cos(source.lat*Math.PI/180)*Math.cos(dest.lat*Math.PI/180)*Math.sin((source.lon-dest.lon)*Math.PI/360)**2));
  const pct=t=>Math.max(0,Math.min(100,100*(t-bounds.start)/(bounds.end-bounds.start)));
  return {start,finish,rise,set,distance,ok:start>=rise&&finish<=set,
    latest:set-durationHours*H,margin:Math.floor((set-finish)/60000),startX:pct(start),endX:pct(finish),a:pct(rise),b:pct(set)};
}
export function weekend(today,offset=0) {
  const day=new Date(today+'T12:00:00Z').getUTCDay();
  const sat=addDays(today,day===0?-1+7*offset:6-day+7*offset);
  return [sat,addDays(sat,1)];
}
export function climateBlocks(today,count,station) {
  const blocks=[];
  for(let i=15;i<count;i++){
    const key=addDays(today,i),m=+key.slice(5,7)-1;
    let block=blocks.at(-1);
    if(!block||block.m!==m) {
      block={from:key,to:key,m,mean:station.TDRY[m],min:station.ATMN?.[m],max:station.ATMX?.[m],rain:station.PRAB[m]};
      blocks.push(block);
    }else block.to=key;
  }
  return blocks;
}
