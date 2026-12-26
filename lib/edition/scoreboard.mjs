import {dayKey,dayShort,hour,isBeat,beats,articleUrl} from './topics.mjs';
import {iconPath} from './content.mjs';
import {et as e} from '../../assets/laiks/core.mjs';

const origin={
 'sportacentrs.com':'Sportacentrs.com','lff.lv':'Latvijas Futbola federācija',
 'www.lhf.lv':'Latvijas Hokeja federācija','handball.lv':'Latvijas Handbola federācija',
 'volejbols.lv':'Latvijas Volejbola federācija','www.floorball.lv':'Latvijas Florbola savienība'
};
function source(m){
 try{
  const u=new URL(m.url);
  if(u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&Object.hasOwn(origin,u.hostname))return origin[u.hostname];
 }catch{}
}
function context(m){
 const previous=(m.previous||[]).filter(p=>p.date<m.date&&/^\d{4}-\d\d-\d\d$/.test(p.date)&&Number.isFinite(Date.parse(p.date))&&
  source(p)&&Number.isInteger(p.x)&&Number.isInteger(p.y)).slice(0,4);
 const past=previous.map(p=>`<a href="${e(p.url)}"><time datetime="${p.date}">${dayShort(Date.parse(p.date))}</time>
  <span>${e(p.a)} <b>${p.x}:${p.y}</b> ${e(p.b)}</span></a>`).join('');
 const story=m.coverage?`<a class="zn-game-read" href="${e(articleUrl(m.coverage))}" aria-label="${e(m.coverage.title)}">
  <span>Lasīt apskatu</span><svg width="16" height="16" aria-hidden="true" viewBox="0 0 16 16" stroke="currentColor" fill="none" stroke-width="1.6"><path d="M2 8h12M9 3l5 5-5 5"/></svg></a>`:'';
 if(!story&&!past)return '';
 return `<div class="zn-game-info">${past?'<details><summary>Iepriekšējās spēles</summary>'+past+'</details>':''}${story}</div>`;
}
function row(m){
 const played=m.x!=null;
 const status=played?'Rezultāts':'Sākums';
 const score=played?`<span class="zn-points"><b>${m.x}</b><span>:</span><b>${m.y}</b></span>`:`<time class="zn-points" datetime="${m.date}T${m.time}">${m.time}</time>`;
 const flag=played?m.x>m.y?'home':m.y>m.x?'away':'draw':'start';
 const date=dayShort(Date.parse(m.date));
 return `<li data-result="${flag}"><a href="${e(m.url)}" aria-label="${e([date,m.league,m.a,m.b,status,played?m.x+':'+m.y:m.time,source(m)].join(', '))}">
 <span class="zn-league"><img src="${iconPath(m.beat)}" width="22" height="22" loading="lazy" alt="">
 <time datetime="${m.date}">${date}</time><span>${e(m.league)}${!played&&m.venue?' · '+e(m.venue):''}</span></span>
 <span class="zn-contest"><span>${e(m.a)}</span>${score}<span>${e(m.b)}</span></span>
 <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 13 13 3M4 3h9v9"/></svg></a>${context(m)}</li>`;
}
const mark=played=>played?'<path d="m5 12 5 5 9-10"/>':'<path d="M12 6v6l4 2"/>';
const list=ms=>'<ul>'+ms.map(row).join('')+'</ul>';
function panel(ms,played){
 if(!ms.length)return '';
 const extra=ms.length-3;
 return `<section class="zn-scores-side">
 <h3><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/>${mark(played)}</svg>${played?'Spēļu rezultāti':'Tuvākās spēles'}</h3>
 ${list(ms.slice(0,3))}
 ${extra>0?`<details><summary>Vēl spēles (${extra})</summary>${list(ms.slice(3))}</details>`:''}
 </section>`;
}
function pick(ms,all){
 if(!all)return ms.slice(0,15);
 // Keep the first slot chronological. Use the next two to show other
 // competitions instead of letting a full NBA night bury the Latvian leagues.
 const seen=new Set(),front=[],rest=[];
 for(const m of ms){
  if(front.length<3&&!seen.has(m.league)){
   front.push(m);seen.add(m.league);
  }else rest.push(m);
 }
 return [...front,...rest.slice(0,15)];
}
const order=m=>m.date+'T'+(m.time||'00:00');
export function scoreboard(d,key){
 if(!d?.games?.length||!(key==='sports'||isBeat(key)))return '';
 const now=dayKey(d.now)+'T'+hour(d.now),all=key==='sports';
 const coverage=new Map();
 for(const report of d.all||[]){
  if(report.section!=='sports'||!Array.isArray(report.games)||!/^[a-z0-9-]+$/.test(report.slug))continue;
  for(const id of report.games)if(!coverage.has(id))coverage.set(id,report);
 }
 const games=d.games.filter(m=>isBeat(m.beat)&&(all||m.beat===key)&&source(m)&&
  /^\d{4}-\d\d-\d\d$/.test(m.date)&&Number.isFinite(Date.parse(m.date))&&m.asOf<=d.now&&m.asOf>d.now-7200000).map(m=>({...m,coverage:coverage.get(m.id)}));
 const ended=games.filter(m=>Number.isInteger(m.x)&&Number.isInteger(m.y)&&order(m)<=now).sort((a,b)=>order(b).localeCompare(order(a)));
 const next=games.filter(m=>m.x==null&&m.y==null&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(m.time)&&order(m)>now&&m.asOf>d.now-2700000).sort((a,b)=>order(a).localeCompare(order(b)));
 if(!ended.length&&!next.length)return '';
 const subject=all?'Sporta kalendārs':beats[key]==='NBA'?'NBA spēles':'Spēļu kalendārs';
 return `<section class="zn-scores" aria-labelledby="spelu-kalendars"><header><h2 id="spelu-kalendars">${subject}</h2>
 <span>Pēc Latvijas laika</span></header>
 <div>${panel(pick(ended,all),true)}${panel(pick(next,all),false)}</div>
 <p>Izvēlies spēli, lai atvērtu avotu. Rezultātus publicējam pēc pārbaudes.</p></section>`;
}

