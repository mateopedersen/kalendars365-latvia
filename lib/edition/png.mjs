// Indexed PNG layout. The photo occupies the top 332 rows. Text and the
// location marker are independent of it, including for new live articles.
import {crc32} from '../../assets/studio/binary-exports.mjs';
export const W=1200,H=630,split=332,ink=208;
export const sizes=[25,30,36,41,46,51,56,61,66,72,80,90,102];
export const pack=n=>new Uint8Array([n>>>24,n>>>16,n>>>8,n]);
const concat=(...parts)=>{
 const bytes=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
 let cursor=0;
 for(const p of parts){bytes.set(p,cursor);cursor+=p.length;}
 return bytes;
};
export const tag=(name,data)=>{
 const body=concat(new TextEncoder().encode(name),data);
 return concat(pack(data.length),body,pack(crc32(body)));
};
export const header=concat(new Uint8Array([137,80,78,71,13,10,26,10]),tag('IHDR',concat(pack(W),pack(H),new Uint8Array([8,3,0,0,0]))));


const read32=(data,pos=0)=>new DataView(data.buffer,data.byteOffset+pos,4).getUint32(0);
const end=tag('IEND',new Uint8Array());
const stride=W+1,depth=H-split;
function colours(a,b,c,d){
 const values=new Uint8Array(48*3);
 for(const [i,colour] of [b,c,d].entries())for(let j=0;j<16;j++)for(let k=0;k<3;k++)
  values[i*48+j*3+k]=Math.round(a[k]+(colour[k]-a[k])*j/15);
 return values;
}
const paper=colours([255,251,244],[36,29,44],[140,17,48],[114,89,94]);
const sky=colours([12,43,63],[255,255,255],[255,212,124],[129,200,212]);

