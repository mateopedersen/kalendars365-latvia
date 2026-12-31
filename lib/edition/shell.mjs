import {htmlResponse} from '../advertising-csp.mjs';
import {wordCount} from './reading.mjs';
import {et} from '../../assets/laiks/core.mjs';
import {visualPath,visualSize,visualTitle,visualCaption} from '../../assets/laiks/visual.mjs';
import {serialise} from '../../assets/laiks/ui.mjs';
export const origin='https://kalendars365.lv';
export const absolute=href=>new URL(href,origin).href;
const brand='Kalendārs365';
export function pageGraph({title,description,path,items,place,article,crumbs,climate,cover},picture){
 const url=absolute(path),website=origin+'/#website',publisher=origin+'/#organizacija',image=absolute(picture);
 const identity={'@type':'Organization','@id':publisher,name:brand,url:origin+'/'};
 const org={...identity,logo:{'@type':'ImageObject',url:origin+'/assets/favicon-192.png',width:192,height:192},publishingPrinciples:origin+'/redakcijas-politika/',correctionsPolicy:origin+'/labojumi/',
   contactPoint:{'@type':'ContactPoint',url:origin+'/kontakti/',contactType:'Saziņa ar izdevēju'}};
 const chartRights=absolute('/pilsetas-un-fotografijas/#vietu-klimata-grafiki');
 const chart=climate&&place?{'@type':'ImageObject','@id':url+'#klimats-attels',url:absolute(visualPath(place)),contentUrl:absolute(visualPath(place)),
   name:visualTitle(climate),caption:visualCaption(climate),encodingFormat:'image/svg+xml',...visualSize,inLanguage:'lv',creator:identity,
   license:chartRights,acquireLicensePage:chartRights,copyrightNotice:'Diagrammas grafiskais noformējums © Kalendārs365',
   creditText:'Kalendārs365 · LVĢMC · Valsts adrešu reģistrs',representativeOfPage:true}:null;
 const editorial=absolute('/redakcijas-politika/#zinas');
 const author={'@type':'Organization','@id':editorial,name:brand,url:editorial,parentOrganization:{'@id':publisher}};
 const photograph=article&&cover?.src&&image===absolute(cover.src)?{
   '@type':'ImageObject','@id':url+'#attels',url:image,contentUrl:image,width:cover.width,height:cover.height,
   caption:cover.alt,representativeOfPage:true,
   ...(cover.author?{creditText:cover.author,license:cover.license}:{}),
   ...(cover.source&&cover.terms?{isBasedOn:cover.source,acquireLicensePage:cover.source,
     copyrightNotice:cover.author+' · '+cover.terms}:{}),
   ...(cover.creator?{creator:cover.creator}:{})
 }:null;
 const subject=article?{'@type':article.kind==='guide'?'Article':'NewsArticle','@id':url+'#raksts',mainEntityOfPage:{'@id':url+'#lapa'},headline:title,description,image:[image],inLanguage:'lv',isAccessibleForFree:true,
   url,author,publisher:identity,publishingPrinciples:editorial,correctionsPolicy:org.correctionsPolicy,articleSection:article.label,wordCount:wordCount(article),datePublished:new Date(article.published).toISOString(),dateModified:new Date(article.updated||article.published).toISOString(),citation:article.links.map(l=>l[0])}:
   place?{'@type':place.kind==='p'?'City':'Place','@id':url+'#vieta',name:place.name,...(chart?{image:{'@id':chart['@id']}}:{}),
   address:{'@type':'PostalAddress',addressCountry:'LV',addressLocality:place.name},geo:{'@type':'GeoCoordinates',latitude:place.lat,longitude:place.lon}}:
   items?.length?{'@type':'ItemList','@id':url+'#saturs',itemListElement:items.slice(0,50).map(([href,name],i)=>({'@type':'ListItem',position:i+1,name,url:absolute(href)}))}:null;
 const crumb={'@type':'BreadcrumbList','@id':url+'#cels',itemListElement:crumbs.map(([href,name],i)=>({'@type':'ListItem',position:i+1,name,item:absolute(href)}))};
 return {'@context':'https://schema.org','@graph':[org,{'@type':'WebSite','@id':website,name:brand,url:origin+'/',inLanguage:'lv',publisher:{'@id':publisher}},
  {'@type':place||article?'WebPage':'CollectionPage','@id':url+'#lapa',url,name:title,description,inLanguage:'lv',isPartOf:{'@id':website},breadcrumb:{'@id':crumb['@id']},...(chart?{image:chart.contentUrl,primaryImageOfPage:{'@id':chart['@id']}}:{image}),...(photograph?{primaryImageOfPage:{"@id":photograph["@id"]}}:{}),...(subject?{mainEntity:{'@id':subject['@id']}}:{})},crumb,...(subject?[subject]:[]),...(chart?[chart]:[]),...(photograph?[photograph]:[])]};
}
// Reuse the release's own shell, including local fonts, script hashes, CSP,
// footer and the configured ad unit. Never interpolate unescaped remote HTML.
function pictureTags({src,alt,width,height}){
 const image=absolute(src);
 return {'og:image':image,'og:image:secure_url':image,'og:image:alt':alt,
  'og:image:width':width||1200,'og:image:height':height||630,
  'og:image:type':src.endsWith('.webp')?'image/webp':src.endsWith('.png')?'image/png':'image/jpeg',
  'twitter:image':image,'twitter:image:alt':alt};
}
const withMetadata=(text,tags)=>text.replace(/<meta (property|name)="([^"]+)" content="[^"]*"[^>]*>/g,
 (t,kind,key)=>Object.hasOwn(tags,key)?`<meta ${kind}="${key}" content="${et(tags[key])}">`:t);
