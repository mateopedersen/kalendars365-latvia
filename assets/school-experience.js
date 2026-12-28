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
    const source=C.sourceURL(item.period?.source || (selected<'2027-09-01'?data.springSource:data.source.url));
    if(source){
      const link=element('a','Oficiālais skolas datumu avots ↗');
      link.href=source;link.target='_blank';link.rel='noopener';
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
  const data=JSON.parse($(explorer,'[data-university-data]').textContent);
  const choice=$(explorer,'[data-uni-choice]'),search=$(explorer,'[data-uni-search-input]');
  const kind=$(explorer,'[data-uni-kind]'),breaksOnly=$(explorer,'[data-uni-verified-only]');
  const cards=$$(explorer,'[data-university]'),result=$(explorer,'[data-uni-result]'),reset=$(explorer,'[data-university-reset]');
  const grid=$(explorer,'.school-uni-grid'),back=$(explorer,'[data-uni-back]');
  const compactSizes=$(cards[0],'.school-campus img').sizes;
  const schedules=new Map(data.calendars.map(c=>[c.id,c]));
  const address=new URL(location.href),selectedId=address.searchParams.get('augstskola');
  const initialCard=cards.find(card=>card.dataset.university===selectedId);
  const requested=address.searchParams.get('grafiks');
  const pick=card=>$(card,'[data-uni-variant-picker]');
  const primary=card=>card.dataset.university;
  const activeId=card=>pick(card)?.value||primary(card);
  const collator=new Intl.Collator('lv',{numeric:true,sensitivity:'base'});
  const matching=(kindValue,event)=>kindValue==='all'||event.kind===kindValue;
  const choose=(picker,id)=>{
    if(picker&&[...picker.options].some(o=>o.value===id))picker.value=id;
  };
  const date=iso=>{const t=element('time',iso.split('-').reverse().join('.')+'.');t.dateTime=iso;return t};
  function row(event,sources){
    const li=element('li',undefined,'school-uni-event school-uni-event--'+event.kind);
    li.dataset.uniEventKind=event.kind;
    const dates=element('div',undefined,'uni-date');
    if(event.start<'2027-01-01')dates.append('Līdz ',date(event.end));
    else{
      dates.append(date(event.start));
      if(event.end&&event.end!==event.start)dates.append(' – ',date(event.end));
    }
    if(event.timeStart)dates.append(' plkst. '+[event.timeStart,event.timeEnd].filter(Boolean).join('–').replaceAll(':','.'));
    li.append(element('span',data.kinds[event.kind]),element('strong',event.label),dates);
    if(event.scope)li.append(element('small',event.scope));
    const source=C.sourceURL(sources[event.sourceIndex]?.url);
    if(source){
      const link=element('a','Avots','uni-evidence');
      link.href=source;link.target='_blank';link.rel='noopener';
      link.setAttribute('aria-label','Avots. '+event.label);
      li.append(link);
    }
    return li;
  }
  function mount(card,calendar){
    let panel=$(card,'[data-programme-panel]');
    if(!panel){
      panel=$(card,'[data-uni-variant]').cloneNode(true);
      panel.setAttribute('data-programme-panel','');
      $(card,'.school-uni-body').append(panel);
    }
    panel.dataset.uniVariant=calendar.id;
    const list=$(panel,'.school-uni-events');
    list.id='university-dates-'+calendar.id;
    list.replaceChildren(...calendar.events.map(e=>row(e,calendar.sources)));
    $(panel,'[data-more-dates]').setAttribute('aria-controls',list.id);
    $(panel,'[data-uni-export]').dataset.uniExport=calendar.id;
    const link=$(panel,'.school-uni-actions>a');
    const source=C.sourceURL(calendar.sources[calendar.sourceIndex??0]?.url);
    link.hidden=!source;
    if(source)link.href=source;
    else link.removeAttribute('href');
    $(panel,'.school-uni-scope').textContent=calendar.scope;
    return panel;
  }
  function render(){
    const query=C.normalize(search.value.trim()),single=choice.value!=='all';
    let count=0;
    for(const card of cards){
      const id=activeId(card);
      const calendar=schedules.get(id);
      const matches=calendar.events.filter(e=>matching(kind.value,e));
      const omit=(single&&choice.value!==primary(card))||(query&&!C.normalize(card.dataset.uniSearch).includes(query))||
        (breaksOnly.checked&&!calendar.events.some(e=>e.kind==='holiday'))||(!single&&matches.length===0&&!query);
      card.hidden=Boolean(omit);
      if(omit)continue;
      count++;
      const image=$(card,'.school-campus img');
      const sizes=single?'(max-width:850px) 96vw, 800px':compactSizes;
      if(image.sizes!==sizes)image.sizes=sizes;
      let panel=$$(card,'[data-uni-variant]').find(p=>p.dataset.uniVariant===id);
      if(!panel)panel=mount(card,calendar);
      for(const other of $$(card,'[data-uni-variant]'))other.hidden=other!==panel;
      let n=0;
      for(const li of $$(panel,'[data-uni-event-kind]')){
        li.hidden=kind.value!=='all'&&kind.value!==li.dataset.uniEventKind;
        if(!li.hidden)n++;
        li.classList.toggle('is-folded-date',!li.hidden&&!single&&n>2);
      }
      const more=$(panel,'[data-more-dates]');
      more.hidden=single||n<=2;
      more.setAttribute('aria-expanded',String(single));
      more.textContent='Visi datumi ('+n+')';
      $(panel,'.school-uni-filter-empty').hidden=!!n;
      $(panel,'[data-uni-export]').disabled=!n;
    }
    grid.classList.toggle('uni-single',single&&count===1);
    back.hidden=!single||count!==1;
    reset.hidden=!single&&!query&&!breaksOnly.checked&&kind.value==='all';
    result.textContent='Parādītas '+count+' no '+cards.length+' augstskolām';
    $(explorer,'[data-uni-empty]').hidden=count>0;
  }
  function show(card,scroll){
    choice.value=primary(card);search.value='';breaksOnly.checked=false;
    render();
    if(scroll){
      const heading=$(card,'h3');heading.tabIndex=-1;heading.focus({preventScroll:true});
      requestAnimationFrame(()=>card.scrollIntoView({block:'start'}));
    }
  }
  // Fetch the selected institution once. Other faculties and classes are kept
  // out of the initial page and do not slow down the common holiday calendar.
  async function programmes(card,requestedId){
    const button=$(card,'[data-programmes-url]'),picker=pick(card);
    if(!button||button.disabled)return;
    const group=$(card,'.uni-programmes'),filter=$(card,'[data-programme-filter]');
    const input=$(card,'[data-programme-search]'),status=$(card,'[data-programme-status]');
    const code=primary(card);
    button.disabled=true;status.textContent='Ielādējam grafikus…';
    try{
      const resp=await fetch(button.dataset.programmesUrl,{credentials:'same-origin'});
      if(!resp.ok)throw Error();
      const pack=await resp.json();
      if(pack.institution!==code||!pack.calendars.length||!pack.sources.every(s=>C.sourceURL(s.url)))throw Error();
      const items=pack.calendars.sort((a,b)=>collator.compare(a.variantLabel,b.variantLabel));
      for(const item of items){
        if(!item.id.startsWith(code+'-')||!pack.sources[item.sourceIndex]||!item.events.every(e=>pack.sources[e.sourceIndex]&&data.kinds[e.kind]))throw Error();
        item.sources=pack.sources;item.institution=schedules.get(code).institution;
        schedules.set(item.id,item);
      }
      const common=[...picker.options];
      function narrow(){
        const q=C.normalize(input.value.trim()),before=picker.value;
        const found=items.filter(item=>C.normalize([item.variantLabel,item.programmeCode,item.faculty,item.programmeName].join(' ')).includes(q));
        picker.replaceChildren(...common,...found.map(item=>new Option(item.variantLabel,item.id)));
        if(q&&found.length)choose(picker,found.some(i=>i.id===before)?before:found[0].id);
        else choose(picker,before);
        status.textContent=q&&!found.length?'Programma nav atrasta. Parādīts augstskolas pamatgrafiks.':'Papildu grafiki atlasē · '+found.length;
        if(q&&!found.length)picker.value=code;
        render();
      }
      group.hidden=false;filter.hidden=items.length<6;button.hidden=true;
      button.setAttribute('aria-expanded','true');
      input.addEventListener('input',narrow);
      narrow();
      choose(picker,requestedId);
      render();
      if(!requestedId&&choice.value===code&&!card.hidden){
        const control=filter.hidden?picker:input;
        control.focus({preventScroll:true});
        requestAnimationFrame(()=>group.scrollIntoView({block:'nearest'}));
      }
      else if(picker.value!==requestedId)status.textContent='Šis grafiks vairs nav pieejams. Pārbaudi augstskolas pamatgrafiku.';
    }catch{
      status.textContent='Programmu sarakstu neizdevās ielādēt. Mēģini vēlreiz vai atver oficiālo grafiku.';
    }finally{button.disabled=false}
  }
  choice.addEventListener('change',()=>{search.value='';render()});
  search.addEventListener('input',()=>{choice.value='all';render()});
  kind.addEventListener('change',render);breaksOnly.addEventListener('change',render);
  function clearFilters(){
    choice.value='all';search.value='';kind.value='all';breaksOnly.checked=false;
    for(const card of cards){
      const field=$(card,'[data-programme-search]');
      if(field?.value){field.value='';field.dispatchEvent(new Event('input'))}
      choose(pick(card),primary(card));
    }
    render();choice.focus({preventScroll:true});explorer.scrollIntoView({block:'start'});
  }
  reset.addEventListener('click',clearFilters);
  back.addEventListener('click',clearFilters);
  for(const card of cards){
    const button=$(card,'[data-programmes-url]');
    if(button){button.hidden=false;button.addEventListener('click',()=>{
      kind.value='all';show(card,false);
      button.scrollIntoView({block:'nearest'});programmes(card);
    })}
    pick(card)?.addEventListener('change',()=>{kind.value='all';show(card,false)});
  }
  explorer.addEventListener('click',event=>{
    const more=event.target.closest('[data-more-dates]');
    if(more){show(more.closest('[data-university]'),true);return}
    const button=event.target.closest('[data-uni-export]');if(!button)return;
    const calendar=schedules.get(button.dataset.uniExport);if(!calendar)return;
    const events=C.universityEvents(calendar,kind.value);
    if(!events.length){result.textContent='Šai atlasei nav datumu.';return}
    const name=[calendar.institution,calendar.variantLabel,'2027'].filter(Boolean).join(' · ');
    download(events,name,'kalendars365-'+calendar.id+'-2027.ics');
    result.textContent='Kalendārs sagatavots. Notikumu skaits · '+events.length;
  });
  if(initialCard){
    choice.value=selectedId;
    choose(pick(initialCard),requested);
    if(requested&&requested.startsWith(selectedId+'-')&&!schedules.has(requested))programmes(initialCard,requested);
  }
  render();
  if(initialCard&&incomingHash())requestAnimationFrame(()=>initialCard.scrollIntoView({block:'start'}));
  function incomingHash(){return address.hash==='#study-'+selectedId&&!initialCard.hidden}
});
})();
