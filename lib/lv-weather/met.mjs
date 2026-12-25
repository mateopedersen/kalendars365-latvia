import {cached,number} from './cache.mjs';
const H=3600000;
const UA='Kalendars365/2.0 (https://kalendars365.lv/laikapstakli/; kalendars365@gmail.com)';
// Preserve missing values. A 6-hour amount is never repeated in the hourly series.
function point({time,data}) {
  const d=data?.instant?.details??{},step=data?.next_1_hours?1:data?.next_6_hours?6:0;
  const span=data?.['next_'+step+'_hours'],detail=span?.details??{};
  return {t:Date.parse(time),step,symbol:span?.summary?.symbol_code?.slice(0,60),
    temp:number(d.air_temperature,-80,60),feels:number(d.apparent_air_temperature,-100,80),
    wind:number(d.wind_speed,0,150),bearing:number(d.wind_from_direction,0,360),gust:number(d.wind_speed_of_gust,0,200),
    humidity:number(d.relative_humidity,0,100),cloud:number(d.cloud_area_fraction,0,100),
    pressure:number(d.air_pressure_at_sea_level,850,1120),dew:number(d.dew_point_temperature,-110,80),
    uv:number(d.ultraviolet_index_clear_sky,0,25),fog:number(d.fog_area_fraction,0,100),
    rain:number(detail.precipitation_amount,0,600),chance:number(detail.probability_of_precipitation,0,100),
    thunder:number(detail.probability_of_thunder,0,100),min:number(detail.air_temperature_min,-80,60),
    max:number(detail.air_temperature_max,-80,60)};
}
function fullDay({time,data}) {
  const d=data?.next_24_hours?.details??{};
  return {t:Date.parse(time),min:number(d.air_temperature_min,-80,60),max:number(d.air_temperature_max,-80,60),
    rain:number(d.precipitation_amount,0,600),chance:number(d.probability_of_precipitation,0,100),
    frost:number(d.probability_of_frost,0,100),p10:number(d.air_temperature_mean_percentile_10,-90,75),
    p90:number(d.air_temperature_mean_percentile_90,-90,75)};
}
export function normalizeModel(body,coord,type,now) {
  const [lon,lat]=body?.geometry?.coordinates||[];
  const updated=Date.parse(body?.properties?.meta?.updated_at),series=body?.properties?.timeseries;
  const daily=type==='daily';
  if (!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lon-coord.lon)>0.00011||Math.abs(lat-coord.lat)>0.00011||
     !Number.isFinite(updated)||updated>now+600000||now-updated>36*H||!Array.isArray(series)||series.length>300)throw Error('Invalid MET response');
  const values=series.map(daily?fullDay:point).filter(v=>Number.isFinite(v.t)&&(daily?
    Number.isFinite(v.min)&&Number.isFinite(v.max)&&v.max>=v.min:
    Number.isFinite(v.temp)&&v.step>0));
  if(!values.some(v=>daily?v.t>=now&&v.t<now+48*H:Math.abs(v.t-now)<H))throw Error('No current MET data');
  return {updated,type,values};
}
export async function model(ctx,place,type) {
  if(!['hourly','compact','daily'].includes(type)) throw Error('Invalid model');
  const now=ctx.now??Date.now(),http=ctx.http||fetch;
  const key=type==='daily'?'subseasonal/1.0/complete':'locationforecast/2.0/'+(type==='compact'?'compact':'complete');
  const coord={lat:+place.lat.toFixed(4),lon:+place.lon.toFixed(4)};
  return cached(ctx,'met/'+type+'/'+coord.lat+'_'+coord.lon,async old=>{
    const headers={'User-Agent':UA,Accept:'application/json'};
    if(old?.modified)headers['If-Modified-Since']=old.modified;
    const u=`https://api.met.no/weatherapi/${key}?lat=${coord.lat}&lon=${coord.lon}`;
    const res=await http(u,{headers,cf:{cacheEverything:true},signal:AbortSignal.timeout(type==='hourly'?4500:6500)});
    const ttl=Math.max(60,Math.ceil((Date.parse(res.headers.get('Expires'))-now)/1000)||1800);
    if(res.status===304&&old?.value&&now-old.value.updated<36*H)return {...old,ttl};
    if(!res.ok)throw Error('MET HTTP '+res.status);
    const value=normalizeModel(await res.json(),coord,type,now);
    return {value,ttl,modified:res.headers.get('Last-Modified')};
  },3*3600);
}
export function hours(ctx,p) {
  return model(ctx,p,'hourly').catch(()=>model(ctx,p,'compact'));
}
export async function forecast(ctx,p) {
  const [hourly,daily]=await Promise.all([hours(ctx,p).catch(()=>null),model(ctx,p,'daily').catch(()=>null)]);
  return {code:p.code,hourly,daily};
}
