const version=document.querySelector('meta[name="asset-version"]')?.content||'';
const [core,{createSunPlayer},{advanceSunPlayback}]=await Promise.all([
  import(new URL('./sky-core.mjs?v='+encodeURIComponent(version),import.meta.url)),
  import(new URL('./sun-player.mjs?v='+encodeURIComponent(version),import.meta.url)),
  import(new URL('./sun-player-core.mjs?v='+encodeURIComponent(version),import.meta.url))
]);
const {citySky,dateKey,formatTime,formatDate,rigaInstant,addDays,chartPosition,chartHeight,SunCalc,phaseName,sortedPhases,nextMainPhase,horizonEvents,horizonClock}=core;
window.K365Sky=core;
document.dispatchEvent(new CustomEvent('k365:skyready'));
const cities=Array.isArray(window.K365Cities)?window.K365Cities:[];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const liveDate=day=>globalThis.CalendarCore?.liveDateLabel?.(day)||formatDate(day);
const clock=new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const zone=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Riga',timeZoneName:'short'});
function moonPath(phase,lit){const radius=43,x=50,y=50,cos=1-2*lit,waxing=phase<.5;const terminator=Math.max(.01,Math.abs(cos)*radius),sweep=waxing?1:0;return `M ${x} ${y-radius} A ${radius} ${radius} 0 0 ${sweep} ${x} ${y+radius} A ${terminator} ${radius} 0 0 ${cos>0?(waxing?0:1):(waxing?1:0)} ${x} ${y-radius} Z`;}

