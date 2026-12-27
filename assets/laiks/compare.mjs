import {forecastDays,daylight,et,shortDate,shortTime,mm,temp,wind,pct,duration,finite,dayName,stamp,num,dateChoices} from './core.mjs';
import {icon,url,field,options,search,chevron} from './ui.mjs';
import {getPlaces} from './directory.mjs';
export const choice=(value,label,mode,slug='',exclude='')=>search(mode,'Ievadi vietas nosaukumu')
  .replace('data-wx-search',`data-wx-search data-pick="${mode}" data-exclude="${exclude}"`)
  .replace('Atrodi pilsētu, novadu, pagastu vai ciemu',label)
  .replace('type="search"',`type="search" value="${et(value.split(", ")[0])}" data-slug="${slug}"`)
  .replace('<p role="status"', '<span class="wx-choice-parent">'+et(value.split(', ').slice(1).join(', '))+'</span><p role="status"')
  .replace('>Meklēt<',' aria-label="Izvēlēties"><span>Izvēlēties</span><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><');
export function comparison(model) {
  const {meta,days}=model,p=meta.place,selected=p.slug==='riga'?['liepaja','Liepāja']:['riga','Rīga'];
  const from=days[0].key,to=days.at(-1).key,dates=dateChoices(days);
  return `<section class="wx-block wx-compare" id="salidzinat">
    <div class="wx-line"><h2>Salīdzini laikapstākļus divās vietās</h2><span class="wx-tag">15 dienas</span></div>
    <p>Izvēlies divas vietas un ceļojuma datumus. Salīdzini temperatūru, nokrišņus, vēju un laiku līdz saulrietam.</p>
    <div class="wx-route">
      ${choice([p.name,...meta.parents.slice().reverse().map(t=>t.name)].join(', '),'Pirmā vieta','from',p.slug)}
      <button class="wx-action wx-swap" type="button" aria-label="Samainīt vietas" data-swap>⇄</button>
      ${choice(selected[1],'Otrā vieta','to',selected[0])}
    </div>
    <div class="wx-range">
      <label>No<select data-range-from>${options(dates,from)}</select></label>
      <label>Līdz<select data-range-to>${options(dates,to)}</select></label>
      <button type="button" class="wx-action wx-primary" data-compare>Salīdzināt</button>
      <button class="wx-action" type="button" data-all-days>Visas 15 dienas</button>
    </div>
    <p data-compare-status role="status"></p><div data-comparison></div>
  </section>`;
}
function reading(item,place) {
  const light=daylight(item.key,place);
  return `<div class="wx-compare-side">
    <div class="wx-compare-temp">${icon(item.summary.kind)}<strong class="wx-hi">${temp(item.high)}</strong><span class="wx-lo">${temp(item.low)}</span></div>
    <span>${item.available?et(item.summary.label):'Dati vēl nav pieejami'}</span>
    <div class="wx-pair">${field('Nokrišņi',mm(item.amounts))}${finite(item.gust)?field('Brāzmas',wind(item.gust)):finite(item.speed)?field('Vējš',wind(item.speed)):field('Nokrišņu varbūtība',pct(item.chance))}</div>
    <div class="wx-daylight">${icon('sun')}<span>${shortTime(light.rise)}–${shortTime(light.set)}</span></div>
  </div>`;
}
export function pairsFor(first,second,start,end) {
  const byKey=new Map(second.map(d=>[d.key,d]));
  return first.filter(d=>d.key>=start&&d.key<=end&&byKey.has(d.key)).map(d=>[d,byKey.get(d.key)]);
}
export function comparisonResults(a,b,pairs) {
  const good=pairs.filter(([x,y])=>[x.amounts,y.amounts].every(finite)&&!!x.daily===!!y.daily);
  const full=good.filter(([x,y])=>!x.partial&&!y.partial);
  const count=full.length||good.length;
  const periods=count===1?'Salīdzināta viena diena':`Salīdzinātas ${count} dienas`;
  const partial=pairs.some(([x,y])=>x.partial||y.partial);
  const daily=pairs.some(([x,y])=>x.daily||y.daily);
  const top=(full.length?full:good).slice().sort(([x,y],[u,v])=>x.amounts+y.amounts-u.amounts-v.amounts||x.key.localeCompare(u.key))[0];
  const summary=top?`<div class="wx-box"><h3>Mazākā prognozētā nokrišņu summa abās vietās</h3>
    <p><strong>${shortDate(top[0].key)}${top[0].partial?' (atlikusī diena)':''}</strong> · ${et(a.name)} ${mm(top[0].amounts)} un ${et(b.name)} ${mm(top[1].amounts)}.</p>
    <p class="wx-note">${periods} ar vienādiem datu intervāliem abās vietās.${full.length&&partial?' Šodienas nepilno prognozi neiekļāvām.':''}${count>1?' Vienādas summas gadījumā rādīts agrākais datums.':''}</p></div>`:'';
  return `${summary}<div class="wx-compare-bar"><h3>Laika prognoze · ${shortDate(pairs[0][0].key)} – ${shortDate(pairs.at(-1)[0].key)}</h3><button type="button" class="wx-action" data-copy-route>Kopēt saiti</button><span role="status" data-copy-info></span></div>
  <p class="wx-note">Vispirms norādīta augstākā, tad zemākā temperatūra.${partial?' Šodienas stundu prognoze aptver atlikušo dienas daļu.':''}${daily?' Diennakts aplēses aptver 24 stundas no pusnakts pēc UTC.':''}</p>
  <div class="wx-matrix">
    <div class="wx-matrix-labels"><span>Datums</span>${[a,b].map(p=>`<a href="${url(p)}">${et(p.name)}<small>${et(p.label?.slice(p.name.length+2)||'')}</small></a>`).join('')}</div>
    ${pairs.map(([x,y])=>`<article class="wx-matrix-day"><h4>${dayName(x.key)} <time datetime="${x.key}">${shortDate(x.key)}</time></h4>${reading(x,a)}${reading(y,b)}</article>`).join('')}
  </div>`;
}


