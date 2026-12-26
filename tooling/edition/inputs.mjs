import {classify,slugOf} from '../../lib/edition/topics.mjs';
// Media are leads, not copy. Retain addresses, times and short discovery
// metadata only. Never fetch paywalled articles, body markup or their pictures.
export const media=[
 ['delfi','Delfi','www.delfi.lv','/sitemap/latest.xml','map'],
 ['lsm','LSM','www.lsm.lv','/rss/'],
 ['tvnet','TVNET','www.tvnet.lv','/rss'],
 ['apollo','Apollo','www.apollo.lv','/rss'],
 ['inbox','Inbox.lv','news.inbox.lv','/','inbox'],
 ['delfiru','Delfi RU','rus.delfi.lv','/sitemap/latest.xml','map'],
 ['jauns','Jauns','jauns.lv','/','jauns'],
 ['lsmru','LSM RU','rus.lsm.lv','/rss/'],
 ['tv3','TV3','tv3.lv','/','tv3'],
 ['la','Latvijas Avīze','www.la.lv','/feed/'],
 ['nra','Neatkarīgā','nra.lv','/rss/jaunakas-zinas/'],
 ['lz','Latvijas Ziņas','www.lz.lv','/rss.xml?country=lv&lang=lv'],
 ['tvnetru','TVNET RU','rus.tvnet.lv','/rss'],
 ['lv1188','1188','www.1188.lv','/rss'],
 ['jaunsru','Jauns RU','rus.jauns.lv','/','jauns'],
 ['sc','Sportacentrs','sportacentrs.com','/static/non-publish/rss/sc/rss.xml','rss','sports'],
 ['lasi','Lasi.lv','lasi.lv','/rss','rss'],
 ['santa','Santa.lv','www.santa.lv','/','santa']
];
const gov=[
 ['mk','Ministru kabinets','latvija'],['fm','Finanšu ministrija','ekonomika'],
 ['sam','Satiksmes ministrija','satiksme'],['izm','Izglītības un zinātnes ministrija','izglitiba'],
 ['km','Kultūras ministrija','kultura'],['lm','Labklājības ministrija','sabiedriba'],
 ['lzp','Latvijas Zinātnes padome','zinatne'],['kem','Klimata un enerģētikas ministrija','vide'],
 ['varam','Viedās administrācijas un reģionālās attīstības ministrija','novadi'],
 ['zm','Zemkopības ministrija','vide'],['viaa','Valsts izglītības attīstības aģentūra','izglitiba'],
 ['daba','Dabas aizsardzības pārvalde','vide'],['liaa','Latvijas Investīciju un attīstības aģentūra','ekonomika'],
 ['csp','Centrālā statistikas pārvalde','ekonomika'],['cfla','Centrālā finanšu un līgumu aģentūra','ekonomika'],
 ['vm','Veselības ministrija','veseliba'],['vsaa','Valsts sociālās apdrošināšanas aģentūra','sabiedriba'],
 ['vugd','Valsts ugunsdzēsības un glābšanas dienests','drosiba'],
 ['ptac','Patērētāju tiesību aizsardzības centrs','sabiedriba'],['nkc','Nacionālais kino centrs','kultura'],
 ['vp','Valsts policija','drosiba'],
 ['spkc','Slimību profilakses un kontroles centrs','veseliba'],['vid','Valsts ieņēmumu dienests','ekonomika']
].map(([id,label,s])=>[id,label,'www.'+id+'.gov.lv','/lv/jaunumi','gov',s]);
const towns=[['jurmala','Jūrmala'],['bauskasnovads','Bauskas novads'],['ogresnovads','Ogres novads'],['jekabpils','Jēkabpils novads'],['talsunovads','Talsu novads'],['tukums','Tukuma novads']].map(([id,label])=>[id,label,'www.'+id+'.lv','/lv/jaunumi','gov','novadi']);
export const publicSources=[
 ['riga','Rīgas pašvaldība','www.riga.lv','/lv/rss/articles','rss','novadi'],
 ['em','Ekonomikas ministrija','www.em.gov.lv','/lv/rss/articles','rss','ekonomika'],
 ['mfa','Ārlietu ministrija','www.mfa.gov.lv','/lv/rss/articles','rss','pasaule'],
 ['lvc','Latvijas Valsts ceļi','lvceli.lv','/feed/','rss','satiksme'],
 ['floor','Latvijas Florbola savienība','www.floorball.lv','/rss/lv','rss','sports','florbols'],
 ['basket','Latvijas Basketbola savienība','www.basket.lv','/','basket','sports','basketbols'],
 ['kauss','Latvijas basketbola kauss','lbk.basket.lv','/feed/','rss','sports','basketbols'],
 ['lbl','Latvijas Basketbola līga','lbl.basket.lv','/feed/','rss','sports','basketbols'],
 ['lsbl','Latvijas Sieviešu basketbola līga','lsbl.basket.lv','/feed/','rss','sports','basketbols'],
 ['nbl','Nacionālā basketbola līga','nbl.basket.lv','/feed/','rss','sports','basketbols'],
 ['rbl','Reģionālā basketbola līga','rbl.basket.lv','/feed/','rss','sports','basketbols'],
 ['moto','Latvijas Motosporta federācija','www.lamsf.lv','/feed/','rss','sports','motoru-sports'],
 ['swim','Latvijas Peldēšanas federācija','swimming.lv','/feed/','rss','sports','peldesana'],
 ['lhf','Latvijas Hokeja federācija','www.lhf.lv','/lv/raksti','lhf','sports','hokejs'],
 ['lff','Latvijas Futbola federācija','lff.lv','/zinas/','lff','sports','futbols'],
 ['hand','Latvijas Handbola federācija','handball.lv','/','hand','sports','handbols'],
 ['volley','Latvijas Volejbola federācija','volejbols.lv','/','volley','sports','volejbols'],
 ['luge','Latvijas Kamaniņu sporta federācija','kamanas.lv','/lv','luge','sports','renes-sports'],
 ['bob','Latvijas Bobsleja un skeletona federācija','bobslejs.lv','/','bob','sports','renes-sports'],
 ['athletics','Latvijas Vieglatlētikas savienība','athletics.lv','/lv','athletics','sports','vieglatletika'],
 ...gov,...towns
];
const wire=(rows,primary)=>rows.map(([id,name,host,path,parser='rss',section,beat])=>({id,name,host,url:'https://'+host+path,parser,section,beat,primary}));
export const sources=[...wire(media,false),...wire(publicSources,true)];
export const byId=new Map(sources.map(s=>[s.id,s]));
export const H=3600000;
const entities={scaron:'š',Scaron:'Š',zcaron:'ž',Zcaron:'Ž',ccaron:'č',Ccaron:'Č',quot:'"',lt:'<',gt:'>',amp:'&',apos:"'",nbsp:' ',laquo:'«',raquo:'»',rsquo:'’',lsquo:'‘',ndash:'–',mdash:'—',bdquo:'„',ldquo:'“',rdquo:'”',hellip:'…'};
export function clean(s,n=220){
 return (s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]{0,1000}>/g,' ')
  .replace(/&(#(?:x[\da-f]{1,6}|\d{1,7})|[a-z]+);/gi,(_,key)=>{
    if(key[0]!=='#')return Object.hasOwn(entities,key)?entities[key]:' ';
    const num=key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return num>=32&&num<=0x10FFFF?String.fromCodePoint(num):' ';
  }).replace(/<[^>]{0,1000}>/g,' ').replace(/[\u0000-\u001f\u007f\u200B-\u200F\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
}
function addr(raw,s){
 if(!raw||raw.length>650||/[\\<>"`]/.test(raw))return;
 try{
   const u=new URL(raw.replaceAll('&amp;','&').trim(),s.url);
   const host=u.hostname.replace(/^www\./,'');
   if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||u.pathname.length<4||u.href===s.url)return;
   if(!(s.id==='basket'&&/^[a-z0-9-]+\.basket\.lv$/.test(host))&&host!==s.host.replace(/^www\./,'')&&!(s.id==='tv3'&&host==='zinas.tv3.lv'))return;
   u.protocol='https:';u.hash='';
   for(const k of [...u.searchParams.keys()])if(/^(utm_|gclid|fbclid)/.test(k))u.searchParams.delete(k);
   if(/\.(?:jpg|jpeg|zip|mp4|css|js|docx?|pdf|webp)(?:$|\?)/i.test(u.pathname))return;
   return u.href;
 }catch{return;}
}
const paths={santa:/^\/raksts\/(?!reklamraksti\/)[a-z0-9-]+\/[a-z0-9._-]{8,}-\d+\/$/,tv3:/\/(?:latvija|latvija[a]?|arvalstis|sports|ekonomika|izklaide|dzivesstils|zinas|tehnologijas|laikazinas|kultura)\/[a-z0-9-]{10,}/,basket:/\.basket\.lv\/[a-z0-9-]{18,}/,delfi:/\/1\d{8}\/[a-z0-9-]+/,jauns:/\/(?:raksts|article)\/[^/]+\/\d{3,}-/,inbox:/\/[a-z0-9]{6,10}-[a-z0-9-]{8}/,
 lhf:/\/lv\/jaunumi\/./,lff:/\/zinas\/\d+\//,hand:/\/news\/./,volley:/\/jaunumi\/./,luge:/\/lv\/articles\/./,bob:/\/raksts\/./,athletics:/\/article\/\d+/};
export function parseSource(s,markup,now){
 const rows=new Map();
 function insert(link,name,date,description){
  const title=clean(name).replace(/^(?:Aktuāli )?\d{2}\.\d{2}\.\d{4}\s*/,'').trim();
  if(title.length<16||title.length>202||/[<>]/.test(title)||/(?:sponsorēt|reklāmas raksts|apmaksāt|totalizator|viensviens|likmes tiešsaistē|kazino|laimēt naudu|spēļu automāt|advertorial|на правах рекламы)/i.test(title))return;
  const url=addr(link,s);if(!url||rows.has(url))return;
  let at=Date.parse(date||'');
  if(!Number.isFinite(at))at=null;
  if((at==null&&['gov','rss','map'].includes(s.parser))||(at&&(at>now||now-at>(s.primary?45:14)*24*H)))return;
  // Keep the publisher's short RSS abstract private. Never use a
  // media item's text in the public index or as sole evidence for an event.
  const intro=clean(description,s.primary?850:500).replace(/(?:^|\s)\S*@\S+|\+371\s*\d[\d -]{6,13}/g,' ').trim();
  const topic=classify(title,s.section);
  if(s.id==='sc'){
   const [,sport,discipline]=new URL(url).pathname.split('/');
   const exact={basketbols:'basketbols',futbols:'futbols',hokejs:'hokejs',florbols:'florbols',volejbols:'volejbols',handbols:'handbols',
    teniss:'teniss',vieglatletika:'vieglatletika',ritenbrauksana:'ritenbrauksana',motoru_sports:'motoru-sports',cinas_sports:'cinas-sports',
    peldesana:'peldesana',biatlons:'biatlons',sahs:'sahs'};
   if(sport==='basketbols'&&discipline==='nba')topic.beat='nba';
   else if(sport==='ziemas_sports')topic.beat=discipline==='biatlons'?'biatlons':/^(kamaninas|skeletons|bobslejs)$/.test(discipline)?'renes-sports':'ziemas-sports';
   else if(Object.hasOwn(exact,sport)&&topic.beat==='citi-sporta-veidi')topic.beat=exact[sport];
  }
  rows.set(url,{source:s.id,url,title,at,...topic,...(s.beat?{beat:s.beat}:{}),...(intro?{intro}:{})});
 }
 if(s.parser==='map'){
  for(const [,u]of markup.matchAll(/<url>([\s\S]*?)<\/url>/gi)){
   insert(u.match(/<loc>([^<]+)/)?.[1],u.match(/<news:title>([\s\S]*?)<\/news:title>/)?.[1],u.match(/<news:publication_date>([^<]+)/)?.[1]);
  }
 }else if(s.parser==='rss'){
  for(const [,item]of markup.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
   const name=item.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
   const link=item.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g,'');
   const at=item.match(/<pubDate>([^<]+)</i)?.[1];
   const desc=item.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1];
   insert(link,name,at,desc);if(rows.size>=35)break;
  }
 }else if(s.parser==='gov'){
  for(const part of markup.split(/<div class="article-info[ "]/).slice(1,13)){
   const a=part.match(/<h2[^>]*>\s*<a[^>]*href="(\/lv\/jaunums\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
   if(a)insert(a[1],a[2],part.match(/<time[^>]*datetime="([^"]+)"/)?.[1],part.match(/<div class="text">([\s\S]*?)<\/div>/)?.[1]);
  }
 }else{
  for(const [,href,t]of markup.matchAll(/<a\b[^>]*?\bhref=["']([^"']{1,650})["'][^>]*>([\s\S]*?)<\/a>/gi)){
   if(!paths[s.parser]?.test(href))continue;
   const date=t.match(/<time[^>]*datetime=["'](\d{4}-\d\d-\d\dT[^"']+)["']/i)?.[1];
   const caption=clean(t,500).replace(/(?:Lasīt vairāk|Lasiet vairāk)$/i,'').trim();
   const headline=caption.length>200?caption.split(/\s+[|•]|\s+\d{1,2}\.\d{1,2}\.20\d\d/)[0].slice(0,189):caption;
   insert(href,headline,date);if(rows.size>=35)break;
  }
 }
 return [...rows.values()];
}
export async function loadFeed(s,validators={},http=fetch){
 // The publisher's front page also links to the stories on news.inbox.lv.
 // Never follow redirects or get third-party article bodies through an aggregator.
 if(s.id==='inbox')s={...s,indexUrl:'https://www.inbox.lv/'};

 const headers={'User-Agent':'Kalendars365/2.0 (+https://kalendars365.lv/zinas/)',Accept:'application/rss+xml, application/xml, text/html;q=0.8'};
 if(validators.etag)headers['If-None-Match']=validators.etag;
 if(validators.modified)headers['If-Modified-Since']=validators.modified;
 const res=await http(s.indexUrl||s.url,{headers,signal:AbortSignal.timeout(8500),redirect:'manual'});
 if(res.status===304)return {same:true};
 if(!res.ok)throw Error('HTTP '+res.status);
 if(Number(res.headers.get('Content-Length'))>2e6)throw Error('Izmērs');
 const reader=res.body.getReader(),text=new TextDecoder();
 // Read only the public index. Large landing pages put scripts below their lists.
 const cap=s.parser==='delfi'?395000:950000;
 let size=0,html='';
 try{
  while(size<cap){const {done,value}=await reader.read();if(done)break;size+=value.length;html+=text.decode(value,{stream:true});}
  html+=text.decode();
 }finally{if(size>=cap)reader.cancel().catch(()=>{});}
 const items=parseSource(s,html,Date.now());
 // A dormant league can publish a valid feed throughout the off-season.
 // Do not poll it faster on account of an empty 45-day window.
 const lastSeason=Date.parse(html.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1]||'');
 if(!items.length&&!(s.primary&&s.section==='sports'&&s.parser==='rss'&&
    lastSeason<Date.now()-45*24*H&&parseSource(s,html,lastSeason).length))throw Error('Nav aktuālu ierakstu');
 return {items,etag:res.headers.get('etag'),modified:res.headers.get('last-modified')};
}

