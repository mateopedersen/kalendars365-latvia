import {editionData,summary} from '../../lib/edition/content.mjs';
export async function onRequestGet(ctx){
 const d=await editionData(ctx);
 return Response.json(d.latest.slice(0,5).map(summary),{headers:{'Cache-Control':'public,max-age=60'}});
}
