/* Use the same Latvia work schedule and ISO spans as the server-rendered links. */
(()=>{
  'use strict';
  const host=document.querySelector('[data-year-finder]');
  if(!host)return;
  const find=name=>host.querySelector('['+name+']');
  const year=host.dataset.yearFinder;
  const monthChoice=find('data-month-target');
  const isoChoice=find('data-week-target');
  const weeks=[...host.querySelectorAll('[data-week-from]')];
  const months=[...host.querySelectorAll('[data-month-result]')];
  const weekdays=['Pirmdiena','Otrdiena','Trešdiena','Ceturtdiena','Piektdiena','Sestdiena','Svētdiena'];
  const names=['janvāris','februāris','marts','aprīlis','maijs','jūnijs','jūlijs','augusts','septembris','oktobris','novembris','decembris'];
  const two=n=>String(n).padStart(2,'0');
  function showDates(){
    const mode=monthChoice.value;
    let weekends=0,missing=0,closed=0;
    for(const item of months){
      const m=Number(item.dataset.monthResult);
      const last=Number(item.dataset.monthLength);
      const d=mode==='work'?Number(item.dataset.monthLastWork):mode==='last'?last:Number(mode);
      const url=new URL(item.href);
      const title=item.querySelector('[data-month-when]'),info=item.querySelector('[data-month-kind]');
      if(d>last){
        missing++;
        title.textContent=`Nav ${d}. datuma`;
        info.textContent='Atvērt mēneša sākumu';
        url.searchParams.set('date',year+'-'+two(m)+'-01');
        item.dataset.dayKind='absent';
      }else{
        const dow=(Number(item.dataset.monthFirst)-1+d-1)%7;
        const dayOff=item.dataset.monthOff.split(',').includes(String(d));
        const short=item.dataset.monthShort.split(',').includes(String(d));
        if(dow>=5)weekends++;
        if(dayOff&&dow<5)closed++;
        const status=dayOff?'Brīvdiena pēc likuma':dow>=5?'Nedēļas nogale':short?'7 h':'8 h';
        title.textContent=`${d}. ${names[m-1]}`;
        info.textContent=`${weekdays[dow]} · ${status}`;
        item.dataset.dayKind=dayOff?'holiday':dow>=5?'weekend':'work';
        url.searchParams.set('date',year+'-'+two(m)+'-'+two(d));
      }
      item.href=url.pathname+url.search+url.hash;
    }
    find('data-month-answer').textContent=mode==='work'
      ?'Katrā mēnesī izvēlēta pēdējā darba diena piecu dienu grafikā. Saīsinātajām dienām norādītas 7 h.'
      :`Darba dienas: ${12-weekends-missing-closed}. Nedēļas nogales: ${weekends}. Papildu brīvdienas no pirmdienas līdz piektdienai: ${closed}.${missing?' Mēneši bez šāda datuma: '+missing+'.':''}`;
  }
  function showWeek(){
    const value=isoChoice.value;
    const match=value>=isoChoice.min&&value<=isoChoice.max&&weeks.find(a=>a.dataset.weekFrom<=value&&value<=a.dataset.weekTo);
    const link=find('data-week-open'),result=find('data-week-answer');
    for(const a of weeks)a.classList.toggle('week-picked',a===match);
    link.hidden=!match;
    if(!match){result.textContent=`Izvēlies datumu ${year}. gadā.`;return;}
    const pretty=iso=>iso.split('-').reverse().join('.')+'.';
    const label=match.querySelector('strong').textContent;
    result.textContent=`${label} · ${pretty(match.dataset.weekFrom)} līdz ${pretty(match.dataset.weekTo)}`;
    const dest=new URL(match.href);
    const fallback=dest.pathname.startsWith('/kalendars/');
    if(fallback)dest.searchParams.set('date',value);
    link.href=dest.href;
    link.textContent=fallback?'Atvērt datumu janvāra kalendārā':'Atvērt nedēļas plānu';
    const picker=find('data-week-filter');
    if(picker.value)picker.value=String(Number(value.slice(5,7)));
    filterWeeks();
  }
  function filterWeeks(){
    const choice=find('data-week-filter').value;
    let total=0;
    for(const el of weeks){
      el.hidden=Boolean(choice)&&!el.dataset.weekMonths.split(',').includes(choice);
      if(!el.hidden)total++;
    }
    find('data-week-count').textContent=choice?`Nedēļas, kas skar šo mēnesi: ${total}`:`Nedēļas, kurās ir vismaz viena ${year}. gada diena: ${total}`;
  }
  if(monthChoice){
    monthChoice.addEventListener('change',showDates);
    showDates();
  }
  if(isoChoice){
    isoChoice.addEventListener('input',showWeek);
    find('data-week-filter').addEventListener('change',filterWeeks);
    showWeek();
    find('data-week-filters').hidden=false;
  }
  find('data-finder-form').hidden=false;
})();
