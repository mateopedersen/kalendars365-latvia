import {normalize,et} from './core.mjs';
import {url,kindName} from './ui.mjs';
let catalogue;
export function indexPlaces(source) {
  const byId=new Map(),bySlug=new Map();
  for(const [code,slug,name,kind,lat,lon,parent] of source){
    const place={code,slug,name,kind,lat,lon,parent};
    bySlug.set(slug,place);byId.set(code,place);
  }
  const all=[...byId.values()];
  for(const p of all){
    const parent=byId.get(p.parent),region=byId.get(parent?.parent);
    p.label=[p.name,parent?.name,region?.name].filter(Boolean).join(', ');
    p.key=normalize(p.name);p.search=normalize(p.label);p.alias=normalize(p.slug);
  }
  all.sort((a,b)=>a.label.localeCompare(b.label,'lv'));
  return {all,byId,bySlug};
}
export function getPlaces() {
  catalogue??=fetch('/assets/laiks/vietas.json',{credentials:'same-origin'})
    .then(r=>{if(!r.ok)throw Error('Nav vietu saraksta');return r.json();})
    .then(indexPlaces).catch(error=>{catalogue=null;throw error;});
  return catalogue;
}
export function matches(index,value,limit=12,exclude='') {
  const text=normalize(value);
  const q=normalize(text.replace(/\b(?:laikapstakl\w*|laika prognoze|laiks|sodien|rit|temperatura|prognoze|weather|forecast|(?:15|30|45|90) dien(?:as|am|u))\b/g,' '));
  const parts=q.split(' ');
  if(!q)return [];
  const out=[];
  for(const p of index.all) {
    if(p.slug===exclude||!parts.every(t=>p.search.includes(t)||p.alias.includes(t)))continue;
    const rank=p.search===q||p.key===q||p.alias===q?0:p.key.startsWith(q)?1:p.search.startsWith(q)?2:p.key.startsWith(parts[0])?3:p.key.includes(q)?4:5;
    out.push([rank*10+'pnacm'.indexOf(p.kind),p]);
  }
  return out.sort((a,b)=>a[0]-b[0]).slice(0,limit).map(row=>row[1]);
}
export function enableSearch(scope=document) {
  for(const form of scope.querySelectorAll('form[data-wx-search]')){
    if(form.dataset.ready)continue;
    form.dataset.ready=1;
    const input=form.querySelector('input'),list=form.querySelector('ul'),status=form.querySelector('[role=status]');
    const mode=form.dataset.pick;
    const close=()=>{list.hidden=true;status.textContent='';};
    const choose=p=>{
      close();
      if(!mode){location.assign(url(p));return;}
      input.value=p.name;input.dataset.slug=p.slug;
      const context=form.querySelector('.wx-choice-parent');if(context)context.textContent=p.label.slice(p.name.length+2);
      form.dispatchEvent(new CustomEvent('placechosen',{bubbles:true,detail:{p,mode}}));
    };
    async function display(submit=false){
      const key=input.value.trim();
      if(!key){close();return;}
      const index=await getPlaces().catch(()=>null);
      if(key!==input.value.trim()||!input.isConnected)return;
      if(!index){status.textContent='Sarakstu neizdevās ielādēt. Mēģini vēlreiz.';list.hidden=true;return;}
      const rows=matches(index,key,14,form.dataset.exclude);
      const q=normalize(key),exact=rows.filter(t=>[t.key,t.search,t.alias].includes(q));
      if(submit&&(rows.length===1||exact.length===1)){choose(exact[0]||rows[0]);return;}
      list.hidden=!rows.length;
      status.textContent=!rows.length?'Šāda vieta nav atrasta. Pārbaudi nosaukumu vai ieraksti pagastu.':submit?'Izvēlies vietu no saraksta.':'';
      list.innerHTML=rows.map(p=>`<li><a href="${url(p)}" data-go="${p.slug}"><strong>${et(p.name)}</strong> <span>${kindName[p.kind]}${et(p.label.slice(p.name.length))}</span></a></li>`).join('');
      for(const a of list.querySelectorAll('a'))a.addEventListener('click',e=>{
        if(!mode||e.ctrlKey||e.metaKey||e.shiftKey)return;
        e.preventDefault();choose(index.bySlug.get(a.dataset.go));
      });
      if(submit&&rows.length)list.querySelector('a').focus();
    }
    input.addEventListener('input',()=>{delete input.dataset.slug;display();});
    input.addEventListener('focus',()=>{getPlaces().catch(()=>{});if(input.value&&!input.dataset.slug)display();});
    form.addEventListener('submit',e=>{e.preventDefault();display(true);});
    form.addEventListener('keydown',e=>{
      if(e.key==='Escape'){close();input.focus();close();return;}
      if(list.hidden||!['ArrowUp','ArrowDown'].includes(e.key))return;
      const anchors=[...list.querySelectorAll('a')],idx=anchors.indexOf(e.target);
      e.preventDefault();(e.key==='ArrowDown'?anchors[idx+1]||anchors[0]:idx===0?input:anchors[idx-1]||anchors.at(-1))?.focus();
    });
    form.addEventListener('focusout',e=>{if(e.relatedTarget&&!form.contains(e.relatedTarget))close();});
    document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))close();});
  }
}

