import datasets from './datasets.cjs';
const {surfaces,stations}=datasets;
import {cached,readCurrent,stationNumber} from './cache.mjs';
import {airCell,getAirConditions} from './air.mjs';
import {readStations} from './road-tiles.mjs';
import {nearest} from './places.mjs';
const at=ctx=>ctx.now??Date.now();
const location=p=>({latitude:p.lat,longitude:p.lon});
const airKey=(p,now)=>{
  const cell=airCell(location(p));
  return 'air/'+cell.latitude+'_'+cell.longitude+'/'+Math.floor(now/3600000);
};
export function airData(ctx,p) {
  const loc=location(p);
  return cached(ctx,airKey(p,at(ctx)),async()=>{
    const value=await getAirConditions(loc,new Date(at(ctx)),ctx.http||fetch);
    return {value,ttl:value.cacheSeconds};
  });
}
export function fromWater(data,now) {
  const out={};
  for(const r of data) {
    const code=r.STATION_ID,key=r.ABBREVIATION;
    if(!/^[A-Z0-9]{4,12}$/.test(code)||!['LIMEN','WTEMD','SEDUT','SEHL'].includes(key))continue;
    const t=Date.parse(String(r.DATETIME).replaceAll('.','-').replace(' ','T').replace(/Z$/,'')+'Z');
    const v=['LIMEN','SEHL'].includes(key)?stationNumber(r.VALUE,-300,2000):stationNumber(r.VALUE,-3,45);
    if(!Number.isFinite(t)||t>now+300000||now-t>21600000||v===undefined)continue;
    out[code]??={};
    if(t>(out[code][key]?.t??0))out[code][key]={t,v};
  }
  return out;
}
export async function waterData(ctx,p) {
  const value=await cached(ctx,'water',async()=>{
    const u=new URL('https://data.gov.lv/dati/api/3/action/datastore_search');
    u.search=new URLSearchParams({resource_id:'de5f06e9-6f44-497d-8ec2-72a2483608e8',sort:'DATETIME desc',limit:'650'});
    const res=await (ctx.http||fetch)(u,{cf:{cacheEverything:true,cacheTtl:900},signal:AbortSignal.timeout(9000)});
    if(!res.ok)throw Error('Water data unavailable');
    const readings=fromWater((await res.json()).result.records,at(ctx));
    return {value:readings,ttl:Object.keys(readings).length?900:120};
  });
  return localWater(p,value,at(ctx));
}
function localWater(p,value,now){
  const fresh={};
  for(const [station,readings] of Object.entries(value)){
    const values=Object.entries(readings).filter(([,r])=>now-r.t<=21600000&&r.t<=now+300000);
    if(values.length)fresh[station]=Object.fromEntries(values);
  }
  return nearest(p,stations.hydro.filter(s=>fresh[s.id]),3).filter(t=>t.km<80).map(s=>({...s,values:fresh[s.id]}));
}
const base='https://map.transportdata.gov.lv/gis/pg_tileserv/public.mvt_kafkamessages_';
async function tile(ctx,x,lines) {
  const u=base+(lines?'uvismessage':'cms')+'/6/'+x+'/19.pbf';
  const r=await (ctx.http||fetch)(u,{signal:AbortSignal.timeout(17500),cf:{cacheEverything:true,cacheTtl:600}});
  if(!r.ok)throw Error('LVC HTTP '+r.status);
  const bytes=new Uint8Array(await r.arrayBuffer());
  if(bytes.length>36000000)throw Error('Unexpected map size');
  return readStations(bytes,x,19,6,lines);
}
export function roadSnapshot(rows,lines,now) {
  const result=new Map();
  const spans=lines.map(s=>{
    const match=/^([APV]\d+) \(([\d.]+)km-([\d.]+)km\)$/.exec(s.linear_reference);
    if(!match||!Object.hasOwn(surfaces,s.road_conditions_extra_status))return null;
    return {route:match[1],a:+match[2],b:+match[3],name:s.area_name?.slice(0,90),status:surfaces[s.road_conditions_extra_status]};
  }).filter(Boolean);
  for(const row of rows) {
    const match=/^([APV]\d+) \(([\d.]+)km\)$/.exec(row.linear_reference);
    const t=Date.parse(String(row.minutemark).replace(' ','T').replace(/\+00$/, 'Z'));
    if(!match||row.status!=='active'||!Number.isFinite(t)||now-t>5400000||t-now>300000)continue;
    const road=match[1],km=+match[2];
    const part=spans.find(s=>s.route===road&&km>=s.a&&km<=s.b);
    const item={road,atKm:km,t,lat:row.lat,lon:row.lon,name:part?.name||road,status:part?.status,
      surface:stationNumber(row.ts1dst111??row.ts1drs511,-60,85),temp:stationNumber(row.t1,-60,60),
      visibility:stationNumber(row.vi,0,100000),rain:stationNumber(row.pr,0,500),grip:stationNumber(row.gr,0,1)};
    if(item.surface==null&&item.temp==null&&item.visibility==null)continue;
    const id=road+'-'+km;
    if(!result.has(id)||result.get(id).t<t)result.set(id,item);
  }
  return [...result.values()];
}
export async function roadData(ctx,p) {
  const list=await cached(ctx,'road-lv',async()=>{
    const sections=await Promise.all([35,36].map(async x=>{
      const surface=await tile(ctx,x,true).catch(()=>[]);
      const rows=await tile(ctx,x,false).catch(()=>[]);
      return {surface,rows};
    }));
    const rows=roadSnapshot(sections.flatMap(s=>s.rows),sections.flatMap(s=>s.surface),at(ctx));
    return {value:rows,ttl:rows.length>=40?600:120};
  });
  return localRoads(p,list,at(ctx));
}
function localRoads(p,list,now){
  return nearest(p,list.filter(s=>s.t<=now+300000&&now-s.t<5400000),5).filter(s=>s.km<=100);
}
export async function currentConditions(ctx,p){
  const now=at(ctx);
  const [air,water,roads]=await Promise.all([airKey(p,now),'water','road-lv'].map(k=>readCurrent(ctx,k)));
  const data={};
  if(air&&(air.air?.length||air.pollen?.length)&&[...air.air||[],...air.pollen||[]].every(r=>r.time===Math.floor(now/3600000)*3600000))data.gaiss=air;
  if(water)data.udens=localWater(p,water,now);
  if(roads?.length)data.celi=localRoads(p,roads,now);
  return data;
}
