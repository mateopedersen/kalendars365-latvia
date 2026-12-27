import {chooseFavourite} from './favourite.mjs';
import {enableSearch,getPlaces,matches} from './directory.mjs';
import {animate} from './sky.mjs';
import {dateKey,H,periods,mm,finite,daylight,shortTime,temp,conditions} from './core.mjs';
import {icon,url,weatherScene} from './ui.mjs';
import {loadPart,initial,stopQueue} from './observations.mjs';
export {loadPart};
async function stationPage(root) {
  const {meta,data,now}=JSON.parse(document.getElementById('weather-data').textContent);
  let modules;
  try{
    modules=await Promise.all([import('./page.mjs'),import('./forecast.mjs'),import('./travel.mjs'),import('./compare.mjs')]);
  }catch{
    const n=location.hash.match(/^#(1|3|5|7|10|15|30|45|90)-dienam$/)?.[1];
    if(n)location.replace(location.pathname+'?dienas='+n+'#prognoze');
    return;
  }finally{stopQueue();}
  const [{modelFor,forecastMarkup},fc,travel,{setupComparison}]=modules;
  const q=s=>root.querySelector(s),qa=s=>root.querySelectorAll(s),live=q('[data-live]');
  chooseFavourite(root,meta.place);
  let model=modelFor(meta,data,now),selected=Number(q('.wx-periods [aria-pressed=true]')?.dataset.period)||5,version=0;
  const active=()=>model.days.find(d=>d.key===q('[data-wx-day]')?.value);
  function scrollTo(key){q(key)?.scrollIntoView({block:'start',behavior:'instant'});}
  function daySelector(n,scroll=true){
    if(!periods.includes(n))return;
    selected=n;
    for(const button of qa('.wx-periods button'))button.setAttribute('aria-pressed',String(+button.dataset.period===n));
    q('[data-days]').innerHTML=fc.dayCards(model,n);
    animate(root);
    if(scroll)scrollTo('#prognoze');
  }
  function chooseDay(key,scroll=false){
    const select=q('[data-wx-day]');if(!select||!model.days.some(d=>d.key===key&&d.list.length))return;
    select.value=key;q('[data-hourly]').innerHTML=fc.hoursList(active());
    if(scroll)scrollTo('#stundas');
  }
  function hour(i,focus=false) {
    const d=active(),slot=d?.list[i];if(!slot)return;
    const all=qa('[data-hour]');
    all.forEach((item,j)=>item.setAttribute('aria-pressed',String(j===i)));
    q('[data-slide="-1"]').disabled=i===0;q('[data-slide="1"]').disabled=i===all.length-1;
    const track=q('.wx-track');
    track.scrollLeft+=all[i].getBoundingClientRect().left-track.getBoundingClientRect().left-(track.clientWidth-all[i].clientWidth)/2;
    if(focus)all[i].focus({preventScroll:true});
    q('.wx-hour-detail').innerHTML=fc.hourlyDetail(slot);
  }
  async function plan() {
    const target=travel.destinationList(meta).find(p=>p.slug===q('[data-dest]').value);
    const day=q('[data-trip-day]').value,hour=+q('[data-start]').value,dur=+q('[data-dur]').value;
    const num=++version;
    const output=q('[data-journey]');
    output.innerHTML=travel.journey(model,target,day,hour,dur);
    if(target&&day>=model.days[0].key&&day<=model.days[2].key){
      const other=await loadPart(target).catch(()=>null);
      if(other&&version===num&&output.isConnected)output.innerHTML=travel.journey(model,target,day,hour,dur,other);
    }
  }
  function litres(){
    const area=q('[data-area]');
    q('[data-litres]').textContent=travel.volume(meta.station.PRAB[+q('[data-volume-month]').value],area.validity.valid?area.valueAsNumber:0);
  }
  async function resolve(el) {
    const part=el.dataset.observe;
    const render={udens:travel.water,gaiss:travel.airCards,celi:travel.roadCards}[part];
    if(!render||!el.isConnected)return;
    el.setAttribute('aria-busy','true');
    const early=initial.get(part);initial.delete(part);
    try{
      const out=await (early||loadPart(meta.place,part));
      if(!out)throw Error('Nav datu');
      el.innerHTML=render(out);el.dataset.ready='1';
    }
    catch{el.innerHTML=render(null)+'<button type="button" class="wx-action" data-fetch-again>Atjaunot datus</button>';}
    el.removeAttribute('aria-busy');
  }
  function init(){
    animate(root);enableSearch(root);setupComparison(root,()=>model,p=>loadPart(p),location.hash);
    qa('[data-observe]:not([data-ready])').forEach(resolve);
  }
  async function refresh(automatic=false){
    if(live.getAttribute('aria-busy')==='true')return;
    live.setAttribute('aria-busy','true');
    const out=await loadPart(meta.place,'prognoze',true).catch(()=>null);
    live.removeAttribute('aria-busy');
    if(!out){
      if(!automatic&&!q('[data-refresh-hint]'))q('[data-days]').insertAdjacentHTML('afterbegin','<p role="status" data-refresh-hint>Prognoze vēl kavējas. Mēģini vēlāk.</p>');
      return;
    }
    if(automatic&&live.contains(document.activeElement))return;
    model=modelFor(meta,out,Date.now());
    const old=live.getBoundingClientRect().height,before=live.getBoundingClientRect().bottom;
    live.innerHTML=forecastMarkup(model,selected);init();
    if(before<0)window.scrollBy(0,live.getBoundingClientRect().height-old);
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button,a');if(!b)return;
    const d=b.dataset;
    if('period'in d){
      e.preventDefault();const n=+d.period;daySelector(n);
      history.replaceState(null,'',location.pathname+'#'+n+'-dienam');
    }else if('wxJump'in d||'planTop'in d){
      e.preventDefault();
      const node='wxJump'in d?q('#wx-day-'+Number(d.wxJump)):q('.wx-periods [aria-pressed=true]');
      node?.focus({preventScroll:true});
      node?.scrollIntoView({block:'center',behavior:'instant'});
    }else if('date'in d){
      e.preventDefault();chooseDay(d.date,true);history.replaceState(null,'','#stundas');
    }else if('slide'in d){hour(+q('[data-hour][aria-pressed=true]').dataset.hour+Number(d.slide));}
    else if('hour'in d)hour(Number(d.hour));
    else if('week'in d){
      qa('[data-week]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));
      q('[data-weekends]').innerHTML=fc.weekendCards(model,+d.week);animate(root);
    }else if('rainStep'in d){
      qa('[data-rain-step]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));
      q('[data-rain-detail]').innerHTML=fc.rainDetail(fc.next12(model.data,model.now)[+d.rainStep]);
    }else if('dry'in d){
      const date=dateKey(new Date(+d.dry));
      q('[data-trip-day]').value=date;
      q('[data-trip-quick]').value=date;
      q('[data-start]').value=+shortTime(+d.dry).slice(0,2);q('[data-dur]').value=2;plan();
    }else if('wxRefresh'in d)refresh();
    else if('fetchAgain'in d)resolve(b.closest('[data-observe]'));
  });
  root.addEventListener('keydown',e=>{
    const b=e.target.closest('[data-hour]');if(!b)return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();hour(+b.dataset.hour+(e.key==='ArrowRight'?1:-1),true);}
  });
  root.addEventListener('change',e=>{
    if(e.target.matches('[data-wx-day]'))chooseDay(e.target.value);
    else if(e.target.matches('[data-volume-month]'))litres();
    else if(e.target.matches('[data-trip-quick]')){
      const input=q('[data-trip-day]');
      if(e.target.value==='other'){
        e.target.parentElement.hidden=true;
        input.parentElement.hidden=false;
        input.focus();
        try{input.showPicker?.()}catch{}
      }else{input.value=e.target.value;plan()}
    }
    else if(e.target.closest('.wx-trip'))plan();
  });
  root.addEventListener('input',e=>{if(e.target.matches('[data-area]'))litres();});
  function jump(){
    const period=location.hash.match(/^#(1|3|5|7|10|15|30|45|90)-dienam$/);
    if(period)daySelector(+period[1]);
  }
  init();jump();root.dataset.forecastReady='1';
  window.addEventListener('hashchange',jump);
  const check=()=>{
    const age=Date.now()-model.now;
    if(!document.hidden&&age>60000&&(age>30*60000||Math.floor(model.now/H)!==Math.floor(Date.now()/H))){
      if(document.activeElement?.matches('form input,select,input[type=date]'))return;
      if(!q('[data-refresh-hint]'))live.insertAdjacentHTML('afterbegin','<p data-refresh-hint role="status">Pieejams jaunāks laika posms. <button class="wx-action" data-wx-refresh>Atjaunot prognozi</button></p>');
    }
  };
  document.addEventListener('visibilitychange',check);setInterval(check,60000);check();
  if(!data?.hourly&&!data?.daily)refresh(true);
}
enableSearch();animate();
const details=document.querySelector('[data-weather]');
if(details)stationPage(details);


async function atlas(root) {
  const db=await getPlaces().catch(()=>null);if(!db)return;
  const params=new URLSearchParams(location.search);
  const term=params.get('vieta')?.trim();
  if(term){
    const answer=matches(db,term,2);
    if(answer.length===1){location.replace(url(answer[0]));return;}
    const input=root.querySelector('#wx-search-latvija');input.value=term;input.dispatchEvent(new Event('input'));input.focus();
  }
  const select=root.querySelector('[data-quick-city]');
  const panel=root.querySelector('[data-wx-sample]');
  let revision=0;
  async function selectCity(){
    const rev=++revision,p=db.bySlug.get(select.value);
    const now=Date.now();
    const data=await loadPart(p).catch(()=>null);
    if(rev!==revision)return;
    const slot=data?.hourly?.values.find(s=>s.t===Math.floor(now/H)*H);
    if(!slot){panel.innerHTML=`<a class="wx-action" href="${url(p)}">Laika prognoze · ${p.name} →</a>`;return;}
    const how=conditions(slot.symbol),sun=daylight(dateKey(),p);
    panel.innerHTML=`<div class="wx-visual">${weatherScene(slot)}
    <h2>${p.name} · ${shortTime(slot.t)}</h2>
    <div class="wx-temp">${icon(how.kind)}<strong>${temp(slot.temp)}</strong></div>
    <p>${how.label} · ${mm(slot.rain)}</p>
    <p>Saullēkts ${shortTime(sun.rise)} · Saulriets ${shortTime(sun.set)}</p>
    <div class="wx-inline"><a href="${url(p)}" class="wx-action">Pilna prognoze →</a></div></div>`;
    animate(panel);
  }
  select.addEventListener('change',selectCity);selectCity();
  const first=root.querySelector('[data-pick=from] input'),second=root.querySelector('[data-pick=to] input'),go=root.querySelector('[data-show-pair]'),message=root.querySelector('[data-pair-error]');
  function update(){
    const a=db.bySlug.get(first.dataset.slug),b=db.bySlug.get(second.dataset.slug);
    const warning=!a||!b?'Izvēlies abas vietas sarakstā.':a===b?'Izvēlies divas dažādas vietas.':'';
    message.textContent=warning;
    if(warning)go.removeAttribute('href');
    else go.href=url(a)+'#salidzinat?a='+a.slug+'&b='+b.slug;
  }
  root.querySelector('[data-hub-swap]').addEventListener('click',()=>{
    const a=first.form.querySelector('.wx-choice-parent'),b=second.form.querySelector('.wx-choice-parent');
    [a.textContent,b.textContent]=[b.textContent,a.textContent];
    [first.value,second.value]=[second.value,first.value];[first.dataset.slug,second.dataset.slug]=[second.dataset.slug||'',first.dataset.slug||''];update();
  });
  root.addEventListener('placechosen',update);
  root.querySelector('.wx-route').addEventListener('input',update);
}
const hub=document.querySelector('[data-wx-hub]');if(hub)atlas(hub);

