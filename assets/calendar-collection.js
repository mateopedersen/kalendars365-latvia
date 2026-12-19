(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.K365Collection=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const months=['janvaris','februaris','marts','aprilis','maijs','junijs','julijs','augusts','septembris','oktobris','novembris','decembris'];
 function path(prefix,year,month){if(!['kalendars','pdf-kalendari','meness-kalendars'].includes(prefix)||!Number.isInteger(year)||year<2027||year>2030||(month!=null&&(!Number.isInteger(month)||month<1||month>12)))return null;return '/'+prefix+'/'+year+'/'+(month==null?'':months[month-1]+'/');}
 function step(value,view,direction){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||![1,-1].includes(direction))return null;
  const date=new Date(value+'T12:00:00Z');if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==value)return null;
  if(view==='year')return path('kalendars',date.getUTCFullYear()+direction)?`${date.getUTCFullYear()+direction}-01-01`:null;
  if(['month','list'].includes(view)){date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+direction);}else date.setUTCDate(date.getUTCDate()+(view==='week'?7:1)*direction);
  return date.getUTCFullYear()>=2027&&date.getUTCFullYear()<=2030?date.toISOString().slice(0,10):null;
 }
 function destination(prefix,state){if(!state||!/^\d{4}-\d{2}-\d{2}$/.test(state.shown))return null;const year=Number(state.shown.slice(0,4)),month=Number(state.shown.slice(5,7));return path(prefix,year,state.view==='year'?null:month);}
 // Only decorate links which actually leave this page. Making the gallery
 // fragment absolute reloaded the month and discarded the selected date.
 function lunarLink(href,base,city){
  if(!href||href.startsWith('#'))return null;
  const url=new URL(href,base);
  if(url.origin!==new URL(base).origin||!url.pathname.startsWith('/meness-kalendars/'))return null;
  url.searchParams.set('city',city);
  return url.href;
 }
 return {path,step,destination,lunarLink};
});

