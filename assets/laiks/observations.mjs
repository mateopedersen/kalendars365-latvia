// This module has no dependencies. It can start the three cold requests
// before the larger forecast modules arrive. All consumers share one request.
const reads=new Map();
export async function loadPart(p,part='prognoze',force=false) {
  const key=p.slug+'-'+part;
  const old=reads.get(key);
  if(!force&&old?.until>Date.now())return old.task;
  const task=fetch('/api/vide?'+new URLSearchParams({vieta:p.slug,dati:part}),{signal:AbortSignal.timeout(part==='celi'?38000:18000)})
    .then(r=>{if(!r.ok)throw Error('Avots nav pieejams');return r.json();})
    .then(json=>{
      if(json.part!==part||json.code!==p.code||!json.data||part==='prognoze'&&json.data.code!==p.code)throw Error('Nav datu šai vietai');
      return json.data;
    }).catch(e=>{reads.delete(key);throw e;});
  reads.set(key,{task,until:Date.now()+(part==='celi'?180:part==='gaiss'?Math.min(120,3600-Math.floor(Date.now()/1000)%3600):600)*1000});
  return task;
}
export const initial=new Map();
export let stopQueue=()=>{};
const root=globalThis.document?.querySelector('[data-weather]');
if(root){
  const {meta:{place}}=JSON.parse(document.getElementById('weather-data').textContent);
  for(const el of root.querySelectorAll('[data-observe]:not([data-ready])')){
    const part=el.dataset.observe;
    if(!['gaiss','udens','celi'].includes(part))continue;
    el.setAttribute('aria-busy','true');
    initial.set(part,loadPart(place,part).catch(()=>null));
  }
  // Preserve a click while the forecast code is loading. The underlying
  // native form still works if the modules cannot load or JS is off.
  const queue=event=>{
    if(!event.target.matches('.wx-periods')||!event.submitter?.dataset.period)return;
    event.preventDefault();
    const n=Number(event.submitter.dataset.period);
    if([1,3,5,7,10,15,30,45,90].includes(n))history.replaceState(null,'','#'+n+'-dienam');
  };
  root.addEventListener('submit',queue);
  stopQueue=()=>root.removeEventListener('submit',queue);
}
