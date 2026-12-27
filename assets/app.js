(function(){
'use strict';
const MONTHS=['Janvāris','Februāris','Marts','Aprīlis','Maijs','Jūnijs','Jūlijs','Augusts','Septembris','Oktobris','Novembris','Decembris'];
const MONTH_GEN=['janvāra','februāra','marta','aprīļa','maija','jūnija','jūlija','augusta','septembra','oktobra','novembra','decembra'];
const SLUGS=['janvaris','februaris','marts','aprilis','maijs','junijs','julijs','augusts','septembris','oktobris','novembris','decembris'];
const DAYS=['Pirmdiena','Otrdiena','Trešdiena','Ceturtdiena','Piektdiena','Sestdiena','Svētdiena'];
const SHORT=['P.','O.','T.','C.','Pk.','S.','Sv.'];
const CATS={event:{label:'Pasākumi',long:'Publiskie pasākumi',color:'#8b6b3e'},holiday:{label:'Svētki',long:'Latvijas svētku dienas',color:'#981c39'},personal:{label:'Personīgais',long:'Personīgais',color:'#9c4b5d'},work:{label:'Darbs',long:'Darbs',color:'#2564c0'},family:{label:'Ģimene',long:'Ģimene',color:'#bc681c'},school:{label:'Skola',long:'Skola',color:'#7950b5'},birthday:{label:'Dzimšanas dienas',long:'Dzimšanas dienas',color:'#cc477f'}};
const DAY=86400000, pad=n=>String(n).padStart(2,'0'), iso=d=>`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`;
function parse(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&iso(d)===s?d:null}
function calendarRouteDate(value){const date=parse(value);return date&&date.getUTCFullYear()>=1900&&date.getUTCFullYear()<=2100?date:null}
function normalizeCalendarStore(saved){
 if(!saved||typeof saved!=='object'||Array.isArray(saved))return null;
 return {...saved,
  events:Array.isArray(saved.events)?saved.events.filter(e=>e&&parse(e.date)&&typeof e.title==='string').map(e=>({...e,id:storedId(e.id),time:compactICSTime(e.time)?e.time:''})):[],
  tasks:Array.isArray(saved.tasks)?saved.tasks.filter(t=>t&&typeof t==='object'&&typeof t.title==='string').map(t=>({...t,id:storedId(t.id),done:t.done===true})):[],
  notes:saved.notes&&typeof saved.notes==='object'&&!Array.isArray(saved.notes)?Object.fromEntries(Object.entries(saved.notes).filter(([date,text])=>parse(date)&&typeof text==='string')):{},
  layers:Array.isArray(saved.layers)?[...new Set(saved.layers.filter(key=>typeof key==='string'&&Object.hasOwn(CATS,key)))]:Object.keys(CATS)
 };
}
function storedId(id){return typeof id==='string'&&id?id:typeof id==='number'&&Number.isFinite(id)?String(id):uuid()}
function timeWithSeconds(time){return time?time.length===5?time+':00':time:'00:00:00'}
function shortTime(hours,minutes,seconds='00'){return hours+':'+minutes+(seconds!=='00'?':'+seconds:'')}
function plus(d,n){return new Date(d.getTime()+n*DAY)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function nearWord(a,b){if(Math.abs(a.length-b.length)>1)return false;let i=0,j=0,n=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++n>1)return false;if(a.length>b.length)i++;else if(a.length<b.length)j++;else{i++;j++}}return n+(a.length-i)+(b.length-j)<=1}
function normalize(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function week(d){const t=new Date(d);const wd=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()+3-wd);const y=t.getUTCFullYear(),first=new Date(Date.UTC(y,0,4));return {year:y,week:1+Math.round(((t-first)/DAY-3+(first.getUTCDay()+6)%7)/7),weekday:wd+1}}
const rigaDateFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'});
let rigaTimeFormatter;
const dateFormatters=[];
const dateLabelCache=new Map();
function rigaNow(){const parts=rigaDateFormatter.formatToParts(new Date());const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));return `${v.year}-${v.month}-${v.day}`}
// On a current-day display use a short date. Keep years intact in exports and historical entries.
function displayDay(date,weekday=false){
 const day=typeof date==='string'?date:iso(date);
 if(day>='2026-12-01'&&day<'2027-01-01'&&(day===rigaNow()||weekday))return new Intl.DateTimeFormat('lv-LV',{timeZone:'UTC',month:'long',day:'numeric',...(weekday?{weekday:'long'}:{})}).format(parse(day));
 return fmtDate(date,weekday);
}
function planningDay(){const day=rigaNow();return day<'2027-01-01'?'2027-01-01':day;}
function fmtDate(date,weekday=false){const d=typeof date==='string'?parse(date):date;if(!d)return '';const key=iso(d)+(weekday?'w':'d');if(dateLabelCache.has(key))return dateLabelCache.get(key);const formatter=dateFormatters[weekday?1:0]||(dateFormatters[weekday?1:0]=new Intl.DateTimeFormat('lv-LV',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric',...(weekday?{weekday:'long'}:{})}));const text=formatter.format(d);if(dateLabelCache.size>=1200)dateLabelCache.clear();dateLabelCache.set(key,text);return text}
function uuid(){return typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`}
function escapeICS(s){return String(s).replace(/\\/g,'\\\\').replace(/\r\n|[\r\n]/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')}
function unescapeICS(s){return s.replace(/\\([nN,;\\])/g,(_,c)=>c==='n'||c==='N'?'\n':c)}
function foldICS(line){const out=[];let cur='',bytes=0;for(const char of line){const size=new TextEncoder().encode(char).length;if(bytes+size>73){out.push(cur);cur=' '+char;bytes=1+size}else{cur+=char;bytes+=size}}out.push(cur);return out.join('\r\n')}
function zoneToRiga(raw,tz){const m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(raw);if(!m||!parse(`${m?.[1]}-${m?.[2]}-${m?.[3]}`)||Number(m[4])>23||Number(m[5])>59||Number(m[6]||0)>59)throw Error('Nederīgs notikuma laiks.');let stamp=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));if(!m[7]&&tz&&tz!=='Europe/Riga'){for(let i=0;i<3;i++){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));const shown=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);stamp+=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0))-shown}}
if(m[7]||(tz&&tz!=='Europe/Riga')){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));return {date:`${p.year}-${p.month}-${p.day}`,time:shortTime(p.hour,p.minute,p.second)}}return {date:`${m[1]}-${m[2]}-${m[3]}`,time:shortTime(m[4],m[5],m[6]||'00')}}
function parseICS(text){
 if(text.length>2000000)throw Error('ICS fails pārsniedz 2 MB ierobežojumu.');
 if(!/^BEGIN:VCALENDAR\s*$/m.test(text)||!/^END:VCALENDAR\s*$/.test(text.trim().split(/\r?\n/).at(-1)))throw Error('Fails nav derīgs iCalendar kalendārs.');
 const lines=text.replace(/\r\n[ \t]|\n[ \t]/g,'').split(/\r?\n/);let ev=null,events=[],dateTypes={};
 for(const line of lines){
  if(line==='BEGIN:VEVENT'){if(ev)throw Error('Nederīga ICS struktūra.');dateTypes={};ev={id:uuid(),title:'Notikums',category:'personal',description:'',time:'',repeat:'none'};continue}
  if(line==='END:VEVENT'){
   if(!ev||!parse(ev.date))throw Error('Notikumam nav derīga sākuma datuma.');
   if(dateTypes.DTEND!==undefined&&dateTypes.DTSTART!==dateTypes.DTEND)throw Error('Notikuma sākuma un beigu datuma veidam jāsakrīt.');
   if(ev.until&&!parse(ev.until))throw Error('Nederīgs atkārtošanās beigu datums.');
   if(ev.endDate&&(!parse(ev.endDate)||ev.endDate<ev.date||(ev.endDate===ev.date&&(!ev.time||!ev.endTime||ev.endTime<=ev.time))))throw Error('Nederīgs notikuma beigu datums vai laiks.');
   if(ev.until&&ev.until<ev.date)throw Error('Atkārtošanās beidzas pirms sākuma datuma.');
   if(ev.repeat!=='none'&&ev.sourceTimeZone&&ev.sourceTimeZone!=='Europe/Riga')throw Error('Atkārtoti notikumi citā laika joslā jāeksportē Europe/Riga laika joslā vai kā atsevišķi notikumi.');
   events.push(ev);ev=null;if(events.length>5000)throw Error('Vienā reizē var importēt līdz 5000 notikumiem.');continue
  }
  if(!ev)continue;const idx=line.indexOf(':');if(idx<0)continue;
  const left=line.slice(0,idx),value=line.slice(idx+1),key=left.split(';')[0].toUpperCase();
  if(['EXDATE','RDATE','RECURRENCE-ID'].includes(key))throw Error('Šajā failā ir atkārtošanās izņēmumi. Importē notikumus bez izņēmumiem vai kā atsevišķus notikumus.');
  if(key==='SUMMARY')ev.title=unescapeICS(value).slice(0,200);
  if(key==='DESCRIPTION')ev.description=unescapeICS(value).slice(0,20000);
  if(key==='UID')ev.id=storedId(unescapeICS(value).slice(0,250));
  if(key==='CATEGORIES'){const cat=normalize(unescapeICS(value));ev.category=Object.keys(CATS).find(k=>k!=='event'&&cat===normalize(CATS[k].label))||'personal'}
  if(key==='DTSTART'||key==='DTEND'){
   dateTypes[key]=/^\d{8}$/.test(value);
   let item;if(/^\d{8}$/.test(value)){const date=value.slice(0,4)+'-'+value.slice(4,6)+'-'+value.slice(6,8);if(!parse(date))throw Error('Nederīgs notikuma datums.');item={date,time:''}}
   else item=zoneToRiga(value,(left.match(/TZID=([^;:]+)/)||[])[1]);
   if(key==='DTSTART'){Object.assign(ev,item);if(!/^\d{8}$/.test(value))ev.sourceTimeZone=value.endsWith('Z')?'UTC':((left.match(/TZID=([^;:]+)/)||[])[1]||'Europe/Riga')}else {ev.endDate=item.date;ev.endTime=item.time}
  }
  if(key==='LOCATION')ev.location=unescapeICS(value).slice(0,1000);
  if(key==='DURATION')throw Error('ICS ilguma lauks nav atbalstīts. Eksportē notikumus ar DTEND beigu laiku.');
  if(key==='RRULE'){
   const rule=Object.fromEntries(value.split(';').map(v=>v.split('=')));
   if(!['DAILY','WEEKLY','MONTHLY','YEARLY'].includes(rule.FREQ))throw Error('Atbalstīti dienas, nedēļas, mēneša un gada atkārtojumi.');
   const unknown=Object.keys(rule).filter(k=>!['FREQ','INTERVAL','UNTIL','COUNT','WKST'].includes(k));
   if(unknown.length)throw Error('Šis atkārtošanās noteikums nav atbalstīts: '+unknown.join(', '));
   if(rule.COUNT&&rule.UNTIL)throw Error('Atkārtojumam nevar vienlaikus būt COUNT un UNTIL.');
   ev.repeat=rule.FREQ.toLowerCase();
   for(const [field,target] of [['INTERVAL','interval'],['COUNT','count']])if(rule[field]){if(!/^\d+$/.test(rule[field])||Number(rule[field])<1||Number(rule[field])>100000)throw Error('Nederīga atkārtošanās robeža.');ev[target]=Number(rule[field])}
   if(rule.UNTIL){if(/^\d{8}$/.test(rule.UNTIL))ev.until=rule.UNTIL.slice(0,4)+'-'+rule.UNTIL.slice(4,6)+'-'+rule.UNTIL.slice(6,8);else{const until=zoneToRiga(rule.UNTIL,'Europe/Riga');ev.until=until.date;ev.untilTime=timeWithSeconds(until.time)}}
  }
 }
 if(ev)throw Error('ICS fails nav pabeigts.');if(!events.length)throw Error('Failā nav importējamu notikumu.');return events
}
function rigaToUTC(date,time){
 const desired=Date.parse(date+'T'+(time.length===5?time+':00':time)+'Z');let stamp=desired;
 for(let i=0;i<3;i++){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));stamp+=desired-Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)}
 return new Date(stamp).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
}
function recurrenceNumber(value,fallback){
 const number=typeof value==='string'&&/^\d{1,6}$/.test(value)?Number(value):value;
 return Number.isSafeInteger(number)&&number>=1&&number<=100000?number:fallback;
}
function compactICSTime(value){
 return typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)
  ?value.replaceAll(':','')+(value.length===5?'00':''):null;
}
function exportICS(events){const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kalendars365//Latvijas kalendars//LV','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Kalendārs365','X-WR-TIMEZONE:Europe/Riga','BEGIN:VTIMEZONE','TZID:Europe/Riga','BEGIN:DAYLIGHT','DTSTART:19810329T030000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','TZOFFSETFROM:+0200','TZOFFSETTO:+0300','TZNAME:EEST','END:DAYLIGHT','BEGIN:STANDARD','DTSTART:19961027T040000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','TZOFFSETFROM:+0300','TZOFFSETTO:+0200','TZNAME:EET','END:STANDARD','END:VTIMEZONE'];const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 for(const e of events){
  const start=parse(e.date),time=e.time?compactICSTime(e.time):null;
  if(!start||(e.time&&!time))continue;
  const date=e.date.replaceAll('-','');
  lines.push('BEGIN:VEVENT','UID:'+escapeICS(e.id||uuid()),'DTSTAMP:'+stamp,
   time?'DTSTART;TZID=Europe/Riga:'+date+'T'+time:'DTSTART;VALUE=DATE:'+date,
   'SUMMARY:'+escapeICS(e.title),'DESCRIPTION:'+escapeICS(e.description||''),
   'CATEGORIES:'+escapeICS((CATS[e.category]||CATS.personal).label));
  const endDate=parse(e.endDate)?e.endDate:null,endTime=compactICSTime(e.endTime);
  if(!time)lines.push('DTEND;VALUE=DATE:'+(endDate||iso(plus(start,1))).replaceAll('-',''));
  else if(endDate&&endTime)lines.push('DTEND;TZID=Europe/Riga:'+endDate.replaceAll('-','')+'T'+endTime);
  if(e.location)lines.push('LOCATION:'+escapeICS(e.location));
  if(['daily','weekly','monthly','yearly'].includes(e.repeat)){
   let r='FREQ='+e.repeat.toUpperCase();
   const interval=recurrenceNumber(e.interval,1),count=recurrenceNumber(e.count,0);
   if(interval>1)r+=';INTERVAL='+interval;
   if(parse(e.until)){
    const untilTime=compactICSTime(e.untilTime)?e.untilTime:'23:59:59';
    r+=';UNTIL='+(time?rigaToUTC(e.until,untilTime):e.until.replaceAll('-',''));
   }else if(count)r+=';COUNT='+count;
   lines.push('RRULE:'+r);
  }
  lines.push('END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(foldICS).join('\r\n')+'\r\n'}
const recurrenceMod=(value,modulus)=>(value%modulus+modulus)%modulus;
function recurrenceGcd(a,b){while(b){const next=a%b;a=b;b=next}return a}
function recurrenceInverse(a,modulus){
 let value=recurrenceMod(a,modulus),old=modulus,x=1,previous=0;
 while(value){const q=Math.floor(old/value);[old,value]=[value,old-q*value];[previous,x]=[x,previous-q*x]}
 return recurrenceMod(previous,modulus)
}
function recurrenceFirstResidue(start,step,residue,modulus){
 const divisor=recurrenceGcd(step,modulus),delta=recurrenceMod(residue-start,modulus);
 if(delta%divisor)return null;
 const period=modulus/divisor;
 return period===1?0:recurrenceMod(delta/divisor*recurrenceInverse(step/divisor,period),period)
}
function recurrenceResidueCount(start,step,count,residue,modulus){
 const first=recurrenceFirstResidue(start,step,residue,modulus);
 return first===null||first>=count?0:1+Math.floor((count-1-first)/(modulus/recurrenceGcd(step,modulus)))
}
function recurrenceLeapCount(year,step,count){
 return recurrenceResidueCount(year,step,count,0,4)-recurrenceResidueCount(year,step,count,0,100)+recurrenceResidueCount(year,step,count,0,400)
}
function recurrenceValidCount(start,repeat,interval,count){
 const day=start.getUTCDate(),month=start.getUTCMonth(),year=start.getUTCFullYear();
 if(repeat==='yearly')return month===1&&day===29?recurrenceLeapCount(year,interval,count):count;
 if(day<=28)return count;
 const ordinal=year*12+month;
 if(day===31)return [0,2,4,6,7,9,11].reduce((sum,m)=>sum+recurrenceResidueCount(ordinal,interval,count,m,12),0);
 const firstFebruary=recurrenceFirstResidue(ordinal,interval,1,12);
 if(firstFebruary===null||firstFebruary>=count)return count;
 const period=12/recurrenceGcd(interval,12),februaries=1+Math.floor((count-1-firstFebruary)/period);
 if(day===30)return count-februaries;
 const firstYear=Math.floor((ordinal+firstFebruary*interval)/12),yearStep=interval*period/12;
 return count-februaries+recurrenceLeapCount(firstYear,yearStep,februaries)
}
function occurs(e,date,includeSpan=true){
 const start=parse(e.date),d=parse(date);if(!start||!d)return false;
 let upper=d;
 if(e.until){
  const until=parse(e.until);if(!until)return false;
  const beforeStartTime=e.time&&compactICSTime(e.untilTime)&&compactICSTime(e.time)>compactICSTime(e.untilTime);
  const last=beforeStartTime?plus(until,-1):until;
  if(last<upper)upper=last;
 }
 if(upper<start)return false;
 const end=(includeSpan||!e.repeat||e.repeat==='none')?parse(e.endDate):null;
 const span=end?Math.max(0,Math.round((end-start)/DAY)-(e.time&&compactICSTime(e.endTime)!=='000000'?0:1)):0;
 const repeat=['daily','weekly','monthly','yearly'].includes(e.repeat)?e.repeat:'none';
 if(repeat==='none')return d<=upper&&d>=start&&d<=plus(start,span);
 const lower=new Date(Math.max(start.getTime(),d.getTime()-span*DAY));
 if(upper<lower)return false;
 const interval=recurrenceNumber(e.interval,1),limit=recurrenceNumber(e.count,0);
 if(repeat==='daily'||repeat==='weekly'){
  const step=interval*(repeat==='weekly'?7:1);
  let slot=Math.floor((upper-start)/DAY/step);
  if(limit)slot=Math.min(slot,limit-1);
  return slot>=0&&plus(start,slot*step)>=lower;
 }
 const monthly=repeat==='monthly';
 let slot=Math.floor((monthly?(upper.getUTCFullYear()-start.getUTCFullYear())*12+upper.getUTCMonth()-start.getUTCMonth():upper.getUTCFullYear()-start.getUTCFullYear())/interval);
 const candidate=n=>monthly?new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+n*interval,start.getUTCDate())):new Date(Date.UTC(start.getUTCFullYear()+n*interval,start.getUTCMonth(),start.getUTCDate()));
 if(slot<0)return false;
 if(candidate(slot)>upper)slot--;
 if(slot<0)return false;
 if(limit&&recurrenceValidCount(start,repeat,interval,slot+1)>limit){
  let low=0,high=slot;
  while(low<high){const mid=Math.floor((low+high)/2);if(recurrenceValidCount(start,repeat,interval,mid+1)>=limit)high=mid;else low=mid+1}
  slot=low;
 }
 // Gregorian dates repeat every 4800 months or 400 years. No scan depends on elapsed days.
 const cycle=(monthly?4800:400)/recurrenceGcd(interval,monthly?4800:400);
 for(let checked=0;slot>=0&&checked<cycle;slot--,checked++){
  const current=candidate(slot);
  if(current.getUTCDate()===start.getUTCDate()&&(monthly||current.getUTCMonth()===start.getUTCMonth())&&current<=upper)return current>=lower;
 }
 return false
}
function mergeEditedEvent(previous,changes){
 const event={...previous,...changes};if(!previous)return event;
 if(previous.endDate&&parse(previous.endDate)){
  const oldStart=Date.parse(previous.date+'T'+timeWithSeconds(previous.time)+'Z'),oldEnd=Date.parse(previous.endDate+'T'+timeWithSeconds(previous.endTime)+'Z');
  if(!event.time){
   // An all-day DTEND is exclusive. Retain the calendar days covered by the
   // original event and always keep at least one complete day.
   const days=Math.max(1,Math.ceil((oldEnd-Date.parse(previous.date+'T00:00:00Z'))/DAY));
   event.endDate=iso(plus(parse(event.date),days));delete event.endTime;
  }else{
   const nextEnd=new Date(Date.parse(event.date+'T'+timeWithSeconds(event.time)+'Z')+oldEnd-oldStart);
   event.endDate=iso(nextEnd);event.endTime=shortTime(pad(nextEnd.getUTCHours()),pad(nextEnd.getUTCMinutes()),pad(nextEnd.getUTCSeconds()));
  }
 }
 if(changes.until!==previous.until)delete event.untilTime;
 if(changes.until)delete event.count;
 return event
}
function printDateFor(options,selectedDate){
 const current=parse(selectedDate)||parse(rigaNow());
 if(options.isoWeek&&options.isoYear&&['weekly','family','shift','school'].includes(options.type)){const jan4=new Date(Date.UTC(Number(options.isoYear),0,4));return iso(plus(jan4,-((jan4.getUTCDay()+6)%7)+(Number(options.isoWeek)-1)*7))}
 const year=Number(options.year)||current.getUTCFullYear(),month=Number(options.month)||current.getUTCMonth()+1;
 return iso(new Date(Date.UTC(year,month-1,Math.min(current.getUTCDate(),new Date(Date.UTC(year,month,0)).getUTCDate()))))
}
function retireAppearancePreference(record){if(!record||typeof record!=='object'||!Object.prototype.hasOwnProperty.call(record,'theme'))return {record,changed:false};const cleaned={...record};delete cleaned.theme;return {record:cleaned,changed:true}}
function publicEventsForDate(records,date){if(!parse(date)||!Array.isArray(records))return [];return records.filter(e=>e&&parse(e.date)&&parse(e.end||e.date)&&e.date<=date&&(e.end||e.date)>=date&&(/^[\/]pasakumi\/[a-z0-9-]+\/$/.test(e.url||'')||e.url==='/svetki-un-tradicijas/staro-riga/')).map(e=>({...e,category:'event',readonly:true,publicEvent:true,dayOff:false,instance:date,continuation:date>e.date,time:'',title:e.title}));}
function eventEndLabel(value){
 const date=parse(value);
 if(!date)return '';
 const months=['janvārim','februārim','martam','aprīlim','maijam','jūnijam','jūlijam','augustam','septembrim','oktobrim','novembrim','decembrim'];
 return `${date.getUTCFullYear()}. gada ${date.getUTCDate()}. ${months[date.getUTCMonth()]}`;
}
function publicEventMarkup(e){const range=e.date<'2027-01-01'&&e.end>='2027-01-01'&&e.continuation?'Līdz '+eventEndLabel(e.end):e.end&&e.end!==e.date?fmtDate(e.date)+'–'+fmtDate(e.end):fmtDate(e.date),status=e.continuation?'Turpinās':'Sākums';return `<div class="plan-event plan-event--public"><span class="public-event-status">${esc(e.end&&e.end!==e.date?status:'Pasākums')}</span><div class="public-event-info"><a class="public-event-title" href="${esc(e.url)}">${esc(e.title)}</a><small>${esc(range)}</small><p>${esc(e.place||'')}<br>${esc(e.schedule||'')}</p><a class="public-event-guide" href="${esc(e.url)}">Atvērt ceļvedi</a></div></div>`;}
function publicHolidaysForDate(records,date){return records.filter(record=>record.date===date&&record.dayOff===true)}
// Use the same public holiday labels in narrow cells, server snapshots and the interactive month.
function monthLabelList(dates,eventsOnDate){
 const rows=[];
 for(const date of dates){
  const labels=eventsOnDate(date).map(e=>e.title).filter(Boolean);
  if(!labels.length)continue;
  const label=date.slice(8)+'.'+date.slice(5,7)+'.';
  rows.push(`<li><time datetime="${esc(date)}">${label}</time><span>${labels.map(esc).join(' · ')}</span></li>`);
 }
 return rows.length?`<ul class="calendar-cell-notes" aria-label="Svētku dienas">${rows.join('')}</ul>`:'';
}
function calendarDayLabel(date,events){const visible=[parse(date).getUTCDate(),...events.slice(0,2).map(e=>(e.time?e.time+' ':'')+e.title),...(events.length>2?['+'+(events.length-2)]:[])].join(' ');return visible+'. '+displayDay(date,true)}
function noteEventDraft(date,note){if(!parse(date)||typeof note!=='string'||!note.trim())return null;return{date,title:note.trim().split(/\r?\n/)[0].slice(0,200),description:note,category:'personal',repeat:'none',time:''};}
function holidayTopicURL(record,topics={}){
 const title=record?.title||record?.name,target=title&&topics&&typeof topics==='object'&&Object.prototype.hasOwnProperty.call(topics,title)?topics[title]:null;
 if(!target||typeof target.url!=='string'||!/^\/svetki-un-tradicijas\/[a-z0-9-]+\/$/.test(target.url))return null;
 const dated=Array.isArray(target.dates)&&target.dates.includes(record.date)&&parse(record.date);
 return target.url+(dated?'#datums-'+record.date:'#datumi');
}
function holidayTitleMarkup(record,topics){const title=esc(record?.title||record?.name||''),url=holidayTopicURL(record,topics);return url?`<a class="holiday-story-link" href="${esc(url)}">${title}</a>`:title;}

const publicAPI={monthLabelList,publicHolidaysForDate,publicEventsForDate,publicEventMarkup,noteEventDraft,holidayTopicURL,holidayTitleMarkup,calendarRouteDate,normalizeCalendarStore,parseICS,exportICS,occurs,mergeEditedEvent,printDateFor,retireAppearancePreference,calendarDayLabel,formatDate:fmtDate,normalize,nearWord,isoWeek:week,solarTime};if(typeof module!=='undefined'&&module.exports)module.exports=publicAPI;if(typeof document==='undefined')return;
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
function uiIcon(name){return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`}
function noteIndicator(){return `<span class="day-note-indicator" aria-hidden="true">${uiIcon('note')}</span>`;}
const noteTools=globalThis.CalendarDateNoteTools;
function calendarNoteMarkup(date) {
 const text=store.notes[date]||'';
 return `<span class="calendar-day-note" data-calendar-day-note="${date}" ${noteTools.attributes(date)} ${noteTools.hasContent(date,text)?'':'hidden'}>${esc(text)}</span>`;
}
function calendarNoteTrigger(date) {
 return `data-calendar-note-edit="${date}" aria-haspopup="dialog"`;
}
function paintCalendarNote(date) {
 const text=store.notes[date]||'';
 for(const note of $$('[data-calendar-day-note="'+date+'"]')){
  note.hidden=!noteTools.hasContent(date,text);
  note.textContent=text;
  noteTools.apply(note,noteTools.read(date));
 }
}
function calendarNoteDialog(date) {
 dialog('Dienas piezīme',`<form id="calendar-note-form" class="calendar-note-form"><div class="calendar-note-meta"><p>${esc(fmtDate(date,true))}</p><button class="calendar-note-day-link" type="button" data-note-day-plan>Atvērt dienas plānu</button></div><div class="calendar-note-field"><label for="calendar-note-text">Piezīme</label><textarea id="calendar-note-text" name="note" rows="4" maxlength="20000" placeholder="Ko vēlies atzīmēt?" autofocus>${esc(store.notes[date]||'')}</textarea></div><div class="calendar-note-events" data-note-event-group hidden><p>Pievienot notikumu no kalendāra</p><div data-note-related></div></div><div class="calendar-note-actions"><button type="button" value="cancel" data-action="close-dialog">Atcelt</button><button type="submit" value="print">Saglabāt un drukāt</button><button type="submit" value="save">Saglabāt piezīmi</button></div></form>`);
 const form=$('#calendar-note-form');
 if(!form)return;
 const input=form.elements.note,related=$('[data-note-related]',form);
 const format=noteTools.toolbar(input,date);
 $('[data-note-day-plan]',form).onclick=()=>{closeDialog();selectDate(date)};
 const titles=new Set(eventsFor(date,true).map(item=>item.title));
 $('[data-note-event-group]',form).hidden=!titles.size;
 for(const title of titles){
  const button=document.createElement('button');
  button.type='button';button.textContent=title;
  button.onclick=()=>{
   const next=[input.value.trim(),title].filter(Boolean).join('\n');
   if(!input.value.split('\n').includes(title)&&next.length<=input.maxLength)input.value=next;
   input.focus();
  };
  related.append(button);
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(input.value.trim())store.notes[date]=input.value;
  else delete store.notes[date];
  noteTools.save(date,input.value,format);
  persist();updateNoteIndicator(date);paintCalendarNote(date);
  if(date===selected)renderDayPanel();
  closeDialog();
  if(event.submitter?.value==='print')requestAnimationFrame(()=>window.print());
 });
}
function updateNoteIndicator(date){for(const button of $$('.day-button[data-date]')){if(button.dataset.date!==date)continue;const has=!!store.notes[date]?.trim(),old=$('.day-note-indicator',button);if(has&&!old)button.insertAdjacentHTML('beforeend',noteIndicator());if(!has&&old)old.remove();button.setAttribute('aria-label',calendarDayLabel(date,monthHolidays(date))+(has?' Ir dienas piezīme.':''));}}
function assetURL(path){const version=$('meta[name=asset-version]')?.content;return version?path+'?v='+encodeURIComponent(version):path}
const htmlCache=new WeakMap(),holidayCache=new Map();
function writeHTML(element,html){if(element&&htmlCache.get(element)!==html){element.innerHTML=html;htmlCache.set(element,html)}}
const KEY='kalendars365.v1';let store={events:[],tasks:[],notes:{},layers:Object.keys(CATS)},data={holidays:[],names:[],moon:[],school:[]},filter='all',eventQuery='',view='month',selected=rigaNow(),shown=parse(selected),toastTimer;
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');const normalized=normalizeCalendarStore(saved);if(normalized)store={...store,...normalized};if(['month','week','day','list','year'].includes(store.preferredView))view=store.preferredView}catch(e){}
if(!store.publicEventsLayerVersion){store.layers=[...new Set([...store.layers,'event'])];store.publicEventsLayerVersion=1;}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(store));return true}catch(e){toast('Pārlūka krātuve nav pieejama vai ir pilna. Saglabā dublējumu.');return false}}
function toast(msg){const el=$('#toast');if(!el)return;el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,5000)}
function cleanupRetiredAppearance(){document.documentElement.removeAttribute('data-theme');const migration=retireAppearancePreference(store);if(migration.changed){store=migration.record;persist()}}
function dialog(title,html){const d=$('#universal-dialog');if(!d)return;$('#dialog-title').textContent=title;$('#dialog-content').innerHTML=html;if(!d.open)d.showModal();setTimeout(()=>{const content=$('#dialog-content'),f=$('[autofocus]',content)||$('input:not([type=hidden]),select,textarea,button',content);if(f)f.focus()},20)}
function closeDialog(){$('#universal-dialog')?.close()}
function download(content,filename,type){return globalThis.Calendar365Downloads.save(content,filename,type);}
function holidayList(year){if(holidayCache.has(year))return holidayCache.get(year);const own=data.holidays.filter(h=>String(h.date).startsWith(year+'-'));let list=own;try{if(!list.length)list=window.CalendarCore?.holidays(year)||[]}catch(e){}holidayCache.set(year,list);return list}
function eventsFor(date,unfiltered=false){let ev=store.events.filter(e=>occurs(e,date)).map(e=>{const continuation=!occurs(e,date,false);return {...e,instance:date,continuation,time:continuation?'':e.time,title:e.title+(continuation?' (turpinājums)':'')}});if(store.layers.includes('holiday')||unfiltered)ev.push(...holidayList(+date.slice(0,4)).filter(h=>h.date===date).map(h=>({...h,id:'holiday-'+h.date+'-'+h.title,category:'holiday',time:'',readonly:true})));if(store.layers.includes('event')||unfiltered)ev.push(...publicEventsForDate(data.publicEvents,date));return ev.filter(e=>(unfiltered||store.layers.includes(e.category))&&(unfiltered||filter==='all'||e.category===filter)&&(!eventQuery||normalize(e.title).includes(normalize(eventQuery)))).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.title.localeCompare(b.title,'lv'))}
function monthHolidays(date){return publicHolidaysForDate(holidayList(Number(date.slice(0,4))),date)}
function monthGrid(year,month){const start=new Date(Date.UTC(year,month-1,1));start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);const end=plus(start,35);let weeks=[];for(let d=start;d<=end;d=plus(d,7)){weeks.push({week:week(d).week,year:week(d).year,days:Array.from({length:7},(_,i)=>{const x=plus(d,i);return{date:iso(x),day:x.getUTCDate(),inMonth:x.getUTCMonth()===month-1,weekday:i+1}})})}return weeks}
// Riga dates only, with no information from personal appointments or notes.
// Keep this independent of the ad library, including offline and blocked visits.
function weekGlance(){
 const wrap=document.querySelector('[data-week-glance]');
 if(!wrap)return;
 const today=rigaNow();
 if(wrap.dataset.weekGlance===today)return;
 const current=parse(today),monday=plus(current,-((current.getUTCDay()+6)%7));
 const iso=week(monday);
 const caption=new Intl.DateTimeFormat('lv-LV',{timeZone:'UTC',day:'numeric',month:'short'});
 const weekdays=['P','O','T','C','Pk','S','Sv'];
 const series=weekdays.map((label,i)=>{
   const d=plus(monday,i),key=d.toISOString().slice(0,10);
   const aria=key===today?' aria-current="date"':'';
   return `<time datetime="${key}"${aria} aria-label="${esc(displayDay(key,true))}"><span>${label}</span><b>${d.getUTCDate()}</b></time>`;
 });
 wrap.innerHTML=`<div class="week-line"><div class="week-mark"><b>${iso.week}. nedēļa</b><span>${esc(caption.format(monday))} – ${esc(caption.format(plus(monday,6)))}</span></div><div class="week-days">${series.join('')}</div></div>`;
 wrap.dataset.weekGlance=today;
}
function refreshClock(){weekGlance();if(!$('#today-date,#riga-time,#today-names,#upcoming-holidays,#header-holiday')){return}const today=rigaNow(),date=parse(today);refreshNextHoliday(today);!$('#city-select')&&$('#today-date')&&($('#today-date').textContent=displayDay(date,true));!$('#city-select')&&$('#riga-time')&&($('#riga-time').textContent=(rigaTimeFormatter||(rigaTimeFormatter=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',hour:'2-digit',minute:'2-digit'}))).format(new Date()));const names=data.names.filter(n=>Number(n.month)===date.getUTCMonth()+1&&Number(n.day)===date.getUTCDate()&&(!n.kind||n.kind==='traditional'||n.kind==='tradicionalais'));$('#today-names')&&($('#today-names').textContent=names.length?[...new Set(names.map(n=>n.name))].join(', ')+(data.assumptions?.namesEdition?' · VVC':''):'Vārda dienu saraksts: skatīt kalendāru.');const upcoming=[...holidayList(date.getUTCFullYear()),...holidayList(date.getUTCFullYear()+1)].filter(h=>h.date>=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);if($('#upcoming-holidays'))writeHTML($('#upcoming-holidays'),upcoming.length?upcoming.map(h=>`<div class="holiday-row"><time datetime="${h.date}">${h.date.slice(8)}.${h.date.slice(5,7)}.</time><strong>${holidayTitleMarkup(h,data.holidayTopics)}</strong><span class="badge ${h.dayOff===false?'neutral':''}">${h.dayOff===false?(h.type==='commemoration'?'Atceres diena':'Atzīmējamā diena'):'Svētku diena'}</span></div>`).join(''):'<p class="empty-state">Svētku saraksts šim gadam vēl nav pieejams. <a href="/svetku-dienas/">Skatīt svētku dienas</a></p>')}
function refreshNextHoliday(today){const year=Number(today.slice(0,4)),next=[...holidayList(year),...holidayList(year+1)].filter(h=>h.dayOff!==false&&h.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];if(!next)return;const days=Math.round((parse(next.date)-parse(today))/DAY),short=next.date.slice(8)+'.'+next.date.slice(5,7)+'.',label=window.CalendarCore.relativeDayLabel(days);for(const [id,text] of Object.entries({'header-holiday':short+' · '+next.title,'header-countdown':label,'next-off-date':short,'next-off-name':next.title,'next-off-days':label})){const el=document.getElementById(id);if(el)el.textContent=text}}
function renderLayers(){const icons={all:'grid',event:'calendar',holiday:'gift',personal:'person',work:'briefcase',family:'family',school:'school',birthday:'birthday'};const el=$('#calendar-layers');if(el)writeHTML(el,Object.entries(CATS).map(([key,c])=>`<label><input type="checkbox" data-layer="${key}" ${store.layers.includes(key)?'checked':''} style="accent-color:${c.color}">${uiIcon(icons[key])}${c.long}</label>`).join(''));const cats=$('#category-filters');if(cats)writeHTML(cats,[['all',{label:'Visi'}],...Object.entries(CATS).filter(([k])=>k!=='birthday')].map(([key,c])=>`<button data-category="${key}" aria-pressed="${filter===key}">${uiIcon(icons[key])}${c.label}</button>`).join(''))}
function renderMonth(forPrint=false){const y=shown.getUTCFullYear(),m=shown.getUTCMonth()+1,today=rigaNow(),weeks=monthGrid(y,m);return `<table class="calendar-table" aria-label="${MONTHS[m-1]} ${y}"><thead><tr><th scope="col">Ned.</th>${SHORT.map((d,i)=>`<th scope="col" class="${i>4?'weekend':''}"><abbr title="${DAYS[i]}">${d}</abbr></th>`).join('')}</tr></thead><tbody>${weeks.map(w=>`<tr><td class="week-number"><a href="${w.year>=2027&&w.year<=2030?`/nedelas-kalendars/${w.year}/${pad(w.week)}/`:`/?date=${w.days[0].date}&amp;view=week`}" data-week-link="${w.year}-${w.week}" aria-label="${w.year<2027&&y===2027?'Iepriekšējā gada':w.year+'. gada'} ${w.week}. nedēļa">${w.week}</a></td>${w.days.map(d=>{const holidays=monthHolidays(d.date);
 const events=forPrint?[...holidays,...eventsFor(d.date).filter(event=>!event.readonly)]:holidays;
 return `<td class="${d.inMonth?'':'other-month'} ${d.weekday>5?'weekend':''} ${d.date===today?'is-today':''} ${d.date===selected?'selected-day':''} ${holidays.length?'holiday':''}" ${!forPrint&&d.inMonth?`data-note-day="${d.date}"`:''}><button class="day-button" data-date="${d.date}" ${!forPrint&&d.inMonth?calendarNoteTrigger(d.date):''} aria-label="${esc(calendarDayLabel(d.date,events)+(store.notes[d.date]?.trim()?' Ir dienas piezīme.':''))}" ${d.date===today?'aria-current="date"':''}><span class="date-number">${d.day}</span> ${store.notes[d.date]?.trim()?noteIndicator():''}${events.slice(0,forPrint?events.length:2).map(e=>`<span class="day-event"><i class="dot" style="background:${e.dayOff?CATS.holiday.color:(CATS[e.category]?.color||CATS.personal.color)}"></i><span class="event-label">${esc((e.time?e.time+' ':'')+e.title)}</span></span>`).join(' ')}${!forPrint&&events.length>2?`<span class="more-events">+${events.length-2}</span>`:''}${d.inMonth?calendarNoteMarkup(d.date):''}</button></td>`}).join('')}</tr>`).join('')}</tbody></table>${forPrint?'':monthLabelList(weeks.flatMap(w=>w.days.map(d=>d.date)),monthHolidays)}`}
function eventRow(e){if(e.publicEvent)return publicEventMarkup(e);return `<div class="plan-event"><time>${esc(e.time||'Visu dienu')}</time><i class="dot" style="background:${CATS[e.category]?.color||CATS.personal.color}"></i>${e.readonly?`<div><strong>${holidayTitleMarkup(e,data.holidayTopics)}</strong><small>${e.dayOff===false?'Atceres vai atzīmējamā diena':'Svētku diena'}</small></div>`:`<button class="event-edit" data-edit-event="${esc(e.id)}"><strong>${esc(e.title)}</strong><small>${CATS[e.category]?.label||'Personīgais'}${e.repeat&&e.repeat!=='none'?' · atkārtojas':''}</small></button>`}</div>`}
function renderWeek(){const start=plus(shown,-((shown.getUTCDay()+6)%7)),today=rigaNow();return `<div class="week-view">${Array.from({length:7},(_,i)=>{const d=plus(start,i),key=iso(d),events=eventsFor(key);return `<section class="week-day ${key===today?'is-today':''}" data-note-day="${key}"><button data-date="${key}" ${calendarNoteTrigger(key)}><span>${DAYS[i]}</span><strong>${d.getUTCDate()}</strong></button><div>${events.length?events.map(eventRow).join(''):'<p class="empty-state">Brīva diena plāniem</p>'}${calendarNoteMarkup(key)}<button class="text-button" data-add-date="${key}">Pievienot notikumu</button></div></section>`}).join('')}</div>`}
function renderDay(){const key=iso(shown),events=eventsFor(key);return `<div class="day-timeline" data-note-day="${key}"><button class="text-button" ${calendarNoteTrigger(key)}>${esc(displayDay(key,true))}</button>${calendarNoteMarkup(key)}${events.filter(e=>!e.time).map(eventRow).join('')}${Array.from({length:24},(_,i)=>{const hour=pad(i)+':00',items=events.filter(e=>!e.publicEvent&&e.time&&e.time.slice(0,2)===hour.slice(0,2));return `<div class="timeline-hour"><span>${hour}</span><div>${items.length?items.map(e=>`<button data-edit-event="${esc(e.id)}">${esc(e.time)} · ${esc(e.title)}</button>`).join(''):`<button class="text-button" data-add-date="${key}" data-time="${hour}" aria-label="Pievienot notikumu ${hour}">Jauns notikums</button>`}</div></div>`}).join('')}</div>`}
function renderList(){const y=shown.getUTCFullYear(),m=shown.getUTCMonth(),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();const rows=[];for(let day=1;day<=last;day++){const key=iso(new Date(Date.UTC(y,m,day))),ev=eventsFor(key);if(ev.length||noteTools.hasContent(key,store.notes[key]))rows.push(`<section data-note-day="${key}"><h3 class="list-date"><button ${calendarNoteTrigger(key)}>${esc(displayDay(key,true))}</button></h3>${ev.map(eventRow).join('')}${calendarNoteMarkup(key)}</section>`)}return `<div class="list-view">${rows.length?rows.join(''):'<p class="empty-state">Šajā mēnesī nav notikumu, kas atbilst izvēlētajiem filtriem. Pievieno savu pirmo notikumu vai ieslēdz citas kategorijas.</p>'}</div>`}
function renderYear(){const year=shown.getUTCFullYear(),today=rigaNow();return `<div class="year-grid">${MONTHS.map((name,mi)=>`<section class="mini-month"><button data-month="${mi+1}"><h3>${name}</h3></button><div class="mini-grid">${SHORT.map(d=>`<span class="mini-label">${d}</span>`).join('')}${monthGrid(year,mi+1).flatMap(w=>w.days).map(d=>`<button class="${d.inMonth?'':'other-month'} ${d.weekday>5?'weekend':''} ${d.date===today?'is-today':''}" data-date="${d.date}" ${d.inMonth?calendarNoteTrigger(d.date):''} aria-label="${esc(d.date<'2027-01-01'&&year===2027?displayDay(d.date,true):fmtDate(d.date))}">${d.day}${d.inMonth?calendarNoteMarkup(d.date):''}</button>`).join('')}</div></section>`).join('')}</div>`}
function prepareCalendarPrint(){
 if(!$('#calendar-app'))return;
 $('#calendar-print-sheet')?.remove();
 const sheet=document.createElement('section');sheet.id='calendar-print-sheet';sheet.dataset.view=view;
 const content=view==='month'?renderMonth(true):$('#calendar-view').innerHTML;
 const year=String(shown.getUTCFullYear());
 const notes=view==='year'?[...new Set([...Object.keys(store.notes),...noteTools.markedDates()])].filter(date=>date.startsWith(year)&&noteTools.hasContent(date,store.notes[date])).sort():[];
 const yearNotes=notes.length?`<section class="calendar-year-notes"><h2>Gada piezīmes</h2><ul>${notes.map(date=>`<li><strong>${esc(fmtDate(date))}</strong>${calendarNoteMarkup(date)}</li>`).join('')}</ul></section>`:'';
 sheet.innerHTML='<h1>'+esc($('#calendar-title').textContent)+'</h1>'+content+yearNotes;
 document.body.append(sheet);document.body.classList.add('calendar-printing');
 const rows=sheet.querySelectorAll('.calendar-table tbody tr').length;
 sheet.style.setProperty('--print-week-height',(220/Math.max(1,rows))+'mm');
}
function cleanupCalendarPrint(){document.body.classList.remove('calendar-printing');$('#calendar-print-sheet')?.remove();}
function renderSelectedView(){
  switch(view){
    case 'week': return renderWeek();
    case 'day': return renderDay();
    case 'list': return renderList();
    case 'year': return renderYear();
    default: return renderMonth();
  }
}
function renderCalendar(){if(!$('#calendar-app'))return;const y=shown.getUTCFullYear(),m=shown.getUTCMonth();let title=MONTHS[m]+' '+y;if(view==='year')title=y+'. gads';if(view==='week')title=week(shown).week+'. nedēļa · '+week(shown).year;if(view==='day')title=displayDay(iso(shown));$('#calendar-title').textContent=title;writeHTML($('#calendar-view'),renderSelectedView());$$('button[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));const years=$('.category-calendar-workbench')?[2027,2028,2029,2030]:[...new Set([2027,2028,2029,2030,y])].sort();writeHTML($('#calendar-year'),years.map(n=>`<option value="${n}" ${n===y?'selected':''}>${n<2027&&String(n)===rigaNow().slice(0,4)?'Šis gads':n}</option>`).join(''));if($('#calendar-month'))writeHTML($('#calendar-month'),MONTHS.map((name,i)=>`<option value="${i+1}" ${i===m?'selected':''}>${name}</option>`).join(''));$('#metric-week').textContent=week(parse(selected)).week;$('#metric-day').textContent=Math.round((parse(selected)-new Date(Date.UTC(+selected.slice(0,4),0,1)))/DAY)+1;$('#metric-month').textContent=new Date(Date.UTC(y,m+1,0)).getUTCDate();renderDayPanel();renderLayers();const publicCalendar=document.getElementById('calendar-app');if(publicCalendar){publicCalendar.dataset.shareDate=selected;publicCalendar.dataset.shareView=view;}}
function renderDayPanel(){if(!$('#day-events'))return;$('#selected-day-label').textContent=displayDay(selected,true);const ev=eventsFor(selected,true);writeHTML($('#day-events'),ev.length?ev.map(eventRow).join(''):'<p class="empty-state">Šī diena vēl ir brīva. Pievieno notikumu un atvēli laiku svarīgākajam.</p>');const note=store.notes[selected]||'';if($('#notes').value!==note)$('#notes').value=note;const convert=$('[data-action=note-to-event]');if(convert)convert.disabled=!note.trim();renderTasks()}
function renderTasks(){const el=$('#task-list');if(!el)return;writeHTML(el,store.tasks.map(t=>`<div class="task-row ${t.done?'done':''}"><label><input type="checkbox" data-task-id="${esc(t.id)}" ${t.done?'checked':''}><span>${esc(t.title)}</span></label><button class="icon-button" data-delete-task="${esc(t.id)}" aria-label="Dzēst uzdevumu ${esc(t.title)}">×</button></div>`).join(''))}
function selectDate(key){if(!calendarRouteDate(key))return;selected=key;shown=parse(key);if(view==='year')view='month';renderCalendar();if(innerWidth<=680)$('#day-events')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'})}
function eventDialog(id,date,time,draft={}){const event=store.events.find(e=>e.id===id)||{date:date||selected,time:time||'',title:'',category:'personal',repeat:'none',description:'',...draft};dialog(id?'Rediģēt notikumu':'Jauns notikums',`<form id="event-form"><input type="hidden" name="eventId" value="${esc(id||'')}"><label>Notikuma nosaukums<input name="title" value="${esc(event.title)}" maxlength="200" required autocomplete="off"></label><div class="field-grid"><label>Datums<input type="date" name="date" value="${esc(event.date)}" required min="1900-01-01" max="2100-12-31"></label><label>Laiks (tukšs visa diena)<input type="time" name="time" step="1" value="${esc(event.time||'')}"></label><label>Kategorija<select name="category">${Object.entries(CATS).filter(([k])=>!['holiday','event'].includes(k)).map(([k,c])=>`<option value="${k}" ${event.category===k?'selected':''}>${c.label}</option>`).join('')}</select></label><label>Atkārtošanās<select name="repeat">${[['none','Neatkārtojas'],['daily','Katru dienu'],['weekly','Katru nedēļu'],['monthly','Katru mēnesi'],['yearly','Katru gadu']].map(([k,t])=>`<option value="${k}" ${event.repeat===k?'selected':''}>${t}</option>`).join('')}</select></label><label>Atkārtojuma beigas (neobligāti)<input type="date" name="until" value="${esc(event.until||'')}"></label><label>Intervāls<input type="number" name="interval" min="1" max="100000" value="${recurrenceNumber(event.interval,1)}"></label></div><label>Piezīme<textarea name="description" maxlength="20000">${esc(event.description||'')}</textarea></label><p class="muted">Laika josla: Europe/Riga. Notikums tiek saglabāts tikai šajā pārlūkā. Atkārtota notikuma izmaiņas attiecas uz visu sēriju.</p><div class="actions">${id?`<button type="button" class="danger" data-delete-event="${esc(id)}">Dzēst notikumu</button>`:''}<button type="button" data-action="close-dialog">Atcelt</button><button class="primary">Saglabāt</button></div></form>`)}
function settingsDialog(){dialog('Kalendāra iestatījumi',`<form id="settings-form"><label>Kalendāra skats<select name="view">${[['month','Mēnesis'],['week','Nedēļa'],['day','Diena'],['list','Saraksts'],['year','Gads']].map(([v,t])=>`<option value="${v}" ${view===v?'selected':''}>${t}</option>`).join('')}</select></label><div class="notice"><strong>Privātums pēc noklusējuma.</strong><p>Notikumi, uzdevumi un piezīmes netiek nosūtīti uz serveri. Izveido dublējumu pirms pārlūka datu dzēšanas.</p></div><div class="actions"><button type="button" data-action="backup">Dublēt datus</button><button type="button" data-action="clear-data" class="danger">Dzēst manus datus</button><button class="primary">Saglabāt</button></div></form>`)}
function backupDialog(){dialog('Kalendāra dublējums',`<p>Saglabā savus notikumus, uzdevumus un piezīmes JSON failā. Failu varēsi atjaunot citā ierīcē. Glabā to drošā vietā tas satur tavus personiskos plānus.</p><div class="actions"><button class="primary" data-action="download-backup">Lejupielādēt dublējumu</button><button data-action="restore-backup">Atjaunot no faila</button></div><p class="muted">Atjaunošana aizstās pašreizējos notikumus, uzdevumus un piezīmes. Pirms tam lejupielādē pašreizējo dublējumu.</p>`)}
let searchRequest;
function fallbackSearch(){
 if(!searchRequest)searchRequest=import(assetURL('/assets/search-catalog.js'))
  .then(()=>window.K365Catalog.client(window.K365Search,assetURL))
  .catch(error=>{searchRequest=null;throw error});
 return searchRequest;
}
let siteSearchWorker,siteSearchWorkerFailed=false,siteSearchJob=0;
const siteSearchPending=new Map();
function searchWorker(){
 if(siteSearchWorkerFailed||typeof Worker==='undefined')return null;
 if(!siteSearchWorker){try{
  siteSearchWorker=new Worker(assetURL('/assets/search-worker.js'));
  siteSearchWorker.onmessage=({data})=>{const pending=siteSearchPending.get(data.id);if(!pending)return;clearTimeout(pending.timer);siteSearchPending.delete(data.id);if(data.error)pending.reject(Error(data.error));else pending.resolve(data.result);};
  siteSearchWorker.onerror=()=>{siteSearchWorkerFailed=true;siteSearchWorker.terminate();siteSearchWorker=null;for(const pending of siteSearchPending.values()){clearTimeout(pending.timer);pending.reject(Error('Meklēšanas datus nevarēja ielādēt.'));}siteSearchPending.clear();};
 }catch{siteSearchWorkerFailed=true;return null;}}
 return siteSearchWorker;
}
function warmSearch(){const worker=searchWorker();if(worker)worker.postMessage({type:'warm'});else fallbackSearch().then(index=>index.warm()).catch(()=>{});}
function runSiteSearch(query,options){
 const worker=searchWorker();if(!worker)return fallbackSearch().then(index=>index.search(query,options));
 return new Promise((resolve,reject)=>{const id=++siteSearchJob,timer=setTimeout(()=>{siteSearchPending.delete(id);reject(Error('Meklēšana aizņem pārāk ilgu laiku. Mēģini vēlreiz.'));},15000);siteSearchPending.set(id,{resolve,reject,timer});worker.postMessage({type:'search',id,query,options});}).catch(()=>fallbackSearch().then(index=>index.search(query,options)));
}
const searchRuns=new WeakMap();
const SEARCH_EXAMPLES=['Laiks Rīgā','Jaunākās ziņas','Jānis','PDF 2027','saullēkts Rīga','18.11.2027','skolas brīvlaiki'];
function searchExamples(){return '<div class="search-examples"><span>Izmēģini</span>'+SEARCH_EXAMPLES.map(q=>`<button type="button" data-search-query="${esc(q)}">${esc(q)}</button>`).join('')+'</div>'}
async function doSearch(query,target,limit=20){if(!target)return;const run={};searchRuns.set(target,run);target.setAttribute('aria-busy','true');const q=String(query||'').trim().slice(0,500);if(!q){target.innerHTML=searchExamples();target.setAttribute('aria-busy','false');return}target.innerHTML='<p class="search-status" role="status">Meklē…</p>';try{const found=await runSiteSearch(q,{year:Number(planningDay().slice(0,4)),limit});if(searchRuns.get(target)!==run||!target.isConnected)return;const kind=r=>r.kind||({year:'Gada kalendārs',lunar_month:'Mēness kalendārs',lunar_year:'Mēness kalendārs',sun_city:'Saules laiks',name_calendar:'Vārda dienas',print_index:'Kalendāri drukai',calendar_month:'Mēneša kalendārs',occasion:'Svētki'}[r.family]||'Kalendārs365');target.innerHTML=found.total?`<p class="search-status" role="status">${found.related?'Saistīto rezultātu skaits':'Atrasto rezultātu skaits'}: <strong>${found.total}</strong>${found.total>found.results.length?' · parādīti '+found.results.length:''}</p>`+found.results.map(r=>`<a class="search-result" href="${esc(r.url)}"><span class="search-result-kind">${esc(kind(r))}</span><strong>${esc(r.title)}</strong><small>${esc(r.description||'Atvērt lapu')}</small><span class="search-result-arrow" aria-hidden="true">↗</span></a>`).join('')+(found.total>found.results.length?(target.dataset.preview?`<button type="button" class="recovery-all-results" data-search-more="${limit+15}" data-search-value="${esc(q)}">Vairāk rezultātu <span aria-hidden="true">↓</span></button>`:`<button class="search-more" type="button" data-search-more="${limit+30}" data-search-value="${esc(q)}">Rādīt vēl rezultātus ↓</button>`):''):`<div class="search-empty"><strong>Šai frāzei rezultātu nav.</strong><p>Pārbaudi rakstību vai ieraksti vietu, pagastu, ziņu tēmu, datumu vai vārdu. Var rakstīt arī bez garumzīmēm.</p>${searchExamples()}</div>`;target.dataset.query=q;}catch(e){if(searchRuns.get(target)===run)target.innerHTML='<p class="search-status" role="status">Neizdevās ielādēt rezultātus. Mēģini vēlreiz.</p><button type="button" class="search-more" data-search-query="'+esc(q)+'">Mēģināt vēlreiz</button>'}finally{if(searchRuns.get(target)===run)target.setAttribute('aria-busy','false')}}
function searchDialog(){const input=document.querySelector('#header-search-query');if(input){input.focus();input.scrollIntoView?.({block:'nearest',behavior:'smooth'})}}


let printPromise;function loadPrint(){if(window.K365Print)return Promise.resolve(window.K365Print);if(!printPromise)printPromise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=assetURL('/assets/print.js');s.onload=()=>resolve(window.K365Print);s.onerror=()=>{printPromise=null;reject(Error('Neizdevās ielādēt drukas rīku. Lūdzu, mēģini vēlreiz.'))};document.head.append(s)});return printPromise}
const DESIGN_NAMES=['Karmīna klasika','Rīgas panorāma','Melnbalts arhīvs','Latvju rakstu josla','Mājīgs ģimenes plāns','Minimāls melnbalts','Dabas gadalaiki','Stingrais birojs','Mēness grafika','Ģeometriskais bordo','Skolas nedēļa','Smalkas līnijas','Maiņu ritms','Redaktora izkārtojums','Svētku ornaments'];
function currentPrintType(){const p=location.pathname,f=document.body.dataset.family||'';if(p.includes('meness')||p.includes('pilnmeness')||p.includes('jaunmeness'))return Number(document.body.dataset.month)?'lunar':'lunar-year';if(p.includes('mainu'))return'shift';if(p.includes('stundu')||p.includes('skolas'))return'school';if(p.includes('gimenes'))return'family';if(p.includes('tukss'))return'blank';if(p.includes('darba'))return Number(document.body.dataset.month)?'work':'work-year';if(p.includes('ar-vardu'))return'named';if(f==='iso_week'||p.includes('nedelas'))return'weekly';if(p.includes('dienas-planotajs')||p.includes('dienas-kalendars'))return'daily';return view==='year'||f==='year'?'yearly':'monthly'}
function customizeDialog(design=1){const year=Math.max(2027,Math.min(2030,shown.getUTCFullYear())),type=currentPrintType();dialog('Izveido savu kalendāru',`<form id="print-form"><div class="field-grid"><label>Kalendāra veids<select name="type">${[['yearly','Gada kalendārs'],['monthly','Mēneša kalendārs'],['weekly','Nedēļas plānotājs'],['daily','Dienas plānotājs'],['lunar','Mēness mēneša kalendārs'],['lunar-year','Mēness gada kalendārs'],['blank','Tukšs kalendārs'],['work','Darba dienu mēneša kalendārs'],['work-year','Darba dienu gada kalendārs'],['family','Ģimenes plāns'],['shift','Maiņu grafiks'],['school','Stundu saraksts'],['named','Kalendārs ar vārdu']].map(([k,t])=>`<option value="${k}" ${type===k?'selected':''}>${t}</option>`).join('')}</select></label><label>Dizains<select name="design">${DESIGN_NAMES.map((n,i)=>`<option value="${i+1}" ${i+1===Number(design)?'selected':''}>${pad(i+1)} · ${n}</option>`).join('')}</select></label><label>Gads<select name="year">${[...new Set([year,2027,2028,2029,2030])].sort().map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select></label><label>Mēnesis<select name="month">${MONTHS.map((m,i)=>`<option value="${i+1}" ${shown.getUTCMonth()===i?'selected':''}>${m}</option>`).join('')}</select></label><label>Datums (dienas vai nedēļas plānam)<input name="date" type="date" value="${year}-${pad(shown.getUTCMonth()+1)}-${pad(Math.min(shown.getUTCDate(),new Date(Date.UTC(year,shown.getUTCMonth()+1,0)).getUTCDate()))}" min="2027-01-01" max="2030-12-31"></label><label>Izvietojums<select name="orientation"><option value="portrait">A4 vertikāli</option><option value="landscape">A4 horizontāli</option></select></label></div><label>Vārds vai virsraksts (neobligāti)<input name="name" maxlength="80" value="${esc(document.body.dataset.name||'')}" placeholder="Piemēram, Emīlija"></label><label>Tavs fotoattēls (neobligāti, līdz 10 MB)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="photo-controls" hidden><div class="photo-preview-frame"><img id="photo-preview" class="preview-photo" alt="Tava izvēlētā fotoattēla kadrējuma priekšskatījums"></div><div class="field-grid photo-adjustments"><label>Horizontālais novietojums<input type="range" name="photoX" min="0" max="1" step="0.01" value="0.5"></label><label>Vertikālais novietojums<input type="range" name="photoY" min="0" max="1" step="0.01" value="0.5"></label><label>Tuvinājums<input type="range" name="photoZoom" min="1" max="3" step="0.05" value="1"></label></div><p class="print-hint">Priekšskatījums palīdz izvēlēties kadrējumu; attēla laukums mainās atbilstoši kalendāra dizainam.</p></div><p class="print-hint">Fotoattēls paliek šajā ierīcē. PDF satur vektoru tekstu. Attēls: 600 ppi A4 izmērā (4961 × 7016 vai 7016 × 4961 pikseļi); sagatavošana var aizņemt brīdi un izmantot ierīces atmiņu.</p><div class="actions"><button name="format" value="pdf" class="primary"><svg class="icon" aria-hidden="true"><use href="#i-file-pdf"/></svg><span>PDF</span><svg class="download-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button name="format" value="webp"><svg class="icon" aria-hidden="true"><use href="#i-file-image"/></svg><span>Attēls</span><svg class="download-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><p id="print-status" role="status"></p></form>`)}
function printContextDate(element,options={}){const ctx=element.closest('.print-section')?.dataset||{},body=document.body.dataset;return printDateFor({type:options.type||ctx.printType||currentPrintType(),year:ctx.printYear||options.year||body.year,month:ctx.printMonth||body.month,isoWeek:body.family==='iso_week'?body.week:null,isoYear:body.family==='iso_week'?body.year:null},selected)}
function applyPrintContext(el){const ctx=el.closest('.print-section')?.dataset,form=$('#print-form');if(!ctx||!form)return;for(const [field,key] of [['type','printType'],['year','printYear'],['month','printMonth'],['name','printName']])if(ctx[key]&&form.elements[field])form.elements[field].value=ctx[key];form.elements.date.value=printContextDate(el,{type:form.elements.type.value,year:form.elements.year.value});const d=parse(form.elements.date.value);form.elements.month.value=d.getUTCMonth()+1}
async function generatePrint(options,button){const caption=button?.querySelector('span')||button,label=caption?.textContent;try{if(button){button.disabled=true;caption.textContent='Sagatavo…'}const api=await loadPrint();const result=await api.generate(options);toast(result.warning||'Fails ir sagatavots lejupielādei.');const status=$('#print-status');if(status)status.textContent=result.warning||'Fails ir sagatavots lejupielādei.'}catch(e){toast(e.message||'Failu neizdevās sagatavot. Mēģini PDF formātu.');const s=$('#print-status');if(s)s.textContent=e.message}finally{if(button){button.disabled=false;caption.textContent=label}}}
function isWork(date,weekLength=5){try{if(window.CalendarCore?.isWorkday)return window.CalendarCore.isWorkday(date,{weekLength})}catch(e){}const d=typeof date==='string'?parse(date):date;return d.getUTCDay()!==0&&(weekLength===6||d.getUTCDay()!==6)&&!holidayList(d.getUTCFullYear()).some(h=>h.date===iso(d)&&h.dayOff!==false)}
function countWork(a,b,six=false){let start=parse(a),end=parse(b),sign=1;if(start>end){[start,end]=[end,start];sign=-1}let count=0;for(let d=start;d<=end;d=plus(d,1))if(isWork(d,six?6:5))count++;return count*sign}
function calcForm(form){const fd=new FormData(form),a=parse(fd.get('from')),b=parse(fd.get('to')),out=$('output',form);if(!a||!b){out.textContent='Lūdzu, ievadi derīgus datumus.';return}if(Math.abs(b-a)>DAY*366*100){out.textContent='Izvēlies periodu līdz 100 gadiem.';return}const work=fd.get('work'),days=work?countWork(iso(a),iso(b),fd.get('six')):Math.round((b-a)/DAY);out.textContent=work?`Darba dienu skaits: ${days}. Iekļauti sākuma un beigu datumi; ${fd.get('six')?'6':'5'} dienu darba nedēļa. Pārceltās darbdienas nav piemērotas.`:`Dienu starpība: ${days}. Sākuma datums nav ieskaitīts.`;if(work&&(+iso(a).slice(0,4)<2027||+iso(b).slice(0,4)>2030))out.textContent+=' Pilnībā pārbaudītie svētku dati attiecas uz 2027.–2030. gadu.'}
function calculatorWidget(el){el.innerHTML=`<section class="tool-panel"><h2>Aprēķini laiku saviem plāniem</h2><form class="date-calculator"><div class="date-pair"><label>Sākuma datums<input type="date" name="from" required></label><label>Beigu datums<input type="date" name="to" required></label></div><div class="field-grid"><label class="check-label"><input type="checkbox" name="work" ${location.pathname.includes('darba')||location.pathname.includes('atvalinajuma')?'checked':''}>Skaitīt tikai darba dienas</label><label class="check-label"><input type="checkbox" name="six">Sešu dienu darba nedēļa</label></div><button class="primary">Aprēķināt</button><output class="tool-result" aria-live="polite"></output></form><p class="print-hint">Dienu starpība neietver sākuma datumu. Darba dienu aprēķins ietver abus datumus un izslēdz Latvijas svētku brīvdienas. Darbdienu pārcelšana un tava darba devēja īpašie noteikumi jāņem vērā atsevišķi.</p></section><section class="tool-panel"><h2>Pieskaitīt vai atņemt dienas</h2><form class="date-add-form"><div class="field-grid"><label>Datums<input type="date" name="date" value="${planningDay()}" required></label><label>Dienu skaits<input type="number" name="days" value="30" min="-36500" max="36500" required></label></div><button>Aprēķināt datumu</button><output class="tool-result" aria-live="polite"></output></form></section>`}
function workWidget(el){const y=+(document.body.dataset.year||2027),rows=MONTHS.map((m,i)=>{let count=0,off=0;const last=new Date(Date.UTC(y,i+1,0)).getUTCDate();for(let d=1;d<=last;d++){const key=iso(new Date(Date.UTC(y,i,d)));if(isWork(key))count++;if(holidayList(y).some(h=>h.date===key&&h.dayOff!==false))off++}return`<tr><th scope="row"><a href="/darba-dienu-kalendars/${y}/${SLUGS[i]}/">${m}</a></th><td>${last}</td><td>${count}</td><td>${off}</td><td>${last-count}</td></tr>`});el.innerHTML=`<section class="tool-panel"><h2>${y}. gada darba un atpūtas dienas</h2><div class="table-scroll"><table class="data-table"><thead><tr><th>Mēnesis</th><th>Dienas</th><th>Darba dienas</th><th>Svētku dienas</th><th>Brīvdienas</th></tr></thead><tbody>${rows.join('')}</tbody></table></div><p class="print-hint">Pamataprēķins: pirmdiena–piektdiena, bez oficiālajām svētku brīvdienām. Valsts noteikta darbdienu pārcelšana nav piemērota. Svētku un nedēļas atpūtas dienas var pārklāties.</p></section>`;const calc=document.createElement('div');el.append(calc);calculatorWidget(calc)}
function moonWidget(el){const year=+(document.body.dataset.year||2027),month=+document.body.dataset.month||0;el.innerHTML=`<section class="tool-panel"><h2>Mēness galvenās fāzes</h2><div class="field-grid"><label>Gads<select class="moon-year">${[2027,2028,2029,2030].map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select></label><label>Mēnesis<select class="moon-month"><option value="0">Viss gads</option>${MONTHS.map((m,i)=>`<option value="${i+1}" ${month===i+1?'selected':''}>${m}</option>`).join('')}</select></label></div><div class="moon-grid"></div><p class="print-hint">Galveno fāžu notikumi: ASV Jūras observatorija (USNO). Laiks pārrēķināts uz Europe/Riga; vietējais datums var atšķirties no UTC datuma.</p></section>`;const update=()=>{const y=$('.moon-year',el).value,m=Number($('.moon-month',el).value),list=data.moon.filter(p=>p.date?.startsWith(y)&&(!m||Number(p.date.slice(5,7))===m));$('.moon-grid',el).innerHTML=list.length?list.map(p=>{const n=normalize(p.phaseKey||p.phase),symbol=n.includes('new')||n.includes('jaun')?'●':n.includes('full')||n.includes('piln')?'○':n.includes('first')||n.includes('pirma')?'◐':'◑';return`<article class="moon-card"><span class="moon-icon" aria-hidden="true">${symbol}</span><div><strong>${esc(p.phase)}</strong><time datetime="${esc(p.date)}">${esc(fmtDate(p.date))}</time><small>${esc(p.time||p.localTime||'')} · Rīgas laiks</small></div></article>`}).join(''):'<p class="empty-state">Pārbaudītie fāžu dati šim periodam vēl nav pieejami.</p>'};$('.moon-year',el).addEventListener('change',update);$('.moon-month',el).addEventListener('change',update);update()}
// A sample from a different year or week is not a preview of this file.
function quickPrintOptions(b){
 const printDate=printContextDate(b,{type:b.dataset.printType,year:b.dataset.printYear});
 return {type:b.dataset.printType,year:Number(b.dataset.printYear),month:Number(b.dataset.printMonth),design:Number(b.dataset.designId),name:b.closest('.print-section')?.dataset.printName||document.body.dataset.name||'',format:b.dataset.quickPrint,date:printDate,week:week(parse(printDate)).week};
}
function observePrintGallery(el){
 const start=()=>paintPrintGallery(el).catch(()=>{
  if(!el.isConnected||el.querySelector('[data-preview-retry]'))return;
  const retry=document.createElement('button');
  retry.type='button';retry.dataset.previewRetry='';retry.className='secondary';
  retry.textContent='Ielādēt priekšskatījumus vēlreiz';
  retry.addEventListener('click',()=>{retry.remove();start();},{once:true});
  el.querySelector('.design-gallery').before(retry);
 });
 if(!('IntersectionObserver' in window)){start();return;}
 const observer=new IntersectionObserver(entries=>{
  if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();start();}
 },{rootMargin:'900px 0px'});
 observer.observe(el);
}
async function paintPrintGallery(el){
 // The small summary contains all dates and the names on published cards.
 // A custom name entered in the editor still uses the full print data.
 const [api,calendar]=await Promise.all([
  loadPrint().then(async api=>{await api.loadPrintFonts();return api;}),
  fetch(assetURL('/assets/calendar-summary.json')).then(response=>{
   if(!response.ok)throw Error('Kalendāra datu ielāde neizdevās');
   return response.json();
  })
 ]);
 const previews=$$('[data-preview]',el);
 for(let i=0;i<previews.length;i++){
  if(!el.isConnected)return;
  const slot=previews[i],button=slot.closest('.design-card').querySelector('[data-quick-print="pdf"]');
  const scene=api.buildScene(quickPrintOptions(button),calendar);
  const canvas=document.createElement('canvas');
  api.canvasPaint(scene,canvas,{},40);
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',scene.design.name+' · '+api.labels[scene.options.type]+' · '+(scene.options.weekYear||scene.options.year));
  canvas.style.cssText='width:100%;height:100%;object-fit:contain';
  canvas.dataset.previewFile=scene.filename;
  slot.replaceChildren(canvas);
  if(i%3===2&&i+1<previews.length)await new Promise(resolve=>requestAnimationFrame(resolve));
 }
}
function printWidget(el){const context=el.closest('.print-section')?.dataset||{};const y=+(context.printYear||document.body.dataset.year||2027),m=+(context.printMonth||document.body.dataset.month||1),type=context.printType||currentPrintType();el.innerHTML=`<section class="tool-panel print-gallery-panel"><div class="card-heading"><div><h2>15 dizaini tavam kalendāram</h2><p class="muted">A4 · vektoru PDF · 600 ppi attēls · krāsaini un melnbalti</p></div><button class="primary" data-action="customize">Pielāgot</button></div><div class="design-gallery">${DESIGN_NAMES.map((n,i)=>`<article class="design-card"><button data-design="${i+1}"><div class="design-preview" data-preview="${i+1}"><div class="design-paper"><strong>${y}</strong><i></i></div></div><h3>${pad(i+1)} · ${n}</h3><p>${[3,6,8,12,14].includes(i+1)?'Melnbalts':'Krāsains'} · A4</p></button><div class="actions"><button data-quick-print="pdf" data-design-id="${i+1}" data-print-year="${y}" data-print-month="${m}" data-print-type="${type}"><svg class="icon" aria-hidden="true"><use href="#i-file-pdf"/></svg><span>PDF</span><svg class="download-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button data-quick-print="webp" data-design-id="${i+1}" data-print-year="${y}" data-print-month="${m}" data-print-type="${type}"><svg class="icon" aria-hidden="true"><use href="#i-file-image"/></svg><span>Attēls</span><svg class="download-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></article>`).join('')}</div><p class="print-hint">Katra izvēle izveido īstu failu tavā ierīcē. PDF teksts ir atlasāms, fonti ir iegulti. Lieli attēlu faili var prasīt vairāk atmiņas; mobilajā ierīcē ieteicams sākt ar PDF.</p></section>`;observePrintGallery(el);
}
const SIGNS=[['Mežāzis','mezazis','♑',1222,119],['Ūdensvīrs','udensvirs','♒',120,218],['Zivis','zivis','♓',219,320],['Auns','auns','♈',321,419],['Vērsis','versis','♉',420,520],['Dvīņi','dvini','♊',521,620],['Vēzis','vezis','♋',621,722],['Lauva','lauva','♌',723,822],['Jaunava','jaunava','♍',823,922],['Svari','svari','♎',923,1022],['Skorpions','skorpions','♏',1023,1121],['Strēlnieks','strelnieks','♐',1122,1221]];
function zodiacWidget(el){el.innerHTML=`<section class="tool-panel"><h2>Uzzini savu zodiaka zīmi</h2><form id="zodiac-form"><div class="field-grid"><label>Dzimšanas datums<input name="birth" type="date" required></label></div><button class="primary">Aprēķināt</button><output class="tool-result" aria-live="polite"></output></form><p class="print-hint">Izmantotas populārās Rietumu tropiskā zodiaka datumu robežas. Robeždatumā zīme var atšķirties atkarībā no dzimšanas gada un precīza laika. Astroloģija ir izklaide un interpretācija, nevis zinātniska prognoze. Dzimšanas dati netiek saglabāti vai nosūtīti.</p></section>`}
function countdownWidget(el){el.innerHTML=`<section class="tool-panel"><h2>Cik laika atlicis?</h2><form id="countdown-form"><div class="field-grid"><label>Nozīmīgais datums<input type="date" name="target" value="${planningDay()}" required></label><label>Notikuma nosaukums<input name="title" placeholder="Piemēram, atvaļinājums" maxlength="100"></label></div><button class="primary">Sākt atskaiti</button><output class="tool-result" aria-live="polite"></output></form><p class="print-hint">Dienas tiek skaitītas no šodienas Rīgas laika joslā.</p></section>`}
function shiftWidget(el){el.innerHTML=`<section class="tool-panel"><h2>Izveido savu maiņu ciklu</h2><form id="shift-form"><div class="field-grid"><label>Pirmās maiņas datums<input type="date" name="start" value="${planningDay()}" required></label><label>Dienas pēc kārtas darbā<input type="number" name="on" value="2" min="1" max="30" required></label><label>Brīvās dienas pēc kārtas<input type="number" name="off" value="2" min="1" max="30" required></label><label>Plāna garums dienās<input type="number" name="length" value="30" min="1" max="366" required></label></div><button class="primary">Izveidot grafiku</button><output class="tool-result"></output></form><p class="print-hint">Šis ir tava izvēlētā cikla plāns. Tas pats par sevi nenosaka likumā atļauto darba laiku vai darba devēja maiņu grafiku.</p></section>`}
const CITY_RECORDS=Array.isArray(window.K365Cities)?window.K365Cities:[];
const CITIES=Object.fromEntries(CITY_RECORDS.map(c=>[c.id,[c.name,c.lat,c.lon]]));

function solarTime(date,lat,lon,rise){const rad=Math.PI/180,day=Math.floor((date-Date.UTC(date.getUTCFullYear(),0,0))/DAY),lng=lon/15,t=day+((rise?6:18)-lng)/24,M=.9856*t-3.289,L=(M+1.916*Math.sin(M*rad)+.020*Math.sin(2*M*rad)+282.634+360)%360;let RA=Math.atan(.91764*Math.tan(L*rad))/rad;RA=(RA+360)%360;RA+=(Math.floor(L/90)*90-Math.floor(RA/90)*90);RA/=15;const sinDec=.39782*Math.sin(L*rad),cosDec=Math.cos(Math.asin(sinDec)),cosH=(Math.cos(90.833*rad)-sinDec*Math.sin(lat*rad))/(cosDec*Math.cos(lat*rad));if(cosH>1||cosH< -1)return null;const H=(rise?360-Math.acos(cosH)/rad:Math.acos(cosH)/rad)/15,T=H+RA-.06571*t-6.622,UT=(T-lng+24)%24;return new Date(date.getTime()+UT*3600000)}
function sunWidget(el){let saved='riga';try{saved=localStorage.getItem('kalendars365.city')||'riga'}catch{}const requested=location.pathname.split('/').filter(Boolean).at(-1),query=new URLSearchParams(location.search).get('city'),chosen=CITIES[requested]?requested:CITIES[query]?query:CITIES[saved]?saved:'riga';el.innerHTML=`<section class="tool-panel"><h2>${uiIcon('sun')} Saules laiks Latvijā</h2><figure class="sun-city-figure"><img id="sun-city-photo" class="sun-photo" alt="" width="960" height="400"><figcaption><span id="sun-city-caption"></span></figcaption></figure><form id="sun-form"><div class="field-grid"><label>Pilsēta<select name="city">${Object.entries(CITIES).sort((a,b)=>a[1][0].localeCompare(b[1][0],'lv')).map(([k,c])=>`<option value="${k}" ${k===chosen?'selected':''}>${esc(c[0])}</option>`).join('')}</select></label><label>Datums<input name="date" type="date" value="${planningDay()}" required></label></div><button class="primary">Aprēķināt</button><output class="tool-result" aria-live="polite"></output></form><p class="print-hint">Aptuvens astronomisks aprēķins pilsētas centram (Saules zenīta leņķis 90,833°). Reljefs un atmosfēra var mainīt novēroto laiku par vairākām minūtēm. Parādīts Europe/Riga laiks; šie dati nav laika prognoze.</p><a href="https://gml.noaa.gov/grad/solcalc/calcdetails.html" class="muted">Aprēķinu pieņēmumi un NOAA metodikas skaidrojums</a></section>`;const form=$('#sun-form',el);form.addEventListener('change',()=>form.requestSubmit());form.requestSubmit()}

function initWidgets(){$$('[data-widget]').forEach(el=>{if(el.dataset.initialized)return;el.dataset.initialized='true';const type=el.dataset.widget;({calculator:calculatorWidget,date:calculatorWidget,moon:moonWidget,print:printWidget,zodiac:zodiacWidget,work:workWidget,countdown:countdownWidget,shift:shiftWidget,sun:sunWidget,search:e=>{e.innerHTML='<section class="tool-panel"><h2>Meklēt visā vietnē</h2><form id="page-search-form" class="search-field" action="/meklesana/" method="get"><input type="search" name="q" maxlength="500" placeholder="Datums, vārds, vieta vai ziņu tēma" aria-label="Meklēt vietnē"><button class="primary">Meklēt</button></form><div id="page-search-results" class="search-results"></div></section>';const q=new URLSearchParams(location.search).get('q')||'';$('input',e).value=q;doSearch(q,$('#page-search-results',e))}}[type]||(()=>{}))(el)});$$('.date-calculator').forEach(form=>{const from=$('[name=from]',form),to=$('[name=to]',form);if(from&&!from.value)from.value=planningDay();if(to&&!to.value)to.value=Number(planningDay().slice(0,4))+'-12-31'})}
function applyInitialRoute(){const body=document.body.dataset,parts=location.pathname.split('/').filter(Boolean),y=Number(body.year)||Number(parts.find(p=>/^202[6-9]$|^2030$/.test(p))),month=Number(body.month)||SLUGS.indexOf(parts.at(-1))+1,query=new URLSearchParams(location.search),date=query.get('date');if(calendarRouteDate(date)){shown=calendarRouteDate(date);selected=date}else if((!parts.length||['dienas-kalendars','dienas-planotajs'].includes(parts[0]))&&!query.has('view')&&rigaNow()<'2027-01-01'){selected='2027-01-01';shown=parse(selected)}else if(y>=2026&&y<=2030){shown=new Date(Date.UTC(y,Math.max(0,month-1),1));selected=iso(shown)}if(body.family==='iso_week'){const w=Number(body.week)||Number(parts.at(-1));if(w>=1&&w<=53){const jan4=new Date(Date.UTC(y,0,4));shown=plus(jan4,-((jan4.getUTCDay()+6)%7)+(w-1)*7);selected=iso(shown)}view='week'}else if(body.family==='year'||body.family==='calendar_year')view='year';else if(body.family==='calendar_month')view='month';else if(parts[0]==='dienas-kalendars'||parts[0]==='dienas-planotajs')view='day';else if(parts[0]==='nedelas-kalendars')view='week';if(body.category==='nedelas-kalendars'&&!parse(date)){shown=new Date(Date.UTC(2027,0,4));selected=iso(shown)}if(['month','week','day','list','year'].includes(body.view))view=body.view;if(['month','week','day','list','year'].includes(query.get('view')))view=query.get('view');if(body.category&&view==='year')view='month';if(query.has('date')&&!calendarRouteDate(date))toast('Saiknē norādītais datums nav derīgs vai ir ārpus 1900.–2100. gada. Parādīts lapas kalendārs.')}
function movePeriod(n){if(view==='year'){shown=new Date(Date.UTC(shown.getUTCFullYear()+n,0,1))}else if(view==='week'){shown=plus(shown,n*7)}else if(view==='day'){shown=plus(shown,n)}else{shown=new Date(Date.UTC(shown.getUTCFullYear(),shown.getUTCMonth()+n,1))}if(shown.getUTCFullYear()<1900||shown.getUTCFullYear()>2100){shown=parse(selected);return}selected=iso(shown);renderCalendar()}
document.addEventListener('click',async ev=>{
const b=ev.target.closest('button,a');
const noteDay=ev.target.closest('[data-note-day]');
const noteDate=b?.dataset.calendarNoteEdit||(!ev.target.closest('a,button,input,textarea,select')&&noteDay?.dataset.noteDay);
if(noteDate){
 if(!window.getSelection()?.toString()){
  (b||noteDay.querySelector('[data-calendar-note-edit]'))?.focus({preventScroll:true});
  calendarNoteDialog(noteDate);
 }
 return;
}
if(!b)return;
if(b.dataset.date){selectDate(b.dataset.date);return}if(b.dataset.month){shown=new Date(Date.UTC(shown.getUTCFullYear(),Number(b.dataset.month)-1,1));selected=iso(shown);view='month';renderCalendar();return}if(b.dataset.view){view=b.dataset.view;renderCalendar();return}if(b.dataset.category){filter=b.dataset.category;renderCalendar();return}if(b.dataset.editEvent){eventDialog(b.dataset.editEvent);return}if(b.dataset.addDate){eventDialog(null,b.dataset.addDate,b.dataset.time);return}if(b.dataset.deleteEvent){const id=b.dataset.deleteEvent;store.events=store.events.filter(e=>e.id!==id);const saved=persist();closeDialog();renderCalendar();toast(saved?'Notikums ir dzēsts.':'Notikums noņemts tikai šajā cilnē. Pārlūka krātuvi nevarēja mainīt.');return}if(b.dataset.deleteTask){store.tasks=store.tasks.filter(t=>t.id!==b.dataset.deleteTask);persist();renderTasks();return}if(b.dataset.design){customizeDialog(Number(b.dataset.design));applyPrintContext(b);return}if(b.dataset.namePrint){
 customizeDialog();
 const controls=$('#print-form').elements;
 controls.namedItem('name').value=b.dataset.namePrint;
 controls.namedItem('type').value='named';
 const requested=b.closest('[data-name-book]')?.querySelector('[data-book-year]')?.value;
 if(requested&&/^(?:202[6-9]|2030)$/.test(requested))controls.namedItem('year').value=requested;
 controls.namedItem('type').dispatchEvent(new Event('change',{bubbles:true}));
 return
}if(b.dataset.quickPrint){await generatePrint(quickPrintOptions(b),b);return}
const action=b.dataset.action;if(!action)return;ev.preventDefault();if(action==='menu'){const h=$('.site-header');h.classList.toggle('menu-open');b.setAttribute('aria-expanded',h.classList.contains('menu-open'))}if(action==='search')searchDialog();if(action==='close-dialog')closeDialog();if(action==='settings')settingsDialog();if(action==='prev')movePeriod(-1);if(action==='next')movePeriod(1);if(action==='today'){selected=rigaNow();shown=parse(selected);renderCalendar()}if(action==='add-event')eventDialog();if(action==='note-to-event'){const draft=noteEventDraft(selected,store.notes[selected]);if(draft){const existing=store.events.find(e=>e.date===draft.date&&e.title===draft.title&&e.description===draft.description&&e.repeat==='none');eventDialog(existing?.id||null,selected,'',draft);}}if(action==='print'){prepareCalendarPrint();window.print();}if(action==='customize'){customizeDialog();applyPrintContext(b)}if(action==='export-ics'){if(!store.events.length){toast('Nav eksportējamu personīgo notikumu. Vispirms pievieno notikumu.');return;}download(exportICS(store.events),'kalendars365-notikumi.ics','text/calendar;charset=utf-8');toast('Kalendārs ir eksportēts.')}if(action==='import-ics')$('#ics-file').click();if(action==='backup')backupDialog();if(action==='download-backup'){download(JSON.stringify({schema:'kalendars365.v1',exportedAt:new Date().toISOString(),events:store.events,tasks:store.tasks,notes:store.notes},null,2),'kalendars365-dublejums.json','application/json');toast('Dublējums ir sagatavots.')}if(action==='restore-backup')$('#backup-file').click();if(action==='clear-data'){dialog('Dzēst manus kalendāra datus',`<p>Tiks dzēsti visi šajā pārlūkā saglabātie notikumi, uzdevumi un piezīmes. Šo darbību nevar atsaukt. Vispirms vari izveidot dublējumu.</p><div class="actions"><button data-action="download-backup">Lejupielādēt dublējumu</button><button data-action="close-dialog">Atcelt</button><button class="primary" data-action="confirm-clear">Dzēst datus</button></div>`)}if(action==='confirm-clear'){store.events=[];store.tasks=[];store.notes={};const saved=persist();closeDialog();renderCalendar();toast(saved?'Notikumi, uzdevumi un piezīmes ir dzēsti.':'Dati iztīrīti tikai šajā cilnē. Pārlūka krātuvi nevarēja mainīt.')}});
document.addEventListener('change',async ev=>{const el=ev.target;if(el.closest('#print-form')&&['year','month'].includes(el.name)){const f=el.form,year=Number(f.elements.year.value),month=Number(f.elements.month.value),old=parse(f.elements.date.value),day=Math.min(old?.getUTCDate()||1,new Date(Date.UTC(year,month,0)).getUTCDate());f.elements.date.value=iso(new Date(Date.UTC(year,month-1,day)))}if(el.closest('#print-form')&&el.name==='date'){const d=parse(el.value);if(d){el.form.elements.year.value=d.getUTCFullYear();el.form.elements.month.value=d.getUTCMonth()+1}}if(el.dataset.layer){const key=el.dataset.layer;store.layers=el.checked?[...new Set([...store.layers,key])]:store.layers.filter(k=>k!==key);persist();renderCalendar()}if(el.dataset.taskId){const t=store.tasks.find(t=>t.id===el.dataset.taskId);if(t)t.done=el.checked;persist();renderTasks()}if(el.id==='calendar-month'){const month=Number(el.value)-1,day=Math.min(shown.getUTCDate(),new Date(Date.UTC(shown.getUTCFullYear(),month+1,0)).getUTCDate());shown=new Date(Date.UTC(shown.getUTCFullYear(),month,day));selected=iso(shown);renderCalendar()}if(el.id==='calendar-year'){const day=Math.min(shown.getUTCDate(),new Date(Date.UTC(Number(el.value),shown.getUTCMonth()+1,0)).getUTCDate());shown=new Date(Date.UTC(Number(el.value),shown.getUTCMonth(),day));selected=iso(shown);renderCalendar()}if(el.id==='ics-file'){try{const file=el.files[0];if(!file)return;const incoming=parseICS(await file.text()),ids=new Set(store.events.map(e=>e.id));let n=0;for(const e of incoming){if(!ids.has(e.id)){store.events.push(e);ids.add(e.id);n++}}const saved=persist();renderCalendar();toast(saved?`Importēti notikumi: ${n}. Dublikāti izlaisti.`:`Importēti notikumi: ${n}, tikai šajā cilnē. Krātuve nav pieejama; lejupielādē dublējumu.`)}catch(e){dialog('Importēšana nav pabeigta',`<p class="dialog-message">${esc(e.message)}</p><p>Tavi esošie notikumi nav mainīti.</p>`)}finally{el.value=''}}if(el.id==='backup-file'){try{const file=el.files[0];if(!file)return;if(file.size>10000000)throw Error('Dublējuma fails ir pārāk liels (maksimums 10 MB).');const raw=JSON.parse(await file.text());if(raw.schema!=='kalendars365.v1'||!Array.isArray(raw.events)||!Array.isArray(raw.tasks)||!raw.notes||Array.isArray(raw.notes)||typeof raw.notes!=='object')throw Error('Fails nav derīgs Kalendārs365 dublējums.');if(raw.events.length>10000||raw.tasks.length>10000)throw Error('Dublējumā ir pārāk daudz ierakstu.');for(const e of raw.events){if(typeof e.title!=='string'||!parse(e.date)||!CATS[e.category]||!['none','daily','weekly','monthly','yearly'].includes(e.repeat||'none')||(e.time!==undefined&&e.time!==''&&!compactICSTime(e.time)))throw Error('Dublējumā ir nederīgs notikums.')}for(const t of raw.tasks){if(typeof t.title!=='string'||typeof t.id!=='string')throw Error('Dublējumā ir nederīgs uzdevums.')}for(const [k,v] of Object.entries(raw.notes)){if(!parse(k)||typeof v!=='string')throw Error('Dublējumā ir nederīga piezīme.')}dialog('Apstiprināt atjaunošanu',`<p>Fails satur ${raw.events.length} notikumus, ${raw.tasks.length} uzdevumus un ${Object.keys(raw.notes).length} dienu piezīmes. Atjaunošana aizstās pašreizējos kalendāra datus.</p><div class="actions"><button data-action="close-dialog">Atcelt</button><button id="confirm-restore" class="primary">Atjaunot datus</button></div>`);$('#confirm-restore').onclick=()=>{const restored=normalizeCalendarStore(raw);store.events=restored.events;store.tasks=restored.tasks;store.notes=restored.notes;const saved=persist();closeDialog();renderCalendar();toast(saved?'Dublējums ir atjaunots.':'Dublējuma dati ielādēti tikai šajā cilnē. Pārlūka krātuvē tos nevarēja saglabāt.')}}catch(e){toast(e.message)}finally{el.value=''}}if(el.name==='photo'&&el.closest('#print-form')){const file=el.files[0],img=$('#photo-preview');if(!file){$('#photo-controls').hidden=true;return}if(file.size>10*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){el.value='';toast('Izvēlies JPEG, PNG vai attēlu līdz 10 MB.');return}const reader=new FileReader();reader.onload=()=>{img.src=reader.result;$('#photo-controls').hidden=false;updatePhotoPreview(el.form)};reader.readAsDataURL(file)}});
function updatePhotoPreview(form){const img=$('#photo-preview');if(!img)return;img.style.objectPosition=`${Number(form.elements.photoX.value)*100}% ${Number(form.elements.photoY.value)*100}%`;img.style.transform=`scale(${Number(form.elements.photoZoom.value)})`;img.style.transformOrigin=img.style.objectPosition}
document.addEventListener('click',event=>{const b=event.target.closest('[data-search-query],[data-search-more]');if(!b)return;const container=b.closest('dialog,[data-widget="search"],[data-search-scope]'),form=container?.querySelector('.search-field'),target=container?.querySelector('.search-results');if(!form||!target)return;const q=b.dataset.searchQuery??b.dataset.searchValue;form.elements.q.value=q;if(!b.dataset.searchMore){form.elements.q.focus();target.hidden=false;}doSearch(q,target,Number(b.dataset.searchMore)||(target.dataset.preview?5:20))});
document.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&event.target.matches('.search-field input')){const result=event.target.closest('dialog,[data-widget="search"],[data-search-scope]')?.querySelector('.search-result');if(result){event.preventDefault();result.focus()}}});
document.querySelectorAll('#header-search-form,#recovery-search-form').forEach(form=>{
const input=form.elements.q,scope=form.closest('[data-search-scope]'),results=scope.querySelector('.search-results');let timer;
function closeResults(){clearTimeout(timer);results.hidden=true;searchRuns.set(results,{})}
function showResults(){results.hidden=false;doSearch(input.value,results,5)}
input.addEventListener('pointerenter',warmSearch,{once:true});
input.addEventListener('input',()=>{clearTimeout(timer);searchRuns.set(results,{});if(!input.value.trim()){closeResults();return}results.hidden=false;timer=setTimeout(showResults,90)});
input.addEventListener('focus',()=>{warmSearch();results.hidden=false;doSearch(input.value,results,5)});
form.addEventListener('submit',event=>{event.preventDefault();clearTimeout(timer);results.hidden=false;doSearch(input.value,results,20)});
document.addEventListener('click',event=>{if(!event.composedPath().includes(scope))closeResults()});
scope.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();input.focus();closeResults();return}if(event.target.closest('.search-results')&&['ArrowDown','ArrowUp'].includes(event.key)){const links=[...results.querySelectorAll('a,button')],index=links.indexOf(event.target.closest('a,button'));event.preventDefault();if(event.key==='ArrowUp'&&index===0)input.focus();else links[(index+(event.key==='ArrowDown'?1:-1)+links.length)%links.length]?.focus()}});
});
let noteTimer,searchTimer;document.addEventListener('input',ev=>{const el=ev.target;if(el.closest('#print-form')&&['photoX','photoY','photoZoom'].includes(el.name))updatePhotoPreview(el.form);if(el.id==='notes'){store.notes[selected]=el.value;const convert=$('[data-action=note-to-event]');if(convert)convert.disabled=!el.value.trim();updateNoteIndicator(selected);paintCalendarNote(selected);$('#notes-status').textContent='Saglabā…';clearTimeout(noteTimer);noteTimer=setTimeout(()=>{const saved=persist();$('#notes-status').textContent=saved?'Saglabāts':'Nav saglabāts ierīcē'},350)}if(el.id==='event-filter'){eventQuery=el.value;renderCalendar()}if(el.closest('#site-search-form')){clearTimeout(searchTimer);searchTimer=setTimeout(()=>doSearch(el.value,$('#site-search-results')),120)}if(el.closest('#page-search-form')){clearTimeout(searchTimer);searchTimer=setTimeout(()=>doSearch(el.value,$('#page-search-results')),120)}});
document.addEventListener('submit',async ev=>{const form=ev.target;if(!(form instanceof HTMLFormElement))return;if(!['event-form','task-form','settings-form','site-search-form','page-search-form','print-form','zodiac-form','countdown-form','shift-form','sun-form'].includes(form.getAttribute('id'))&&!form.matches('.date-calculator,.date-add-form'))return;ev.preventDefault();const fd=new FormData(form);if(form.getAttribute('id')==='event-form'){const title=String(fd.get('title')).trim(),date=String(fd.get('date'));if(!title||!parse(date))return;const until=String(fd.get('until')||'');if(until&&until<date){toast('Atkārtojuma beigu datums nevar būt pirms sākuma datuma.');return}const id=String(fd.get('eventId')||uuid()),event={id,title,date,time:String(fd.get('time')||''),category:String(fd.get('category')),repeat:String(fd.get('repeat')),interval:Number(fd.get('interval'))||1,until,description:String(fd.get('description')||'')};const idx=store.events.findIndex(e=>e.id===id);if(idx>=0)store.events[idx]=mergeEditedEvent(store.events[idx],event);else store.events.push(event);selected=date;shown=parse(date);const saved=persist();closeDialog();renderCalendar();toast(saved?'Notikums ir saglabāts.':'Notikums paliek tikai šajā cilnē. Krātuve nav pieejama; lejupielādē dublējumu.')}if(form.getAttribute('id')==='task-form'){const title=String(fd.get('task')).trim();if(title){store.tasks.push({id:uuid(),title,done:false});persist();form.reset();renderTasks()}}if(form.getAttribute('id')==='settings-form'){view=String(fd.get('view'));store.preferredView=view;const saved=persist();closeDialog();renderCalendar();toast(saved?'Iestatījumi ir saglabāti.':'Skats mainīts tikai šai sesijai. Krātuve nav pieejama.')}if(form.getAttribute('id')==='site-search-form')doSearch(String(fd.get('q')),$('#site-search-results'));if(form.getAttribute('id')==='page-search-form')doSearch(String(fd.get('q')),$('#page-search-results'));if(form.matches('.date-calculator'))calcForm(form);if(form.matches('.date-add-form')){const date=parse(String(fd.get('date'))),n=Number(fd.get('days'));$('output',form).textContent=date&&Number.isFinite(n)?fmtDate(plus(date,n),true):'Ievadi derīgu datumu.'}if(form.getAttribute('id')==='print-form'){const file=form.elements.photo.files[0];let photo;if(file){photo=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}const date=String(fd.get('date'));await generatePrint({type:String(fd.get('type')),year:Number(fd.get('year')),month:Number(fd.get('month')),date,week:week(parse(date)).week,design:Number(fd.get('design')),orientation:String(fd.get('orientation')),name:String(fd.get('name')),photo,photoX:Number(fd.get('photoX')),photoY:Number(fd.get('photoY')),photoZoom:Number(fd.get('photoZoom')),format:ev.submitter?.value||'pdf'},ev.submitter)}if(form.getAttribute('id')==='zodiac-form'){const d=parse(String(fd.get('birth')));if(!d)return;const md=(d.getUTCMonth()+1)*100+d.getUTCDate(),sign=SIGNS.find(s=>s[3]>s[4]?md>=s[3]||md<=s[4]:md>=s[3]&&md<=s[4]);$('output',form).innerHTML=`<strong>${sign[2]} ${sign[0]}</strong><p>Populārā zodiaka zīme pēc dzimšanas datuma. Robeždatumos vajadzīgs precīzs Saules pozīcijas aprēķins.</p>`}if(form.getAttribute('id')==='countdown-form'){const target=parse(String(fd.get('target'))),days=Math.round((target-parse(rigaNow()))/DAY);$('output',form).innerHTML=`<span class="big-number">${Math.abs(days)}</span><p>${days>=0?'Atlikušās dienas':'Pagājušās dienas'}${fd.get('title')?' · '+esc(fd.get('title')):''}</p><p>${esc(fmtDate(target,true))}</p>`}if(form.getAttribute('id')==='shift-form'){const start=parse(String(fd.get('start'))),on=Number(fd.get('on')),off=Number(fd.get('off')),length=Math.min(366,Number(fd.get('length')));$('output',form).innerHTML=`<div class="table-scroll"><table class="data-table"><thead><tr><th>Datums</th><th>Maiņa</th></tr></thead><tbody>${Array.from({length},(_,i)=>`<tr><td>${fmtDate(plus(start,i),true)}</td><td>${i%(on+off)<on?'Darba diena':'Brīvdiena'}</td></tr>`).join('')}</tbody></table></div><button type="button" data-action="print">Drukāt grafiku</button>`}if(form.getAttribute('id')==='sun-form'){const record=CITY_RECORDS.find(c=>c.id===fd.get('city'));if(!record)return;const photo=$('#sun-city-photo');if(photo){photo.srcset=record.photo.srcset;photo.src=record.photo.src;photo.alt=record.photo.alt;$('#sun-city-caption').textContent=record.name;}const date=parse(String(fd.get('date'))),city=CITIES[fd.get('city')],rise=solarTime(date,city[1],city[2],true),set=solarTime(date,city[1],city[2],false),fmt=d=>new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',hour:'2-digit',minute:'2-digit'}).format(new Date(Math.round(d.getTime()/60000)*60000));$('output',form).innerHTML=rise&&set?`<div class="sun-result-grid"><div>${uiIcon('sun')}<span><small>Saullēkts</small><strong>${fmt(rise)}</strong></span></div><div>${uiIcon('sunset')}<span><small>Saulriets</small><strong>${fmt(set)}</strong></span></div></div><p>Dienas garums: ${Math.floor(Math.round((set-rise)/60000)/60)} h ${Math.round((set-rise)/60000)%60} min · ${city[0]}</p>`:'Šajā datumā Saules notikumu aprēķins nav pieejams.'}});
document.addEventListener('keydown',ev=>{if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();searchDialog()}const button=ev.target.closest?.('[data-date]');if(button&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(ev.key)){if(ev.key==='Enter')return;ev.preventDefault();const shift={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[ev.key],date=iso(plus(parse(button.dataset.date),shift));if(!calendarRouteDate(date))return;selected=date;shown=parse(date);renderCalendar();$(`[data-date="${date}"]`)?.focus()}});
window.addEventListener('beforeprint',prepareCalendarPrint);window.addEventListener('afterprint',cleanupCalendarPrint);
window.addEventListener('beforeunload',()=>{if(noteTimer)persist()});window.addEventListener('storage',e=>{if(e.key===KEY){try{const saved=normalizeCalendarStore(JSON.parse(e.newValue));if(saved){store={...store,...saved};cleanupRetiredAppearance();renderCalendar()}}catch(e){}}});
async function init(){if(window.K365StylesReady)await window.K365StylesReady;cleanupRetiredAppearance();applyInitialRoute();renderCalendar();refreshClock();initWidgets();setInterval(refreshClock,30000);const current=location.pathname;$$('.primary-nav a').forEach(a=>{if(current.startsWith(a.getAttribute('href')))a.setAttribute('aria-current','page')});if(!$('#calendar-app')&&!$('[data-widget="moon"],[data-widget="work"]'))return;try{const response=await fetch(assetURL('/assets/calendar-summary.json'));if(!response.ok)throw Error('Kalendāra datu ielāde neizdevās');const raw=await response.json();data={...data,...raw};holidayCache.clear();window.K365.data=data;renderCalendar();refreshClock();$$('[data-widget="moon"],[data-widget="work"]').forEach(el=>{el.dataset.initialized='';el.removeAttribute('data-initialized')});initWidgets()}catch(e){const el=$('#today-names');if(el)el.textContent='Datus nevarēja ielādēt. Pārbaudi interneta savienojumu.'}}
window.K365={...publicAPI,init,initWidgets,openCustomize:customizeDialog,data,eventsForDate:date=>eventsFor(date).map(e=>({...e})),noteForDate:date=>store.notes[date]||'',jumpToDate:date=>{if(!parse(date)||date<'2027-01-01'||date>'2030-12-31')throw Error('Izvēlies datumu no 2027. līdz 2030. gadam.');shown=parse(date);selected=date;renderCalendar();},getState:()=>({view,selected,shown:iso(shown),eventCount:store.events.length,taskCount:store.tasks.length}),render:renderCalendar};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
