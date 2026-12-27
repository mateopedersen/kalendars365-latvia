import {DurableObject} from 'cloudflare:workers';
import covered from './covered.json' with {type:'json'};
import used from './used.json' with {type:'json'};
import {regions} from './weather.mjs';
import {followGames} from './sports.mjs';
import {Edition} from './database.mjs';

export class Newsroom extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.db=new Edition(ctx.storage.sql,{EDITION_MODE:env.EDITION_MODE,AI:env.AI,blocked:new Set(used),covered:new Set(covered)});}
 async collect(at){
   const s=await this.db.tick(at,{regions});
   if(s){
    console.log(JSON.stringify({active:s.active,records:s.records,sql:this.db.usage,checks:s.latest.slice(0,5),
     unavailable:s.sources.filter(x=>x.fail).map(r=>[r.id,r.code])}));
    this.db.usage={read:0,written:0,snapshots:0,hits:0};
   }
   return !!s;
 }
 async read(path){
  if(path==='/snapshot')return this.db.publicSnapshot(Date.now());
  if(path.startsWith('/matches/'))return followGames(this.db,path.slice(9).split(','),Date.now());
  if(path==='/status')return this.db.status();
  if(path==='/paths')return this.db.sitemap();
  const id=path.match(/^\/article\/([a-z0-9-]{4,124})$/)?.[1];
  return id?this.db.get(id):null;
 }
}
const main=env=>env.EDITION.get(env.EDITION.idFromName('lv-kalendars-zinas'));
export default {
 async scheduled(controller,env,ctx){await main(env).collect(controller.scheduledTime);},
 async fetch(req,env){
  if(req.method!=='GET')return new Response(null,{status:405});
  const v=await main(env).read(new URL(req.url).pathname);
  return Response.json(v,{status:v?200:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 }
};