export function matchReport(article,d){
 if(!article.games?.length||!Number.isFinite(d?.now))return '';
 const now=dayKey(d.now)+'T'+hour(d.now),results=[],next=[];
 const rows=new Map((d.tracked??d.games??[]).map(m=>[m.id,m]));
 for(const id of new Set(article.games)){
  const m=rows.get(id);
  if(!m||!source(m)||!isBeat(m.beat)||!/^\d{4}-\d\d-\d\d$/.test(m.date)||!Number.isFinite(Date.parse(m.date)))continue;
  const recent=m.asOf<=d.now&&m.asOf>d.now-7200000;
  const archived=Number.isSafeInteger(m.changed)&&m.changed>0&&m.changed<=d.now;
  if((recent||archived)&&[m.x,m.y].every(n=>Number.isInteger(n)&&n>=0&&n<=220)&&order(m)<=now)results.push(m);
  else if(recent&&m.asOf>d.now-2700000&&m.x==null&&m.y==null&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(m.time)&&order(m)>now)next.push(m);
 }
 if(!results.length&&!next.length)return '';
 // A full schedule already printed in the article needn't appear twice.
 if(!results.length&&article.comparison&&next.length>2)return '';
 const title=results.length?'Spēļu iznākums':'Spēļu laiki';
 const note=results.length?'Rezultāti papildina sākotnējo spēļu apskatu.':'Spēļu laiki var mainīties.';
 return `<section class="zn-scores" aria-labelledby="speles-raksta"><header><h2 id="speles-raksta">${title}</h2>
 <span>${next.length?'Pēc Latvijas laika':dayShort(Date.parse(results[0].date))}</span></header>
 <div>${panel(results,true)}${panel(next,false)}</div>
 <p>${note} Izvēlies spēli, lai atvērtu avotu.</p></section>`;
}
