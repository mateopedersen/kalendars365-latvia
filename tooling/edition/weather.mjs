
import {weatherPhoto} from '../../lib/edition/photo-choice.mjs';
import {daylight} from '../../assets/laiks/core.mjs';
import {hours} from '../../lib/lv-weather/met.mjs';
import {dayKey,dayShort,hour} from '../../lib/edition/topics.mjs';
import {H} from './inputs.mjs';
import cities from './region-points.json' with {type:'json'};
const join=a=>new Intl.ListFormat('lv-LV').format(a);
const dec=new Intl.NumberFormat('lv-LV',{maximumFractionDigits:1});
const f=n=>dec.format(Math.abs(n)<.05?0:n);
const fmt=t=>dayShort(t)+' plkst. '+hour(t);
const dayFormat=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',month:'long',day:'numeric'});
export function regionalRow(place,model,from){
 if(!model||model.delayed||!Number.isFinite(model.updated)||model.updated>from+300000||from-model.updated>6*H)return;
 const series=model.values.filter(x=>x.t>=from&&x.t<from+12*H);
 if(series.length!==12||!series.every((x,i)=>x.step===1&&x.t===from+i*H&&Number.isFinite(x.temp)&&Number.isFinite(x.rain)))return;
 const min=Math.min(...series.map(x=>x.temp)),max=Math.max(...series.map(x=>x.temp));
 const gusts=series.map(x=>x.gust).filter(Number.isFinite);
 const rain=+series.reduce((acc,x)=>acc+x.rain,0).toFixed(1);
 const wet=series.filter(x=>x.rain>=.1);
 const peak=series.reduce((a,b)=>a.rain>=b.rain?a:b);
 const {symbol,wind,rain:amount,bearing}=series[0];
 return {scene:{symbol,wind,rain:amount,bearing},name:place.name,slug:place.slug,where:place.where,min,max,minAt:series.find(t=>t.temp===min).t,maxAt:series.find(t=>t.temp===max).t,start:series[0].temp,finish:series.at(-1).temp,gust:gusts.length===12?Math.max(...gusts):null,
   rain,peak:peak.t,peakMM:peak.rain,first:wet[0]?.t??null,updated:model.updated};
}
// Use the archived forecast window, even if this article is re-rendered next year.
const minutesForStory=n=>Math.floor(n/60)+' st. '+(n%60)+' min.';
function lightReport(rows,from,end){
 const points=rows.flatMap(row=>{
  const point=cities.find(p=>p.slug===row.slug);
  if(!point)return [];
  const sun=daylight(dayKey(from),point);
  return [{...row,...sun}];
 });
 const riga=points.find(r=>r.slug==='riga');
 if(!riga||points.length<2)return;
 const earliest=points.slice().sort((a,b)=>a.rise-b.rise)[0];
 const latest=points.slice().sort((a,b)=>b.set-a.set)[0];
 const sharedStart=Math.max(...points.map(p=>p.rise)),sharedEnd=Math.min(...points.map(p=>p.set));
 const common=Math.max(0,Math.round((sharedEnd-sharedStart)/60000));
 const minutes=minutesForStory;
 const when=x=>hour(Math.round(x/60000)*60000);
 const timeBetween=(st,fin)=>Math.max(0,Math.round((Math.min(fin,sharedEnd)-Math.max(st,sharedStart))/60000));
 const inside=timeBetween(from,end);
 const lengthOrder=points.slice().sort((p,q)=>p.minutes-q.minutes);
 const brief=lengthOrder[0],long=lengthOrder.at(-1);
 const peaking=points.filter(r=>r.maxAt&&r.min!==r.max);
 const sunPeak=peaking.filter(r=>r.maxAt>=r.rise&&r.maxAt<r.set);
 const list=rs=>join(rs.map(s=>s.where));
 return ['Saullēkts un laiks pastaigai gaišajā dienas daļā',
  `Pēc Latvijas laika ${dayShort(from)} Rīgā saule lec ap plkst. ${when(riga.rise)} un riet ap plkst. ${when(riga.set)}. Starp abiem brīžiem ir ${minutes(riga.minutes)} No visām šajā apskatā iekļautajām pilsētām visagrāk saullēkts ir ${earliest.where} (plkst. ${when(earliest.rise)}), savukārt visvēlākais saulriets ir ${latest.where} (plkst. ${when(latest.set)}). Atšķirību labi pamana, vienā un tajā pašā laikā dodoties ārā Latvijas austrumos un pie Baltijas jūras.`,
  `Ja paredzēts ceļš starp vairākām pilsētām, var salīdzināt, kad saule jau ir uzlēkusi pēdējā no tām un cikos tā pirmajā norietēs. Šoreiz visām salīdzinātajām vietām kopīgais gaišais laiks ilgst no plkst. ${when(sharedStart)} līdz ${when(sharedEnd)}. Kopā tās ir ${minutes(common)} `+
   (inside?`Šā aprēķina un tabulā norādītā prognozes perioda kopīgā daļa ir ${minutes(inside)}`:'Šis laiks neietilpst tabulas prognozes periodā. Lai redzētu, vai pastaigas laikā būs nokrišņi, atver konkrētās pilsētas prognozi attiecīgajai dienai.'),
  peaking.length? `Vēl viens pieturas punkts pastaigas plānošanai ir siltākā stunda. ${sunPeak.length?'Pirmoreiz augstāko prognozēto temperatūru laikā starp saullēktu un saulrietu varētu sasniegt '+list(sunPeak)+'.':'Nevienā no vietām, kur temperatūra mainās, pirmā stunda ar augstāko rādījumu neiekrīt starp saullēktu un saulrietu.'} Salīdzinājumā izmantojām stundas sākumu. Vienāda temperatūra var atkārtoties arī vēlāk, un laiks ar vismazāk nokrišņiem var būt pavisam cits.`:
   `Lai izvēlētos pastaigai piemērotāko dienas daļu, konkrētās pilsētas lapā var apskatīt divas secīgas stundas ar vismazāko gaidāmo nokrišņu daudzumu. Piemēram, pirms plāno doties no mājām uz parku, atvēli laiku arī ceļam atpakaļ. Ja pastaiga beidzas pie saulrieta, daļa atpakaļceļa var paiet krēslā.`,
  (brief.minutes===long.minutes?'Pēc noapaļošanas līdz minūtei dienas garums visās šajās vietās ir vienāds. ':
    `Starp salīdzinātajiem punktiem garākā diena ir ${long.where} (${minutes(long.minutes)}), bet īsākā ir ${brief.where} (${minutes(brief.minutes)}). Tās savstarpēji šķir ${long.minutes-brief.minutes} min. `)+
    'Pilsētā ar vēlāko saulrietu ne vienmēr ir arī garākā diena. Ja no rīta tur saule uzlec vēlāk, pastaigai pieejamais laiks var būt īsāks nekā otrā Latvijas malā.',
  'Saules laikus aprēķinām pilsētu centru koordinātām pie atklāta apvāršņa. Meža malā vai ielā starp augstiem namiem saule no redzesloka var pazust agrāk. Arī zem mākoņu segas var būt ievērojami tumšāks, lai gan pēc pulksteņa līdz saulrietam vēl atlicis laiks.'];
}