// Two consecutive IDAT blocks, with the DEFLATE dictionary reset at the seam.
// Combine Adler-32 using the two partial sums as in RFC 1950. No recompression
// of a photograph, no per-request network font or remote image service.
function combined(a,b,length){
 const mod=65521;
 const sum1=((a&65535)+(b&65535)-1+mod)%mod;
 const sum2=((a>>>16)+(b>>>16)+(length%mod)*((a&65535)-1)+mod)%mod;
 return pack((sum2<<16)|sum1);
}
async function transform(src,method){
 const stream=new Response(src).body.pipeThrough(method);
 return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function decodeFont(src){
 const bytes=await transform(src,new DecompressionStream('deflate'));
 const cut=4+read32(bytes);
 return {...JSON.parse(new TextDecoder().decode(bytes.subarray(4,cut))),bytes:bytes.subarray(cut)};
}
function field(font,canvas,wx){
 const {glyphs,bytes}=font;
 const area=(x,y,w,h,t)=>{
  if(x<0||y<0||x+w>W||y+h>depth)throw Error('OG panel overflow');
  for(let j=0;j<h;j++){const p=(j+y)*stride+x+1;canvas.fill(t,p,p+w);}
 };
 const tint=(x,y,w,h,offset,base)=>{
  if(x<0||y<0||x+w>W||y+h>depth)throw Error('OG text overflow');
  for(let j=0;j<h;j++){
   let p=(j+y)*stride+x+1;
   for(let i=0;i<w;i++){
    const value=bytes[offset++];
    if(value)canvas[p]=base+value;
    p++;
   }
  }
 };
 const line=(s,sz,x=0,y=0,color=0,spacing=0)=>{
  let left=0;
  const lookup=glyphs[sz];
  for(const c of s){
   const g=lookup[c]||lookup['?'];
   if(color)tint(x+Math.round(left)+g[1],y+g[2],g[3],g[4],g[5],color);
   left+=g[0]+spacing;
  }
  return Math.ceil(left-spacing);
 };
 const disk=(x,y,r,t)=>{
  for(let j=-r;j<=r;j++){
   const dx=Math.round(Math.sqrt(r*r-j*j));
   area(x-dx,y+j,dx*2+1,1,t);
  }
 };
 function locate(point){
  const origin=791,top=29;
  tint(origin,top,360,226,font.map,ink+32);
  if(point.hub){
   for(const [cx,cy] of point.hub){
    const x=origin+Math.round(cx/2),y=top+Math.round(cy/2);
    disk(x,y,7,ink);disk(x,y,4,ink+31);
   }
   return;
  }
  const x=origin+Math.round(point[0]/2),y=top+Math.round(point[1]/2);
  disk(x,y,17,ink);disk(x,y,13,ink+31);disk(x,y,5,ink);
 }
 return {line,area,locate,disk};
}
const cleaned=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
function layoutTitle(title,measure,maxWidth,maxLines){
 const words=cleaned(title).split(' ');
 // Balance lines, keeping tiny words off the last line and avoiding
 // lone prepositions and initials at a break when several fits are possible.
 for(const size of [72,66,61,56,51,46,41,36,30,25]){
  const spacing=-size*.022;
  const width=words.map(w=>measure(w,size,0,0,0,spacing)),space=measure(' ',size)+2*spacing;
  const count=words.length;
  if(width.some(n=>n>maxWidth))continue;
  const total=width.reduce((a,b)=>a+b,0)+(count-1)*space;
  if(size>61&&total>2*maxWidth)continue;
  if(total>maxLines*maxWidth)continue;
  for(let height=Math.max(1,Math.ceil(total/maxWidth));height<=maxLines; height++){
   if(height===3&&size>61)continue;
   const memo=new Map(),ideal=total/height;
   function choose(start,lines){
    if(start===count)return lines?null:{cost:0,rows:[]};
    if(lines===0)return null;
    const k=start*4+lines;if(memo.has(k))return memo.get(k);
    let best=null,ran=0;
    for(let j=start;j<=count-lines;j++){
     ran+=width[j]+(j===start?0:space);if(ran>maxWidth)break;
     const tail=choose(j+1,lines-1);
     if(!tail)continue;
     const penalty=lines>1&&/^(?:[Vv]ai|[Uu]n|[Uu]z|[Pp]ar|[Nn]o|[Aa]r|[Ll]īdz|\p{Lu}\.)$/u.test(words[j])?8000:0;
     const cost=Math.pow(ran-ideal,2)+penalty+tail.cost+(ran<ideal*.48&&lines===1?50000:0);
     if(!best||cost<best.cost)best={cost,rows:[words.slice(start,j+1).join(' '),...tail.rows]};
    }
    memo.set(k,best);return best;
   }
   const best=choose(0,height);
   if(best)return {rows:best.rows,size,spacing};
  }
 }
 // A machine-generated title can contain an exceptionally long single word.
 // Keep the complete label rather than cut it off.
 if(title.match(/\S{29}/u))return layoutTitle(title.replace(/(\S{28})(?=\S)/gu,'$1 '),measure,maxWidth,maxLines);
 throw Error('OG title does not fit');
}
function section(d,label,color){
 const x=55;
 d.area(x,38,35,6,color+15);
 d.area(x,49,35,6,color+15);
 return x+54+d.line(label.toLocaleUpperCase('lv'),25,x+54,56,color,2);
}
function drawText(d,title){
 const {rows,size,spacing}=layoutTitle(title,d.line,1086,3);
 const gap=Math.round(size*1.175);
 const first=Math.round(172-(rows.length-1)*gap/2+size*.34);
 rows.forEach((row,j)=>d.line(row,size,54,first+j*gap,ink,spacing));
}
function newsPanel(d,view){
 const after=section(d,view.section,ink+16);
 if(view.date){
  const width=d.line(view.date,25,0,0,0,.35);
  d.line(view.date,25,W-width-55,56,ink+32,.35);
  if(W-width-after>140)d.area(after+23,46,W-width-after-104,2,ink+35);
 }
 drawText(d,view.title);
}
function weatherPanel(d,view){
 section(d,'Laikapstākļi',ink+16);
 const x=52;
 const size=[102,90,80,72,66,61,56,51,46,41,36].find(n=>d.line(view.title,n,0,0,0,-n*.026)<=690);
 if(!size)throw Error('Place too long');
 d.line(view.title,size,x,135+Math.floor(size*.3),ink,-size*.026);
 const small=[36,30,25].find(n=>d.line(view.local,n)<=710);
 if(!small)throw Error('Locality too long');
 d.line(view.local,small,x+3,235,ink+32);
 d.area(755,48,2,202,ink+36);
 d.locate(view.point);
 const width=d.line(view.coords,25);
 d.line(view.coords,25,Math.round(970-width/2),276,ink);
}
export async function renderPanel(view,font){
 const wx=!!view.point,canvas=new Uint8Array(stride*depth);
 canvas.fill(ink);
 for(let y=0;y<depth;y++)canvas[y*stride]=0;
 const d=field(font,canvas,wx);
 if(wx)weatherPanel(d,view);else newsPanel(d,view);
 return transform(canvas,new CompressionStream('deflate'));
}
export function joinPanel(view,photo,compressed){
 const wx=!!view.point;
 const check=combined(read32(photo),read32(compressed,compressed.length-4),stride*depth);
 const palette=concat(photo.subarray(4,4+ink*3),wx?sky:paper);
 return concat(header,tag('PLTE',palette),photo.subarray(4+ink*3),
   tag('IDAT',concat(compressed.subarray(2,-4),check)),end);
}

export async function renderPng(view,font,photo){
 return joinPanel(view,photo,await renderPanel(view,font));
}
