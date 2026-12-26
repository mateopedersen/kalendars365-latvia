import {byId,H} from './inputs.mjs';
import {allTopics,slugOf} from '../../lib/edition/topics.mjs';
// Only short, independently labelled subjects and the original URL leave
// the monitor. A mention in a media index is not a confirmed news event.
const entities=[
 ['Rīga',/(?:^|[ ,„“])rīg(?:as?|u|ā)[\W ]|риг[еиуан]|рижск/],['Jūrmala',/jūrmal|юрмал/],['Liepāja',/liepāj|лиепа/],
 ['Daugavpils',/daugavpil|даугавпил/],['Ventspils',/ventspil|вентспил/],['Jelgava',/jelgav|елгав/],['Sigulda',/siguld|сигул/],
 ['Valmiera',/valmier|валмиер/],['Rēzekne',/rēzekn|резекн/],['Vidzeme',/vidzem|видзем/],['Latgale',/latgal|латгал/],
 ['Saeima',/saeim|сейм[еа]/],['Latvijas Banka',/latvijas banka|банк латвии/],['Valsts policija',/valsts polic|госполиц/],
 ['Eiropas Savienība',/eiropas savien|брюссел|евросоюз/],['Baltija',/baltij|балти/],['Lietuva',/lietuv|литв/],['Igaunija',/igaun|эстон/],
 ['Somija',/somij|финлян/],['Norvēģija',/norvēģ|норвег/],['Zviedrija',/zviedrij|швец/],['Polija',/polij|польш/],
 ['Ukraina',/ukrain|ukraiņ|украин/],['Krievija',/krievij|росси/],['Vācija',/vācij|германи/],['Lielbritānija',/britānij|англи|британи/],
 ['Francija',/francij|франц/],['Itālija',/itālij|итали/],['Spānija',/spānij|испани/],['ASV',/\basv\b|сша/],
 ['Kanāda',/kanād|канад/],['Ķīna',/ķīn[āau]|кита[ейя]/],['Japāna',/japān|япони/],['Austrālija',/austrālij|австрали/],
 ['Tuvie Austrumi',/izrael|gaz[āa]s?|irān|израил|газы|иран/],['NATO',/\bnato\b|нато/],['ANO',/\bano\b|оон/],
 ['NASA',/\bnasa\b/],['Eiropas Kosmosa aģentūra',/\besa\b/],['Latvijas izlase',/latvijas izl|сборн.{0,4} латви/],
 ['U20 izlase',/\bu-?20\b|junioru izl/],['NHL',/\bnhl\b|нхл/],['NBA',/\bnba\b|нба/],['Eirolīga',/eirolīg|евролиг/],
 ['Aļona Ostapenko',/ostapenko|остапенко/],['Zemgus Girgensons',/girgenson|гиргенсон/],
 ['Dāvis Bertāns',/dāvim? bertān|давис[ау]? бертанс/],['Kristaps Porziņģis',/porziņģ|порзинг/],
 ['Latvija',/latvij|латви/]];
