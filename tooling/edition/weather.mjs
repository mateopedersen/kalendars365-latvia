
import {hours} from '../../lib/lv-weather/met.mjs';
import {dayKey,dayShort,hour} from '../../lib/edition/topics.mjs';
import {H} from './inputs.mjs';
import cities from './region-points.json' with {type:'json'};
const dec=new Intl.NumberFormat('lv-LV',{maximumFractionDigits:1});
const f=n=>dec.format(Math.abs(n)<.05?0:n);
const fmt=t=>dayShort(t)+' plkst. '+hour(t);
const dayFormat=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',month:'long',day:'numeric'});
export function regionalRow(place,model,from){
 if(!model||model.delayed||from-model.updated>6*H)return;
 const series=model.values.filter(x=>x.t>=from&&x.t<from+12*H);
 if(series.length!==12||!series.every((x,i)=>x.step===1&&x.t===from+i*H&&Number.isFinite(x.temp)&&Number.isFinite(x.rain)))return;
 const min=Math.min(...series.map(x=>x.temp)),max=Math.max(...series.map(x=>x.temp));
 const gusts=series.map(x=>x.gust).filter(Number.isFinite);
 const rain=+series.reduce((acc,x)=>acc+x.rain,0).toFixed(1);
 const wet=series.filter(x=>x.rain>=.1);
 const peak=series.reduce((a,b)=>a.rain>=b.rain?a:b);
 const {symbol,wind,rain:amount,bearing}=series[0];
 return {scene:{symbol,wind,rain:amount,bearing},name:place.name,slug:place.slug,where:place.where,min,max,gust:gusts.length===12?Math.max(...gusts):null,
   rain,peak:peak.t,peakMM:peak.rain,first:wet[0]?.t??null,updated:model.updated};
}
export function weatherStory(rows,from,now){
 const day=dayKey(now);
 if(rows.length<6||!rows.some(x=>x.slug==='riga'))return null;
 const end=from+12*H;
 const rank=(key,sign=1)=>rows.slice().sort((a,b)=>(a[key]-b[key])*sign);
 const wet=rank('rain',-1).filter(r=>r.rain>0),wettest=wet[0];
 const cold=rank('min')[0],warm=rank('max',-1)[0],riga=rows.find(x=>x.slug==='riga');
 const diff=+(warm.max-cold.min).toFixed(1);
 const at=dayFormat.format(now),part=fmt(from)+' līdz '+fmt(end);
 const title=wet.length?`Kur gaidāmi nokrišņi? Laika prognoze Latvijas pilsētām ${at}`:
  `Salīdzinām temperatūru Latvijas pilsētās ${at}`;
 const lead=wet.length?`No ${rows.length} pilsētām nokrišņi prognozēti ${wet.length===rows.length?'visās':wet.length+' vietās'}. Visvairāk to gaidāms ${wettest.where}, kur 12 stundās varētu uzkrāties ${f(wettest.rain)} mm.`:
  `Nevienā no ${rows.length} salīdzinātajām pilsētām modelis šajā 12 stundu periodā neuzrāda izmērāmu nokrišņu daudzumu. Zemākā temperatūra prognozēta ${cold.where} (${f(cold.min)} °C).`;
 const r=`Rīgā gaisa temperatūra ${riga.min===riga.max?'turēsies ap '+f(riga.min):'būs robežās no '+f(riga.min)+' līdz '+f(riga.max)} °C. `+
  (riga.first?`Pirmais intervāls ar vismaz 0,1 mm nokrišņu sāksies ${fmt(riga.first)}.`:'Šo stundu prognozē galvaspilsētai visos intervālos ir 0 mm.');
 const note=wet.length?`Lielākais stundas nokrišņu daudzums ${wettest.where} gaidāms intervālā no ${fmt(wettest.peak)} līdz plkst. ${hour(wettest.peak+H)} (${f(wettest.peakMM)} mm). `:
  'Arī tad, ja prognozē redzami 0 mm, īslaicīgus vietējus nokrišņus nevar pilnībā izslēgt. ';
 const body=[['Kāds laiks būs Rīgā?',r],['Kur būs siltāks?',
  `No ${part} augstākā prognozētā temperatūra ir ${f(warm.max)} °C (${warm.where}), zemākā ${f(cold.min)} °C (${cold.where}). Starpība ir ${f(diff)} grādi. Salīdzinājumā ņemta vērā gan vieta, gan diennakts laiks.`],
  ['Nokrišņi pa stundām',note+'Tabulā apkopotas stundu prognozes pilsētu centros. Atverot pilsētu, var izvēlēties brauciena dienu un salīdzināt to ar citu galamērķi.']];
 return {slug:'laika-prognoze-latvijas-pilsetas-'+day,section:'laikapstakli',title,lead,body,kind:'forecast',auto:true,
  kicker:hour(from)+' līdz '+hour(end),location:'riga',photo:'lv-riga',met:{rows,from,end},
  links:[['https://api.met.no/weatherapi/locationforecast/2.0/documentation','MET Norway'],['https://creativecommons.org/licenses/by/4.0/','CC BY 4.0']]};
}
export async function regions(db,now){
 const from=Math.ceil(now/H)*H;
 const period=db.env.EDITION_MODE+':'+dayKey(now)+':'+from;
 const slot=db.one("SELECT n FROM limits WHERE k='metPeriod'")?.n;
 if(slot===period||Number(db.one("SELECT n FROM limits WHERE k='metDue'")?.n)>now)return;
 db.run("INSERT OR REPLACE INTO limits VALUES('metDue',?)",now+12*60000);
 const rows=[];
 for(let i=0;i<cities.length;i+=3){
   const subset=await Promise.all(cities.slice(i,i+3).map(async p=>{
    try{return regionalRow(p,await hours({now,edge:false},p),from);}catch{return null;}
   }));
   rows.push(...subset.filter(Boolean));
 }
 const a=weatherStory(rows,from,now);
 if(!a){db.record('laikapstakli','nepilnīgi mērījumi '+rows.length);return;}
 if(db.env.EDITION_MODE==='live'){
  db.save(a,'met:'+dayKey(now),Date.now());
 }else{
  db.run("INSERT OR REPLACE INTO limits VALUES('metPreview',?)",JSON.stringify(a));
 }
 db.run("INSERT OR REPLACE INTO limits VALUES('metPeriod',?)",period);
 db.record('laikapstakli',(db.env.EDITION_MODE==='live'?'publicēts ':'pārbaudīts ')+rows.length);
}

