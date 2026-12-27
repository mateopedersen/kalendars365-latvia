(()=>{'use strict';
const $=(root,selector)=>root.querySelector(selector),$$=(root,selector)=>[...root.querySelectorAll(selector)],escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])),pad=value=>String(value).padStart(2,'0');
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Riga',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return`${parts.find(p=>p.type==='year').value}-${parts.find(p=>p.type==='month').value}-${parts.find(p=>p.type==='day').value}`;};
function parseDate(value) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const isLeapYear = year => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const dateLabel=value=>new Intl.DateTimeFormat('lv-LV',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00Z'));
const dateOnly=value=>value.replaceAll('-','');
const addDays=(value,amount)=>{const d=new Date(value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+amount);return d.toISOString().slice(0,10);};
const icsEscape=value=>String(value??'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
const fold=line=>{let text='',length=0;for(const character of line){const bytes=new TextEncoder().encode(character).length;if(length+bytes>73){text+='\r\n ';length=1;}text+=character;length+=bytes;}return text;};
const calendar=(events,title)=>['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kalendars365//Latvia//LV','CALSCALE:GREGORIAN',`X-WR-CALNAME:${icsEscape(title)}`,...events.flatMap(event=>['BEGIN:VEVENT',`UID:${icsEscape(event.id)}@kalendars365.lv`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART;VALUE=DATE:${dateOnly(event.start)}`,event.end ? `DTEND;VALUE=DATE:${dateOnly(addDays(event.end,1))}` : 'DURATION:P1D',`SUMMARY:${icsEscape(event.title)}`,event.description?`DESCRIPTION:${icsEscape(event.description)}`:'','END:VEVENT'].filter(Boolean)),'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
const download=(text,name,type)=>globalThis.Calendar365Downloads.save(text,name,type);

document.querySelectorAll('[data-riga-today]').forEach(input=>{const real=today();input.value=real<'2027-01-01'?input.defaultValue||'2027-01-01':real;});

document.querySelectorAll('[data-day-of-year]').forEach(root => {
  const input = $(root, 'input[name="date"]');
  const output = $(root, '.extra-result');
  function render() {
    if (!parseDate(input.value)) {
      output.textContent = 'Izvēlies derīgu datumu.';
      return;
    }
    const year = input.value.slice(0, 4);
    const first = Date.parse(year + '-01-01T00:00:00Z');
    const ordinal = (Date.parse(input.value + 'T00:00:00Z') - first) / 86400000 + 1;
    const days = isLeapYear(Number(year)) ? 366 : 365;
    output.innerHTML = `<div class="extra-result-grid"><article><strong>${ordinal}. / ${days}</strong><span>diena gadā</span></article><article><strong>${days - ordinal}</strong><span>dienas pēc šī datuma līdz gada beigām</span></article><article><strong>${days === 366 ? 'Garais' : 'Parastais'}</strong><span>Gregora kalendāra gads</span></article></div><p>${escapeHtml(globalThis.CalendarCore?.liveDateLabel(input.value)||dateLabel(input.value))}</p>`;
  }
  $(root, 'form').addEventListener('submit', event => { event.preventDefault(); render(); });
  input.addEventListener('change', render);
  render();
});

document.querySelectorAll('[data-leap-year]').forEach(root=>{const form=$(root,'form'),input=$(root,'input[name="year"]'),output=$(root,'.extra-result');const render=()=>{const year=Number(input.value);if(!Number.isInteger(year)||year<1||year>9999){output.textContent='Ievadi gadu no 1 līdz 9999.';return;}const leap=isLeapYear(year);output.innerHTML=`<div class="extra-result-grid"><article><strong>${year}</strong><span>${leap?'garais gads · 366 dienas':'parastais gads · 365 dienas'}</span></article><article><strong>${leap?'29. februāris':'28. februāris'}</strong><span>${leap?'iekļauts kalendārā':'kalendārā nav 29. februāra'}</span></article></div>`;};form.addEventListener('submit',event=>{event.preventDefault();render();});input.addEventListener('input',render);render();});

document.querySelectorAll('[data-payment-reminder]').forEach(root => {
  const kind = root.dataset.paymentReminder;
  const key = 'k365-personal-payment-reminders-v1';
  const form = $(root, 'form');
  const list = $(root, '.payment-reminder-list');
  const output = $(root, '.extra-result');
  function read() {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(records)) throw Error('Invalid reminder data');
    return records;
  }
  function forPage(records) {
    return records.filter(item => item && item.kind === kind && typeof item.id === 'string' &&
      typeof item.title === 'string' && parseDate(item.date)).sort((a, b) => a.date.localeCompare(b.date));
  }
  function render() {
    try {
      list.innerHTML = forPage(read()).map(item => `<article class="personal-reminder"><div><strong>${escapeHtml(item.title)}</strong><time datetime="${escapeHtml(item.date)}">${escapeHtml(dateLabel(item.date))}</time></div><button type="button" data-reminder-delete="${escapeHtml(item.id)}">Noņemt</button></article>`).join('') || '<p class="empty-state">Vēl nav neviena atgādinājuma.</p>';
    } catch {
      list.textContent = 'Neizdevās nolasīt saglabātos atgādinājumus.';
    }
  }
  async function update(change, message) {
    function write() {
      localStorage.setItem(key, JSON.stringify(change(read())));
    }
    try {
      if (navigator.locks) await navigator.locks.request(key, write);
      else write();
      render();
      output.textContent = message;
      return true;
    } catch {
      output.textContent = 'Neizdevās saglabāt izmaiņas pārlūka krātuvē.';
      return false;
    }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const title = form.elements.title.value.trim();
    const date = form.elements.date.value;
    if (!title || !parseDate(date)) {
      output.textContent = 'Pārbaudi nosaukumu un datumu.';
      return;
    }
    const id = crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    const submit = form.querySelector('button[type="submit"], button:not([type])');
    if (submit.disabled) return;
    submit.disabled = true;
    if (await update(records => [...records, { id, kind, title, date }], 'Atgādinājums saglabāts šajā pārlūkā.') && form.elements.date.value === date) form.elements.date.value = '';
    submit.disabled = false;
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-reminder-delete]');
    if (button) update(records => records.filter(item => item?.kind !== kind || item.id !== button.dataset.reminderDelete), 'Atgādinājums noņemts.');
  });
  $(root, '[data-reminder-export]').addEventListener('click', () => {
    let items;
    try { items = forPage(read()); }
    catch { output.textContent = 'Neizdevās nolasīt atgādinājumus eksportam.'; return; }
    if (!items.length) { output.textContent = 'Vispirms pievieno personīgu datumu.'; return; }
    const events = items.map(item => ({id: item.id, start: item.date, title: item.title, description: 'Personīgs atgādinājums. Kalendārs365 nepārbauda maksājuma statusu.'}));
    download(calendar(events, kind === 'pension' ? 'Pensijas atgādinājumi' : 'Pabalsta atgādinājumi'), `kalendars365-personigi-${kind}-atgadinajumi.ics`, 'text/calendar;charset=utf-8');
  });
  window.addEventListener('storage', event => { if (event.key === key || event.key === null) render(); });
  render();
});

document.querySelectorAll('[data-clock-change]').forEach(root=>{const select=$(root,'select[name="year"]'),output=$(root,'.clock-change-result');let rows=[];try{rows=JSON.parse(root.dataset.transitions||'[]');}catch{}if(!rows.length){rows=[...$$ (root,'[data-dst-row]')].map(row=>({...row.dataset}));}const clockRows=rows.map(row=>({year:Number(row.year),startDate:row.startDate,startBefore:row.startBefore,startAfter:row.startAfter,endDate:row.endDate,endBefore:row.endBefore,endAfter:row.endAfter,status:row.status}));const eventsFor=year=>{const row=clockRows.find(item=>item.year===Number(year));if(!row)return[];return[{id:`dst-start-${row.year}`,start:row.startDate,title:'Pāreja uz vasaras laiku',description:`Plkst. ${row.startBefore} Europe/Riga laiks tiek pārcelts uz ${row.startAfter}.`},{id:`dst-end-${row.year}`,start:row.endDate,title:'Pāreja uz ziemas laiku',description:`Plkst. ${row.endBefore} Europe/Riga laiks tiek pārcelts uz ${row.endAfter}.`}];};const instant=(date,clock,offset)=>{const [year,month,day]=date.split('-').map(Number),[hour,minute]=clock.split(':').map(Number);return new Date(Date.UTC(year,month-1,day,hour-offset,minute));};const formatClock=utc=>new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',dateStyle:'long',timeStyle:'short'}).format(utc);const render=()=>{const row=clockRows.find(item=>item.year===Number(select.value));if(!row){output.textContent='Šī gada pārejas datums nav pieejams.';return;}const events=[{name:'Vasaras laiks sākas',utc:instant(row.startDate,row.startBefore,2),label:`${row.startDate} ${row.startBefore} → ${row.startAfter}`},{name:'Ziemas laiks sākas',utc:instant(row.endDate,row.endBefore,3),label:`${row.endDate} ${row.endBefore} → ${row.endAfter}`}];const now=Date.now(),next=events.find(event=>event.utc.getTime()>now),left=next?(Date.parse(next.label.slice(0,10))-Date.parse(today()))/86400000:0;output.innerHTML=`<div class="dst-event-grid">${events.map(event=>`<article class="holiday-card"><span class="eyebrow">${escapeHtml(event.name)}</span><strong>${escapeHtml(formatClock(event.utc))}</strong><small>${escapeHtml(event.label)} · Europe/Riga</small></article>`).join('')}</div><p>${next?`${escapeHtml(next.name)} <strong>${left===0?'šodien':left===1?'rīt':dateLabel(next.label.slice(0,10))}</strong>.${left>1?` Atlikušo kalendāra dienu skaits: ${left}.`:''}`:'Abas izvēlētā gada pārejas jau ir notikušas.'} <span class="muted">${escapeHtml(row.status)}</span></p>`;};select.addEventListener('change',render);$(root,'[data-clock-export]').addEventListener('click',()=>download(calendar(eventsFor(select.value),`${select.value}. gada pulksteņa maiņa`),`kalendars365-pulkstena-pargriesana-${select.value}.ics`,'text/calendar;charset=utf-8'));render();setInterval(render,60000);});

document.querySelectorAll('[data-exam-table]').forEach(root => {
  const search = $(root,'[data-exam-search]');
  const grade = $(root,'[data-exam-grade]');
  const kind = $(root,'[data-exam-kind]');
  const session = $(root,'[data-exam-session]');
  const count = $(root,'[data-exam-count]');
  const status = $(root,'[data-exam-selected]');
  const foldText = text => text.toLocaleLowerCase('lv-LV').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const entries = $$(root,'[data-exam-row]').map(row => ({
    row, box: $(row,'[data-exam-select]'), fields: row.dataset, text: foldText(row.dataset.search)
  }));
  const checked = () => entries.filter(({box}) => box.checked);
  function updateSelection() {
    const selected = checked();
    const hidden = selected.filter(({row}) => row.hidden).length;
    status.textContent = `Atlasīti ieraksti: ${selected.length}. No tiem filtrs paslēpis: ${hidden}. Failā iekļaus visus atzīmētos ierakstus.`;
  }
  function filter() {
    const words = foldText(search.value.trim()).split(/\s+/);
    let shown = 0;
    for (const {row,fields,text} of entries) {
      row.hidden = !(words.every(word => text.includes(word)) &&
        (!grade.value || fields.grade === grade.value) &&
        (!kind.value || fields.kind === kind.value) &&
        (!session.value || fields.session === session.value));
      if (!row.hidden) shown++;
    }
    count.textContent = shown ? `Redzamie ieraksti: ${shown} no ${entries.length}.` : 'Nav atbilstošu datumu. Saīsini meklējumu vai izvēlies citu programmu.';
    updateSelection();
  }
  for (const input of [search,grade,kind,session]) input.addEventListener(input===search?'input':'change', filter);
  for (const entry of entries) {
    entry.box.addEventListener('change', () => {
      if (entry.fields.choice && entry.box.checked) {
        for (const other of entries) {
          if (entry !== other && other.fields.choice === entry.fields.choice) other.box.checked = false;
        }
      }
      updateSelection();
    });
  }
  $(root,'[data-exam-select-all]').addEventListener('click', () => {
    for (const {row,fields,box} of entries) if (!row.hidden && !fields.choice) box.checked = true;
    updateSelection();
    if (entries.some(({row,fields}) => !row.hidden && fields.choice)) status.textContent += ' Alternatīvo datumu atzīmē atsevišķi.';
  });
  $(root,'[data-exam-clear]').addEventListener('click', () => {
    for (const {box} of entries) box.checked = false;
    updateSelection();
  });
  $(root,'[data-exam-export]').addEventListener('click', () => {
    const selected = checked();
    if (!selected.length) {
      status.textContent = 'Atzīmē vismaz vienu pārbaudes darbu vai norises periodu.';
      return;
    }
    const events = selected.map(({row,fields}) => ({
      id: fields.id, start: fields.start, end: fields.end,
      title: [row.cells[3].textContent, row.cells[2].textContent].join(' · '),
      description: [fields.kind, fields.session, fields.start === fields.end ? '' : 'Norises periods. Savu laiku precizē skolā.', 'https://kalendars365.lv/valsts-parbaudes-darbi/'].filter(Boolean).join('\n')
    }));
    download(calendar(events,'Latvijas pārbaudes darbu kalendārs 2027. gadam'),'kalendars365-parbaudes-darbi-2027.ics','text/calendar;charset=utf-8');
    status.textContent = `Failā saglabāti ieraksti: ${selected.length}.`;
  });
  filter();
});

document.querySelectorAll('[data-observance-search]').forEach(search=>search.addEventListener('input',()=>{const root=search.closest('.content-card'),query=search.value.trim().toLocaleLowerCase('lv-LV');$$(root,'[data-observance-grid] .observance-card').forEach(card=>{card.hidden=query&&!card.textContent.toLocaleLowerCase('lv-LV').includes(query);});}));

const astronomyLabel=value=>({partial:'Daļējs',total:'Pilns',annular:'Gredzenveida',penumbral:'Pusēnas',null:'Nav redzams'})[String(value||'').toLowerCase()]||String(value||'');
const localTime=value=>new Intl.DateTimeFormat('lv-LV',{timeZone:'Europe/Riga',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
const perseidNightLabel=value=>{const first=new Date(value+'T12:00:00Z'),second=new Date(addDays(value,1)+'T12:00:00Z');return`${first.getUTCDate()}./${second.getUTCDate()}. augusta nakts · ${first.getUTCFullYear()}`;};
function astronomyIcs(root,items,city,type){const events=[];for(const item of items){let windows=[];if(type==='solar'||type==='lunar')windows=item.city.windows||[];else if(item.city.darkStart)windows=[{start:item.city.darkStart,end:item.city.darkEnd}];for(const [index,window] of windows.entries()){events.push({id:`${item.id}-${city}-${index}`,start:window.start,end:window.end,title:`${type==='solar'?'Saules aptumsums':type==='lunar'?'Mēness aptumsums':'Perseīdu tumšās debesis'} · ${item.date}`,description:`Aprēķins pilsētas centra koordinātām ${city}, Europe/Riga. Laikapstākļi un vietējais horizonts nav modelēti.`});}}if(!events.length){$(root,'[data-astro-status]').textContent='Izvēlētajam gadam un pilsētai nav aprēķinātu virs horizonta notikumu.';return;}const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kalendars365//Astronomy Latvia//LV','CALSCALE:GREGORIAN',`X-WR-CALNAME:${icsEscape(`Astronomija · ${city}`)}`,...events.flatMap(event=>['BEGIN:VEVENT',`UID:${event.id}@kalendars365.lv`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART:${event.start.replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTEND:${event.end.replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`SUMMARY:${icsEscape(event.title)}`,`DESCRIPTION:${icsEscape(event.description)}`,'END:VEVENT']),'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';download(text,`kalendars365-${type}-${city}-${$(root,'[data-astro-year]').value}.ics`,'text/calendar;charset=utf-8');}

document.querySelectorAll('[data-astronomy-tool]').forEach(root=>{const type=root.dataset.astronomyTool,citySelect=$(root,'[data-astro-city]'),yearSelect=$(root,'[data-astro-year]'),status=$(root,'[data-astro-status]'),results=$(root,'[data-astro-results]');let data=null;const cityName=()=>citySelect.selectedOptions[0]?.textContent||citySelect.value;const makeRow=item=>{if(type==='solar'){const c=item.city,first=c.windows[0]?.start,last=c.windows.at(-1)?.end,peak=c.contacts?.maximum;return`<article class="astronomy-event-card"><span class="eyebrow">${escapeHtml(astronomyLabel(c.kind))} Saules aptumsums</span><h3>${escapeHtml(dateLabel(item.date))}</h3><p>Virs horizonta: ${first?`${escapeHtml(localTime(first))}–${escapeHtml(localTime(last))}`:'nav redzams'}</p><p>${peak?.aboveHorizon?`Vietējais maksimums ${escapeHtml(localTime(peak.utc))}; Saules augstums ${peak.altitude}°; aptumšojums ${c.peakObscuration}%.`:c.peakVisible?'Vietējais maksimums redzams.':'Maksimums ir zem horizonta.'}</p><small>Globālais aptumsuma veids: ${escapeHtml(astronomyLabel(item.kind))}; pilsētas centra aprēķins.</small></article>`;}if(type==='lunar'){const c=item.city;return`<article class="astronomy-event-card"><span class="eyebrow">${c.visible?escapeHtml(astronomyLabel(c.kind))+' Mēness aptumsums':'Globāls notikums, kas nav redzams šajā pilsētā'}</span><h3>${escapeHtml(dateLabel(item.date))}</h3><p>${c.windows.length?`Mēness virs horizonta: ${escapeHtml(localTime(c.windows[0].start))}–${escapeHtml(localTime(c.windows.at(-1).end))}`:'Aprēķinātajā aptumsuma posmā Mēness nav virs horizonta.'}</p><p>${c.contacts.maximum?.aboveHorizon?`Maksimums ${escapeHtml(localTime(c.contacts.maximum.utc))}.`:c.contacts.maximum?`Maksimums ${escapeHtml(localTime(c.contacts.maximum.utc))} ir zem horizonta.`:'Maksimuma laiks nav pieejams.'}</p><small>Globālā aptumsuma fāze: ${escapeHtml(astronomyLabel(item.kind))}. Vietējā novērojamība pārbaudīta atsevišķi.</small></article>`;}const c=item.city;return`<article class="astronomy-event-card"><span class="eyebrow">Novērošanas plānošanas nakts</span><h3>${escapeHtml(perseidNightLabel(item.date))}</h3><p>${c.dark?`Astronomiskā tumsa: ${escapeHtml(localTime(c.darkStart))}–${escapeHtml(localTime(c.darkEnd))}`:'Astronomiskās tumsas intervāls šajā naktī nav pieejams.'}</p><p>Mēness apgaismojums aptuveni ${item.moonIllumination}%; ${c.moonFree?.length?`bez Mēness: ${c.moonFree.map(window=>escapeHtml(localTime(window.start))+'–'+escapeHtml(localTime(window.end))).join(', ')}`:'nav aprēķināts intervāls bez Mēness virs horizonta'}.</p><small>Šis ir orientējošs tumšo debesu plāns, nevis meteoru skaita vai precīza maksimuma prognoze.</small></article>`;};const filtered=()=>{if(!data)return[];const year=Number(yearSelect.value),city=citySelect.value;if(type==='solar')return data.solar.filter(item=>Number(item.date.slice(0,4))===year&&item.cities[city]?.visible).map(item=>({id:item.id,date:item.date,kind:item.kind,city:item.cities[city]}));if(type==='lunar')return data.lunar.filter(item=>Number(item.date.slice(0,4))===year).map(item=>({id:item.id,date:item.date,kind:item.kind,city:item.cities[city]}));const group=data.perseids.find(item=>item.year===year);return(group?.nights||[]).map(item=>({id:item.id,date:item.date,moonIllumination:item.moonIllumination,city:item.cities[city]}));};const render=()=>{if(!data)return;const items=filtered();results.innerHTML=items.map(makeRow).join('')||'<p class="empty-state">Šai pilsētai un gadam nav aprēķinātu notikumu.</p>';status.textContent=`${cityName()} · ${yearSelect.value}. gads · Ierakstu skaits: ${items.length}. Latvijas laiks.`;};fetch(root.dataset.source,{headers:{Accept:'application/json'},cache:'force-cache'}).then(response=>{if(!response.ok)throw Error('Astronomijas dati nav pieejami.');return response.json();}).then(value=>{data=value;render();}).catch(()=>{status.textContent='Aprēķinātos astronomijas datus pašlaik nevar ielādēt.';});citySelect.addEventListener('change',render);yearSelect.addEventListener('change',render);$(root,'[data-astro-export]').addEventListener('click',()=>astronomyIcs(root,filtered(),citySelect.value,type));});
})();