const subjects=[
 ['Jaunā gada sagaidīšana',/gadumij|jaunā gada|jauno gadu|jaungad|ново[гм].{0,3} год|новый год|новогод/],['Ziemassvētki',/ziemassv|ziemsvēt|рождеств/],
 ['Sabiedriskais transports',/autobus|vilcien|sabiedrisk.{1,4} transport|tramvaj|поезд[ауе]|автобус|трамва/],
 ['Lidojumi',/avi[āao]|lidost|lidojum|lidmaš|самол[её]т|аэропорт/],['Autoceļi',/autoceļ|šosej|satiksme|автодорог|трасс/],
 ['Laika prognoze',/nokriš|puten|sinopti|mākoņ|brāzm|snig|laikapst|погод|снегопад|синопти/],
 ['Ziema un atkusnis',/ziem[auā]\b|snieg[usa]|atkusn|снег|зим[ауы]/],['Enerģētika',/enerģ|elektrīb|на электро|электроэнер/],
 ['Cenas',/dārgāk|lētāk|цен[ыуае]|inflāc|cen[au]|dārdzīb/],['Nodokļi',/nodok|налог/],['Ienākumi',/pabalst|pensij|alg[uaā]|ienākum|зарплат|пенси/],
 ['Valsts budžets',/valsts budžet|госбюджет/],['Darba tirgus',/darbviet|darba tirgu|безработ/],['Drošība internetā',/krāpn|pikšķer|kiber|кибер|мошен/],
 ['Viedierīces',/viedtāl|telefon|смартфон|телефон/],['Mākslīgais intelekts',/mākslīg.{1,4} intelekt|искусственн.{1,4} интеллект/],
 ['Kosmoss',/orbit|kosmos|planēt|mēness|astronom|galaxy|apod|moon|лун[ауые]|космос/],
 ['Skolas',/skolēn|skolu|skolā|skolot|экзамен|школ/],['Studijas',/studij|universitāt|student|университет|студент/],
 ['Kino',/kino|film|фильм/],['Mūzika',/mūzik|koncert|dziedāt|dziesm|песн|концерт/],['Izstādes un muzeji',/izstād|muzej|музе|выставк/],
 ['Daba',/dzīvniek|zoodārz|mežs|животн|зоопарк/],['Aizsardzība',/raķe[tš]|dron[iau]|valsts aizsardzīb|armij|армии|ракет|дрон/],
 ['Starptautiskās sarunas',/sarun|diplomāt|miera plān|переговор|дипломат/],['Atbalsts',/palīdzīb|atbalst|ziedoj|помощ|поддерж/],
 ['Sacensību rezultāti',/uzvar|zaudē|pārspēj|piekāp|sudrab|rezultatīv|побед|проигр/],['Sacensību kalendārs',/spēlē[sī]|sacentīs|turnīr|состоится|стартует/],
 ['Ceļojumi',/ceļoj|tūris|путеш|турис/],['Pārtika',/ēdien|recep[tš]|pārtik|recept|рецепт|приготов/]];
export function labels(item){
 const t=item.title.toLowerCase()+' ',s=byId.get(item.source);
 const topic=allTopics[item.beat]||allTopics[item.section];
 const place=entities.find(([,re])=>re.test(t))?.[0];
 const tags=subjects.filter(([,re])=>re.test(t)).slice(0,2).map(x=>x[0]);
 const keys=[...new Set([place,...tags].filter(Boolean))];
 if(!keys.length&&item.beat&&item.beat!=='citi-sporta-veidi')keys.push(topic);
 if(!keys.length)return;
 return {label:keys.slice(0,2).join(' · '),key:slugOf([item.beat||item.section,...keys.slice(0,2)].join('-'))};
}
// Different languages, syndication partners and mirrors of one newsroom
// do not constitute independent corroboration.
const family={lbl:'basket',lsbl:'basket',rbl:'basket',nbl:'basket',kauss:'basket',lasi:'la',lsmru:'lsm',delfiru:'delfi',tvnetru:'tvnet',apollo:'tvnet',jaunsru:'jauns',inbox:null,lz:null};
export const desk=id=>Object.hasOwn(family,id)?family[id]:id;
import {domesticLead} from './latvia.mjs';
export function groupLinks(rows,now){
 const groups=new Map();
 for(const row of rows){
  if(!row.at||row.at>now||now-row.at>24*H||!domesticLead(row,byId.get(row.source)))continue;
  const info=labels(row);
  if(!info)continue;
  const s=byId.get(row.source),id=info.key;
  if(!groups.has(id))groups.set(id,{...info,section:row.section,beat:row.beat,at:row.at,links:[]});
  const group=groups.get(id);
  if(group.links.length<4&&!group.links.some(a=>a[1]===s.name))group.links.push([row.url,s.name,row.at]);
  group.at=Math.max(group.at,row.at);
 }
 return [...groups.values()].sort((a,b)=>b.at-a.at).slice(0,65);
}
export function overlap(a,b){
 const parts=x=>new Set(slugOf(x).split('-').filter(w=>w.length>3&&!['latvijas','gada','gads','latvija','sodien','vairak','pirma','pirmo','video','foto','tiek'].includes(w)).map(w=>w.slice(0,7)));
 const x=parts(a),y=parts(b);
 const common=[...x].filter(w=>y.has(w)).length;
 return common<3?0:common/Math.min(x.size,y.size);
}
export const comparable=(a,b)=>a.url===b.url||(a.section===b.section&&Math.abs(a.at-b.at)<72*H&&overlap(a.title,b.title)>=0.68);

