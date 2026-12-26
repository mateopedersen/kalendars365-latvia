import {et,addDays} from '../../assets/laiks/core.mjs';
import newsAssets from '../edition/datasets.cjs';
import {storyList,cover,service} from '../edition/content.mjs';
import {articleUrl,topicUrl,dayKey} from '../edition/topics.mjs';

const categories=[
 ['laikapstakli','Laikapstākļu ziņas','Ko sola prognozes Latvijā un kā mainās laikapstākļi?'],
 ['satiksme','Satiksmes ziņas','Izmaiņas sabiedriskajā transportā un uz autoceļiem'],
 ['novadi','Novadu ziņas','Notikumi un pašvaldību paziņojumi Latvijas novados']
];
const dateText=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',day:'numeric',month:'short'});
const categoryLink=(key,title)=>`<a class="wx-desk" href="${topicUrl(key)}">${title}<span aria-hidden="true">↗</span></a>`;

// The existing, shared newsroom snapshot is optional. A late response or an
// unavailable binding must never block or invalidate the forecast.
export function latestItems(ctx) {
 if(!ctx.env?.K365_EDITION)return [];
 return Promise.race([
   service(ctx,'/snapshot').then(row=>Array.isArray(row?.items)?row.items:[]).catch(()=>[]),
   new Promise(resolve=>setTimeout(()=>resolve([]),380))
 ]);
}
export function weatherNews(meta,items=[],now=Date.now()) {
 const seen=new Set(),area=new Set([meta.place.slug,meta.city.slug,...meta.parents.map(p=>p.slug)]);
 const recent=addDays(dayKey(now),-5);
 const cards=categories.map(([key,label,defaultTitle])=>{
   const matches=[...items,...storyList].filter(a=>a.section===key&&a.published<=now&&a.updated<=now&&
     (a.sourceDay||dayKey(a.updated))>=recent&&!seen.has(cover(a).src));
   matches.sort((a,b)=>Number(area.has(b.location))-Number(area.has(a.location))||b.updated-a.updated);
   const item=matches[0],img=cover(item||{section:key});
   seen.add(img.src);
   const href=item?articleUrl(item):topicUrl(key);
   const copies=newsAssets.previews[img.src];
   const small=copies?.find(([w])=>w>=480)||copies?.at(-1);
   const photo=small?'/assets/zinas/kartites/'+small[1]+'.webp':(img.preview||img.src);
   const image=`<img width="480" height="270" src="${et(photo)}" alt="${et(img.alt)}" loading="lazy" decoding="async">`;
   const date=item?`<time datetime="${dayKey(item.updated)}">${dateText.format(item.updated)}</time>`:'';
   return `<article>${image}<div><div class="wx-desk-line">${categoryLink(key,label)}${date}</div>
    <h3><a href="${et(href)}">${et(item?.title||defaultTitle)}</a></h3></div></article>`;
 }).join('');
 return `<section class="wx-block wx-news" aria-labelledby="wx-news-title"><div class="wx-line"><h2 id="wx-news-title">Ziņas ceļam un brīvdienām</h2><a href="/zinas/">Visas ziņas <span aria-hidden="true">→</span></a></div><div class="wx-press">${cards}</div></section>`;
}