function eventLabel(events,absent,sky){return events.length?events.map(value=>horizonClock(value,sky)).join(' · '):absent;}
function dailyText(minutes){return minutes==null?'—':`${Math.floor(minutes/60)} h ${minutes%60} min`;}
function initTool(root){const q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)];const select=q('[data-sky-city-select]'),dateInput=q('[data-sky-date]'),slider=q('[data-sky-slider]');const query=new URLSearchParams(location.search);
const isMoon=root.dataset.skyKind==='moon', body=isMoon?'moon':'sun';
const phases=sortedPhases(JSON.parse(q('[data-sky-phases]').textContent));
const fixedCity=root.dataset.skyCityRoute==='true';
const routeCity=cities.find(c=>c.id===root.dataset.skyCity)||cities[0];
let city=(!fixedCity&&cities.find(c=>c.id===query.get('city')))||routeCity,day=query.get('date')||dateKey(),sky,live=!query.has('date'),playFrame=0,lastFrame=0,elapsed=0,minutes=720;let scene,sceneSnapshot,requestedInstant=Date.parse(query.get('time')||''),lastValid;const motion=matchMedia('(prefers-reduced-motion: reduce)');const sceneRoot=q('[data-sun-experience]'),player=sceneRoot?createSunPlayer(sceneRoot):null;if(sceneRoot)import(new URL('./sun-scene.mjs?v='+encodeURIComponent(version),import.meta.url)).then(({createSunScene})=>{scene=createSunScene(sceneRoot);if(sceneSnapshot)scene.update(sceneSnapshot);}).catch(()=>{q('[data-sun-mode]').textContent='Arhīva fotogrāfija';q('[data-sun-render-status]').textContent='3D skats nav pieejams. Laika izvēle un grafiks darbojas.';});
function status(text){q('[data-sky-status]').textContent=text;}
// Keep live observations and the sky player on the actual Riga day.
// The compact label opens the native date input for any historical or future day.
const livePicker=document.createElement('button');
livePicker.type='button';livePicker.className='sky-current-date';livePicker.hidden=true;
livePicker.setAttribute('aria-label','Izvēlēties datumu šodienas vietā');
dateInput.setAttribute('aria-label','Datums');dateInput.before(livePicker);
function syncPicker(){
 const current=live&&day===dateKey()&&day<'2027-01-01';
 livePicker.hidden=!current;dateInput.hidden=current;
 if(current){
  const label=new Intl.DateTimeFormat('lv-LV',{timeZone:'UTC',day:'numeric',month:'short'}).format(new Date(day+'T12:00:00Z'));
  livePicker.textContent='Šodien · '+label;
  livePicker.setAttribute('aria-label',livePicker.textContent+'. Izvēlēties citu datumu');
 }
}
livePicker.addEventListener('click',()=>{
  livePicker.hidden=true;dateInput.hidden=false;dateInput.focus();
  try{dateInput.showPicker?.()}catch{}
});
dateInput.addEventListener('blur',()=>{if(dateInput.value===day)syncPicker()});
function playbackState(playing){const button=q('[data-sky-play]');button.setAttribute('aria-pressed',String(playing));button.setAttribute('aria-label',playing?'Apturēt simulāciju':'Atskaņot dienas simulāciju');const label=q('[data-sky-play-label]'),icon=q('[data-sky-play-icon]');if(label)label.textContent=playing?'Pauze':'Atskaņot';if(icon)icon.setAttribute('d',playing?'M8 5v14M16 5v14':'m9 5 11 7-11 7Z');if(sceneRoot)sceneRoot.dataset.playing=String(playing);}
function stop(){cancelAnimationFrame(playFrame);playFrame=0;playbackState(false);} 
function instant(){return new Date(sky.start.getTime()+Number(slider.value)*60000);}
function updatePosition(playbackMinute){if(!sky)return;const moment=Number.isFinite(playbackMinute)?new Date(sky.start.getTime()+playbackMinute*60000):instant(),pos=chartPosition(moment,city,body),x=110+(moment-sky.start)/(sky.end-sky.start)*800,y=chartHeight(pos.altitude);
if(isMoon){
  const light=SunCalc.getMoonIllumination(moment);
  q('[data-sky-disc]').setAttribute('d',moonPath(light.phase,light.fraction));
}
nextPhase(moment);
q('[data-sky-orb]').setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)})`);q('[data-sky-orb]').style.opacity=pos.altitude<0&&!isMoon?'.75':'1';q('[data-sky-cursor]').setAttribute('x1',x);q('[data-sky-cursor]').setAttribute('x2',x);q('[data-sky-clock]').textContent=clock.format(moment);q('[data-sky-clock-zone]').textContent=zone.formatToParts(moment).find(x=>x.type==='timeZoneName')?.value||'Europe/Riga';q('[data-sky-altitude]').textContent=pos.altitude.toLocaleString('lv-LV',{useGrouping:false,maximumFractionDigits:1})+'°';q('[data-sky-azimuth]').textContent=pos.azimuth.toLocaleString('lv-LV',{useGrouping:false,maximumFractionDigits:1})+'°';q('[data-sky-position-state]').textContent=pos.altitude>=0?'Virs horizonta':'Zem horizonta';slider.setAttribute('aria-valuetext',clock.format(moment)+' '+q('[data-sky-clock-zone]').textContent);if(sceneRoot)sceneRoot.style.setProperty('--sun-progress',(Number(slider.value)/Number(slider.max)*100).toFixed(2)+'%');sceneSnapshot={city,position:pos,instant:moment};scene?.update(sceneSnapshot);qa('[data-sun-moment]').forEach(button=>button.setAttribute('aria-pressed',String(Boolean(sky.sun[button.dataset.sunMoment])&&Math.abs(moment-sky.sun[button.dataset.sunMoment])<60000)));}
function paintPath(){
  // Local clock labels shift on 23/25 hour dates, just like the cursor.
  for(const mark of qa('[data-sky-hour]')){
    const h=Number(mark.dataset.skyHour);
    const t=h===24?sky.end:rigaInstant(day,h);
    mark.setAttribute('transform',`translate(${110+800*(t-sky.start)/(sky.end-sky.start)} 0)`);
  }
  const total=(sky.end-sky.start)/60000,points=[];for(let i=0;i<=96;i++){const value=i/96,totalMinutes=value*total,p=chartPosition(new Date(sky.start.getTime()+totalMinutes*60000),city,body);points.push([110+value*800,chartHeight(p.altitude)]);}const d=points.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(' ');q('[data-sky-path]').setAttribute('d',d);q('[data-sky-fill]').setAttribute('d',d+' L910 388 L110 388Z');}
let phaseMinute;
function nextPhase(moment){
  const minute=Math.floor(moment.getTime()/60000);
  if(phaseMinute===minute)return;
  phaseMinute=minute;
  const row=nextMainPhase(phases,new Date(minute*60000));
  const p=q('[data-sky-next-phase]');
  p.textContent=row
    ? `Nākamā pamatfāze no izvēlētā laika: ${row.phase.toLocaleLowerCase('lv')}, ${liveDate(dateKey(row.date))} plkst. ${formatTime(row.date)}.`
    : 'Šim laikam tabulā nav pieejama nākamā pamatfāze.';
}

function dailyStrip(){
  const events = horizonEvents(sky,body);
  const holder = q('[data-sky-events]');
  holder.replaceChildren();
  q('[data-sky-day]').textContent = `${city.name} · ${liveDate(day)}`;
  const hint = q('[data-sky-hint]');
  if (!isMoon) {
    hint.textContent = `Dienas garums ${dailyText(sky.daylightMinutes)}. Izvēlies laiku, lai redzētu Saules virzienu.`;
  } else if(sky.moon.rises.length && sky.moon.sets.length) {
    hint.textContent = events[0].label === 'Mēness riets'
      ? 'Mēness ir virs horizonta jau pusnaktī. Vispirms tas noriet, vēlāk atkal uzlec.'
      : 'Notikumi laika secībā. Izvēlies lēktu vai rietu, lai grafikā atrastu Mēness virzienu.';
  } else if(sky.moon.rises.length || sky.moon.sets.length) {
    hint.textContent = sky.moon.rises.length
      ? 'Pēc lēkta Mēness paliek virs horizonta līdz pusnaktij. Skati arī nākamo datumu.'
      : 'Mēness šajā diennaktī tikai noriet. Lēkta laiku meklē iepriekšējā dienā.';
  } else {
    hint.textContent = chartPosition(sky.start,city,body).altitude >= 0
      ? 'Šajā diennaktī Mēness nenoriet.' : 'Šajā diennaktī Mēness neuzlec.';
  }
  for (const item of events) {
    const tile=document.createElement(item.time ? 'button' : 'div');
    const name=document.createElement('span');
    const value=document.createElement('strong');
    name.textContent=item.label;
    value.textContent=item.time?horizonClock(item.time,sky):'Nav šajā datumā';
    tile.append(name,value);
    if(item.time){
      tile.type='button';
      tile.setAttribute('aria-controls','sky-plot');
      tile.addEventListener('click',()=>{
        live=false;
        stop();
        const minute=Math.min(Number(slider.max),Math.max(0,Math.round((item.time-sky.start)/60000)));
        slider.value=minute;
        updatePosition();
        sceneRoot?.dispatchEvent(new CustomEvent('k365:sun-fit'));
        player?.reveal();
        const destination=isMoon?q('#sky-plot'):sceneRoot||q('#sky-plot');
        q('#sky-plot').focus({preventScroll:true});
        destination.scrollIntoView({block:'nearest',behavior:'instant'});
      });
    }
    holder.append(tile);
  }
  q('[data-sky-strip]').hidden=false;
}
function render(updateUrl=false,preserve=false){const previous=sky?instant():null;let warning='';try{sky=citySky(day,city);}catch(error){if(lastValid){({city,day,sky}=lastValid);select.value=city.id;dateInput.value=day;status(error.message);return;}warning=error.message+' Parādīta šodiena.';day=dateKey();sky=citySky(day,city);}lastValid={city,day,sky};stop();select.value=city.id;dateInput.value=day;syncPicker();
qa('[data-sky-step]').forEach(b=>{b.disabled=day===(b.dataset.skyStep==='-1'?'1901-01-01':'2099-12-31');});
q('[data-sky-place-name]').textContent=city.name;q('[data-sky-heading]').textContent=city.name+' · '+liveDate(day);
q('[data-sky-zone]').textContent=sky.timeZone+' · '+((sky.end-sky.start)/3600000)+' h';const photo=q('[data-sky-photo]');photo.srcset=city.photo.srcset;photo.src=city.photo.src;photo.alt=city.photo.alt;qa('[data-sky-value]').forEach(el=>el.textContent=formatTime(sky.sun[el.dataset.skyValue]));q('[data-sky-daylight]').textContent=dailyText(sky.daylightMinutes);q('[data-sky-golden="morning"]').textContent=sky.sun.goldenMorningStart&&sky.sun.goldenHourEnd?formatTime(sky.sun.goldenMorningStart)+'–'+formatTime(sky.sun.goldenHourEnd):'Nav šajā datumā';q('[data-sky-golden="evening"]').textContent=sky.sun.goldenHour&&sky.sun.goldenEveningEnd?formatTime(sky.sun.goldenHour)+'–'+formatTime(sky.sun.goldenEveningEnd):'Nav šajā datumā';q('[data-sky-moon-rise]').textContent=eventLabel(sky.moon.rises,'Šajā dienā neuzlec',sky);q('[data-sky-moon-set]').textContent=eventLabel(sky.moon.sets,'Šajā dienā nenoriet',sky);q('[data-sky-phase]').textContent=sky.moon.name;q('[data-sky-illumination]').textContent=(sky.moon.fraction*100).toLocaleString('lv-LV',{useGrouping:false,maximumFractionDigits:1})+' % apgaismots';q('[data-sky-moon-path]').setAttribute('d',moonPath(sky.moon.phase,sky.moon.fraction));slider.max=Math.round((sky.end-sky.start)/60000)-1;minutes=live&&day===dateKey()?Math.max(0,Math.min(Number(slider.max),(Date.now()-sky.start)/60000)):(rigaInstant(day,12)-sky.start)/60000;if(preserve&&previous>=sky.start&&previous<sky.end)minutes=(previous-sky.start)/60000;if(Number.isFinite(requestedInstant)&&requestedInstant>=sky.start&&requestedInstant<sky.end){minutes=(requestedInstant-sky.start)/60000;live=false;}requestedInstant=NaN;slider.value=Math.max(0,Math.min(Number(slider.max),Math.round(minutes)));qa('[data-sun-moment]').forEach(button=>{const event=sky.sun[button.dataset.sunMoment];button.disabled=!event;const label=q('[data-sun-moment-time="'+button.dataset.sunMoment+'"]');if(label)label.textContent=formatTime(event);});dailyStrip();paintPath();updatePosition();document.dispatchEvent(new CustomEvent('k365:sky-datechange',{detail:{date:day,city:city.id}}));status(warning);if(updateUrl){const url=new URL(location.href);url.searchParams.set('date',day);url.searchParams.set('city',city.id);url.searchParams.delete('time');history.replaceState(null,'',url);}}
const example=fixedCity&&document.querySelector('[data-example-date]');
if(example){
  const exercise=document.createElement('button');
  exercise.type='button';
  exercise.className='reading-date';
  exercise.dataset.readingDate=example.dataset.exampleDate;
  exercise.textContent='Atvērt aprēķinu ('+example.querySelector('time').textContent+')';
  example.replaceWith(exercise);
  exercise.addEventListener('click',()=>{
    city=routeCity;
    day=exercise.dataset.readingDate;
    live=false;
    render(true);
    dateInput.focus({preventScroll:true});
    dateInput.scrollIntoView({block:'center',behavior:motion.matches?'instant':'smooth'});
  });
}
q('[data-sky-form]').addEventListener('submit',e=>{e.preventDefault();day=dateInput.value;city=cities.find(c=>c.id===select.value)||city;live=false;render(true);player?.reveal();});select.addEventListener('change',()=>{const next=cities.find(c=>c.id===select.value);if(!next)return;if(root.dataset.skyCityRoute==='true'&&next.id!==root.dataset.skyCity){const prefix=root.dataset.skyKind==='moon'?'/meness-lekts-un-riets/':'/saullekts-saulriets/';location.assign(prefix+next.id+'/?date='+encodeURIComponent(dateInput.value||day)+'&time='+encodeURIComponent(instant().toISOString()));return;}city=next;day=dateInput.value||day;render(true,true);});dateInput.addEventListener('change',()=>{day=dateInput.value;live=false;render(true);});qa('[data-sky-step]').forEach(b=>b.addEventListener('click',()=>{try{day=addDays(day,Number(b.dataset.skyStep));live=false;render(true);}catch(e){status(e.message);}}));q('[data-sky-live]').addEventListener('click',()=>{live=true;day=dateKey();render(true);});slider.addEventListener('input',()=>{live=false;stop();updatePosition();});qa('[data-sun-moment]').forEach(button=>button.addEventListener('click',()=>{const event=sky?.sun[button.dataset.sunMoment];if(!event)return;live=false;stop();slider.value=Math.max(0,Math.min(Number(slider.max),Math.round((event-sky.start)/60000)));updatePosition();sceneRoot?.dispatchEvent(new CustomEvent('k365:sun-fit'));player?.reveal();}));motion.addEventListener('change',()=>{if(motion.matches)stop();});q('[data-sky-play]').addEventListener('click',()=>{if(playFrame){stop();return;}live=false;sceneRoot?.dispatchEvent(new CustomEvent('k365:sun-fit'));player?.reveal();playbackState(true);lastFrame=performance.now();elapsed=Number(slider.value);if(elapsed>=Number(slider.max))elapsed=0;let lastPaint=0;const step=now=>{const rate=Number(q('[data-sun-speed]')?.value)||25,next=advanceSunPlayback(elapsed,now-lastFrame,rate,Number(slider.max));lastFrame=now;elapsed=next.minute;if(now-lastPaint>=33||next.ended){slider.value=Math.floor(elapsed);updatePosition(elapsed);lastPaint=now;}if(next.ended){stop();return;}playFrame=requestAnimationFrame(step);};playFrame=requestAnimationFrame(step);});sceneRoot?.addEventListener('k365:sun-outofview',stop);q('[data-sky-share]').addEventListener('click',async()=>{const url=new URL(location.href);url.searchParams.set('date',day);url.searchParams.set('city',city.id);url.searchParams.set('time',instant().toISOString());try{await navigator.clipboard.writeText(url.href);status('Saite ir nokopēta.');}catch{status('Saite: '+url.href);}});document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});setInterval(()=>{if(!document.hidden&&live){if(day!==dateKey()){day=dateKey();render();}else{slider.value=Math.max(0,Math.min(Number(slider.max),(Date.now()-sky.start)/60000));updatePosition();}}},30000);render();}
function updateHome(){const select=document.getElementById('city-select');if(!select||window.K365Location&&!window.K365Location.current)return;const city=window.K365Location?.current||cities.find(c=>c.id===select.value);if(!city)return;const timeZone=city.timeZone||'Europe/Riga',sky=citySky(dateKey(new Date(),timeZone),city),phase=SunCalc.getMoonIllumination(new Date());const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};set('city-moonrise',eventLabel(sky.moon.rises,'Šodien neuzlec',sky));set('city-moonset',eventLabel(sky.moon.sets,'Šodien nenoriet',sky));set('city-moon-phase',phaseName(phase.phase));set('city-moon-light',(phase.fraction*100).toLocaleString('lv-LV',{useGrouping:false,maximumFractionDigits:0})+' %');const link=document.getElementById('city-moon-link');if(link){link.href=city.external?'/meness-kalendars/':'/meness-lekts-un-riets/'+city.id+'/';link.textContent=city.external?'Latvijas Mēness kalendārs →':'Mēness laiki un datuma izvēle →';}}
async function loadCityTimes(retry=false){
  const url=new URL('./city-photo-cards.mjs',import.meta.url);
  url.searchParams.set('v',version);
  if(retry)url.searchParams.set('retry','1');
  let cards;
  try{
    cards=await import(url);
  }catch{
    for(const label of document.querySelectorAll('[data-city-photo-date]')){
      label.textContent='Lai skatītu laikus, atver izvēlētās pilsētas lapu.';
    }
    if(!retry)window.addEventListener('online',()=>loadCityTimes(true),{once:true});
    return;
  }
  cards.initCityPhotoCards(document,core,cities);
}
function init(){if(!cities.length)return;document.addEventListener('k365:citychange',event=>{if(event.detail.source!=='detecting')updateHome();});if(window.K365Location)window.K365Location.ready.then(updateHome);document.querySelectorAll('[data-sky-tool]').forEach(initTool);if(document.querySelector('[data-city-photo-cards]'))loadCityTimes();document.getElementById('city-select')?.addEventListener('change',updateHome);updateHome();setInterval(()=>{if(!document.hidden)updateHome();},60000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
