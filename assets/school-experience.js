(()=>{'use strict';
const D=window.CalendarCore,C=window.SchoolCalendarCore;if(!D||!C)return;
const $=(root,selector)=>root.querySelector(selector),$$=(root,selector)=>[...root.querySelectorAll(selector)];
function element(tag,text,className){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(className)node.className=className;
  return node;
}
function download(events,title,file){return globalThis.Calendar365Downloads.save(C.makeICS(events,title),file,'text/calendar;charset=utf-8');}

const root=document.querySelector('[data-school-experience]');
if(root){
  const data=JSON.parse($(root,'[data-school-data]').textContent);
  let school=data.school;
  const year=$(root,'[data-school-year]'),grade=$(root,'[data-school-class]'),month=$(root,'[data-school-month]'),grid=$(root,'[data-school-month-grid]'),detail=$(root,'[data-school-day-detail]'),feedback=$(root,'[data-school-feedback]'),onlySaved=$(root,'[data-school-saved-only]');
  const incoming=new URL(location.href),setOption=(select,value)=>{if([...select.options].some(option=>option.value===value))select.value=value;};
  setOption(year,incoming.searchParams.get('macibu-gads'));setOption(grade,incoming.searchParams.get('klase'));
  let storageKey, saved=new Set(), selected;
  const active=()=>Object.hasOwn(data.periods,year.value),currentGrade=()=>Number(grade.value);
  function choosePeriod(){
    if(!active())return;
    school=data.periods[year.value];
    storageKey='k365-school-breaks-'+year.value;
    const allowed=new Set(school.breaks.map(b=>b.id));
    saved=new Set();
    try {
      const value=JSON.parse(localStorage.getItem(storageKey)||'[]');
      if(Array.isArray(value))saved=new Set(value.filter(id=>allowed.has(id)));
    }catch{}
    const today=D.todayRiga(), inRange=today>=school.start && today<=school.end;
    selected=inRange?today:school.start;
    const todayButton=$(root,'[data-school-today]');
    todayButton.textContent=inRange?'Šodien':'Perioda sākums';
    const m=new Date(school.start+'T12:00:00Z');
    const fmt=new Intl.DateTimeFormat('lv-LV',{month:'long',timeZone:'UTC'});
    month.replaceChildren();
    while(m.toISOString().slice(0,10)<=school.end) {
      const label=fmt.format(m);
      month.add(new Option(label.charAt(0).toUpperCase()+label.slice(1)+' '+m.getUTCFullYear(),m.toISOString().slice(0,7)));
      m.setUTCMonth(m.getUTCMonth()+1);
    }
    month.value=selected.slice(0,7);
    const form=$(root,'[data-school-counter]');
    const spring=school.breaks.find(b=>b.id==='spring');
    for(const key of ['from','to']){
      const input=form.elements[key];
      input.min=school.start;input.max=school.end;
      input.value=D.dateISO(D.addDays(key==='from'?spring.start:spring.end,key==='from'?-2:2));
    }
    const container=$(root,'[data-school-break-grid]');
    for(const b of school.breaks){
      const card=$(root,'[data-school-break="'+b.id+'"]');
      container.append(card);
      card.dataset.start=b.start;card.dataset.end=b.end;
      $(card,'h3').textContent=b.label;
      const time=$(card,'time');
      time.dateTime=b.start;
      time.textContent=D.dateLabel(b.start)+' – '+D.dateLabel(b.end);
      $(card,'.school-break-duration strong').textContent=D.diffDays(b.start,b.end)+1;
      $(card,'[data-school-export]').setAttribute('aria-label','Lejupielādēt ICS. '+b.label);
    }
  }
  choosePeriod();
  const selectedPeriods=()=>C.periods(school,currentGrade());
  const csvButton=$(root,'[data-v2-school-csv]'),csvStatus=$(root,'[data-v2-school-status]');
  csvButton?.addEventListener('click',()=>{
    try{
      if(!active())throw Error('Šim mācību gadam datumi vēl nav publicēti.');
      const ids=new Set($$(root,'[data-school-break]').filter(card=>!card.hidden).map(card=>card.dataset.schoolBreak));
      const periods=selectedPeriods().filter(item=>ids.has(item.id));if(!periods.length)throw Error('Atlasē nav brīvlaiku.');
      const rows=[['Brīvlaiks','Sākums','Beigas','Kalendārās dienas','Klase','Avots'],...periods.map(item=>[item.label,item.start,item.end,D.diffDays(item.start,item.end)+1,currentGrade(),item.source])];
      const cell=value=>'"'+String(value??'').replace(/^[\s]*[=+@-]/,match=>"'"+match).replaceAll('"','""')+'"';
      const text='\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
      link.href=url;link.download=`skolas-brivlaiki-${currentGrade()}-klase-${year.value}.csv`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      csvStatus.textContent=`Sagatavoto brīvlaiku periodu skaits: ${periods.length}.`;
    }catch(error){csvStatus.textContent=error.message;}
  });
  function calendarCells(){
    const [y,m]=month.value.split('-').map(Number),first=`${y}-${String(m).padStart(2,'0')}-01`,offset=D.weekday(first)-1,last=new Date(Date.UTC(y,m,0)).getUTCDate();
    const cells=document.createDocumentFragment();
    for(let i=0;i<offset;i++){
      const spacer=element('span');
      spacer.setAttribute('aria-hidden','true');
      cells.append(spacer);
    }
    for(let day=1;day<=last;day++){
      const date=first.slice(0,-2)+String(day).padStart(2,'0'),item=C.classify(school,currentGrade(),date,data.holidays);
      const classes=['school-day',`is-${item.kind}`,item.weekend?'is-weekend':'',item.holiday?'is-holiday':'',date===D.todayRiga()?'is-today':''].filter(Boolean).join(' ');
      const button=element('button',String(day),classes);
      button.type='button';
      button.dataset.schoolDay=date;
      button.setAttribute('aria-pressed',String(date===selected));
      button.setAttribute('aria-label',D.dateLabel(date)+' · '+item.label);
      if(item.holiday){
        const dot=element('span',undefined,'school-day-dot');
        dot.setAttribute('aria-hidden','true');
        button.append(dot);
      }
      cells.append(button);
    }
    return cells;
  }
  function renderDetail(){
    const item=C.classify(school,currentGrade(),selected,data.holidays);
    detail.replaceChildren(
      element('span',`${currentGrade()}. KLASE · IZVĒLĒTAIS DATUMS`,'hub-kicker'),
      element('h3',D.dateLabel(selected)),element('strong',item.label),
    );
    if(item.period)detail.append(element('p',`${D.dateLabel(item.period.start)} – ${D.dateLabel(item.period.end)}`));
    if(item.period&&item.holiday)detail.append(element('p',`Arī svētku brīvdiena: ${item.holiday.title}`));
    detail.append(element('p',item.kind==='study'?'Mācību pamatgrafiks; pārbaudi savas skolas paziņojumus.':item.kind==='unknown'?'Nenoteikts periods netiek uzskatīts par brīvlaiku.':'Datums attiecas uz pašlaik izvēlēto klasi.'));
    let source;
    try{source=new URL(item.period?.source || (selected<'2027-09-01'?data.springSource:data.source.url));}catch{}
    if(source?.protocol==='https:'){
      const link=element('a','Oficiālais skolas datumu avots ↗');
      link.href=source.href;link.target='_blank';link.rel='noopener';
      detail.append(link);
    }
  }
  function renderMonth(){grid.replaceChildren(calendarCells());$$ (root,'[data-school-month-step]').forEach(button=>button.disabled=Number(button.dataset.schoolMonthStep)<0?month.selectedIndex===0:month.selectedIndex===month.options.length-1);renderDetail();}
  function counter(){const form=$(root,'[data-school-counter]'),output=$(root,'[data-school-counter-result]');if(!active()){output.textContent='Šim gadam oficiālie datumi nav publicēti.';return}try{const result=C.countRange(school,currentGrade(),form.elements.from.value,form.elements.to.value,data.holidays);output.textContent=`${result.free} no ${result.total} dienām bez regulārām mācībām. Mācību pamatgrafika dienas: ${result.study}.${result.unknown?` Nenoteiktas dienas pēc klases mācību gada beigām: ${result.unknown}.`:''}`;}catch(error){output.textContent=error.message;}}
  function render(){
    const valid=active(),ids=new Set(selectedPeriods().map(item=>item.id));
    $(root,'[data-school-pending]').hidden=valid;
    $(root,'.school-official-badge').hidden=!valid;
    if(csvButton)csvButton.disabled=!valid;
    if(csvStatus)csvStatus.textContent='';
    ['.school-month-section','.school-planner','.school-universities'].forEach(selector=>$(root,selector).hidden=!valid);
    $(root,'[data-school-end]').textContent=valid?D.dateLabel(C.gradeEnd(school,currentGrade())):'Datumi vēl nav publicēti';
    const note=$(root,'[data-school-grade-note]');
    note.textContent=currentGrade()===1?'Arī 1. klasei ir pavasara brīvlaiks. Par papildu brīvdienu nedēļu otrajā semestrī lemj skola, tāpēc tās datumus pārbaudi skolas paziņojumā.':[9,12].includes(currentGrade())?'Izlaiduma klase: 1. jūnijs nav šīs klases oficiālais vasaras brīvlaika sākums. Eksāmenus pārbaudi atsevišķi.':'Vienots Latvijas pamatgrafiks. Reģionu izvēle nav vajadzīga; skolas īpašos paziņojumus pārbaudi atsevišķi.';
    let visible=0;
    $$ (root,'[data-school-break]').forEach(card=>{const id=card.dataset.schoolBreak;card.hidden=!valid||!ids.has(id)||(onlySaved.checked&&!saved.has(id));if(!card.hidden)visible++;const button=$(card,'[data-school-save]');button.setAttribute('aria-pressed',String(saved.has(id)));button.setAttribute('aria-label',`${saved.has(id)?'Noņemt no saglabātajiem':'Saglabāt'}: ${school.breaks.find(item=>item.id===id).label}`);});
    $(root,'[data-school-empty]').hidden=!valid||visible>0;
    $(root,'[data-school-saved-count]').textContent=[...saved].filter(id=>ids.has(id)).length;
    const next=valid?C.nextBreak(school,currentGrade(),D.todayRiga()):null,nextRoot=$(root,'[data-school-next]');
    if(next){
      const dates=element('time',`${D.dateLabel(next.start)} – ${D.dateLabel(next.end)}`);
      dates.dateTime=next.start;
      nextRoot.replaceChildren(element('span',next.ongoing?'BRĪVLAIKS ŠOBRĪD':'NĀKAMAIS BRĪVLAIKS'),
        element('strong',next.label),dates,element('b',next.ongoing?'Oficiālais periods ir sācies':`Pēc ${next.daysUntil} dienām`));
    }else if(valid){
      nextRoot.replaceChildren(element('span','IZVĒLĒTAIS PERIODS'),element('strong',school.label),element('p','Šajā periodā klasei vairs nav gaidāmu brīvlaiku.'));
    }else{
      nextRoot.replaceChildren(element('span','NĀKAMAIS MĀCĪBU GADS'),element('strong','Datumi vēl nav publicēti'),element('p','Pārbaudīsim pēc oficiālā grafika publicēšanas.'));
    }
    $$ (root,'[data-school-export]').forEach(button=>button.disabled=!valid);
    if(valid){renderMonth();counter();}
  }
  year.addEventListener('change',()=>{choosePeriod();render()});grade.addEventListener('change',render);onlySaved.addEventListener('change',render);
  month.addEventListener('change',()=>{if(!selected.startsWith(month.value))selected=month.value+'-01';renderMonth()});
  root.addEventListener('click',event=>{
    const save=event.target.closest('[data-school-save]');if(save){const id=save.dataset.schoolSave;saved.has(id)?saved.delete(id):saved.add(id);try{localStorage.setItem(storageKey,JSON.stringify([...saved]));feedback.textContent='Izvēle saglabāta šajā pārlūkā.';}catch{feedback.textContent='Izvēle mainīta, bet pārlūka krātuve nav pieejama.'}render();return}
    const exporter=event.target.closest('[data-school-export]');if(exporter&&active()){
      const id=exporter.dataset.schoolExport,events=selectedPeriods().filter(item=>id==='all'?(!onlySaved.checked||saved.has(item.id)):item.id===id).map(item=>({...item,id:`school-${year.value}-${currentGrade()}-${item.id}`,scope:`${currentGrade()}. klase; ${item.scope||'Latvijas vispārējās izglītības pamatgrafiks'}`,source:item.source}));
      if(!events.length){feedback.textContent='Vispirms atlasi vismaz vienu brīvlaiku.';return}download(events,`Skolas brīvlaiki · ${currentGrade()}. klase · ${school.label}`,`kalendars365-skola-${currentGrade()}-klase-${id}-${year.value}.ics`);feedback.textContent='Kalendāra fails sagatavots.';return;
    }
    const step=event.target.closest('[data-school-month-step]');if(step){month.selectedIndex+=Number(step.dataset.schoolMonthStep);selected=month.value+'-01';renderMonth();return}
    const day=event.target.closest('[data-school-day]');if(day){selected=day.dataset.schoolDay;renderMonth();return}
    if(event.target.closest('[data-school-today]')){selected=D.todayRiga();if(selected<school.start||selected>school.end)selected=school.start;month.value=selected.slice(0,7);renderMonth();return}
    if(event.target.closest('[data-school-print]')){
      document.getElementById('school-print-sheet')?.remove();
      const sheet=element('section',undefined,'school-print-sheet');
      sheet.id='school-print-sheet';
      const weekdays=element('div',undefined,'school-weekdays');
      weekdays.append(...['P','O','T','C','Pk','S','Sv'].map(label=>element('b',label)));
      const printGrid=element('div',undefined,'school-month-grid');
      printGrid.append(calendarCells());
      const legend=element('div',undefined,'school-calendar-legend');
      legend.append(element('span','Brīvlaiks','legend-break'),element('span','Svētku brīvdiena','legend-holiday'),element('span','Nedēļas nogale','legend-weekend'));
      sheet.append(element('h1',month.selectedOptions[0].textContent),element('p',`${currentGrade()}. klase · ${school.label}`),weekdays,printGrid,legend,element('footer','Kalendārs365 · kalendars365.lv'));
      document.body.append(sheet);document.body.classList.add('school-printing');
      window.addEventListener('afterprint',()=>{document.body.classList.remove('school-printing');sheet.remove()},{once:true});window.print();
    }
  });
  $(root,'[data-school-counter]').addEventListener('submit',event=>{event.preventDefault();counter()});render();
  const breakMatch=/^#brivlaiks-(autumn|winter|spring|summer)$/.exec(incoming.hash);
  if(breakMatch){const target=$$(root,'[data-school-break]').find(card=>card.dataset.schoolBreak===breakMatch[1]);if(target&&!target.hidden){onlySaved.checked=false;render();requestAnimationFrame(()=>target.scrollIntoView({block:'center'}));}}

}

document.querySelectorAll('[data-university-explorer]').forEach(explorer=>{
  const data=JSON.parse($(explorer,'[data-university-data]').textContent),choice=$(explorer,'[data-uni-choice]'),search=$(explorer,'[data-uni-search-input]'),kind=$(explorer,'[data-uni-kind]'),verified=$(explorer,'[data-uni-verified-only]'),cards=$$(explorer,'[data-university]');
  const incoming=new URL(location.href),institution=incoming.searchParams.get('augstskola'),calendar=incoming.searchParams.get('grafiks');
  const incomingCard=cards.find(card=>card.dataset.university===institution),knownCalendar=data.calendars.find(item=>item.id===calendar);
  if(incomingCard&&[...choice.options].some(option=>option.value===institution)){
    choice.value=institution;
    const picker=$(incomingCard,'[data-uni-variant-picker]');
    if(picker&&knownCalendar&&[...picker.options].some(option=>option.value===calendar))picker.value=calendar;
  }
  // Without JavaScript and in print the list is complete. Filtering always
  // considers every published period, including those beyond the preview.
  function updatePeriods(panel, expanded) {
    const rows=$$(panel,'[data-uni-event-kind]');
    const toggle=$(panel,'[data-more-dates]');
    const limit=3;
    let visible=0;
    rows.forEach(row=>{
      row.hidden=kind.value!=='all'&&kind.value!==row.dataset.uniEventKind;
      if(!row.hidden)visible++;
      row.classList.toggle('is-folded-date',!row.hidden&&!expanded&&visible>limit);
    });
    toggle.hidden=visible<=limit;
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.textContent=expanded?'Rādīt mazāk':`Visi studiju periodi (${visible})`;
    $(panel,'.school-uni-filter-empty').hidden=visible>0;
  }
  $$(explorer,'[data-more-dates]').forEach(toggle=>toggle.addEventListener('click',()=>{
    updatePeriods(toggle.closest('[data-uni-variant]'),toggle.getAttribute('aria-expanded')!=='true');
  }));
  const render=()=>{
    const query=C.normalize(search.value.trim());let count=0;
    cards.forEach(card=>{
      card.hidden=(choice.value!=='all'&&choice.value!==card.dataset.university)||(query&&!C.normalize(card.dataset.uniSearch).includes(query))||(verified.checked&&card.dataset.uniVerified!=='true');
      if(!card.hidden)count++;
      const picker=$(card,'[data-uni-variant-picker]');
      $$ (card,'[data-uni-variant]').forEach((panel,index)=>{
        panel.hidden=picker?panel.dataset.uniVariant!==picker.value:index!==0;
        updatePeriods(panel,choice.value!=='all');
      });
    });
    $(explorer,'[data-uni-result]').textContent=`Parādītas ${count} no ${cards.length} augstskolām`;
    $(explorer,'[data-uni-empty]').hidden=count>0;
  };
  choice.addEventListener('change',render);search.addEventListener('input',render);kind.addEventListener('change',render);verified.addEventListener('change',render);
  $$ (explorer,'[data-uni-variant-picker]').forEach(picker=>picker.addEventListener('change',render));
  explorer.addEventListener('click',event=>{
    const button=event.target.closest('[data-uni-export]');if(!button)return;
    const calendar=data.calendars.find(item=>item.id===button.dataset.uniExport);if(!calendar)return;
    const events=calendar.events.map((item,index)=>({...item,id:`university-${calendar.id}-${index}-${item.start}`,scope:[calendar.institution,calendar.scope,item.scope].filter(Boolean).join('\n'),source:calendar.source.url})).filter(item=>kind.value==='all'||item.kind===kind.value);
    if(!events.length){$(explorer,'[data-uni-result]').textContent='Atlasītajam perioda veidam nav publicētu datumu.';return}
    download(events,`${calendar.institution} · 2027`,`kalendars365-${calendar.id}-2027.ics`);
    $(explorer,'[data-uni-result]').textContent=`Sagatavots ${calendar.institution} kalendārs: ${events.length} periodi.`;
  });render();
  if(incomingCard&&incoming.hash==='#study-'+institution&&!incomingCard.hidden)requestAnimationFrame(()=>incomingCard.scrollIntoView({block:'start'}));
});
})();
