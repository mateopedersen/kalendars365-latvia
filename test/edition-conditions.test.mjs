import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cached,readCurrent} from '../lib/lv-weather/cache.mjs';
import {currentConditions} from '../lib/lv-weather/conditions.mjs';
import {cityForecast} from '../lib/edition/cities.mjs';
import {airCell} from '../lib/lv-weather/air.mjs';
import places from '../tooling/edition/region-points.json' with {type:'json'};

test('only warm observations at the correct place and hour enter the document',async()=>{
 const now=Date.parse('2026-12-26T11:59Z'),ctx={now,edge:false,http:()=>assert.fail('page render must not contact providers')};
 const p=places[0],cell=airCell({latitude:p.lat,longitude:p.lon});
 const time=now-59*60000,key='air/'+cell.latitude+'_'+cell.longitude+'/'+Math.floor(time/3600000);
 const air={air:[{time,level:1}],pollen:[]};
 assert.deepEqual(await currentConditions(ctx,p),{});
 await cached(ctx,key,async()=>({value:air,ttl:120}));
 assert.deepEqual(await currentConditions(ctx,p),{gaiss:air});
 assert.deepEqual(await currentConditions(ctx,places[1]),{});
 assert.deepEqual(await currentConditions({...ctx,now:now+60000},p),{});
 assert.equal(await readCurrent({...ctx,now:now+120000},key),undefined);
 await cached(ctx,'road-lv',async()=>({value:[{...p,t:now-2*3600000},{...p,t:now}],ttl:600}));
 assert.deepEqual((await currentConditions(ctx,p)).celi.map(r=>r.t),[now]);
});

test('the regional article links to each city with a distinct real photo and preserves archive readings',()=>{
 const rows=places.map((p,i)=>({...p,min:0,max:3,rain:0,gust:4,start:i?i:undefined,scene:{symbol:'cloudy'}}));
 const from=Date.parse('2026-12-26T10:00Z');
 const markup=cityForecast({rows,from,end:from+43200000});
 assert.equal(new Set([...markup.matchAll(/<img [^>]*src="([^"]+)"/g)].map(m=>m[1])).size,places.length);
 assert.equal((markup.match(/class="zn-city-temp"/g)||[]).length,places.length-1);
 for(const {slug} of places)assert.ok(markup.includes('href="/laikapstakli/'+slug+'/"'));
 assert.match(markup,/<details>[\s\S]*<table>[\s\S]*Brāzmas/);
});

test('news and weather links live under the footer logo without displacing the weekend panel',()=>{
 const html=readFileSync(new URL('../_includes/footer.html',import.meta.url),'utf8');
 const lead=html.slice(html.indexOf('class="footer-welcome"'),html.indexOf('class="footer-discover"'));
 const first=lead.indexOf('class="footer-story"');
 assert(first>0);
 assert(lead.indexOf('href="/zinas/"')>first);
 assert(lead.indexOf('href="/laikapstakli/"')>first);
});
