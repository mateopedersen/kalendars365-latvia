import {favourite} from '../laiks/favourite.mjs';
import {conditions} from '../laiks/core.mjs';
const news=document.querySelector('[data-front-news]'), weather=document.querySelector('[data-front-weather]');
const clock=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',hour:'2-digit',minute:'2-digit'});
const calendarDay=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',month:'short',day:'numeric'});
if(news&&weather){
 const mark=document.querySelector('[data-front-time]'),source=document.querySelector('[data-front-source]');
 const slot=document.querySelector('[data-front-sky]'),fallback=slot?.innerHTML;
 let lastNews=0,lastSky=0,selected,version=0,loadingNews=false;
 const span=(text,tag='span')=>{const item=document.createElement(tag);item.textContent=text;return item};
 async function headline(){
  if(loadingNews||Date.now()-lastNews<120000)return;
  loadingNews=true;
  try{
   const res=await fetch('/api/zinas',{signal:AbortSignal.timeout(10000)});
   if(!res.ok)return;
   const rows=await res.json();
   // An hourly rewrite of the weather bulletin should not bury non-weather news.
   const first=rows.find(a=>a.s!=='laikapstakli'&&a.title&&/^\/zinas\/[a-z-]+\/[a-z0-9-]+\/$/.test(a.url));
   if(!first)return;
   news.href=first.url;
   news.replaceChildren(span(first.title));
   if(mark&&Number.isFinite(first.day)){
    mark.dateTime=new Date(first.day).toISOString();
    mark.textContent=calendarDay.format(first.day)===calendarDay.format(Date.now())?clock.format(first.day):calendarDay.format(first.day);
    mark.hidden=false;
   }
   lastNews=Date.now();
  }catch{/* Keep the server-rendered link on network failure. */}
  finally{loadingNews=false}
 }
 function reset(slug){
  weather.href='/laikapstakli/'+slug+'/';
  weather.replaceChildren(span(slug==='riga'?'Laika prognoze Rīgā':'Mana laika prognoze'));
  if(source)source.hidden=true;
  if(slot){slot.removeAttribute('data-night');slot.innerHTML=fallback}
 }
 async function update(){
  if(document.hidden)return;
  headline();
  const slug=favourite()||'riga',t=Date.now();
  if(selected===slug&&t-lastSky<600000&&Math.floor(t/3600000)===Math.floor(lastSky/3600000))return;
  const request=++version;
  if(slug!==selected)reset(slug);
  selected=slug;lastSky=t;
  try{
   const res=await fetch('/api/vide?vieta='+slug,{signal:AbortSignal.timeout(14500)});
   if(!res.ok)throw Error('weather');
   const {data,name}=await res.json();
   if(version!==request)return;
   const now=data?.hourly?.values.find(v=>v.t<=Date.now()&&Date.now()-v.t<3600000);
   if(!name||!Number.isFinite(now?.temp))throw Error('hour');
   const {kind,label}=conditions(now.symbol);
   const info=span(label);info.className='condition';
   weather.replaceChildren(span(name),span(now.temp.toLocaleString('lv-LV')+' °C','strong'),...(kind==='unknown'?[]:[info]));
   if(source)source.hidden=false;
   if(!slot)return;
   slot.innerHTML=fallback;
   slot.toggleAttribute('data-night',now.symbol?.includes('night')||false);
   if(kind==='unknown')return;
   const [{weatherSprite},{icon}]=await Promise.all([import('../laiks/sprite.mjs'),import('../laiks/ui.mjs')]);
   if(version!==request)return;
   if(!document.querySelector('[data-weather-keys]')){
    const keys=document.createElement('div');keys.setAttribute('data-weather-keys','');keys.innerHTML=weatherSprite;document.body.append(keys);
   }
   slot.innerHTML=icon(kind);
  }catch{if(request===version){lastSky=0;reset(slug)}}
 }
 update();
 window.addEventListener('pageshow',update);
 window.addEventListener('storage',update);
 document.addEventListener('visibilitychange',update);
 setInterval(update,120000);
}
