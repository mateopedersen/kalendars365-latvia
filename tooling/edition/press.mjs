// A day-specific analysis of media coverage, never an assertion that the
// underlying claims are true or that the count is a poll of reader interest.
import {pressPhoto} from '../../lib/edition/photo-choice.mjs';
import {pulse} from './pulse.mjs';
import {dayKey,hour,topicUrl} from '../../lib/edition/topics.mjs';
import {desk} from './signals.mjs';
import {byId,H} from './inputs.mjs';

const form=(n,one,many)=>n+' '+(n%10===1&&n%100!==11?one:many);
const heads=n=>form(n,'virsraksts','virsraksti');
const loc=n=>form(n,'virsrakstā','virsrakstos');
const mentions=(group,t)=>{const n=group.filter(x=>x.topics.includes(t.label)).length;return '“'+t.label+'” '+(n?'pieminēts '+form(n,'reizi','reizes'):'šajos virsrakstos neparādās')};
const join=a=>new Intl.ListFormat('lv-LV').format(a);
const percent=(a,b)=>new Intl.NumberFormat('lv-LV',{maximumFractionDigits:1}).format(100*a/b)+' %';
const titlePart=ms=>new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',month:'long',day:'numeric'}).format(ms);
const fmt=(data,key)=>data.topics.find(t=>t.label===key);
export function pressReport(rows,now){
 const day=dayKey(now);
 const list=rows.filter(t=>byId.get(t.source)?.primary===false&&desk(t.source)&&t.at>0&&t.at<=now&&dayKey(t.at)===day);
 const samples=[];
 const data=pulse(list,now,r=>samples.push(r));
 if(!data||data.last<now-3*H||data.count<60||data.outlets<4||data.topics.length<3)return;
 const [a,b,c]=data.topics,period=titlePart(now);
 const links=[],anchors=[],urls=new Set();
 const cited=topic=>{
  const names=[];
  for(const [url,name] of topic.links){
   if(urls.has(url)||links.some(l=>l[1]===name))continue;
   urls.add(url);names.push(name);links.push([url,name]);
   if(names.length>=2)break;
  }
  return names;
 };
 const first=cited(a),next=cited(b),third=cited(c);
 if(links.length<3)return;
 const extra=data.topics.slice(3);
 const genitive=period.replace(/aprīlis$/,'aprīļa').replace(/(?:is|s)$/,'a');
 const title=genitive+' Latvijas mediju apskats. Starp biežākajiem tematiem ir “'+a.label+'” un “'+b.label+'”';
 const comparison={after:1,numeric:true,caption:'Tematu biežums '+genitive+' ziņās līdz plkst. '+hour(data.last),
   columns:['Temats','Virsraksti','Īpatsvars','Mediju grupas'],
   rows:data.topics.map(t=>[t.label,t.count,percent(t.count,data.count),t.editors])};
 const lead='Līdz plkst. '+hour(data.last)+' Latvijas mediju izlasē temats “'+a.label+'” parādījās '+loc(a.count)+'. Tas ir '+percent(a.count,data.count)+' no dienas izlases. Nākamie divi temati pēc pieminējumu skaita bija “'+b.label+'” ('+b.count+') un “'+c.label+'” ('+c.count+').';
 for(const row of [a,b,c,...extra])anchors.push([row.label,topicUrl(row.key)]);
 for(const [i,[,name]] of links.entries())anchors.push([name,i]);
 const gap=a.count-b.count;
 const breadth=data.topics.slice().sort((x,y)=>y.editors-x.editors);
 const wide=breadth.filter(t=>t.editors===breadth[0].editors);
 const example=names=>names.length?' Par to rakstīja '+join(names)+'.':'';
 const earlier=pulse(list.filter(t=>t.at<=data.last-3*H),data.last-3*H);
 const changes=earlier?data.topics.map(t=>[t.label,fmt(earlier,t.label)?.count,t.count]).filter(([,prev,count])=>prev>0&&count>prev).sort((p,q)=>q[2]-q[1]-(p[2]-p[1])):[];
 const body=[
  ['Biežāk minētie temati Latvijas mediju virsrakstos',
   (gap?'Pirmo un otro vietu šķīra '+heads(gap)+'.':'Abiem tematiem bija vienāds pieminējumu skaits.')+' Par tematu “'+a.label+'” vēstīja '+a.editors+' no '+data.outlets+' izlasē iekļautajām redakciju grupām.'+example(first),
   'Otrā temata “'+b.label+'” īpatsvars bija '+percent(b.count,data.count)+'. Šie virsraksti nāk no '+b.editors+' redakcijām. Tas ļauj salīdzināt, kā vienu un to pašu tematu atspoguļo dažādi izdevumi.'+example(next)],
  ['Ziņas, par kurām rakstīja visvairāk redakciju',
   (wide.length===1?'Plašākais avotu loks bija tematam “'+wide[0].label+'”.':'Pēc avotu skaita pirmo vietu dalīja '+join(wide.map(t=>'“'+t.label+'”'))+'.')+' Lielākais pārstāvēto redakciju skaits vienā tematā bija '+breadth[0].editors+'. Vairāki viena portāla atjauninājumi par vienu un to pašu notikumu šo rādītāju nepalielina.',
   'Temats “'+c.label+'” veidoja '+percent(c.count,data.count)+' no izlases un bija atrodams '+c.editors+' redakciju virsrakstos.'+example(third)+
   (extra.length?' Citi salīdzinājumā iekļautie temati pēc pieminējumu skaita bija '+join(extra.map(t=>'“'+t.label+'” ('+t.count+')'))+'.':'')]];
 if(changes.length&&data.count>earlier.count){
  const [key,was,total]=changes[0];
  body.push(['Izmaiņas pēdējās trijās stundās',
   'No plkst. '+hour(data.last-3*H)+' līdz '+hour(data.last)+' izlase papildinājās ar '+(data.count-earlier.count)+' atšķirīgiem virsrakstiem. No tematiem, kas abos salīdzinājuma brīžos bija pirmajā sešniekā, visvairāk pieminējumu klāt nāca tematam “'+key+'”.',
   'Līdz plkst. '+hour(data.last-3*H)+' šo tematu pieminēja '+was+' virsrakstos. Tagad kopējais skaits ir '+total+'. Ja viens notikums dienas gaitā attīstās, katra tā jaunā detaļa var kļūt par atsevišķu ziņu.']);
 }
 const tagged=(r,t)=>r.topics.includes(t.label);
 const titles=t=>samples.filter(r=>tagged(r,t));
 const clock=at=>hour(at);
 const timeline=t=>titles(t).map(r=>r.at).sort((x,y)=>x-y);
 const ta=timeline(a),tb=timeline(b);
 const share=(n,d)=>percent(n,d);
 const common=samples.filter(r=>tagged(r,a)&&tagged(r,b)).length;
 const main=samples.filter(r=>[a,b,c].some(t=>tagged(r,t)));
 const pair=main.filter(r=>[a,b,c].filter(t=>tagged(r,t)).length>=2);
 const all=samples.filter(r=>r.topics.length);
 const none=samples.length-all.length;
 const sorted=samples.slice().sort((x,y)=>x.at-y.at);
 const half=Math.floor(sorted[Math.floor(samples.length/2)].at/60000)*60000;
 const early=sorted.filter(r=>r.at<half),late=sorted.filter(r=>r.at>=half);
 const labels=[a,b,c].map(t=>'“'+t.label+'”');
 const buckets=new Map();
 for(const r of samples){
  const k=Math.floor(r.at/H)*H;
  if(!buckets.has(k))buckets.set(k,[]);
  buckets.get(k).push(r);
 }
 const busiest=[...buckets.entries()].sort((a,b)=>b[1].length-a[1].length||a[0]-b[0])[0];
 const lastHour=Math.floor(data.last/H)*H;
 const span=t=>t[0]===t.at(-1)?'plkst. '+clock(t[0]):'laikā no plkst. '+clock(t[0])+' līdz '+clock(t.at(-1));
 const howMany=(group,t)=>group.filter(r=>tagged(r,t)).length;
 const breadthOf=group=>new Set(group.map(r=>r.family)).size;
 body.push(['Aktīvākā ziņu stunda',
  `Pirmais šīs dienas virsraksts mūsu izlasē datēts ar plkst. ${clock(sorted[0].at)}. Temats “${a.label}” tajā atrodams ${span(ta)}, bet temats “${b.label}” parādījās ${span(tb)}. Tie ir publicēšanas laiki mediju plūsmās. Pēc tiem nevar spriest, kurš žurnālists par notikumu uzzināja pirmais.`,
  `Visvairāk ierakstu vienā pulksteņa stundā uzskaitījām no plkst. ${clock(busiest[0])} līdz ${clock(busiest[0]+H)}. Šajā intervālā izlasē nonāca ${heads(busiest[1].length)} jeb ${share(busiest[1].length,data.count)} no kopskaita. Pārstāvēto redakciju skaits šajā stundā bija ${breadthOf(busiest[1])}. ${busiest[0]===lastHour?'Pēdējā stunda vēl nav beigusies.':'Stundu, kurā publicēta pēdējā ziņa, pagaidām redzam tikai daļēji.'}`,
  `Cik liela nozīme šajā stundā bija biežāk aplūkotajam tematam? Uz “${a.label}” attiecās ${howMany(busiest[1],a)} no ${busiest[1].length} virsrakstiem. Tajā pašā laikā temats ${mentions(busiest[1],b)}, savukārt temats ${mentions(busiest[1],c)}.`]);
 if(early.length&&late.length){
  const earlyA=howMany(early,a),lateA=howMany(late,a);
  body.push(['Tematu īpatsvars dienas sākumā un jaunākajās ziņās',
   `Lai salīdzinātu dienas sākumu ar jaunākajām publikācijām, atrodam laiku, kad ziņu virknē sasniegta aptuveni puse ierakstu. Šoreiz tā ir minūte plkst. ${clock(half)}. Visus ierakstus ar tādu pašu laiku kā viduspunktā ieskaitām otrajā grupā, tādēļ grupas var būt atšķirīga lieluma.`,
   `Agrākajā grupā bija ${heads(early.length)}, no tiem uz “${a.label}” attiecās ${earlyA} jeb ${share(earlyA,early.length)}. Vēlākajā grupā šī tēma bija sastopama ${lateA} no ${late.length} virsrakstiem jeb ${share(lateA,late.length)}. Par tematu “${b.label}” šie paši īpatsvari bija attiecīgi ${share(howMany(early,b),early.length)} un ${share(howMany(late,b),late.length)}.`,
   `Pirmajā grupā pārstāvēto redakciju skaits bija ${breadthOf(early)}, otrajā grupā ${breadthOf(late)}. Dienas gaitā var mainīties gan ziņu temati, gan to portālu loks, kuri konkrētajā brīdī publicē biežāk. Šo divu grupu salīdzinājums tādēļ raksturo tieši šīs dienas izlasi.`]);
 }
 body.push(['Trīs vadošo tematu pārklāšanās',
  `Vienkārši saskaitot trīs pirmās pozīcijas, iegūstam ${a.count+b.count+c.count} pieminējumus. Ja katru virsrakstu atstājam tikai vienu reizi, ${join(labels)} kopā aptver ${main.length} dažādus virsrakstus jeb ${share(main.length,data.count)} no šīs dienas izlases. Pārstāvēto redakciju skaits visiem trim tematiem kopā ir ${breadthOf(main)}.`,
  `${pair.length?"Vismaz divi no šiem trim tematiem vienlaikus bija minēti "+loc(pair.length)+".":"Katrs no trim tematiem parādījās atsevišķi."} ${common?'Abus visbiežāk minētos tematus vienkopus atradām '+loc(common)+'.':pair.length?'Abi pirmie temati šoreiz nebija sastopami kopā nevienā virsrakstā.':''} ${main.length===a.count+b.count+c.count?'Līdz ar to šo trīs grupu īpatsvarus šoreiz var saskaitīt, rēķinoties ar noapaļošanu.':'Tieši šī pārklāšanās izskaidro atšķirību starp pieminējumu un atsevišķo ziņu virsrakstu skaitu.'}`,
  `Ārpus pirmo trīs tematu loka palika ${heads(data.count-main.length)}. No tiem vismaz vienu citu atpazīstamu tematu varēja noteikt ${all.length-main.length} gadījumos. Pārējiem ${none} mūsu sarakstā nebija atbilstošas pazīmes. Šajā daļā var palikt, piemēram, virsraksts ar cilvēka vārdu, ja izdevums attiecīgo sporta veidu nosauc tikai ievadā.`]);
 // Count distinct publication hours separately from the number of articles.
 const active=t=>[...buckets].filter(([,rs])=>howMany(rs,t)>0).map(([at])=>at).sort((x,y)=>x-y);
 const hot=t=>[...buckets].map(([at,rs])=>[at,howMany(rs,t)]).sort((x,y)=>y[1]-x[1]||x[0]-y[0])[0];
 const times=[a,b,c].map(t=>({...t,hours:active(t),peak:hot(t)}));
 const freq=t=>form(t.hours.length,'stundā','stundās');
 const timesA=times[0],timesB=times[1],timesC=times[2];
 const cross=timesA.hours.filter(t=>timesB.hours.includes(t)&&timesC.hours.includes(t));
 const top=timesA.peak,rest=a.count-top[1];
 const latest=t=>t.hours.at(-1);
 const outside=samples.filter(x=>x.at<top[0]||x.at>=top[0]+H);
 const otherCount=howMany(outside,b);
 body.push(['Temati, pie kuriem redakcijas atgriezās dienas gaitā',
  `Ja ziņas pārskata tikai dažas reizes dienā, iespaidu par svarīgākajiem notikumiem var ietekmēt pat tas, cikos atvērts portāls. Tāpēc saskaitījām, cik dažādās pulksteņa stundās pienāca vismaz viena ziņa par katru no trim biežākajiem tematiem. Pavisam izlasē ziņas publicētas ${form(buckets.size,'stundā','stundās')}. Vairākas publikācijas ar dažu minūšu starpību vienas stundas robežās šajā aprēķinā dod vienu atzīmi.`,
  `Tematu “${a.label}” pamanījām ${freq(timesA)}, “${b.label}” parādījās ${freq(timesB)}, bet “${c.label}” bija lasāms ${freq(timesC)}. ${cross.length?'Visi trīs bija pārstāvēti '+form(cross.length,'stundā','stundās')+'. Pēdējā šāda stunda sākās plkst. '+clock(cross.at(-1))+'.':'Nebija nevienas stundas, kad izlasē varētu atrast visus trīs tematus reizē.'} Te pietiek arī ar atsevišķām publikācijām par pilnīgi dažādiem notikumiem.`,
  `Īpaši var izdalīt stundu, kas sākās plkst. ${clock(top[0])}. Tolaik tematu “${a.label}” pieminēja ${loc(top[1])}. Tā ir lielākā šā temata publikāciju kopa vienas stundas robežās jeb ${share(top[1],a.count)} no tā kopskaita. Ja vienādu rezultātu sasniedz vairākkārt, salīdzinājumam izvēlamies pirmo šādu stundu.`,
  `Atstājot šo stundu ārpus aprēķina, var pārbaudīt, vai abu pirmo vietu secību izšķīris viens īss ziņu pieplūdums. Pārējā laikā tematam “${a.label}” atbilst ${heads(rest)}, tematam “${b.label}” atbilst ${heads(otherCount)}. ${rest===otherCount?'Abu tematu pieminējumu skaits izlīdzinās.':rest>otherCount?'Arī tad pirmais temats paliek priekšā otrajam.':'Šādā salīdzinājumā otrais temats apsteidz pirmo.'} ${latest(timesA)===latest(timesB)?'Pēdējās abu tematu ziņas izlasē publicētas vienā stundā.':'No šiem diviem tematiem vēlāk ziņu virsrakstos parādījās “'+(latest(timesA)>latest(timesB)?a:b).label+'”.'}`]);
 const repeat=group=>{
  const n=new Map();
  for(const r of group)n.set(r.family,(n.get(r.family)||0)+1);
  return Math.max(...n.values());
 };
 const k=repeat(titles(a)),m=repeat(titles(b));
 body.push(['Vai daudz ziņu nozīmē daudz neatkarīgu avotu?',
  `Tematā “${a.label}” lielākais vienas redakciju grupas pienesums ir ${heads(k)} jeb ${share(k,a.count)} no šīs tēmas kopskaita. Pārējās grupas kopā devušas ${a.count-k} virsrakstus. Tematā “${b.label}” lielākais vienas grupas īpatsvars sasniedz ${share(m,b.count)}. Tātad bieži pieminētam tematam var būt gan plašs, gan samērā šaurs avotu loks.`,
  `Lai izsekotu vienam konkrētam stāstam, ir vērts atvērt publikācijas un pārbaudīt, no kurienes nāk sākotnējā informācija. Divi portāli var katrs saviem vārdiem izstāstīt vienu un to pašu aģentūras ziņu. Šādā gadījumā lasītājam ir divi atšķirīgi virsraksti, taču faktu pamatā var būt viens paziņojums.`,
  `Šajā salīdzinājumā parādās temati, kas izlasē minēti vismaz trīs reizes un ir pārstāvēti vismaz divās redakciju grupās. Publicējam ne vairāk kā sešus biežākos. Ja pieminējumu skaits ir vienāds, augstāk ierindojas temats ar plašāku redakciju loku. Temats, kas palicis ārpus šīs atlases, joprojām var būt svarīgs konkrētai pilsētai vai cilvēku grupai.`]);

 const families=new Map();
 for(const x of samples)families.set(x.family,(families.get(x.family)||0)+1);
 const sizes=[...families.values()].sort((a,b)=>b-a);
 body.push(['Divu lielāko mediju grupu daļa izlasē',
  `Aktīvākās mediju grupas kontā ir ${heads(sizes[0])}, kamēr nākamajai pēc apjoma ir ${heads(sizes[1])}. Ja saskaita tikai šo divu grupu publikācijas, iegūst ${percent(sizes[0]+sizes[1],samples.length)} no visiem atlasītajiem virsrakstiem. Pārējām ${sizes.length-2} grupām kopā atliek ${percent(samples.length-sizes[0]-sizes[1],samples.length)}. Daļu starpības var ietekmēt tas, cik lielu daļu izdevuma satura portāls piedāvā publiskajā ziņu plūsmā.`,
  `Vienā rindā ar katras tēmas biežumu tāpēc vērts lasīt arī redakciju skaitu. Ja konkrētam tematam pienāk vēl viena ziņa no jau pārstāvēta portāla, lielāks kļūst tikai pirmais skaitlis. Publikācija ar atšķirīgu virsrakstu no līdz šim nepārstāvētas redakciju grupas palielina abus.`]);
 body.push(['Virsrakstu atlase un aprēķina metode',
  'Pēc atkārtojumu izslēgšanas izlasē palika '+heads(data.count)+'. Skaitām ziņas kopš pusnakts pēc Latvijas laika. Atlase aptver datētus ierakstus no Latvijas mediju plūsmām latviešu un krievu valodā. Vienādus virsrakstus skaitām vienreiz, bet vienas redakcijas valodu versijas apvienojam.',
  'Vienā virsrakstā var būt gan pilsētas vārds, gan svētki vai sporta veids. Šāds virsraksts pieskaitāms vairākiem tematiem. Ja tēmu nosauc tikai pašā rakstā, pēc virsraksta to nevaram ieskaitīt. Tādēļ procentu summu nevar izmantot visu ziņu sadalījuma noteikšanai.']);
 anchors.push(['dienas kopsavilkumā','/zinas/dienas-kopsavilkums/'],['jaunākās ziņas','/zinas/jaunakas/']);
 return {title,slug:'latvijas-mediju-apskats-'+day,lead,body,auto:true,section:'latvija',kicker:'Mediju apskats · '+period,photo:pressPhoto,
  detail:['Pieminējumi un lasītāju interese','Skaitļi rāda, ko izcēluši ziņu veidotāji. Portālu apmeklējumus, lasīšanas ilgumu un meklējumu biežumu no šiem datiem noteikt nevar. Pašus notikumus vari apskatīt dienas kopsavilkumā vai atvērt jaunākās ziņas publicēšanas secībā.'],
  links,anchors,comparison,highlights:[...new Set([loc(a.count),percent(a.count,data.count),percent(b.count,data.count),heads(busiest[1].length),share(main.length,data.count),heads(data.count)])]};
}

export function coverage(db,now){
 if(db.env.EDITION_MODE!=='live')return;
 const hr=+hour(now).slice(0,2),day=dayKey(now);
 if(hr<7)return;
 const key=day+'-'+Math.floor(hr/2);
 if(db.one("SELECT n FROM limits WHERE k='pressSlot'")?.n===key)return;
 const latest=db.one("SELECT n FROM limits WHERE k='pressCheck'")?.n;
 if(latest&&now-latest<20*60000)return;
 db.run("INSERT OR REPLACE INTO limits VALUES('pressCheck',?)",now);
 const rows=db.all('SELECT item FROM entries WHERE at>? AND at<=? ORDER BY at DESC',now-25*H,now).map(x=>JSON.parse(x.item));
 const story=pressReport(rows,now);
 if(!story)return;
 if(db.save(story,'mediji:'+day,Date.now()))db.record('mediji','publicēts');
 db.run("INSERT OR REPLACE INTO limits VALUES('pressSlot',?)",key);
}