export function weatherStory(rows,from,now){
 const day=dayKey(now);
 if(rows.length<6||!rows.some(x=>x.slug==='riga'))return null;
 const end=from+12*H;
 const rank=(key,sign=1)=>rows.slice().sort((a,b)=>(a[key]-b[key])*sign);
 const wet=rank('rain',-1).filter(r=>r.rain>0),wettest=wet[0];
 const cold=rank('min')[0],warm=rank('max',-1)[0],riga=rows.find(x=>x.slug==='riga');
 const diff=+(warm.max-cold.min).toFixed(1);
 const at=dayFormat.format(now).replace(/is$/,'ī').replace(/s$/,'ā'),part=fmt(from)+' līdz '+fmt(end);
 const title='Laika prognoze Latvijas pilsētās '+at+'. '+(wet.length?
  'Lielākā nokrišņu summa 12 stundās gaidāma '+wettest.where:
  'Nākamajās 12 stundās prognozē sausu laiku');
 const lead=wet.length?`No ${rows.length} pilsētām nokrišņi prognozēti ${wet.length===rows.length?'visās':wet.length+' vietās'}. Visvairāk to gaidāms ${wettest.where}, kur 12 stundās varētu uzkrāties ${f(wettest.rain)} mm.`:
  `Nevienā no ${rows.length} salīdzinātajām pilsētām modelis šajā 12 stundu periodā neuzrāda izmērāmu nokrišņu daudzumu. Zemākā temperatūra prognozēta ${cold.where} (${f(cold.min)} °C).`;
 const r=`Rīgā gaisa temperatūra ${riga.min===riga.max?'turēsies ap '+f(riga.min):'būs robežās no '+f(riga.min)+' līdz '+f(riga.max)} °C. `+
  (riga.first?`Pirmais intervāls ar vismaz 0,1 mm nokrišņu sāksies ${fmt(riga.first)}.`:'Galvaspilsētā nevienā no šīm stundām modelis neparedz vismaz 0,1 mm nokrišņu.');
 const note=wet.length?`Lielākais stundas nokrišņu daudzums ${wettest.where} gaidāms intervālā no ${fmt(wettest.peak)} līdz plkst. ${hour(wettest.peak+H)} (${f(wettest.peakMM)} mm). `:
  'Arī tad, ja prognozē redzami 0 mm, īslaicīgus vietējus nokrišņus nevar pilnībā izslēgt. ';
 const body=[['Laika prognoze Rīgai tuvākajām 12 stundām',r],['Siltākās un vēsākās stundas Latvijas pilsētās'],
  ['Nokrišņi pa stundām',note+'Katras pilsētas nokrišņu summu rēķina pēc prognozes tās centram. Atverot pilsētu, var izvēlēties brauciena dienu un salīdzināt to ar citu galamērķi.']];
 const warmest=rows.filter(t=>t.max===warm.max);
 const coldest=rows.filter(t=>t.min===cold.min);
 const names=rs=>new Intl.ListFormat('lv-LV').format(rs.map(t=>t.where));
 const extremes=`Augstāko vērtību ${f(warm.max)} °C modelis rāda ${names(warmest)}, bet zemāko (${f(cold.min)} °C) varētu sasniegt ${names(coldest)}.`;
 body[1][1]=`No ${part} salīdzinām pilsētu prognozes pa stundām. ${extremes} Starpība ir ${f(diff)} °C. Šis skaitlis ietver gan vietu atšķirības, gan temperatūras maiņu diennakts gaitā.`;
 const anchors=[['Rīgā','/laikapstakli/riga/'],['MET Norway',0],['visu vietu sarakstā','/laikapstakli/']];
 if(Number.isFinite(riga.start)&&Number.isFinite(riga.finish)){
  const delta=+(riga.finish-riga.start).toFixed(1);
  body[0].push(`Pirmajā salīdzinājuma stundā (${hour(from)}) prognoze Rīgas centram ir ${f(riga.start)} °C. Pēdējā stundā, plkst. ${hour(end-H)}, gaidāmi ${f(riga.finish)} °C. ${delta?'Tas ir par '+f(Math.abs(delta))+' °C '+(delta>0?'siltāk':'vēsāk')+' nekā perioda sākumā.':'Abos salīdzinātajos brīžos temperatūra sakrīt.'}`);
 }
 const winds=rows.filter(x=>Number.isFinite(x.gust)).sort((a,b)=>b.gust-a.gust);
 if(winds.length>=3){
  const peaks=winds.filter(t=>t.gust===winds[0].gust),rest=winds.filter(t=>t.gust<winds[0].gust);
  const point=rest[0];
  const best=winds[0];
  body.push(['Spēcīgākās vēja brāzmas',
    `Salīdzinājumā iekļautas ${winds.length} pilsētas, kurām pieejamas visu 12 stundu brāzmu prognozes. Spēcīgākās brāzmas iespējamas ${names(peaks)}, kur vēja ātrums brāzmās varētu sasniegt ${f(best.gust)} m/s. ${point?'Salīdzinājumam, '+point.where+' maksimālā vērtība ir '+f(point.gust)+' m/s.':''}`.trim(),
    'Tabulā pie katras pilsētas norādīta atsevišķas brāzmas lielākā prognozētā vērtība. Vējš visu stundu var būt ievērojami lēnāks. Arī brāzmu maksimums var nesakrist ar stiprāko nokrišņu laiku.']);
 }
 // Make the calculations on the same, complete hourly window as the cards.
 const signed=n=>n>0?'+'+f(n):f(n);
 const span=r=>+(r.max-r.min).toFixed(1);
 const ordered=rows.slice().sort((a,b)=>span(b)-span(a)||a.slug.localeCompare(b.slug));
 const swing=ordered[0],steady=ordered.at(-1);
 const range=r=>r.min===r.max?f(r.min)+' °C':f(r.min)+' līdz '+f(r.max)+' °C';
 const clock=r=>r.minAt&&r.maxAt&&span(r)>0?
  ` ${r.minAt<r.maxAt?'Zemāko':'Augstāko'} vērtību modelis pirmo reizi rāda plkst. ${hour(Math.min(r.minAt,r.maxAt))}, ${r.minAt<r.maxAt?'augstāko':'zemāko'} sasniedzot plkst. ${hour(Math.max(r.minAt,r.maxAt))}.`:'';
 const sortedMin=rank('min'),sortedMax=rank('max');
 const median=sorted=>sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
 const medMin=+median(sortedMin.map(t=>t.min)).toFixed(2),medMax=+median(sortedMax.map(t=>t.max)).toFixed(2);
 body[1].push(
  `Vai abas galējās vērtības ir raksturīgas lielākajai daļai pilsētu? Sakārtojot visu pilsētu zemākās prognozētās temperatūras no mazākās līdz lielākajai, rindas vidū iegūstam ${medMin.toLocaleString("lv-LV")} °C. Tāpat salīdzinot augstākās temperatūras, vidējā pozīcija ir ${medMax.toLocaleString("lv-LV")} °C. Ja vērtību skaits ir pāra skaitlis, ņemam vidējo no abām centrālajām vērtībām.`,
  `Rīgas minimums ${medMin===riga.min?'sakrīt ar šo viduspunktu':'ir par '+Math.abs(riga.min-medMin).toLocaleString('lv-LV',{maximumFractionDigits:2})+' °C '+(riga.min>medMin?'augstāks':'zemāks')+' nekā minimumu mediāna'}. Savukārt starp galvaspilsētas un siltākās vietas augstāko temperatūru ir ${f(warm.max-riga.max)} °C starpība. Katrai pilsētai šajā salīdzinājumā ir vienāds svars neatkarīgi no iedzīvotāju skaita.`);
 const same=span(swing)===span(steady);
 const nearZero=rows.filter(r=>r.min<=0&&r.max>=0);
 const entirelyBelow=rows.filter(r=>r.max<0);
 const entirelyAbove=rows.filter(r=>r.min>0);
 body.splice(2,0,['Kur temperatūra mainīsies visvairāk?',
  (same?`Visās salīdzinātajās pilsētās starpība starp zemāko un augstāko stundas temperatūru ir vienāda, proti, ${f(span(swing))} °C.`:
  `Lielākā temperatūras svārstību amplitūda gaidāma ${swing.where}. Tur abas galējās vērtības šķir ${f(span(swing))} °C. Salīdzinājumam, ${steady.where} starpība ir ${f(span(steady))} °C. Abās vietās aplūkojam vienas un tās pašas divpadsmit stundas.`)+clock(swing),
  `Temperatūras starpība vienā vietā palīdz saprast, cik daudz var mainīties apstākļi, ja ārpus mājas būsi vairākas stundas. Piemēram, ${swing.where} pie plkst. ${hour(from)} redzamās temperatūras nevar vienkārši pieskaitīt ${f(span(swing))} grādus. Siltākā stunda var būt arī pirms vēsākās, un pa vidu gaisa temperatūra var vairākkārt kāpt un krist.`,
  (nearZero.length?`Nulles atzīme ietilpst prognozētajā temperatūras diapazonā ${names(nearZero)}.`:
    entirelyAbove.length===rows.length?`Gaisa temperatūra visās šajās pilsētās katrā salīdzinājuma stundā saglabājas virs nulles. Vismazākā rezerve līdz nullei ir ${f(cold.min)} °C.`:
    entirelyBelow.length===rows.length?`Visās pilsētās visas divpadsmit stundas prognozēta negatīva gaisa temperatūra. Līdz nullei pat siltākajā vietā pietrūks ${f(Math.abs(warm.max))} °C.`:
    `Zem nulles gaisa temperatūra visu periodu turēsies ${names(entirelyBelow)}, savukārt virs nulles tā būs ${names(entirelyAbove)}.`)+
  ' Gaisa un ceļa seguma temperatūra mēdz atšķirties. Tāpēc, vērtējot brauciena apstākļus, pilsētas lapā vērts pārbaudīt arī tuvāko ceļu staciju mērījumus un laiku, kad tie veikti.']);
 const outside=rows.filter(r=>r.slug!=='riga');
 const other=outside.slice().sort((a,b)=>Math.abs(b.min-riga.min)-Math.abs(a.min-riga.min))[0];
 const low=Math.max(riga.min,other.min),high=Math.min(riga.max,other.max);
 const group=[['liepaja','ventspils'],['daugavpils','rezekne'],['valmiera','madona','aluksne'],['jelgava']].map(slugs=>slugs.map(slug=>rows.find(r=>r.slug===slug)).filter(Boolean)).filter(rs=>rs.length);
 const regions=group.map(rs=>{
  const summary=rs.map(r=>r.where+' ('+range(r)+')');
  if(rs.length===1){
   const v=rs[0];
   if(v.slug==='jelgava')return `Zemgalē salīdzinājumam izvēlēta Jelgava. Pilsētā gaisa temperatūra būs ${range(v)}. Prognozētais minimums no Rīgas rādījuma atšķiras par ${f(Math.abs(v.min-riga.min))} °C, bet starpība starp abu pilsētu maksimumiem ir ${f(Math.abs(v.max-riga.max))} °C.`;
   return `${v.where} prognozētā temperatūra ir ${range(v)}. Šajā vietā 12 stundu laikā gaidāmais nokrišņu daudzums ir ${f(v.rain)} mm.`+clock(v);
  }
  let [left,right]=rs;
  const contrast=left.max===right.max?'Abās vietās augstākā temperatūra sakrīt.':
    `Augstākais rādījums ${left.max>right.max?left.where:right.where} ir par ${f(Math.abs(left.max-right.max))} °C lielāks nekā ${left.max>right.max?right.where:left.where}.`;
  if(left.slug==='liepaja')return `Kurzemes piekrastē salīdzinām temperatūru ${join(summary)}. ${contrast} Nokrišņu summa šajās divās pilsētās ${left.rain===right.rain?'ir vienāda ('+f(left.rain)+' mm).':'atšķiras par '+f(Math.abs(left.rain-right.rain))+' mm.'}`;
  if(left.slug==='daugavpils')return `Latgalē temperatūras robežas redzamas ${join(summary)}. ${contrast} Zemākās vērtības šajās divās vietās šķir ${f(Math.abs(left.min-right.min))} °C.`;
  const m=Math.min(...rs.map(r=>r.min));
  return `Salīdzinot citas pilsētas, vērts pievērst uzmanību gaisa temperatūrai ${join(summary)}. No šīs grupas zemākais rādījums ir ${names(rs.filter(r=>r.min===m))}.`;
 });
 body.push(['Laikapstākļi braucienam ārpus Rīgas',
  `Rīgai prognozētais minimums visvairāk atšķiras no tā, kas gaidāms ${other.where}. Tur gaidāmi ${range(other)}, bet Rīgā prognoze ir robežās no ${f(riga.min)} līdz ${f(riga.max)} °C. `+
   (high<low?`Abu pilsētu temperatūras diapazoni nepārklājas. Pat abu tuvāko robežu starpība ir ${f(low-high)} °C.`:
    `Abu pilsētu temperatūras diapazonā ietilpst ${f(low)} °C. Tas vēl nenozīmē, ka abos maršruta galos tā būs vienāda tieši ierašanās brīdī.`),
  ...regions,
  `Ja izbrauksi plkst. ${hour(from)}, bet ceļā pavadīsi, piemēram, divas stundas, salīdzini sākuma punkta prognozi ar galamērķa rādījumu plkst. ${hour(from+2*H)}. Atpakaļceļam izvēlies jaunu laiku. Šī apskata beigās pēdējā pilnā nokrišņu prognoze aptver intervālu no ${hour(end-H)} līdz ${hour(end)} pēc Latvijas laika.`]);
 const noteBlock=body.find(b=>b[0]==='Nokrišņi pa stundām');
 const firstRain=wet.filter(t=>t.first!=null).sort((x,y)=>x.first-y.first)[0];
 if(firstRain){
  const dry=rows.filter(t=>!t.rain);
  noteBlock.push(`Pirmā stunda ar vismaz 0,1 mm nokrišņu kādā no salīdzinātajām vietām sākas plkst. ${hour(firstRain.first)}. Šajā laikā pirmos nokrišņus modelis rāda ${names(wet.filter(t=>t.first===firstRain.first))}. ${dry.length?'Visu apskata periodu bez izmērāmiem nokrišņiem prognoze ir '+names(dry)+'.':'Visām šīm pilsētām kādā brīdī prognozēti nokrišņi.'}`);
  noteBlock.push(`Stundā ar lielāko daudzumu ${wettest.where} gaidāmi aptuveni ${Math.round(wettest.peakMM/wettest.rain*100)} % no visa šai vietai prognozētā nokrišņu apjoma. Uz viena kvadrātmetra horizontālas virsmas ${f(wettest.rain)} mm atbilst ${f(wettest.rain)} litriem ūdens. Arī sniega gadījumā te norādīts ūdens daudzums, tāpēc no šīs summas nevar tieši nolasīt sniega segas biezumu centimetros.`);
 }else{
  noteBlock.push(`Kopumā pārbaudītas ${rows.length*12} stundas vērtības, pa divpadsmit katrai pilsētai. Pirmā attiecas uz periodu no plkst. ${hour(from)} līdz ${hour(from+H)}. Tas, ka šajā tabulā nokrišņu summa ir nulle, nepasaka, vai pirms salīdzinājuma sākuma ir lijis un vai ietves jau paspējušas nožūt.`,
  'Nokrišņu daudzums un varbūtība atbild uz diviem dažādiem jautājumiem. Daudzums rāda, cik ūdens modelis paredz vienā vietā. Varbūtību izsaka procentos. Ja nepieciešams izlemt, uz kuru stundu ieplānot pastaigu, apskati abas vērtības pilsētas lapā un pārbaudi nokrišņu radaru īsi pirms došanās ārā.');
 }
 const joinPoints=rows.filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.finish));
 if(joinPoints.length>=2){
  const sorted=joinPoints.slice().sort((a,b)=>a.start-b.start);
  const last=joinPoints.slice().sort((a,b)=>a.finish-b.finish);
  const a=sorted.at(-1),b=sorted[0],c=last.at(-1),d=last[0];
  body.push(['Pilsētu temperatūra vienā un tajā pašā stundā',
    `Plkst. ${hour(from)} siltākajā salīdzinājuma punktā (${a.where}) prognozēti ${signed(a.start)} °C, vēsākajā (${b.where}) ${signed(b.start)} °C. Vienā brīdī temperatūras starpība ir ${f(a.start-b.start)} °C. Plkst. ${hour(end-H)} attiecīgās vērtības ir ${signed(c.finish)} °C ${c.where} un ${signed(d.finish)} °C ${d.where}.`,
    joinPoints.map(r=>({...r,delta:+(r.finish-r.start).toFixed(1)})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).map((r,i)=>i===0?(r.delta?'Vislielākā pārmaiņa starp pirmo un pēdējo stundas rādījumu gaidāma '+r.where+'. Tur temperatūra '+(r.delta>0?'pieaugs':'pazemināsies')+' par '+f(Math.abs(r.delta))+' °C.':'Visās pilsētās perioda pirmajā un pēdējā stundā gaidāma tāda pati temperatūra.'):'').join('')+' Šeit salīdzināti tikai divi laiki. Cik silts vai vēss kļūs starplaikā, var pārbaudīt pēc katras pilsētas zemākās un augstākās temperatūras.']);
 }

 const pivot=riga.min;
 const upper=rows.filter(x=>x.min>riga.max),lower=rows.filter(x=>x.max<pivot);
 const others=outside.filter(x=>x.min<=riga.max&&x.max>=pivot);
 const tight=outside.slice().sort((a,b)=>Math.abs(a.min-pivot)+Math.abs(a.max-riga.max)-Math.abs(b.min-pivot)-Math.abs(b.max-riga.max))[0];
 body.push(['Rīgai tuvākā prognoze pēc temperatūras diapazona',
   `Pēc abām robežām Rīgai vistuvākā prognoze šoreiz ir ${tight.where}. Zemākās temperatūras atšķiras par ${f(Math.abs(tight.min-pivot))} °C, augstākās par ${f(Math.abs(tight.max-riga.max))} °C. Salīdzinājumam saskaitām abas starpības grādos, neatkarīgi no tā, kurā vietā gaidāms siltāks laiks. Ja vairākas vietas ir vienlīdz tuvu, pietiek aplūkot vienu piemēru.`,
   [upper.length?`Pat vēsākajā stundā siltāks nekā Rīgas siltākajā stundā būs ${names(upper)}.`:'',
    lower.length?`Savukārt ${names(lower)} pat siltākajā stundā temperatūra būs zemāka par Rīgai prognozēto minimumu.`:'',
    others.length?`Ar galvaspilsētas prognozi vismaz daļēji pārklājas gaidāmās temperatūras diapazons ${names(others)}.`:''].filter(Boolean).join(' '),
   `Ja plāno pavadīt laiku ārā, atšķirību starp šīm vietām var radīt arī vējš. ${Number.isFinite(riga.gust)&&Number.isFinite(tight.gust)?'Rīgā stiprākās gaidāmās brāzmas sasniedz '+f(riga.gust)+' m/s, bet '+tight.where+' līdz '+f(tight.gust)+' m/s.':'Ne visām vietām ir pilna brāzmu prognoze, tāpēc tukšu aili nevajadzētu lasīt kā bezvēja prognozi.'} Pilsētai norādītā gaisa temperatūra raksturo gaisu, bet to, kā tas varētu šķist cilvēkam, palīdz novērtēt stundas prognozē atsevišķi dotā sajūtu temperatūra.`]);

 const daylightBlock=lightReport(rows,from,end);
 if(daylightBlock)body.push(daylightBlock);
 if(daylightBlock&&riga.maxAt&&riga.minAt&&riga.max!==riga.min){
  const sun=daylight(day,cities.find(p=>p.slug==='riga'));
  const distance=Math.round(Math.abs(riga.maxAt-sun.set)/60000);
  daylightBlock.push(`Rīgā temperatūras maksimums pirmoreiz prognozēts plkst. ${hour(riga.maxAt)}. `+
   (distance?'Šo brīdi no saulrieta šķir '+minutesForStory(distance)+' Siltākā stunda sākas '+(riga.maxAt<sun.rise?'pirms saullēkta':riga.maxAt<sun.set?'gaišajā dienas daļā':'pēc saulrieta')+'.':'Tas ir gandrīz vienlaikus ar saulrietu.')+
   ' Pilsētas kartītē redzamais laikapstākļu attēls savukārt raksturo pirmo prognozes stundu, kad mākoņu daudzums un vējš var būt citāds.');
 }
 const highlighted=[...new Set([warm,cold,wettest,winds[0]].filter(Boolean))];
 for(const site of highlighted)if(site.slug!=='riga')anchors.push([site.where,'/laikapstakli/'+site.slug+'/']);
 const detail=['Datu avots un vietējās prognozes',
  'MET Norway prognozes katrai pilsētai aprēķinātas pēc tās koordinātām. Nokrišņus saskaitām par divpadsmit secīgām stundām. Temperatūras ailēs redzam zemāko un augstāko no stundu vērtībām šajā pašā periodā. Tās var atšķirties no pilnas kalendāra dienas minimuma un maksimuma. Ja galamērķis ir ārpus pilsētas, atrodi to visu vietu sarakstā un atver stundu prognozi.'];
 return {slug:'laika-prognoze-latvijas-pilsetas-'+day,section:'laikapstakli',title,lead,body,kind:'forecast',auto:true,detail,anchors,
  highlights:[f(cold.min)+' °C',f(warm.max)+' °C',wettest?f(wettest.rain)+' mm':'0,1 mm',...(winds.length?[f(winds[0].gust)+' m/s']:[])],
  kicker:'Prognoze 12 stundām',location:'riga',photo:weatherPhoto(rows),met:{rows,from,end},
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

