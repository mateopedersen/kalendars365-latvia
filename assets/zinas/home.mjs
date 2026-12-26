import {favourite} from '../laiks/favourite.mjs';
import {conditions} from '../laiks/core.mjs';

const news=document.querySelector('[data-front-news]'),weather=document.querySelector('[data-front-weather]');
if(news&&weather){
 fetch('/api/zinas').then(r=>r.json()).then(([first])=>{
  if(first&&/^\/zinas\/[a-z-]+\/[a-z0-9-]+\/$/.test(first.url)){news.href=first.url;news.textContent=first.title}
 }).catch(()=>{});
 let selected;
 async function update(){
  const slug=favourite()||'riga';
  if(selected===slug)return;
  selected=slug;
  try{
   const res=await fetch('/api/vide?vieta='+slug,{signal:AbortSignal.timeout(14500)});
   if(!res.ok)return;
   const {data,name}=await res.json();
   if(selected!==slug||!name&&slug!=='riga')return;
   const now=data?.hourly?.values.find(v=>v.t<=Date.now()&&Date.now()-v.t<3600000);
   weather.href='/laikapstakli/'+slug+'/';
   weather.textContent=name||'Rīga';
   if(!Number.isFinite(now?.temp)){
    weather.append(' · Laika prognoze');return;
   }
   const {kind,label}=conditions(now.symbol);
   weather.append(' · '+now.temp.toLocaleString('lv-LV')+' °C'+(kind==='unknown'?'':' · '+label)+' · MET Norway');
   if(kind==='unknown')return;
   const [{weatherSprite},{icon}]=await Promise.all([import('../laiks/sprite.mjs'),import('../laiks/ui.mjs')]);
   if(selected!==slug)return;
   if(!document.querySelector('[data-weather-keys]')){
    const keys=document.createElement('div');keys.setAttribute('data-weather-keys','');keys.innerHTML=weatherSprite;document.body.append(keys);
   }
   const slot=document.querySelector('[data-front-sky]');
   if(slot)slot.innerHTML=icon(kind);
  }catch{/* The two server-rendered links remain available when offline. */}
 }
 update();
 window.addEventListener('pageshow',update);
 window.addEventListener('storage',update);
}
