/* All spellings, dates and membership come from the static VVC rows. */
(() => {
  'use strict';
  const root = document.querySelector('[data-name-book]');
  const api = window.K365;
  if (!root || !api?.exportICS) return;
  const get = selector => root.querySelector(selector);
  const personal = root.dataset.bookPerson;
  const month = Number(root.dataset.nameBook);
  const pad = n => String(n).padStart(2, '0');
  const actions = get('[data-book-actions]');
  const picker = get('[data-book-choice]');
  const year = get('[data-book-year]');
  const printing = get('[data-name-print]');
  const fmt = new Intl.DateTimeFormat('lv-LV', {dateStyle:'full', timeZone:'UTC'});
  const fold = text => text.normalize('NFD').replace(/\p{M}+/gu, '').toLocaleLowerCase('lv');
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  let options = [];
  let yearChosen = false;
  const choice = () => options[Number(picker.value)];
  const dateFor = (y, day) => `${y}-${pad(month)}-${pad(day)}`;
  function showEntry () {
    const row = choice();
    if (!row) return;
    if (!yearChosen) {
      const available = Array.from(year.options, item => item.value);
      year.value = available.find(y => dateFor(y,row.day) >= today) || available.at(-1);
    }
    const date = dateFor(year.value,row.day);
    get('[data-book-date]').textContent = fmt.format(new Date(date+'T12:00:00Z'));
    printing.dataset.namePrint = row.name;
  }
  function offer (rows) {
    options = rows;
    actions.hidden = rows.length === 0;
    if (!rows.length) return;
    picker.replaceChildren(...rows.map((row,i) => new Option(row.name,String(i))));
    get('[data-book-picker]').hidden = Boolean(personal);
    showEntry();
  }
  picker.addEventListener('change',showEntry);
  year.addEventListener('change',()=>{yearChosen=true;showEntry()});
  get('[data-book-ics]').addEventListener('click',()=>{
    const row=choice();
    if(!row) return;
    const date=dateFor(year.value,row.day);
    const id='vardadiena-'+date+'-'+encodeURIComponent(row.name)+'@kalendars365.lv';
    const content=api.exportICS([{id,date,title:'Vārda diena: '+row.name,description:'Valsts valodas centra kalendārvārdu saraksts. '+location.origin+location.pathname,category:'personal'}]);
    const file=new Blob([content],{type:'text/calendar;charset=utf-8'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(file);
    a.download=`${row.name}-${date}.ics`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
  if (personal) {
    offer([{name:personal,day:Number(root.dataset.bookPersonDay)}]);
    const copy=get('[data-book-copy]');
    if (navigator.clipboard?.writeText) {
      copy.hidden=false;
      copy.addEventListener('click',async()=>{
        try {
          await navigator.clipboard.writeText(get('[data-book-message]').textContent);
          copy.textContent='Nokopēts';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(get('[data-book-message]'));
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          copy.textContent='Teksts atlasīts';
        }
        setTimeout(()=>{copy.textContent='Kopēt tekstu'},3000);
      });
    }
    return;
  }
  const query=get('.name-query'), kind=get('.name-kind'), day=get('.name-day-choice');
  const records=[...root.querySelectorAll('[data-book-day]')].map(el=>{
    const number=Number(el.dataset.bookDay);
    const names=Array.from(el.querySelectorAll('[data-book-name]'),node=>({
      name:node.textContent, day:number, folded:fold(node.textContent),
      extra:!!node.closest('[data-book-extra]'), li:node.closest('li')
    }));
    return {el,number,names,regular:el.querySelector('[data-book-regular]'),extra:el.querySelector('[data-book-extra]'),pick:el.querySelector('[data-book-pick]')};
  });
  function filter () {
    const word=query.value.trim(), key=fold(word);
    const selected=Number(day.value);
    const matches=[];
    for(const item of records){
      const allowed=!selected || item.number===selected;
      const available=item.names.filter(n=>{
        const show=allowed && (kind.value==='all'||(kind.value==='extra')===n.extra) && n.folded.includes(key);
        n.li.hidden=!show;
        return show;
      });
      item.el.hidden=available.length===0;
      if (item.el.hidden) continue;
      const extra=available.filter(n=>n.extra).length;
      item.regular.hidden=extra===available.length;
      if(item.extra){
        item.extra.hidden=!extra;
        item.extra.querySelector('summary span').textContent=String(extra);
        item.extra.open=extra>0 && Boolean(key||selected||kind.value==='extra');
      }
      item.pick.hidden=Boolean(selected);
      matches.push(...available);
    }
    const full=new URL('/varda-dienas/',location.origin);
    full.searchParams.set('kind',kind.value==='all'?'all':kind.value==='extra'?'extended':'traditional');
    if(word) full.searchParams.set('q',word);
    get('[data-book-full]').href=full.href;
    const first=word.toLocaleLowerCase('lv');
    const rank=n=>n.name.toLocaleLowerCase('lv')===first ? 0 : n.folded===key ? 1 : n.folded.startsWith(key) ? 2 : 3;
    if(key) matches.sort((a,b)=>rank(a)-rank(b));
    offer(selected||key ? matches : []);
    get('[data-book-count]').textContent=!matches.length
       ? 'Šajā atlasē vārdu nav. Maini datumu vai meklē visā gadā.'
       : `Atrasto vārdu skaits: ${matches.length}. `+(actions.hidden?'Izvēlies dienu vai ievadi vārdu, lai saglabātu to kalendārā.':'Izvēlies vārdu un gadu.');
  }
  for (const item of records) item.pick.addEventListener('click',()=>{
    day.value=String(item.number);
    filter();
    picker.focus({preventScroll:true});
    root.scrollIntoView({block:'start'});
  });
  query.addEventListener('input',filter);
  for (const select of [day,kind]) select.addEventListener('change',filter);
  get('[data-book-reset]').addEventListener('click',()=>{
    day.value='';kind.value='all';query.value='';yearChosen=false;
    filter();query.focus();
  });
  const p=new URLSearchParams(location.search);
  if([...year.options].some(o=>o.value===p.get('year'))){
    year.value=p.get('year');
    yearChosen=true;
  }
  query.value=(p.get('q')||'').slice(0,60);
  if(records.some(item=>String(item.number)===p.get('day'))) day.value=p.get('day');
  if(['traditional','extra'].includes(p.get('kind'))) kind.value=p.get('kind');
  get('[data-book-filters]').hidden=false;
  filter();
})();
