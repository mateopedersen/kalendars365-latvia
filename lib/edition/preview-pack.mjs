// The photo is already encoded separately. Only store the small, unique bottom
// panel. The full public path identifies the location/story AND its card revision.
import {crc32} from '../../assets/studio/binary-exports.mjs';
const encoder=new TextEncoder();
export const panelFile=path=>'/assets/edition-cache/v1/p'+(crc32(encoder.encode(path))>>>23)+'.bin';
export function readPanel(bytes,path){
 if(bytes.length<12)return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const start=4+view.getUint32(0);
 if(start>16384||start>=bytes.length)return null;
 const index=JSON.parse(new TextDecoder().decode(bytes.subarray(4,start)));
 const row=index.find(([route])=>route===path);
 if(!row)return null;
 const [,offset,length,check]=row;
 if(!Number.isInteger(offset)||!Number.isInteger(length)||offset<0||length<8||start+offset+length>bytes.length)return null;
 const panel=bytes.subarray(start+offset,start+offset+length);
 return crc32(panel)===check?panel:null;
}
export async function findPanel(ctx,path){
 try{
  const response=await ctx.env.ASSETS.fetch(new Request(new URL(panelFile(path),ctx.request.url)));
  if(response.ok&&!/text\/html/i.test(response.headers.get('Content-Type')||''))
   return readPanel(new Uint8Array(await response.arrayBuffer()),path);
 }catch{/* Old deployments and live-only stories still have the original renderer. */}
 return null;
}
