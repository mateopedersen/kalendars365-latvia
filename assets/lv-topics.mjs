const root=document.querySelector('[data-lv-topic]');
const one=(selector,el=root)=>el.querySelector(selector);
const all=(selector,el=root)=>Array.from(el.querySelectorAll(selector));
const id=root.dataset.lvTopic;
const version=new URL(import.meta.url).search;
const filename=location.pathname.split('/').filter(Boolean).join('-');
const euro=n=>n.toLocaleString('lv-LV',{style:'currency',currency:'EUR'});
const number=n=>n.toLocaleString('lv-LV',{maximumFractionDigits:2});
const clock=n=>Math.floor(n/60)+' h '+String(n%60).padStart(2,'0')+' min';
const signed=v=>(v<0?'−':v>0?'+':'')+clock(Math.abs(v));
const dateText=day=>new Date(day+'T12:00:00Z').toLocaleDateString('lv-LV',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric'});
const choices=(n,one,many)=>n+' '+(n%10===1&&n%100!==11?one:many);
const nameOf=x=>x.selectedOptions[0].textContent;

function show(target,title,...lines){
  target.replaceChildren();
  [title,...lines].filter(Boolean).forEach((text,n)=>{
    const el=document.createElement(n?'span':'strong');
    el.textContent=text;
    target.append(el);
  });
}
function gallery(){
  const strip=one('[data-lv-groups]'),sheet=one('select[name="sheet"]');
  if(strip){
    strip.hidden=false;
    const buttons=all('[data-group-button]',strip);
    buttons.forEach((b,i)=>b.addEventListener('click',()=>{
      buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      all('[data-group]').forEach(x=>{x.hidden=!!i&&x.dataset.group!==b.dataset.groupButton;});
    }));
  }
  if(sheet){
    const select=()=>all('[data-sheet]').forEach(x=>{x.hidden=x.dataset.sheet!==sheet.value;});
    sheet.addEventListener('change',select);
    select();
  }
}
function quarters(box){
  const rows=JSON.parse(box.dataset.lvQuarters),field=one('input',box);
  const render=()=>{
    if(!field.validity.valid)return show(one('output'),'Izvēlies 2027. gada datumu.');
    const index=Number(field.value.slice(5,7))-1,q=Math.floor(index/3);
    const slice=rows.slice(3*q,3*q+3),short=slice.flatMap(r=>r.shorter);
    show(one('output'),(q+1)+'. ceturksnis',...slice.map(r=>r.month+' · '+choices(r.days,'darba diena','darba dienas')+' · '+r.hours+' h'),
      short.length?'Saīsinātās dienas: '+short.join(', '):'Šajā ceturksnī nav saīsinātu darba dienu.');
  };
  field.addEventListener('input',render);
  render();
}
function calculations(form,d,sky){
  const fields=form.elements,out=one('[data-lv-result]',form);
  const get=name=>fields.namedItem(name);
  const val=name=>get(name).value;
  const n=name=>Number(val(name));
  const toggle=(name,visible)=>{
    const node=get(name);node.disabled=!visible;node.closest('label').hidden=!visible;
  };
  const render=()=>{
    if(id==='weeks'){
      const between=val('mode')==='between';
      toggle('end',between);toggle('inclusive',between);toggle('weeks',!between);
    }
    if(id==='hourly'){
      toggle('gross',val('mode')==='hour');toggle('rate',val('mode')!=='hour');
    }
    if(id==='raise')toggle('dependents',val('book')==='yes');
    const invalid=[...fields].find(x=>x.willValidate&&!x.validity.valid);
    if(invalid)return show(out,'Pārbaudi lauku “'+invalid.closest('label').firstChild.textContent+'”.',invalid.validationMessage);
    try{
      switch(id){
        case 'budget':{
          const amt=(Math.round(n('pay')*100)-['housing','expense','save'].reduce((sum,k)=>sum+Math.round(n(k)*100),0))/100;
          return show(out,(amt<0?'Iztrūkums ':'Atlikums ')+euro(Math.abs(amt)),'Izdevumi '+euro(n('housing')+n('expense'))+' · uzkrājumi '+euro(n('save')));
        }
        case 'gmi':{
          const {gap,threshold}=d.gmi(n('people'),n('income'));
          return show(out,'Starpība '+euro(gap),'Mājsaimniecības slieksnis '+euro(threshold),'Par pabalstu lemj pašvaldības sociālais dienests.');
        }
        case 'hourly':{
          const minutes=n('hours')*60+n('minutes');
          if(!minutes||minutes>744*60)throw Error('Ievadi laiku no vienas minūtes līdz 744 stundām.');
          const rate=val('mode')==='hour';
          const amount=rate?n('gross')*60/minutes:n('rate')*minutes/60;
          return show(out,euro(amount)+(rate?' stundā':' mēnesī'),'Bruto · '+clock(minutes));
        }
        case 'raise':{
          const settings={book:val('book')==='yes',dependents:n('dependents')};
          const salary=globalThis.Calendar365Tax?.salary;
          if(!salary)throw Error('Algas aprēķins nav ielādēts. Lūdzu, atver lapu vēlreiz.');
          const a=salary(n('before'),settings),b=salary(n('after'),settings);
          const delta=Math.round((b.net-a.net)*100)/100;
          const percent=a.gross?' ('+number((b.gross-a.gross)*100/a.gross)+' %)':'';
          return show(out,'Neto starpība '+euro(delta)+' mēnesī',euro(a.net)+' → '+euro(b.net),
            'Bruto starpība '+euro(b.gross-a.gross)+percent,'12 vienādiem mēnešiem neto starpība '+euro(delta*12));
        }
        case 'hours':{
          const {elapsed,pause,net}=d.duration(val('from'),val('to'),val('next')==='1',n('pause'));
          return show(out,clock(net)+' · '+number(net/60)+' h','Kopējais laiks '+clock(elapsed)+' · pārtraukums '+clock(pause));
        }
        case 'weeks':{
          const mode=val('mode');
          if(mode!=='between'){
            const diff=7*n('weeks')*(mode==='add'?1:-1);
            return show(out,dateText(d.move(val('start'),diff)),dateText(val('start'))+(diff<0?' − ':' + ')+choices(Math.abs(diff),'diena','dienas'));
          }
          const v=d.weeksBetween(val('start'),val('end'),val('inclusive')==='yes');
          return show(out,choices(v.weeks,'nedēļa','nedēļas')+' · '+choices(v.extra,'diena','dienas'),choices(v.days,'kalendārā diena','kalendārās dienas')+' · '+nameOf(get('inclusive')));
        }
        case 'age':{
          const v=d.ageAt(val('birth'),val('compare'));
          return show(out,choices(v.years,'gads','gadi')+' · '+choices(v.months,'mēnesis','mēneši')+' · '+choices(v.days,'diena','dienas'),
            'Kopā '+choices(v.elapsed,'diena','dienas'),v.today?'Izvēlētajā datumā ir dzimšanas diena.':'',
            'Nākamā dzimšanas diena '+dateText(v.next)+' · atlikums '+choices(v.remaining,'diena','dienas'));
        }
        case 'zones':{
          const options=d.convert(val('day'),val('time'),val('city'));
          return show(out,nameOf(get('city'))+(options.length===1?' · '+options[0].time:''),
            ...options.map(v=>(options.length===2?'Rīga UTC'+signed(v.offset)+' → '+v.time+' · ':'')+dateText(v.day)+' · '+(v.diff?signed(v.diff):'Tāds pats laiks kā Rīgā')),
            options.length===2?'Šis laiks Rīgā atkārtojas. Parādīti abi varianti.':'');
        }
        case 'golden':{
          const [lat,lon]=val('city').split(',').map(Number);
          const x=sky.citySky(val('day'),{id:'lv-'+val('city'),lat,lon,timeZone:'Europe/Riga'}).sun;
          const f=sky.formatTime;
          return show(out,nameOf(get('city'))+' · '+globalThis.CalendarCore.liveDateLabel(val('day')),
            'Rīts '+f(x.goldenMorningStart)+'–'+f(x.goldenHourEnd)+' · saullēkts '+f(x.sunrise),
            'Vakars '+f(x.goldenHour)+'–'+f(x.goldenEveningEnd)+' · saulriets '+f(x.sunset),'Latvijas laiks');
        }
        case 'pumpkin': case 'petunia': case 'pepper':
          return show(out,'Sēja ap '+d.move(val('target'),-n('days')).split('-').reverse().join('.')+'.',
            'Līdz izstādīšanai '+choices(n('days'),'diena','dienas')+'. Pārbaudi šķirnes norādes un laika prognozi.');
      }
    }catch(e){show(out,e.message);}
  };
  function today(offset=0){
    const r=d.local(new Date());
    get(id==='age'?'compare':'day').value=d.move(r.day,offset);
    if(id==='zones')get('time').value=r.time;
    render();
  }
  one('[data-today]',form)?.addEventListener('click',()=>today());
  one('[data-tomorrow]',form)?.addEventListener('click',()=>today(1));
  one('[data-now]',form)?.addEventListener('click',()=>today());
  form.addEventListener('submit',event=>{event.preventDefault();render();});
  form.addEventListener('input',render);
  form.addEventListener('change',render);
  form.addEventListener('reset',()=>setTimeout(render,0));
  if((id==='age'||id==='golden')&&d.local(new Date()).day>='2027-01-01')today();else render();
}
// The reminder date is a calendar day, independent of the device time zone.
function reminderWeek(input,week){
  const heading=one('time',week),days=one('div',week);
  const format=new Intl.DateTimeFormat('lv-LV',{timeZone:'UTC',weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const render=()=>{
    week.hidden=!input.validity.valid;
    if(week.hidden)return;
    const date=new Date(input.value+'T12:00:00Z');
    const index=(date.getUTCDay()+6)%7;
    const full=format.format(date);
    heading.dateTime=input.value;
    heading.textContent=full[0].toLocaleUpperCase('lv')+full.slice(1);
    date.setUTCDate(date.getUTCDate()-index);
    days.replaceChildren(...['Pr','Ot','Tr','Ce','Pk','Se','Sv'].map((name,i)=>{
      const day=document.createElement('span'),num=document.createElement('b');
      if(i===index)day.className='lv-selected-date';
      num.textContent=date.getUTCDate();
      day.append(name,num);
      date.setUTCDate(date.getUTCDate()+1);
      return day;
    }));
  };
  input.addEventListener('input',render);
  input.addEventListener('change',render);
  render();
}

function calendar(button,d){
  const status=one('[data-lv-status]'),filters=one('[data-lv-filters]'),reminder=one('[data-reminder]');
  const events=()=>all('tr[data-lv-event]:not([hidden])').map(r=>JSON.parse(r.dataset.lvEvent));
  if(filters){
    filters.hidden=false;
    const inputs=all('select',filters),rows=all('tr[data-exam-row],tr[data-account],tr[data-event-index]');
    function apply(){
      let count=0;
      for(const row of rows){
        row.hidden=!inputs.every(x=>!x.value||(x.name==='type'?row.dataset.account.split(' ').includes(x.value):row.dataset[x.name]===x.value));
        if(!row.hidden)count++;
      }
      const included=events().length;
      one('[data-lv-count]').textContent=count?'Atlasīti ieraksti: '+count+(count!==included?' · ICS failā: '+included:''):'Šai atlasei nav ierakstu.';
      button.disabled=!included;
      status.textContent='';
    }
    filters.addEventListener('change',apply);
    apply();
  }
  if(reminder){
    reminder.hidden=false;
    const week=one('[data-lv-week]');
    if(week)reminderWeek(one('[name=day]',reminder),week);
    reminder.addEventListener('input',()=>{status.textContent='';});
  }
  button.hidden=false;
  button.addEventListener('click',()=>{
    try{
      let items=events();
      if(reminder){
        const inputs=all('input',reminder);
        if(!inputs.every(x=>x.reportValidity()))return;
        const entry=Object.fromEntries(inputs.map(x=>[x.name,x.value.trim()]));
        if(!entry.title)throw Error('Ieraksti atgādinājuma nosaukumu.');
        if(entry.place==='')throw Error('Norādi kapsētu un pagastu.');
        items=[entry];
      }
      const file=d.calendarFile(items,one('link[rel="canonical"]',document).href);
      globalThis.Calendar365Downloads.save(file,filename+'.ics','text/calendar;charset=utf-8');
      status.textContent='Failā iekļauto ierakstu skaits: '+items.length+'.';
    }catch(e){status.textContent=e.message;}
  });
}
gallery();
if(id==='advent'){
  // Jump links should reveal the tasks even after the reader has closed the list.
  const list=one('#kartites').closest('details');
  const reveal=()=>{list.open=true;};
  one('a[href="#kartites"]').addEventListener('click',reveal);
  if(location.hash==='#kartites')reveal();
  addEventListener('hashchange',()=>{if(location.hash==='#kartites')reveal();});
}
const calc=one('[data-lv-calc]'),ics=one('[data-lv-ics]'),q=one('[data-lv-quarters]'),card=one('.lv-greeting');
if(q)quarters(q);
if(calc||ics){
  const [dates,sky]=await Promise.all([import('./lv-dates.mjs'+version),id==='golden'?import('./sky-core.mjs'+version):null]);
  if(calc)calculations(calc,dates,sky);
  if(ics)calendar(ics,dates);
}
if(card){
  const {greeting}=await import('./lv-card.mjs'+version);
  greeting(root,card,filename);
}
