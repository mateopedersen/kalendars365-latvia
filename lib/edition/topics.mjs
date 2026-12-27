export const sections={
 jaunakas:'Jaunākās','dienas-kopsavilkums':'Dienas kopsavilkums',
 latvija:'Latvija',novadi:'Novadi',pasaule:'Pasaule',ukraina:'Karš Ukrainā',drosiba:'Drošība',
 ekonomika:'Ekonomika',sabiedriba:'Sabiedrība',sports:'Sports',satiksme:'Satiksme',
 zinatne:'Zinātne',tehnologijas:'Tehnoloģijas',kultura:'Kultūra',izklaide:'Izklaide un cilvēki',izglitiba:'Izglītība',
 vide:'Vide',veseliba:'Veselība',laikapstakli:'Laikapstākļi','brivais-laiks':'Brīvais laiks',svetki:'Svētki'
};
export const beats={
 hokejs:'Hokejs',basketbols:'Basketbols',nba:'NBA',futbols:'Futbols',handbols:'Handbols',volejbols:'Volejbols',florbols:'Florbols',
 biatlons:'Biatlons','renes-sports':'Renes sports','ziemas-sports':'Ziemas sports',teniss:'Teniss',
 vieglatletika:'Vieglatlētika',peldesana:'Peldēšana','motoru-sports':'Motoru sports',ritenbrauksana:'Riteņbraukšana',
 'cinas-sports':'Cīņas sports',sahs:'Šahs','citi-sporta-veidi':'Citi sporta veidi'
};
export const specials=['jaunakas','dienas-kopsavilkums'];
export const allTopics={...sections,...beats};
export const hasTopic=s=>Object.hasOwn(allTopics,s);
export const isBeat=s=>Object.hasOwn(beats,s);
export const slugOf=(s='')=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
export const topicUrl=slug=>'/zinas/'+(slug?(isBeat(slug)?'sports/':'')+slug+'/':'');
export const articleUrl=a=>topicUrl(a.section)+a.slug+'/';
export const relatedTo=(a,key)=>a.section===key||a.beat===key||a.tags?.includes(key)||(key==='basketbols'&&a.beat==='nba');
export const timeZone='Europe/Riga';
const keyFmt=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
const clockFmt=new Intl.DateTimeFormat('lv-LV',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dates=new Intl.DateTimeFormat('lv-LV',{timeZone,year:'numeric',month:'long',day:'numeric'});
const small=new Intl.DateTimeFormat('lv-LV',{timeZone,month:'short',day:'numeric'});
export const dayKey=ms=>keyFmt.format(ms);
export const hour=ms=>clockFmt.format(ms).replace('.',':');
export const dayTitle=ms=>dates.format(ms);
export const dayShort=ms=>small.format(ms);
const rules=[
 ['ukraina',/ukrain|ukraiņ|kijiv|kijev|zelensk|donbas|harkiv|ukraі|украин|киев|зеленск/],
 ['sports',/sportist|sporta|hokej|nhl|nba|futbol|bask(et|ets)|florbol|tenis|volejbol|olimpisk|handbol|basketbol|мяч|футбол|хоккей/],
 ['laikapstakli',/laikapst|prognozē laiku|atku[sš]|lietus|puten|sniegput|snigs|nokrišņ|vētra|apledojum|погод|снегоп/],
 ['satiksme',/satiks|autobusu|autoceļ|brauktuv|vilcien|vivi |dzelzceļ|ierobežo.*kustīb|pasažier|рейс|транспорт|дорог/],
 ['drosiba',/valsts aizsardzīb|armij|nato|karavīr|militār|robežsard|policij|угроз|войн|военн|армии/],
 ['zinatne',/zinātn|kosmos|astronom|nas[aā]\b|atklājum|arheolog|science|planet|cosmic|астрон|наук/],
 ['tehnologijas',/digitāl|tehnoloģ|mākslīg.*intelekt|kiber|dro[nņ]|viedtāl|mikroshē|датчик|технолог|гадже/],
 ['veseliba',/slimnī|ārstnie|medicīn|veselīb|vakcīn|grip[au]|infekcij|медиц|врач/],
 ['izglitiba',/skol[āoauē]|student|augstskol|izglīt|pedagog|eksāmen|ученик|школ/],
 ['ekonomika',/ekonom|nodok|darba samaks|muitas|finans|budžet|uzņēm|inflāc|banka|eiro|pabalst|pensij|цен[ыау]|финанс|налог/],
 ['svetki',/ziemassvēt|ziemsvēt|jaunā gada|jaungad|jauno gadu|līgo|jāņ[ui]|рождеств|новы[йм] год/],
 ['izklaide',/eirovīzij|seriāl|šov[usaā]|sarunu šovs|slavenīb|šovbiznes|kinozvaigzn|певиц|звезд[аы]/],
 ['kultura',/māksl|mūzik|kultūr|muzej|teātr|izstād|koncert|kino|фильм|театр|культур/],
 ['vide',/mež[āusi]|dabas|klimat|dzīvniek|lauksaim|enerģij|природ/],
 ['novadi',/novad|pašvaldīb|pagast|daugavpil|liepāj|jelgav|ventspil|валмиер|самоуправлен/],
 ['pasaule',/eirop|asv\b|ārzem|francij|īrij|vācij|anglij|ķīn|итали|европ|сша|росси/],
 ['latvija',/latvij|saeim|ministru kabinet|valsts |латви/]];
const sportRules=[
 ['nba',/\bnba\b/],
 ['hokejs',/hokej|(?:^|\W)(?:nhl|ohl|ahl|iihf)\b|girgenson|хокке|нхл/],['basketbols',/basketbol|nba\b|wnba|bertān|porziņģ|eirolīg|баскетбол/],
 ['florbols',/florbol/],['futbols',/futbol|uefa|fifa|futzāl|premjerlīg|футбол/],['handbols',/handbol|rokasbumb/],['volejbols',/volejbol|pludmales volej/],
 ['biatlons',/biatlon|биатлон/],['renes-sports',/bobslej|skeleton|kamaniņ|renes sport/],['ziemas-sports',/slēpo|snovbord|daiļslido|ātrslido|šorttrek|kērling/],
 ['teniss',/tenis|atp\b|wta\b|ostapenko|теннис/],['vieglatletika',/vieglatl|maraton|sprinter|šķēpme|tāllēk|augstlēk/],
 ['peldesana',/peldētāj|peldēšan|peldbasein/],['motoru-sports',/autosport|motosport|formula 1|f-1\b|rallij|motokros/],
 ['ritenbrauksana',/riteņbrauk|velobrauc|velosport|bmx\b/],['cinas-sports',/boks[uaāse]|cīkstoņ|cīņas sport|mma\b|džudo|karatē/],['sahs',/šah[asuā]|шахмат/]];
export function classify(title,preferred){
 const text=title.toLowerCase(),beat=sportRules.find(([,r])=>r.test(text))?.[0];
 const section=preferred|| (beat?'sports':rules.find(([,r])=>r.test(text))?.[0])||'sabiedriba';
 return {section,...section==='sports'?{beat:beat||'citi-sporta-veidi'}:{}};
}
export const focus={
 nba:'NBA spēļu rezultāti, gaidāmās spēles pēc Latvijas laika un Latvijas basketbolisti Ziemeļamerikā.',
 basketbols:'Latvijas basketbola līgas un kauss, izlases, Latvijas spēlētāji ārzemēs un NBA.',
 handbols:'Latvijas handbola virslīga, Baltijas līga, izlases un Latvijas kausa spēles.',
 'cinas-sports':'Džudo un citi cīņas sporta veidi Latvijā. Sacensības, turnīru rīkotāji un finansējums.',
 saglabatie:'Šeit atradīsi rakstus, kurus saglabāji lasīšanai vēlāk. Saraksts glabājas tikai šīs ierīces pārlūkā.',
 noderigi:'Atbildes uz ikdienas jautājumiem par darbu, mācībām un brīvdienām.',
 futbols:'Latvijas futbols, sieviešu un vīriešu virslīga, telpu futbols un izlases.',
 volejbols:'Latvijas klubi Baltijas līgā, nacionālie turnīri un izlašu spēles.',
 hokejs:'Latvijas izlases, vietējais čempionāts un Latvijas hokejisti ārzemēs.',
 latvija:'Valsts lēmumi, likumu izmaiņas un norises visā Latvijā.',novadi:'Ziņas no Latvijas pilsētām un novadiem, vietējie pakalpojumi un pasākumi.',
 pasaule:'Starptautiskā politika, Eiropa un notikumi citviet pasaulē.',ukraina:'Karš Ukrainā, Latvijas atbalsts un starptautiskā diplomātija. Paziņojumiem norādīts to izteicējs.',
 drosiba:'Aizsardzība, civilā aizsardzība, drošības dienestu un pašvaldību paziņojumi.',ekonomika:'Budžets, nodokļi, darba tirgus, cenas un uzņēmējdarbība.',
 sabiedriba:'Iedzīvotāju ikdiena, sociālie pakalpojumi un sabiedrības iniciatīvas.',sports:'Spēļu laiki, sportistu rezultāti, izlases un sacensību kalendārs.',
 satiksme:'Sabiedriskā transporta grafiki, ceļu remonts un satiksmes ierobežojumi.',zinatne:'Kosmoss, Latvijas pētnieku darbs un jaunumi zinātnē.',
 tehnologijas:'Digitālie pakalpojumi, inovācijas un datu drošība.',izklaide:'Cilvēki mūzikā, uz skatuves un ekrānā. Pirmizrādes, televīzijas programma un tikšanās ar māksliniekiem.',kultura:'Izstādes, mūzika, literatūra, teātris un kino.',
 izglitiba:'Skolu, augstskolu un eksāmenu jaunumi skolēniem, studentiem un vecākiem.',vide:'Daba, klimats, resursi un dzīvnieku pasaule.',
 veseliba:'Veselības aprūpes pakalpojumi un iestāžu paziņojumi.',laikapstakli:'Nokrišņi, temperatūra, vējš un laika prognozes Latvijai.',
 'brivais-laiks':'Idejas nedēļas nogalei, ceļojumiem un ģimenēm.',svetki:'Svētku pasākumi, pilsētu programmas un izmaiņas brīvdienās.',
 jaunakas:'Jaunākie notikumi un papildinājumi laika secībā. Visi laiki norādīti pēc Latvijas laika.',
 'dienas-kopsavilkums':'Dienas svarīgākais īsumā ar galvenajiem datumiem un saitēm uz pilnajiem rakstiem.'
};