export function setupComparison(scope,getModel,loadForecast,fragment) {
  const box=scope.querySelector('#salidzinat');if(!box)return;
  const q=s=>box.querySelector(s);
  const from=q('[data-pick="from"] input'),to=q('[data-pick="to"] input'),start=q('[data-range-from]'),end=q('[data-range-to]'),status=q('[data-compare-status]'),result=q('[data-comparison]');
  const firstDate=start.options[0].value,lastDate=end.options[end.options.length-1].value;
  const clear=()=>{result.replaceChildren();status.textContent='';rev++;};
  const set=(input,p)=>{input.value=p.name;input.dataset.slug=p.slug;input.form.querySelector('.wx-choice-parent').textContent=p.label.slice(p.name.length+2);};
  let rev=0,share='';
  async function compare(remember=true) {
    const me=++rev;
    result.replaceChildren();status.textContent='Salīdzinām prognozes…';
    const db=await getPlaces().catch(()=>null);
    if(me!==rev)return;
    if(!db){status.textContent='Vietu saraksts nav pieejams. Mēģini vēlreiz.';return;}
    const a=db.bySlug.get(from.dataset.slug),b=db.bySlug.get(to.dataset.slug);
    if(!a||!b){status.textContent='Izvēlies vietu no piedāvātā saraksta.';(!a?from:to).focus();return;}
    if(a.slug===b.slug){status.textContent='Izvēlies divas dažādas vietas.';return;}
    if(!start.value||!end.value||!start.validity.valid||!end.validity.valid||start.value>end.value){
      status.textContent='Izvēlies datumus nākamajās 15 dienās. Beigu datumam jābūt tajā pašā dienā vai vēlāk.';return;
    }
    const model=getModel();
    const sets=await Promise.all([a,b].map(p=>p.slug===model.meta.place.slug&&model.data?.hourly?model.data:loadForecast(p).catch(()=>null)));
    if(me!==rev||!box.isConnected)return;
    if(sets.some(data=>!data)){status.textContent='Viena no prognozēm pašlaik nav pieejama. Mēģini vēlreiz.';return;}
    const [left,right]=sets.map(f=>forecastDays(f,model.now));
    const dates=pairsFor(left,right,start.value,end.value);
    if(!dates.length){status.textContent='Šiem datumiem vēl nav prognozes.';return;}
    result.innerHTML=comparisonResults(a,b,dates);
    const updates=sets.map((s,i)=>[a,b][i].name+' · '+stamp(s.hourly?.updated||s.daily?.updated));
    status.textContent='Atjaunināts · '+updates.join(' / ');
    share='#salidzinat?'+new URLSearchParams({a:a.slug,b:b.slug,no:start.value,lidz:end.value});
    if(remember)history.replaceState(null,'',share);
  }
  box.addEventListener('input',e=>{if(e.target.type==='search')e.target.form.querySelector('.wx-choice-parent').textContent='';clear();});
  box.addEventListener('placechosen',()=>{clear();if(from.dataset.slug&&to.dataset.slug)compare();});
  box.addEventListener('change',e=>{if(e.target===start||e.target===end){if(e.target===start&&start.value>end.value)end.value=start.value;compare();}});
  q('[data-compare]').addEventListener('click',()=>compare());
  q('[data-all-days]').addEventListener('click',()=>{start.value=firstDate;end.value=lastDate;compare();});
  q('[data-swap]').addEventListener('click',()=>{
    const val=from.value,slug=from.dataset.slug;
    const fa=from.form.querySelector('.wx-choice-parent'),fb=to.form.querySelector('.wx-choice-parent');
    [fa.textContent,fb.textContent]=[fb.textContent,fa.textContent];
    from.value=to.value;from.dataset.slug=to.dataset.slug||'';to.value=val;to.dataset.slug=slug||'';
    compare();
  });
  result.addEventListener('click',async e=>{
    if(!e.target.closest('[data-copy-route]'))return;
    const route=location.origin+location.pathname+share,info=q('[data-copy-info]');
    try{await navigator.clipboard.writeText(route);info.textContent='Saite nokopēta.';}
    catch{const input=document.createElement('input');input.readOnly=true;input.value=route;input.setAttribute('aria-label','Saite uz salīdzinājumu');info.replaceChildren(input);input.select();}
  });
  if(fragment.startsWith('#salidzinat?')){
    const args=new URLSearchParams(fragment.split('?')[1]);
    getPlaces().then(db=>{
      if(!box.isConnected||rev)return;
      const a=db.bySlug.get(args.get('a')),b=db.bySlug.get(args.get('b'));
      if(!a||!b)return;
      set(from,a);set(to,b);
      const low=args.get('no'),high=args.get('lidz');
      if(low&&high&&high>=firstDate&&low<=lastDate&&low<=high){
        start.value=low>=firstDate?low:firstDate;end.value=high<=lastDate?high:lastDate;
      }else if(high&&high<firstDate){
        status.textContent='Šie datumi ir pagājuši. Izvēlies jaunus datumus.';box.scrollIntoView();return;
      }
      box.scrollIntoView();compare(false);
    }).catch(()=>{status.textContent='Neizdevās atvērt salīdzinājumu.';});
  }
}