if(typeof window==='object'&&typeof document==='object')(()=>{'use strict';
 const root=document.querySelector('[data-calendar-collection]');if(!root)return;
 const filters=root.querySelector('[data-sheet-controls]');
 const sheets=filters?[...root.querySelectorAll('[data-sheet-format]')]:[];
 const paper=filters?.querySelector('[data-sheet-orientation]'),marks=filters?.querySelector('[data-sheet-marks]');
 const sheetMatches=link=>(!paper.value||link.dataset.sheetFormat===paper.value)&&(!marks.value||link.dataset.sheetHolidays===marks.value);
 const feature=root.querySelector('[data-sheet-showcase]');
 const picker=feature?.querySelector('[data-sheet-select]');
 const cards=picker?[...root.querySelectorAll('.a3-design-card,.moon-print-card')]:[];
 // Use the same links and preview variants as the server-rendered cards.
 // If the grid is incomplete, leave the static downloads intact.
 if(picker&&cards.length===picker.options.length&&cards.length){
  const photo=feature.querySelector('[data-sheet-image]');
  const full=feature.querySelector('[data-sheet-original]');
  const pdf=feature.querySelector('[data-sheet-pdf]');
  const image=feature.querySelector('[data-sheet-file]');
  const print=feature.querySelector('[data-sheet-print]');
  const stepper=feature.querySelector('[data-sheet-stepper]');
  const entries=cards.map((card,index)=>({
   card,option:picker.options[index],title:card.querySelector('h3').textContent,
   preview:card.querySelector('.a3-design-preview img,.moon-print-preview img'),
   pdf:card.querySelector('a[download][href$=".pdf"]'),
   image:card.querySelector('a[download][href$=".webp"]')
  }));
  function showDesign(index){
   const entry=entries[index];
   if(!entry)return;
   const {preview,option}=entry;
   picker.selectedIndex=index;
   for(const attr of ['alt','width','height','srcset','src']){
    const value=preview.getAttribute(attr);
    if(value!==null&&photo.getAttribute(attr)!==value)photo.setAttribute(attr,value);
   }
   full.href=image.href=entry.image.href;
   print.href=pdf.href=entry.pdf.href;
   feature.querySelector('[data-sheet-name]').textContent=entry.title;
   feature.querySelector('[data-sheet-meta]').textContent=option.dataset.sheetSpecs;
   feature.querySelector('[data-sheet-index]').textContent=String(index+1)+' / '+entries.length;
   entries.forEach(({card},i)=>card.toggleAttribute('data-sheet-current',i===index));
  }
  if(entries.every(row=>row.preview&&row.image&&row.pdf)){
   // The design picker always covers the complete collection. The two
   // filters below it only narrow the comparison grid.
   picker.addEventListener('change',()=>showDesign(picker.selectedIndex));
   stepper.addEventListener('click',event=>{
    const move=event.target.closest('[data-sheet-move]');
    if(move)showDesign((picker.selectedIndex+Number(move.dataset.sheetMove)+entries.length)%entries.length);
   });
   for(const [index,entry]of entries.entries()){
    const button=document.createElement('button');
    button.type='button';button.className='sheet-view';button.textContent='Skatīt priekšskatījumu';
    button.setAttribute('aria-label','Skatīt priekšskatījumu: '+entry.title);
    button.addEventListener('click',()=>{
     showDesign(index);
     picker.focus({preventScroll:true});
     feature.scrollIntoView({block:'start'});
    });
    entry.pdf.parentElement.before(button);
   }
   picker.closest('label').hidden=false;
   stepper.hidden=false;
   const sync=()=>showDesign(Math.max(0,picker.selectedIndex));
   sync();window.addEventListener('pageshow',sync);
  }
 }

 function narrowSheets(){
  let found=0;
  for(const link of sheets){
   const ok=sheetMatches(link);
   link.closest('.a3-design-card').hidden=!ok;
   if(ok)found++;
  }
  filters.querySelector('[data-sheet-count]').textContent=`Atrastas veidnes: ${found} no ${sheets.length}`;
 }
 function clearFilters(){
  paper.value='';marks.value='';narrowSheets();
 }
 function openPrintTarget(hash){
  const target=hash&&document.getElementById(hash.slice(1));
  if(!target||!root.contains(target))return;
  const gallery=target.closest('.a3-year-gallery,.moon-print-section');
  if(!gallery)return;
  if(filters&&target.hasAttribute('data-sheet-format')&&!sheetMatches(target))clearFilters();
 }
 if(filters&&sheets.length){
  filters.addEventListener('change',narrowSheets);
  filters.querySelector('[data-sheet-reset]').addEventListener('click',clearFilters);
  filters.hidden=false;narrowSheets();
  window.addEventListener('pageshow',narrowSheets);
 }
 if(filters)root.addEventListener('click',event=>{
  const jump=event.target.closest('a[href^="#"]');
  if(jump&&!event.defaultPrevented&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)openPrintTarget(jump.hash);
 });
 window.addEventListener('hashchange',()=>openPrintTarget(location.hash));
 openPrintTarget(location.hash);
 const explorer=root.querySelector('[data-calendar-explorer]'),wide=window.matchMedia('(min-width:1101px)'),api=window.K365Collection;
 const prefix=root.dataset.collectionPrefix,year=Number(root.dataset.collectionYear),month=Number(root.dataset.collectionMonth)||null;
 const sidebar=root.querySelector('.calendar-collection-sidebar');let fitFrame=0;
 function fitExplorer(){fitFrame=0;const height=window.visualViewport?.height||innerHeight;sidebar.dataset.sidebarSticky=String(wide.matches&&sidebar.getBoundingClientRect().height+36<=height);}
 function scheduleFit(){if(!fitFrame)fitFrame=requestAnimationFrame(fitExplorer);}
 function explorerLayout(){explorer.open=wide.matches;scheduleFit();}
 explorerLayout();wide.addEventListener('change',explorerLayout);window.addEventListener('resize',scheduleFit);window.visualViewport?.addEventListener('resize',scheduleFit);new ResizeObserver(scheduleFit).observe(sidebar);explorer.addEventListener('toggle',scheduleFit);
 function carryLunarCity(){
  if(prefix!=='meness-kalendars')return;
  const selected=root.querySelector('[data-lunar-city]')?.value||new URLSearchParams(location.search).get('city');
  if(!window.K365Cities?.some(city=>city.id===selected))return;
  root.querySelectorAll('.calendar-collection-sidebar a,.collection-period-nav a').forEach(link=>{
   const next=api.lunarLink(link.getAttribute('href'),location.href,selected);
   if(next)link.href=next;
  });
 }
 carryLunarCity();root.querySelector('[data-lunar-city]')?.addEventListener('change',carryLunarCity);
 const calendar=root.querySelector('.collection-calendar-app'),calendarTitle=calendar?.querySelector('#calendar-title');if(!calendarTitle)return;
 let navigating=false;
 function updatePeriod(){
  const state=window.K365?.getState();if(!state||navigating)return;
  calendar.querySelectorAll('#calendar-year option').forEach(option=>{if(Number(option.value)<2027||Number(option.value)>2030)option.remove();});
  for(const [action,direction] of [['prev',-1],['next',1]])calendar.querySelector(`[data-action="${action}"]`).disabled=!api.step(state.shown,state.view,direction);
  const next=api.destination('kalendars',state)||'/';
  // Keep initialization idempotent when the selected month or year already
  // matches this collection's period.
  if(next===api.path('kalendars',year,month))return;
  const target=new URL(next,location.origin);target.searchParams.set('date',state.selected||state.shown);if(state.view!=='year'||next==='/')target.searchParams.set('view',state.view);target.hash=state.view==='year'?'':'calendar-app';navigating=true;location.assign(target.href);
 }
 calendar.querySelectorAll('[data-action="prev"],[data-action="next"]').forEach(button=>button.addEventListener('click',event=>{const state=window.K365?.getState();if(state&&!api.step(state.shown,state.view,button.dataset.action==='prev'?-1:1)){event.preventDefault();event.stopPropagation();}}));
 calendar.querySelector('[data-action="today"]').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();const today=window.K365?.rigaNow?.()||new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const target=api.path('kalendars',Number(today.slice(0,4)),Number(today.slice(5,7)))||'/';location.assign(target+'?date='+encodeURIComponent(today)+'&view=month#calendar-app');});
 new MutationObserver(updatePeriod).observe(calendarTitle,{childList:true,subtree:true});updatePeriod();
})();
