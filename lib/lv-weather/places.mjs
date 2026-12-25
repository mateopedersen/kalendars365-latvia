import rows from '../../assets/laiks/vietas.json' with {type:'json'};
import stations from '../../assets/laiks/stacijas.json' with {type:'json'};
import portraits from './portraits.json' with {type:'json'};
import {distanceKm} from '../observations.mjs';

export const kindName = {p:'Pilsēta',n:'Novads',a:'Pagasts',c:'Ciems',m:'Mazciems'};
export const byCode=new Map(), places=new Map(), children=new Map(), grid=new Map();
const cell=(x,y)=>x*1000+y;
for (const [code,slug,name,kind,lat,lon,parent] of rows) {
  const place={code,slug,name,kind,lat,lon,parent};
  byCode.set(code,place);
  places.set(slug,place);
  const id=cell(Math.floor(lat*10),Math.floor(lon*10));
  if (!grid.has(id)) grid.set(id,[]);
  if (!children.has(parent)) children.set(parent,[]);
  if ('pcm'.includes(kind)) grid.get(id).push(place);
  children.get(parent).push(place);
}
export const cities=[...places.values()].filter(p=>p.kind==='p');
export const counties=[...places.values()].filter(p=>p.kind==='n');
export const portrait=p=>portraits[p.slug];
export const url=p=>'/laikapstakli/'+p.slug+'/';
export const heading=p=>portrait(p)?'Laikapstākļi '+portrait(p).loc:'Laikapstākļi · '+p.name;
export const ancestors=p=>p.parent?[...ancestors(byCode.get(p.parent)),byCode.get(p.parent)]:[];
export const fullName=p=>[p.name,...ancestors(p).reverse().map(t=>t.name)].join(', ');
export const nearest=(p,list,count=1)=>list.map(o=>({...o,km:distanceKm(p,o)})).sort((a,b)=>a.km-b.km||a.name.localeCompare(b.name,'lv')).slice(0,count);
export function bearing(p,t) {
  const r=Math.PI/180, d=(t.lon-p.lon)*r;
  const y=Math.sin(d)*Math.cos(t.lat*r);
  const x=Math.cos(p.lat*r)*Math.sin(t.lat*r)-Math.sin(p.lat*r)*Math.cos(t.lat*r)*Math.cos(d);
  return (Math.atan2(y,x)/r+360)%360;
}
export function nearby(p) {
  const x=Math.floor(p.lat*10),y=Math.floor(p.lon*10);
  const candidates=[];
  for (let n=0;n<10;n++) {
    for(let i=-n;i<=n;i++) for(let j=-n;j<=n;j++) {
      if(Math.max(Math.abs(i),Math.abs(j))===n) candidates.push(...(grid.get(cell(i+x,j+y))||[]));
    }
    if (candidates.length>=9) {
      const closest=nearest(p,candidates.filter(t=>t.code!==p.code),8);
      if (closest.at(-1).km <= n*5.6 || n===9) return closest;
    }
  }
  return nearest(p,candidates.filter(t=>t.code!==p.code),8);
}
export function placeData(p) {
  const station=nearest(p,stations.normal)[0];
  const water=nearest(p,stations.hydro)[0];
  const closest=nearby(p).map(t=>({...t,bearing:bearing(p,t)}));
  const city=p.kind==='p'?p:nearest(p,cities)[0];
  return {place:p,loc:portrait(p)?.loc,station,water,closest,city,photo:portrait(city),parents:ancestors(p)};
}
