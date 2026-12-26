import {articleUrl,dayKey} from './topics.mjs';
import {directories,topics,retired,isIn} from './content.mjs';

// A compact search entry is made from the same public copy as the article.
// No outbound URLs, feed data or unpublished drafts belong in this index.
export function newsRow(a) {
 const topic=topics[a.beat]||topics[a.section];
 const day=dayKey(a.published);
 const tags=[a.kicker,...[a.section,a.beat,...(a.tags||[])].map(t=>topics[t]),day,day.split('-').reverse().join('.')];
 const headings=(a.body||[]).map(b=>b[0]).concat(a.detail?.[0],a.comparison?.caption);
 const lead=(a.lead||'').replace(/\s+/g,' ').trim();
 const text=lead.length>168?lead.slice(0,171).replace(/\s+\S*$/,'')+'…':lead;
 const keys=[...tags,...headings,...(a.highlights||[]),...(a.anchors||[]).map(pair=>pair[0]),lead.slice(text.length-1)].filter(Boolean).join(' ');
 return [articleUrl(a),a.title,topic||'Ziņas',text,keys,a.published];
}

export function newsCatalogue(rows) {
 const active=rows.filter(a=>!retired.has(articleUrl(a)));
 const links=[];
 for(const [url,t] of directories){
  if(t==='saglabatie'||active.some(a=>isIn(a,t))||t==='dienas-kopsavilkums'){
   const label=topics[t];
   const name=t==='jaunakas'?'Jaunākās ziņas':t==='dienas-kopsavilkums'?'Dienas ziņu kopsavilkums':label;
   links.push([url,name,'Ziņu sadaļa',t==='saglabatie'?'Šajā ierīcē saglabātie raksti.':'Kalendārs365 · '+name,label+' '+(t==='arhivs'?'arhīvs':'')]);
  }
 }
 return [...links,...active.map(newsRow)];
}
