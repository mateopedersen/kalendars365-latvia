// One cache record per provider and place, independent of tracking parameters.
// Do not serve stale warnings. MET records may be revalidated after expiry.
const memory=new Map(),active=new Map();
const cacheUrl=key=>'https://kalendars365.lv/api/atlas-cache/v3/'+key;
// A page can render recent observations alongside the initial forecast. This
// lookup never starts a provider call or waits for an in-flight request.
export async function readCurrent(ctx,key){
  const now=ctx.now??Date.now(),uri=cacheUrl(key);
  const resident=memory.get(uri);
  if(resident?.until>now)return resident.value;
  const edge=ctx.edge??globalThis.caches?.default;
  if(!edge)return;
  try{
    const response=await edge.match(uri);
    const entry=await response?.json();
    if(entry?.until>now)return entry.value;
  }catch{}
}
export async function cached(ctx,key,work,grace=0) {
  const now=ctx.now??Date.now(), edge=ctx.edge??globalThis.caches?.default;
  const uri=cacheUrl(key);
  const remember=entry=>{
    if(memory.size>=90)memory.delete(memory.keys().next().value);
    memory.set(uri,entry);
    return entry.value;
  };
  let old=memory.get(uri);
  if (old?.until>now) return old.value;
  if(active.has(uri)) return active.get(uri);
  const task=(async()=>{
    if (edge) {
      try {
        const hit=await edge.match(uri);
        if(hit)old=await hit.json();
        if(old?.until>now)return remember(old);
      } catch { /* A cold cache must not prevent a live reading. */ }
    }
    let entry;
    try {
      const {value,ttl,modified}=await work(old);
      if(!Number.isFinite(ttl)||ttl<1||value==null)throw Error('Invalid cache data');
      entry={value,modified,until:now+ttl*1000};
      if(edge) {
        const write=edge.put(uri,Response.json(entry,{headers:{'Cache-Control':'public, max-age='+Math.ceil(ttl+grace)}})).catch(()=>{});
        if (ctx.waitUntil) ctx.waitUntil(write); else await write;
      }
      return remember(entry);
    } catch(error) {
      if(grace&&old?.until+grace*1000>now)return Array.isArray(old.value)?old.value:{...old.value,delayed:true};
      throw error;
    }
  })().finally(()=>active.delete(uri));
  active.set(uri,task);
  return task;
}
export const apiResponse=(data,seconds=120,status=200)=>Response.json(data,{status,headers:{
  'X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff',
  'Cache-Control':seconds?'public, max-age='+seconds:'no-store'
}});
export const number=(x,min=-Infinity,max=Infinity)=>Number.isFinite(x)&&x>=min&&x<=max?x:undefined;
export const stationNumber=(x,min,max)=>x==null||String(x).trim()===''?undefined:number(Number(x),min,max);
