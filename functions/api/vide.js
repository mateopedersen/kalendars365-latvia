import {places} from '../../lib/lv-weather/places.mjs';
import {forecast} from '../../lib/lv-weather/met.mjs';
import {airData,waterData,roadData} from '../../lib/lv-weather/conditions.mjs';
import {apiResponse} from '../../lib/lv-weather/cache.mjs';

const services={prognoze:forecast,gaiss:airData,udens:waterData,celi:roadData};
export async function onRequestGet(ctx) {
  const q=new URL(ctx.request.url).searchParams,place=places.get(q.get('vieta')),part=q.get('dati')||'prognoze';
  if (!place||!Object.hasOwn(services,part))return apiResponse({error:'Vieta vai rādītājs nav atrasts.'},0,404);
  try {
    const data=await services[part](ctx,place);
    if(part==='prognoze'&&!data.hourly&&!data.daily)throw Error('Models unavailable');
    const ttl=part==='gaiss'?Math.min(120,data.cacheSeconds,3600-Math.floor(Date.now()/1000)%3600):part==='celi'?180:120;
    return apiResponse({code:place.code,name:place.name,part,data},ttl);
  } catch {
    return apiResponse({code:place.code,name:place.name,part,data:null,unavailable:true},45);
  }
}
