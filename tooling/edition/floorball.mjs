// A finished match has two complementary views on floorball.lv. Cross-check
// the announcement, period totals and complete event log before reporting.
import {clean,H} from './inputs.mjs';
import {dayKey,slugOf} from '../../lib/edition/topics.mjs';

const origin='https://www.floorball.lv';
const months='janvāris februāris marts aprīlis maijs jūnijs jūlijs augusts septembris oktobris novembris decembris'.split(' ');
const cases='janvārī februārī martā aprīlī maijā jūnijā jūlijā augustā septembrī oktobrī novembrī decembrī'.split(' ');
const table=(html,k)=>html.split(' class="'+k+'"')[1]?.split('</table>')[0]||'';
const rows=s=>[...s.matchAll(/<tr(?:\s[^>]*)?>([\s\S]*?)<\/tr>/gi)].map(r=>[...r[1].matchAll(/<td(?:\s[^>]*)?>([\s\S]*?)<\/td>/gi)].map(e=>clean(e[1],145))).filter(t=>t.length);
const roll=(xs,n)=>xs.slice(0,n).reduce((a,b)=>a+b,0);
const pad=n=>String(n).padStart(2,'0');
const valid=s=>s&&/^[\p{L}\p{M}\d /."'()“”–-]{2,62}$/u.test(s);
export function scorecard(html,announcement,at){
 const head=table(html,'tablo');
 const [teams]=rows(head);
 if(!head.includes('Spēle beigusies')||teams?.length!==5)return;
 const meta=head.match(/class="viduslogo"[^>]*>([\s\S]*?)<\/td>/)?.[1]?.split(/<br\s*\/?>/).map(t=>clean(t,94));
 if(meta?.length!==5)return;
 const [league,round,when,,place]=meta;
 const date=when.match(/^(\d{1,2})\. (\p{L}+), (\d{4})$/u);
 if(!date||![league,round,place,teams[0],teams[4]].every(valid)||/U[- ]?\d{1,2}|junior|jaunatn|bērn|skolēn/i.test(league))return;
 const month=months.indexOf(date[2]),match=Date.UTC(+date[3],month,+date[1],12);
 if(month<0||new Date(match).getUTCDate()!==+date[1]||dayKey(match)>dayKey(at)||at-match>8*24*H)return;
 const line=rows(table(html,'goals_shots'));
 if(line.length!==2)return;
 const data=[];
 for(const [i,values] of line.entries()){
  if(values.length!==5||values[0]!==teams[i*4])return;
  const pairs=values.slice(1).map(t=>t.match(/^(\d{1,2})\s*\((\d{1,3})\)$/));
  if(!pairs.every(Boolean))return;
  const goals=pairs.map(t=>+t[1]),shots=pairs.map(t=>+t[2]);
  const g=goals.pop(),s=shots.pop();
  if(roll(goals)!==g||roll(shots)!==s||g!==Number(teams[1+2*i])||!s||goals.some((n,j)=>n>shots[j]))return;
  data.push({name:values[0],goals,shots,g,s,ratio:(100*g/s).toLocaleString('lv-LV',{maximumFractionDigits:1})+' %'});
 }
 const [home,away]=data,score=(a,b)=>a+':'+b;
 if(home.g===away.g||![score(home.g,away.g),score(away.g,home.g)].some(t=>new RegExp('(?:^|\\D)'+t+'(?:\\D|$)').test(announcement)))return;
 const players=new Map(),events=[],totals=[0,0],byPeriod=[[0,0,0],[0,0,0]];
 for(const [time,type,result,author] of rows(table(html,'event_list'))){
  if(!/^Vārti(?: |$)/.test(type))continue;
  if(!/^[0-5]\d:[0-5]\d$/.test(time)||!author)return;
  const second=+time.slice(0,2)*60 + +time.slice(3);
  const [a,b]=result.split(/\s*-\s*/).map(Number);
  const side=a===totals[0]+1?0:1;
  totals[side]++;
  if(result.split('-').length!==2||a!==totals[0]||b!==totals[1]||second<(events.at(-1)?.second||0))return;
  byPeriod[side][Math.floor(second/1200)]++;
  const player=author.split('(')[0].replace(/^#\d+\s*/,'').trim();
  if(!/^[\p{L}\p{M} .'-]{4,60}$/u.test(player))return;
  if(players.has(player)&&players.get(player)!==side)return;
  players.set(player,side);
  events.push({time,second,side,player,score:score(a,b)});
 }
 if(events.length<4||byPeriod.some((row,i)=>row.some((n,p)=>n!==data[i].goals[p])))return;
 return {match,league,round,place,date:+date[1]+'. '+cases[month],iso:date[3]+'-'+pad(month+1)+'-'+pad(+date[1]),home,away,events};
}
function series(events){
 let best=[],run=[];
 for(const goal of events){
  if(run.length&&run[0].side!==goal.side)run=[];
  run.push(goal);
  if(run.length>best.length)best=run;
 }
 return best;
}
export function matchReport(story,sheet,link){
 const {home:h,away:a,events,league,round,date,iso,place}=sheet;
 const outcome=h.g>a.g?[h,a]:[a,h], [win,loss]=outcome;
 const score=win.g+':'+loss.g,order=h.g+':'+a.g;
 const first=events[0],last=events.at(-1),run=series(events),side=[h,a],prior=events.at(-2);
 const by=n=>roll(h.goals,n)+':'+roll(a.goals,n);
 const part=n=>h.goals[n]+':'+a.goals[n];
 const sums=events.reduce((map,e)=>map.set(e.player,(map.get(e.player)||0)+1),new Map());
 const sorted=[...sums].sort((p,q)=>q[1]-p[1]);
 const most=sorted.filter(t=>t[1]===sorted[0][1]);
 const shotSide=h.s>a.s?h:a,even=h.s===a.s;
 const compare=even?'Abām komandām protokolā ir vienāds metienu skaits.':
  'Biežāk pa vārtiem meta “'+shotSide.name+'”. Metienu skaita starpība bija '+Math.abs(a.s-h.s)+'.';
 const pressure=win.s<loss.s?'Kāpēc metienu pārsvars nenesa uzvaru?':'Cik bieži metiens beidzās ar vārtu guvumu?';
 const finalDiff=(h.g-a.g)-(roll(h.goals,2)-roll(a.goals,2));
 const names=new Intl.ListFormat('lv-LV').format(most.map(t=>t[0]));
 const leaderboard=sorted[0][1]===1?'Katram vārtu guvumam šajā spēlē bija cits autors.':
  most.length===1?'Visvairāk vārtu šajā mačā guva '+names+' ('+sorted[0][1]+').':
  'Rezultatīvāko vārtu guvēju saraksta galvgalī ir '+names+'. Katrs no viņiem guva '+sorted[0][1]+' vārtus.';
 const heading='“'+win.name+'” ar '+score+' pārspēj komandu “'+loss.name+'”';
 const links=[[story.url,'Latvijas Florbola savienība · spēles apskats'],[link,'Oficiālais spēles protokols']];
 const body=[
  ['Pirmie vārti un rezultāts līdz pārtraukumam',
   'Pirmais vārtu guvums fiksēts spēles laikā '+first.time+'. Vārtus guva '+first.player+' (“'+side[first.side].name+'”), un uz tablo parādījās '+first.score+'. Pirmajā pārtraukumā rezultāts bija '+by(1)+'.',
   'Spēles norises vieta bija '+place+'. Latvijas Florbola savienības protokolā vispirms norādīta mājiniece “'+h.name+'”, pēc tam viesu komanda “'+a.name+'”. Šādā secībā zemāk lasāmi arī abu komandu rādītāji.'],
  ['Spēles gaita pa trešdaļām',
   'Pirmajā periodā metienu attiecība bija '+h.shots[0]+':'+a.shots[0]+', bet vārtu attiecība '+part(0)+'. Otrā perioda rezultāts atsevišķi bija '+part(1)+'. Pēc četrdesmit minūtēm abu periodu kopējais rezultāts bija '+by(2)+'.',
   'Pēdējās divdesmit minūtēs “'+h.name+'” izdarīja '+h.shots[2]+' metienus, “'+a.name+'” atbildēja ar '+a.shots[2]+' metieniem. Periods noslēdzās ar '+part(2)+'. '+(finalDiff===0?'Komandu savstarpējā vārtu starpība šajā nogrieznī palika nemainīga.':'Šis nogrieznis veiksmīgāks bija komandai “'+side[finalDiff>0?0:1].name+'”.')],
  ['Garākā vārtu sērija',
   run.length>1?'Garākajā sērijā komanda “'+side[run[0].side].name+'” guva vārtus '+run.length+' reizes pēc kārtas. Sērijas sākumā izcēlās '+run[0].player+' ('+run[0].time+', '+run[0].score+'). To pabeidza '+run.at(-1).player+' ('+run.at(-1).time+', '+run.at(-1).score+').':'Komandas vārtus guva pārmaiņus. Neviena no tām ne reizi nespēja gūt divus vārtus pēc kārtas.',
   leaderboard+' Šajā salīdzinājumā skaitīti tikai gūtie vārti. Spēlētāju punktu ailē ieskaita arī rezultatīvās piespēles.'],
  [pressure,compare+' Kopumā “'+h.name+'” izdarīja '+h.s+' metienus un realizēja '+h.ratio+', bet “'+a.name+'” izdarīja '+a.s+' metienus un realizēja '+a.ratio+'.',
   'Precizitāti aprēķina, dalot gūto vārtu skaitu ar komandas metienu skaitu. Komandai “'+win.name+'” šoreiz tie bija '+win.g+' trāpījumi no '+win.s+' metieniem. Katras trešdaļas datus var pārbaudīt spēles protokola tabulā zem abu komandu sastāviem.']
 ];
 const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
 const pct=(n,d)=>(100*n/d).toLocaleString('lv-LV',{maximumFractionDigits:1})+' %';
 const wid=win===h?0:1;
 const ledger=events.map(t=>{
  const [x,y]=t.score.split(':').map(Number);
  return {...t,margin:x-y};
 });
 const opening={second:0,score:'0:0',margin:0,time:'00:00'};
 const spans=[opening,...ledger].map((e,i)=>({...e,until:events[i]?.second??3600,duration:(events[i]?.second??3600)-e.second}));
 const longest=spans.reduce((a,b)=>a.duration>=b.duration?a:b);
 const bestMargin=ledger.reduce((a,b)=>Math.abs(a.margin)>=Math.abs(b.margin)?a:b);
 const timeInFront=sign=>spans.filter(r=>Math.sign(r.margin)===sign).reduce((n,t)=>n+t.duration,0);
 const equal=ledger.filter(r=>r.margin===0);
 const taken=equal.at(-1)||opening;
 const decisive=ledger[ledger.findLastIndex(e=>e.margin===0)+1];
 const clinch=ledger.filter(e=>e.side===wid)[loss.g];
 const behind=timeInFront(wid?1:-1);
 const minuteCounts=Array.from({length:6},(_,i)=>ledger.filter(e=>Math.floor(e.second/600)===i));
 const busiest=minuteCounts.reduce((a,b)=>a.length>=b.length?a:b);
 const start=minuteCounts.indexOf(busiest)*600;
 const during=(from,to)=>ledger.filter(e=>e.second>=from&&e.second<to);
 const at=t=>ledger.filter(e=>e.second<t).at(-1)||opening;
 const byHalf=during(0,1800);
 const recount=list=>list.map(e=>e.player+' ('+e.time+', '+e.score+')').join(', ');
 const chances=side.map(t=>t.shots.map((n,i)=>n>0?pct(t.goals[i],n):null));
 const totals=h.goals.map((g,i)=>g+a.goals[i]);
 const maxPeriod=totals.indexOf(Math.max(...totals));
 const rounds=['pirmajā','otrajā','trešajā'];
 body.splice(2,0,['Izšķirošie vārti un vadībā pavadītais laiks',
  (equal.length?
    `Pēc pirmajiem vārtiem neizšķirts uz tablo atgriezās ${equal.length} ${equal.length===1?'reizi':'reizes'}. Pēdējo reizi līdzsvaru panāca ${taken.player}, kad spēles pulkstenis rādīja ${taken.time} un rezultāts kļuva ${taken.score}.`:
    `Pēc pirmajiem vārtiem rezultāts vairs nebija neizšķirts. “${win.name}” bija vadībā no pirmā rezultatīvā metiena līdz pat beigu signālam.`)+
    ` Vārtus, pēc kuriem komanda “${win.name}” vadību vairs neatdeva, guva ${decisive.player} (${decisive.time}). Tobrīd rezultāts kļuva ${decisive.score} un līdz spēles beigām bija atlicis ${clock(3600-decisive.second)}.`,
  (decisive===clinch?
    `Tieši šis metiens deva uzvarētājiem arī par vieniem vārtiem vairāk, nekā pretinieki spēja gūt visas spēles laikā.`:
    `Ja skatās uz beigu rezultātu, izceļams vēl viens metiens. “${loss.name}” visā mačā guva ${loss.g} vārtus. Pārsniegt šo skaitu uzvarētājiem izdevās spēles laikā ${clinch.time}, kad ${clinch.player} panāca ${clinch.score}.`)+
    ' Vārtu secība ļauj nošķirt brīdi, kad komanda ieguva izšķirošo pārsvaru, no brīža, kad tā jau bija sasniegusi uzvarai nepieciešamo vārtu skaitu.',
  `Saskaitot spēles nogriežņus starp rezultāta izmaiņām, “${win.name}” vadībā pavadīja ${clock(timeInFront(wid?-1:1))} no 60 minūtēm. ${behind?'Pretinieki priekšā bija '+clock(behind)+'.':'Pretiniekiem nevienā brīdī nebija pārsvara.'} Neizšķirts saglabājās kopumā ${clock(timeInFront(0))}. Šeit un turpmāk spēles laiks rakstīts minūtēs un sekundēs, starp periodiem aizvadītās pauzes tajā neietilpst.`]);
 body.push(['Rezultatīvākās desmit minūtes',
  `Sadalot maču sešos vienāda garuma posmos, viens no rezultatīvākajiem bija no ${clock(start)} līdz ${clock(start+600)}. Šajā laikā komandas kopā guva ${busiest.length} vārtus jeb ${pct(busiest.length,events.length)} no visiem spēlē gūtajiem. Nogrieznis sākās pie rezultāta ${at(start).score} un beidzās ar ${at(start+600).score}.`,
  (busiest.length<=6?'Rezultātu šajā posmā mainīja '+recount(busiest)+'.':
   `Šā posma pirmais vārtu guvējs bija ${busiest[0].player}, bet pēdējais rezultatīvais metiens tajā padevās ${busiest.at(-1).player}.`)+
  ' Vārtus, kas gūti precīzi uz desmit minūšu robežas, ieskaitām nākamajā nogrieznī. Ja vienāds skaits vārtu gūts vairākos posmos, salīdzinājumam izvēlēts agrākais.',
  `Ilgākais posms bez vārtu guvuma bija ${clock(longest.duration)}. Tas sākās ${longest.time} pie rezultāta ${longest.score} un turpinājās līdz ${clock(longest.until)}. Lielākais pārsvars spēlē sasniedza ${Math.abs(bestMargin.margin)===1?'vienu vārtu tiesu':Math.abs(bestMargin.margin)+' vārtus'}. Pirmoreiz šādu pārsvaru ieguva “${side[bestMargin.margin>0?0:1].name}”, kad ${bestMargin.player} panāca ${bestMargin.score} (${bestMargin.time}).`]);
 const both=n=>h.shots[n]+a.shots[n];
 const peak=[0,1,2].sort((i,j)=>both(j)-both(i))[0];
 const against=team=>team.s-team.g;
 const halfScore=at(1800).score;
 const cut=events.filter(e=>e.second>=3000);
 const scored=(s,n)=>'“'+s.name+'” '+(n?'guva vārtus '+times(n):'neguva vārtus');
 const times=n=>n+' '+(n%10===1&&n%100!==11?'reizi':'reizes');
 body.push(['Metienu precizitāte pa periodiem',
  `Visvairāk metienu abas komandas kopā izdarīja ${rounds[peak]} trešdaļā. Protokolā pie mājiniekiem reģistrēti ${h.shots[peak]} metieni, viesiem ${a.shots[peak]}. Šis periods vien aptvēra ${pct(both(peak),h.s+a.s)} no visiem mača metieniem. No tiem vārtos nonāca ${totals[peak]}.`,
  `Visvairāk vārtu komandas guva ${rounds[maxPeriod]} trešdaļā (${part(maxPeriod)}). ${maxPeriod===peak?'Tā reizē bija arī trešdaļa ar lielāko metienu skaitu.':'Rezultatīvākajā trešdaļā pietika ar '+both(maxPeriod)+' metieniem, lai gūtu '+totals[maxPeriod]+' vārtus.'} ${side.map((t,i)=>chances[i][maxPeriod]?'Komandas “'+t.name+'” metienu precizitāte šajā periodā bija '+chances[i][maxPeriod]+'.':'Komandai “'+t.name+'” šajā periodā nav reģistrēts neviens metiens.').join(' ')}`,
  `Cik metienu nedeva vārtu guvumu? Komandai “${h.name}” šādu mēģinājumu bija ${against(h)}, bet komandai “${a.name}” to bija ${against(a)}. Ar šo starpību vien nepietiek, lai novērtētu konkrēta vārtsarga spēli. Spēles kopējā metienu bilance nerāda, kurš vārtsargs konkrētajā brīdī atradās laukumā un no kāda attāluma izdarīti metieni.`]);
 body.push(['Pēdējās desmit minūtes',
  `Spēles vidū pēc 30 minūtēm uz tablo bija ${halfScore}. Pirmajā pusē komandas bija guvušas ${byHalf.length} vārtus, otrajā pusē sekoja vēl ${events.length-byHalf.length}. Kad līdz pamatlaika beigām bija palikušas desmit minūtes, rezultāts bija ${at(3000).score}.`,
  (cut.length?`Šajās pēdējās desmit minūtēs ${scored(h,cut.filter(e=>e.side===0).length)}, savukārt ${scored(a,cut.filter(e=>e.side===1).length)}.`:
   `Atlikušajā laikā nevienai no komandām rezultātu mainīt neizdevās. Jau pirms pēdējo desmit minūšu sākuma bija sasniegts galīgais rezultāts.`)+
   ` No pēdējā vārtu guvuma līdz spēles beigām pagāja ${clock(3600-last.second)}. Komandas “${win.name}” daļa no visiem šajā mačā gūtajiem vārtiem bija ${pct(win.g,events.length)}.`]);

 const bySide=side.map((_,i)=>sorted.filter(([player])=>events.some(e=>e.side===i&&e.player===player)));
 const countPlayers=n=>n+' '+(n%10===1&&n%100!==11?'spēlētājs':'spēlētāji');
 const solo=sorted.filter(([,n])=>n===1).length;
 const others=sorted.filter(([,n])=>n>1);
 const core=events.filter(e=>most.some(([player])=>player===e.player));
 const namesIn=i=>new Intl.ListFormat('lv-LV').format(bySide[i].slice(0,4).map(([name,n])=>name+' ('+n+')'));
 body.splice(4,0,['Rezultatīvākie vārtu guvēji',
  `Abu komandu vārtu guvēju kopskaits ir ${sorted.length}. Ar vienu vārtu guvumu spēli pabeidza ${countPlayers(solo)}. ${others.length?'Divus vai vairāk vārtus guva '+countPlayers(others.length)+'. Tā kopā izdevās gūt '+(events.length-solo)+' no '+events.length+' rezultatīvajiem metieniem.':'Atkārtoti izcelties šajā spēlē neizdevās nevienam.'} Mājiniekiem vārtus guva ${countPlayers(bySide[0].length)}, viesiem ${countPlayers(bySide[1].length)}.`,
  side.map((t,i)=>t.g?'Komandas “'+t.name+'” '+(bySide[i].length>4?'četri rezultatīvākie spēlētāji vārtu guvēju sarakstā ir ':'vārtu guvēju sarakstu veido ')+namesIn(i)+'.':'Komanda “'+t.name+'” šoreiz palika bez vārtu guvumiem.').join(' ')+
  ' Iekavās blakus uzvārdam ir gūto vārtu skaits. Vienāda rezultāta gadījumā spēlētāji sakārtoti pēc tā, kurš šajā mačā izcēlās agrāk.',
  `${most.length===1?'Vārtu guvēju saraksta līdera':'Visu pirmo vietu dalījušo spēlētāju'} daļa no mača rezultāta ir ${pct(core.length,events.length)}. Katrā no trim periodiem šie spēlētāji guva attiecīgi ${[0,1,2].map(i=>core.filter(e=>Math.floor(e.second/1200)===i).length).join(", ")} vārtus. Šāds sadalījums parāda, kurā mača posmā vārtu guvēju saraksta augšgalā esošie spēlētāji tieši mainīja rezultātu.`]);

 const turns=events.slice(1).map((after,i)=>({after,before:events[i],seconds:after.second-events[i].second}));
 const replies=turns.filter(pair=>pair.after.side!==pair.before.side);
 const quickest=pairs=>pairs.slice().sort((p,q)=>p.seconds-q.seconds)[0];
 const closest=quickest(turns);
 const reply=quickest(replies);
 const describe=({before,after,seconds})=>`Kad spēles pulkstenis rādīja ${before.time}, vārtus guva ${before.player}, panākot rezultātu ${before.score}. Nākamais ieraksts vārtu guvumu sarakstā ir pie atzīmes ${after.time}. Toreiz bumbiņu vārtos raidīja ${after.player}, un rezultāts kļuva ${after.score}. Starp abiem metieniem pagāja ${clock(seconds)} pēc spēles pulksteņa.`;
 const consecutive=turns.length-replies.length;
 const intervals=turns.map(t=>t.seconds).sort((x,y)=>x-y);
 const middle=Math.floor((intervals.length-1)/2);
 const samePeriod=turns.filter(p=>Math.floor(p.before.second/1200)===Math.floor(p.after.second/1200));
 const backToBack=turns.filter(p=>p.seconds<=60);
 body.splice(3,0,['Īsākais laiks starp diviem vārtu guvumiem',
  describe(closest)+' '+(closest.after.side===closest.before.side?
    'Abus vārtus šajā īsajā posmā guva komanda “'+side[closest.after.side].name+'”.':
    'Šī bija arī ātrākā atbilde uz pretinieku vārtu guvumu visā mačā.'),
  `Pēc ielaistiem vārtiem tieši nākamajā rezultatīvajā uzbrukumā “${h.name}” guva vārtus ${times(replies.filter(p=>p.after.side===0).length)}, bet “${a.name}” to paveica ${times(replies.filter(p=>p.after.side===1).length)}. ${consecutive?'Vienai un tai pašai komandai piederēja divi secīgi vārtu guvumi '+times(consecutive)+'. Ja komanda guva trīs vārtus pēc kārtas, šajā sērijā saskaitīti divi šādi pāri.':'Visā mačā komandas vārtus guva pārmaiņus.'}`,
  reply&&reply!==closest?`Visātrāk pēc zaudētiem vārtiem rezultātu savā labā mainīja “${side[reply.after.side].name}”. ${describe(reply)}`:
    `Skatoties tikai uz brīžiem, kad pēc precīza metiena rezultāts atkal mainījās ne vēlāk kā pēc minūtes, protokolā atrodam šādu gadījumu skaitu: ${backToBack.length}. Šajā laikā skaitām gan tās pašas komandas vārtus, gan pretinieku atbildi.`,
  `Ātri atspēlēt vienus vārtus un panākt neizšķirtu ir divas dažādas lietas. ${replies.length?'Šajā mačā uzreiz pēc pretinieku vārtu guvuma rezultātu izdevās izlīdzināt '+times(replies.filter(p=>p.after.score.split(':')[0]===p.after.score.split(':')[1]).length)+'. Pavisam pretinieku vārtu guvumam ar precīzu metienu atbildēja '+times(replies.length)+'.':'Šajā mačā visas rezultatīvās epizodes piederēja vienai komandai.'}`,
  `Atsevišķi var aplūkot epizodes, kad nākamie vārti pēc precīza metiena tika gūti tajā pašā periodā. ${samePeriod.length?'Šādā spēles posmā vismazāk laika starp vārtiem bija '+clock(quickest(samePeriod).seconds)+'. Toreiz pēc rezultāta '+quickest(samePeriod).before.score+' sekoja '+quickest(samePeriod).after.score+'.':'Šādu epizožu nebija.'} Līdzjutējam, kurš spēli vēro klātienē, divi precīzi metieni dažādās trešdaļās pat pie tādas pašas laika starpības protokolā būtu jāgaida ilgāk.`,
  `Pavisam spēlē salīdzinājām ${turns.length} laika intervālus starp vārtu guvumiem. Viena perioda robežās ietilpa ${samePeriod.length} no tiem. Sakārtojot starpbrīžus no īsākā līdz garākajam, rindas vidū ${intervals.length%2?'ir '+clock(intervals[middle]):'atrodas '+clock(intervals[middle])+' un '+clock(intervals[middle+1])}. Laiku līdz pirmajiem vārtiem un no pēdējiem vārtiem līdz beigu signālam te neskaita. Spēles minūtes un sekundes neietver atpūtu starp periodiem.`]);
 return {title:heading,section:'sports',beat:'florbols',kicker:league+' · '+round,auto:true,announced:story.at,photo:'foto-florbols',
  slug:slugOf('florbols '+h.name+' '+a.name+' '+iso),links,
  lead:date+' aizvadītajā florbola spēlē “'+win.name+'” ar '+score+' uzvarēja komandu “'+loss.name+'”. '+(win.s<loss.s?'Uzvarētāji pa vārtiem meta retāk, toties precīzāk.':even?'Metienu skaits abām komandām bija vienāds.':'Uzvarētājiem bija pārsvars arī metienu skaita ziņā.')+' Abas komandas kopā izdarīja '+(h.s+a.s)+' metienus un guva '+events.length+' vārtus.',
  comparison:{after:2,numeric:true,caption:'Vārti un metieni pa trešdaļām. Iekavās norādīts metienu skaits.',
   columns:['Komanda','1.','2.','3.','Kopā'],rows:side.map(t=>[t.name,...t.goals.map((g,i)=>g+' ('+t.shots[i]+')'),t.g+' ('+t.s+')'])},
  body,detail:['Spēles pēdējie vārti','Vēl spēles laikā '+prior.time+' rezultāts bija '+prior.score+'. Pēdējos vārtus guva '+last.player+' ('+last.time+'), panākot '+order+'. Visu vārtu autorus Latvijas Florbola savienība norāda līdzās precīzam spēles laikam. Citus maču apskatus meklē florbola ziņās vai atver visu sporta sadaļu.'],
  highlights:[score,first.player,win.ratio,'Pēdējos vārtus guva '+last.player],
  anchors:[['Latvijas Florbola savienība',0],['spēles protokola tabulā',1],['florbola ziņās','/zinas/sports/florbols/'],['sporta sadaļu','/zinas/sports/']]};
}
export async function officialMatch(row,download){
 if(row.source!=='floor'||row.section!=='sports'||!/^https:\/\/www\.floorball\.lv\/lv\/20\d\d\/jaunumi\/id\/\d+\/[a-z0-9-]+$/.test(row.url))return null;
 const html=await download(row.url);
 const links=[...new Set([...html.matchAll(/href="(\/lv\/20\d\d\/proto\/\d+-[a-z0-9-]+)"/gi)].map(m=>m[1]))];
 if(links.length!==1)return null;
 const url=origin+links[0];
 const data=scorecard(await download(url),row.intro,row.at);
 if(!data||dayKey(data.match)>dayKey(row.at)||row.at-data.match>8*24*H)return null;
 const story=matchReport(row,data,url);
 return story.title.length<=119&&story.slug.length<=105?story:null;
}
