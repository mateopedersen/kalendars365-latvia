// Calendar calculations use date-only UTC arithmetic, never the visitor's UTC offset.
const singleDay=86400000;
export const pad=n=>String(n).padStart(2,'0');
export const iso=d=>d.toISOString().slice(0,10);
const riga='Europe/Riga';
export function parseDay(value){
  const day=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(+day)||iso(day)!==value||value<'1901-01-01'||value>'2099-12-31')throw Error('Izvēlies derīgu datumu no 1901. līdz 2099. gadam.');
  return day;
}
export function move(value,n){
  return iso(parseDay(iso(new Date(+parseDay(value)+singleDay*n))));
}
const last=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
function shiftedMonth(d,n){
  const y=d.getUTCFullYear(),m=d.getUTCMonth()+n;
  return new Date(Date.UTC(y,m,Math.min(d.getUTCDate(),last(y,m))));
}
export function ageAt(birthday,date){
  const from=parseDay(birthday),to=parseDay(date);
  if(to<from)throw Error('Izvēlētais datums ir pirms dzimšanas dienas.');
  let totalMonths=12*(to.getUTCFullYear()-from.getUTCFullYear())+to.getUTCMonth()-from.getUTCMonth();
  if(shiftedMonth(from,totalMonths)>to)totalMonths--;
  const years=Math.floor(totalMonths/12),months=totalMonths%12,days=(to-shiftedMonth(from,totalMonths))/singleDay;
  const next=shiftedMonth(from,(years+1)*12);
  return {years,months,days,elapsed:(to-from)/singleDay,next:iso(next),remaining:(next-to)/singleDay,today:+shiftedMonth(from,years*12)===+to};
}
export function weeksBetween(a,b,both=false){
  const days=(parseDay(b)-parseDay(a))/singleDay;
  if(days<0)throw Error('Beigu datums nevar būt pirms sākuma datuma.');
  const total=days+Number(both);
  return {days:total,weeks:Math.floor(total/7),extra:total%7};
}
function minutes(t){
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Ievadi stundas un minūtes.');
  return Number(t.slice(0,2))*60+Number(t.slice(3));
}
export function duration(from,to,next,pause){
  const elapsed=minutes(to)-minutes(from)+(next?1440:0);
  if(elapsed<0)throw Error('Ja darbs beidzas pēc pusnakts, izvēlies nākamo dienu.');
  if(elapsed>1440)throw Error('Ievadi laika posmu līdz vienai diennaktij.');
  if(!Number.isInteger(pause)||pause<0||pause>elapsed)throw Error('Pārtraukums nedrīkst būt garāks par kopējo laiku.');
  return {elapsed,pause,net:elapsed-pause};
}
export function gmi(people,amount){
  if(!Number.isInteger(people)||people<=0||people>100||!Number.isFinite(amount)||amount<0)throw Error('Pārbaudi cilvēku skaitu un ienākumus.');
  const threshold=207+145*(people-1);
  return {threshold,gap:Math.max(0,threshold*100-Math.round(amount*100))/100};
}
const formats=new Map();
export function local(instant,zone=riga){
  if(!formats.has(zone))formats.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}));
  const p=Object.fromEntries(formats.get(zone).formatToParts(instant).map(x=>[x.type,x.value]));
  return {day:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};
}
const ticks=x=>+new Date(x.day+'T'+x.time+':00Z');
export function rigaInstants(day,time){
  const candidate=+parseDay(day)+minutes(time)*60000;
  // Offsets on both sides of a transition are needed for repeated hours.
  const offsets=new Set([-1,0,1].map(n=>{const d=candidate+n*singleDay;return ticks(local(d))-d;}));
  const values=[...offsets].map(offset=>new Date(candidate-offset)).filter(instant=>{
    const parts=local(instant);
    return parts.day===day&&parts.time===time;
  }).sort((a,b)=>a-b);
  if(!values.length)throw Error('Šāda vietējā laika Rīgā nav. Izvēlies laiku pirms vai pēc pulksteņa maiņas.');
  return values;
}
export function convert(day,time,zone){
  const source=ticks({day,time});
  return rigaInstants(day,time).map(instant=>{
    const result=local(instant,zone);
    return {...result,offset:(source-instant)/60000,diff:(ticks(result)-source)/60000};
  });
}
const escape=v=>String(v).replace(/\\/g,'\\\\').replace(/[\r\n]+/g,'\\n').replace(/[,;]/g,c=>'\\'+c);
const enc=new TextEncoder();
function fold(line){
  let row='',len=0;
  for(const c of line){
    const width=enc.encode(c).length;
    if(len+width>75){row+='\r\n ';len=1;}
    row+=c;len+=width;
  }
  return row;
}
function id(value){
  let hash=2166136261;
  for(const n of enc.encode(value))hash=Math.imul(hash^n,16777619);
  return (hash>>>0).toString(16);
}
const stamp=d=>d.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
export function calendarFile(events,url,now=new Date()){
  if(!events.length)throw Error('Nav atlasīts neviens datums.');
  const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kalendars365.lv//Planner LV//LV','CALSCALE:GREGORIAN'];
  for(const e of events){
    const {title,place,day,time}=e;
    parseDay(day);
    if(!title?.trim())throw Error('Norādi notikuma nosaukumu.');
    data.push('BEGIN:VEVENT','UID:'+id([url,title,place,day,time].join('|'))+'-'+day+'@kalendars365.lv','DTSTAMP:'+stamp(now));
    if(time){
      const starts=rigaInstants(day,time);
      if(starts.length!==1)throw Error('Šis laiks atkārtojas. Izvēlies viennozīmīgu sākuma laiku.');
      data.push('DTSTART:'+stamp(starts[0]));
    } else {
      const end=parseDay(e.end||day);
      if(end<parseDay(day))throw Error('Pārbaudi pasākuma beigu datumu.');
      data.push('DTSTART;VALUE=DATE:'+day.replaceAll('-',''),'DTEND;VALUE=DATE:'+iso(new Date(+end+singleDay)).replaceAll('-',''));
    }
    data.push('SUMMARY:'+escape(title.trim()));
    if(place)data.push('LOCATION:'+escape(place));
    if(e.note)data.push('DESCRIPTION:'+escape(e.note));
    data.push('URL:'+url,'END:VEVENT');
  }
  return [...data,'END:VCALENDAR',''].map(fold).join('\r\n');
}