export async function shareHub(ctx,path,card){
 const {source,headers}=await shell(ctx,path);
 headers.set('Cache-Control','public, max-age=600, stale-while-revalidate=60');
 const html=hubMetadata(source,card);
 return htmlResponse(ctx,ctx.request.method==='HEAD'?null:html,headers);
}
export function hubMetadata(source,card){
 const old=source.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
 // Keep the schema's ImageObject, sharing dialog and both social networks in sync.
 const base=old&&old.startsWith(origin+'/assets/social-cards/')?source.replaceAll(old,absolute(card.src)):source;
 return withMetadata(base,pictureTags(card)).replace(/(<div hidden id="share-page-data"[^>]*data-image=")[^"]*"/,(_,a)=>a+et(card.src)+'"');
}
// The site CSP does not run the CDN's injected address-replacement script.
// Keep published contact details readable in editorial text, including
// application instructions. Never modify attributes, scripts or metadata.
function editorialContacts(body){
 if(!body.includes('@'))return body;
 return body.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]*>|(?<![\w.@+-])[\w.+-]+@[\w.-]+\.lv(?![\w.-]*[\w-])/gi,
  word=>word.startsWith('<')?word:'<!--email_off-->'+word+'<!--/email_off-->');
}
// Discard the large index and search list before rewriting metadata.
// Keep the exact ad slot from the section. The weather hub itself uses
// its full original document, never the compact template.
const opening='<main id="main">';
function section(source){
 const i=source.indexOf(opening),j=i<0?-1:source.indexOf('</main>',i);
 if(i<0||j<0)return {};
 const old=source.slice(i+opening.length,j);
 const ad=old?.match(/<aside class="ad-placement [^>]*data-advertising-slot="[^"]+"[^>]*>[\s\S]*?<\/aside>(?:<div class="week-glance [^>]*><\/div>)?/)?.[0]||'';
 return {main:source.slice(0,i+opening.length)+'</main>'+source.slice(j+7),ad};
}
export function renderPage(source,doc){
 const {path,title,description,body,article,cover}=doc;
 const {ad,main}=section(source);
 const preview=doc.share||cover;
 const image=preview?.src||source.match(/id="share-page-data"[^>]*data-image="([^"]+)"/)?.[1];
 if(!main||!image||!path.startsWith('/')||!body.includes('<h1'))throw Error('Lapas veidne nav pieejama');
 const name=article?title:title+' | '+brand,href=absolute(path);
 const tags={description,'og:type':article?'article':'website','og:title':name,'og:description':description,'og:url':href,
 ...pictureTags({src:image,alt:preview?.alt||title,width:preview?.width,height:preview?.height}),'twitter:title':name,'twitter:description':description};
 const extra=article?`<meta name="author" content="${brand}"><meta property="article:published_time" content="${new Date(article.published).toISOString()}"><meta property="article:modified_time" content="${new Date(article.updated||article.published).toISOString()}"><meta property="article:section" content="${et(article.label)}">`:'';
 let html=withMetadata(main,tags).replace(/<title>[^<]*<\/title>/,()=>`<title>${et(name)}</title>${extra}`)
   .replace(/<link rel="canonical" href="[^"]+"[^>]*>/,()=>`<link rel="canonical" href="${et(href)}">`)
   .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,()=>`<script type="application/ld+json">${serialise(pageGraph(doc,cover?.src||image))}</script>`)
   .replace(/<div hidden id="share-page-data"[^>]+>/,()=>`<div hidden id="share-page-data" data-url="${et(path)}" data-title="${et(title)}" data-image="${et(image)}" data-credits="${preview?'/pilsetas-un-fotografijas/':''}">`);
 if(path!=='/zinas/')html=html.replace(/<link data-news-front\b[^>]*>/g,'');
 if(doc.place)html=html.replace('<head>','<head><script type="module" src="/assets/laiks/observations.mjs"></script>');
 const text=article&&!article.auto?editorialContacts(body):body;
 const content=text.includes('<!--edition-slot-->')?text.replace('<!--edition-slot-->',()=>ad):text+ad;
 return html.replace(opening,()=>opening+content);
}
// A robots directive from the shared section asset can otherwise exclude
// every story or forecast. Adjust only public production sections before inserting
// content. Preview hosts, private APIs and error responses use their own rules.
function publicSectionShell(headers,source){
 const allow=value=>value.replace(/\bnoindex\b|(?<!max-image-preview:\s*)\bnone\b/gi,'index');
 const tag=headers.get('X-Robots-Tag');
 if(tag){
  if(/^(?:noindex|none)$/i.test(tag))headers.delete('X-Robots-Tag');
  else if(/\b(noindex|none)\b/i.test(tag))headers.set('X-Robots-Tag',allow(tag));
 }
 const end=source.indexOf('</head>');
 const head=end<0?source:source.slice(0,end);
 if(!/\b(noindex|none)\b/i.test(head))return source;
 const fixed=head.replace(/<meta\b[^>]*>/gi,meta=>
  /\sname\s*=\s*["']?(?:robots|googlebot(?:-news|-image)?|bingbot)(?=["'\s/>])/i.test(meta)?allow(meta):meta);
 return fixed+source.slice(head.length);
}
export async function shell(ctx,hub){
 const url=new URL(hub,ctx.request.url);
 // Retry a transient Pages shell failure once, without replaying news or weather queries.
 const load=()=>ctx.env.ASSETS.fetch(new Request(url,{headers:{Accept:'text/html'}}));
 let response;
 try{response=await load();}catch(error){
  if(error.name==='AbortError'||ctx.request.signal?.aborted)throw error;
 }
 if(!response||(response.status>=500&&!response.headers.has('Retry-After')&&!ctx.request.signal?.aborted)){
  response?.body?.cancel().catch(()=>{});
  response=await load();
 }
 if(response.status!==200||!/^text\/html/i.test(response.headers.get('content-type')||''))throw Error('Missing section shell');
 const headers=new Headers(response.headers);
 for (const key of ['Content-Length','ETag','Last-Modified','Content-Encoding','Link','Content-Location','Accept-Ranges','CDN-Cache-Control'])headers.delete(key);
 const source=await response.text();
 const published=(hub==='/zinas/'||hub==='/laikapstakli/')&&(url.origin===origin||url.origin==='https://www.kalendars365.lv');
 return {headers,source:published?publicSectionShell(headers,source):source};
}
export function send(ctx,base,doc,ttl=60){
 const {headers,source}=base;
 headers.set('Content-Type','text/html; charset=utf-8');
 headers.set('Cache-Control','public, max-age='+ttl+(doc.place?', must-revalidate':', stale-while-revalidate=60'));
 return htmlResponse(ctx,ctx.request.method==='HEAD'?null:renderPage(source,doc),headers);
}
export const redirect=(ctx,path)=>{const url=new URL(ctx.request.url); url.pathname=path;return Response.redirect(url,301);};
export const temporary=()=>new Response('Lapa īslaicīgi nav pieejama. Lūdzu, mēģini vēlreiz pēc brīža.',{status:503,headers:{'Retry-After':'60','Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}});
export function unsupported(ctx){
 if(!['GET','HEAD'].includes(ctx.request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
}
