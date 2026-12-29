import {crc32} from '../../assets/studio/binary-exports.mjs';
import {articleUrl} from './topics.mjs';
import {storyList} from './content.mjs';

// Only local, already published articles reach this lookup. No URLs or
// fragments supplied by the optional feed are used to select cached markup.
const encoder=new TextEncoder();
const digest=value=>crc32(encoder.encode(JSON.stringify(value))).toString(36);
const order=digest(storyList.map(a=>[a.section,a.slug,a.updated]));
export const copyPath=a=>'/assets/edition-cache/v1'+articleUrl(a)+order+'-'+digest(a)+'.bin';
export async function readCopy(ctx,a){
 try{
  const response=await ctx.env.ASSETS.fetch(new Request(new URL(copyPath(a),ctx.request.url)));
  if(!response.ok||/text\/html/i.test(response.headers.get('content-type')||''))return null;
  const data=await response.json();
  if(data.path===articleUrl(a)&&typeof data.lead==='string'&&typeof data.body==='string'&&
     Array.isArray(data.weights)&&data.weights.length===storyList.length)return data;
 }catch{/* An older build can render the same copy directly from its sources. */}
 return null;
}
