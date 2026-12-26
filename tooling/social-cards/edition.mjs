// Offline preparation for the Pages PNG compositor. Uses only the site's
// credited sources, own mark, weather artwork, VZD map and bundled typeface.
// Run from the site root: node tooling/social-cards/edition.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {Resvg} from '@resvg/resvg-js';
import opentype from 'opentype.js';
import sharp from 'sharp';
import newsroom from '../../lib/edition/datasets.cjs';
import weather from '../../lib/lv-weather/datasets.cjs';
import {weatherSprite} from '../../assets/laiks/sprite.mjs';
import {W,split,sizes,ink,pack,tag} from '../../lib/edition/png.mjs';
import {heroFiles} from '../../lib/edition/hero-files.mjs';

const directory='tooling/social-cards/cache/og', list='lib/edition/photos-social.json';
fs.mkdirSync(directory,{recursive:true});
const brand=fs.readFileSync('assets/brand-calendar.svg','utf8').replace(/<svg /,'<svg x="52" y="31" width="68" height="68" ');
const face=opentype.loadSync('assets/fonts/DM-Sans-Bold.ttf');
const svg=(w,h,content)=>new Resvg(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${content}</svg>`.replaceAll(' href=', ' xlink:href='),{font:{loadSystemFonts:false}}).render();
const id=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,20);
// Derive public asset IDs from inputs. Native encoders can vary slightly
// between a developer's laptop and the Linux Pages build.
const digest=(...keys)=>id(Buffer.concat(keys.map(k=>Buffer.from(k))));
const sourceVersion=digest(...[import.meta.url,new URL('package-lock.json',import.meta.url),
 'lib/edition/png.mjs','assets/brand-calendar.svg','assets/laiks/sprite.mjs',
 'assets/fonts/DM-Sans-Bold.ttf'].map(p=>fs.readFileSync(typeof p==='string'&&p.startsWith('file:')?new URL(p):p)),weather.geo.land);
function file(bytes,hash){
 const path=directory+'/'+hash+'.bin';
 if(!fs.existsSync(path))fs.writeFileSync(path,bytes);
 return hash;
}
const mask=pixels=>{
 const p=Buffer.alloc(pixels.length/4);
 for(let j=0;j<p.length;j++)p[j]=Math.round(pixels[4*j+3]/17);
 return p;
};
function alphabet(){
 // Each glyph stores its own advance and ink bounds. Preserve Latvian
 // diacritics above capitals and below the baseline, including Ģ, Ļ and Ņ.
 const glyphs={},data=[];let n=0;
 const add=b=>{data.push(b);n+=b.length;return n-b.length};
 const chars=Array.from({length:384-32},(_,i)=>String.fromCharCode(i+32)).join('')+'–—…’‘“”„°€•−×→²ĀāČčĒēĢģĪīĶķĻļŅņŠšŪūŽžȘșȚțẞ';
 for(const size of sizes){
  const table=glyphs[size]={};
  for(const c of new Set(chars)){
   if(!face.charToGlyphIndex(c)||/\s/u.test(c)&&c!==' ')continue;
   const glyph=face.charToGlyph(c), advance=glyph.advanceWidth*size/face.unitsPerEm;
   const path=glyph.getPath(0,0,size),box=path.getBoundingBox();
   const left=Math.floor(box.x1)-1,top=Math.floor(box.y1)-1;
   const w=Math.ceil(box.x2)-left+1,h=Math.ceil(box.y2)-top+1;
   const d=path.toPathData(2);
   const p=c==' '?Buffer.alloc(w*h):mask(svg(w,h,`<path transform="translate(${-left} ${-top})" d="${d}"/>`).pixels);
   table[c]=[+advance.toFixed(2),left,top,w,h,add(p)];
  }
 }
 const map=mask(svg(360,226,`<path transform="scale(.5)" d="${weather.geo.land}"/>`).pixels);
 const metadata=Buffer.from(JSON.stringify({glyphs,map:add(map)}));
 return file(zlib.deflateSync(Buffer.concat([Buffer.from(pack(metadata.length)),metadata,...data]),{level:9}),digest(sourceVersion,'font'));
}
function label(t,x,y,size,fill,spacing=0){
 const path=face.getPath(t,x,y,size,{kerning:true,letterSpacing:spacing/size});
 return `<path fill="${fill}" d="${path.toPathData(2)}"/>`;
}
function overlay(wx){
 const lines=Array.from({length:8},(_,n)=>`<path d="M${648+n*26} -10 C${510+n*25} 123 ${1010+n*23} 157 ${824+n*30} 380" stroke="#ffffff" stroke-opacity=".19" stroke-width="1.5" fill="none"/>`).join('');
 const defs=weatherSprite.slice(weatherSprite.indexOf('<defs>'),weatherSprite.indexOf('</defs>')+7);
 return svg(W,split,`
 <defs>
 <linearGradient id="wash" x2="0" y2="1"><stop stop-color="#0c132a" stop-opacity=".39"/><stop offset=".42" stop-color="#09263c" stop-opacity=".03"/><stop offset="1" stop-color="#101625" stop-opacity=".16"/></linearGradient>
 <linearGradient id="side"><stop stop-color="#002442" stop-opacity=".0"/><stop offset=".73" stop-color="#12355c" stop-opacity=".04"/><stop offset="1" stop-color="#042d47" stop-opacity=".62"/></linearGradient>
 </defs>
 <rect width="1200" height="${split}" fill="url(#wash)"/>
 ${wx?`<rect width="1200" height="${split}" fill="url(#side)"/>${lines}
 ${defs}
 <circle cx="1020" cy="168" r="126" opacity=".19" fill="#0c2b48"/>
 <circle cx="1020" cy="168" r="126" fill="none" stroke-width="2" stroke-opacity=".68" stroke="white"/>
 <circle cx="1020" cy="168" r="115" fill="none" stroke-width="4" stroke-dasharray="2 10.04" stroke-opacity=".64" stroke="white"/>
 <g transform="translate(923 68) scale(3.08)">
   <use href="#k365-wx-solar" transform="translate(19 -1) scale(.71)"/>
   <use href="#k365-wx-lightCloud" transform="translate(0 14) scale(.92)"/>
 </g>`:''}
 <g><rect x="46" y="32" rx="13" width="308" height="68" fill="#fffaf3"/>
 ${brand}${label('Kalendārs',123,78,34,'#261f30',-.9)}${label('365',281,78,34,'#921a38',-1.4)}</g>
 `).asPng()
}
function masthead(){
 const lines=Array.from({length:14},(_,i)=>`<path d="M${40+i*28} 362 Q${130+i*22} 275 ${120+i*29} 240 T${300+i*25} -62" fill="none" stroke="#ffd2a8" stroke-opacity=".085" stroke-width="1.4"/>`).join('');
 const paper=brand.replace('x="52" y="31" width="68" height="68"','x="41" y="41" width="75" height="75"');
 const digits=face.getAdvanceWidth('Kalendārs',37,{kerning:true,letterSpacing:-.8/37});
 return svg(W,split,`
 <defs>
 <linearGradient id="claret" x1=".06" y1=".95" x2=".67" y2=".1"><stop stop-color="#43102a"/><stop offset=".85" stop-color="#901b38"/><stop offset="1" stop-color="#9c2540"/></linearGradient>
 <clipPath id="block"><path d="M0 0H552L459 332H0Z"/></clipPath>
 </defs>
 <path d="M541 0h23l-93 332h-23Z" fill="#ffdfa1"/>
 <g clip-path="url(#block)">
 <path d="M0 0H552L459 332H0Z" fill="url(#claret)"/>${lines}
 ${paper}
 ${label('Kalendārs',122,92,37,'#fffafa',-.8)}${label('365',124+digits,92,37,'#ffda9c',-1)}
 <path d="M53 142H399" stroke="#ffead8" stroke-opacity=".36" stroke-width="1.5"/>
 ${label('Ziņas',49,259,113,'#fffaf4',-4.4)}
 <g transform="translate(350 196)" fill="#ffdf9f">
 <rect x="0" width="20" y="0" height="18" rx="2"/>
 <rect x="25" width="28" height="6" rx="1"/>
 <rect x="25" y="12" width="28" height="6" rx="1"/>
 <rect y="25" width="53" height="5" rx="1"/>
 <rect y="36" width="42" height="5" rx="1"/></g>
 </g>`).asPng();
}
const layers={w:overlay(true),n:masthead()};
function pngPart(bytes){
 const parts=[];let palette;
 for(let pos=8;pos<bytes.length;){
  const n=bytes.readUInt32BE(pos);
  const code=bytes.toString('ascii',pos+4,pos+8),v=bytes.subarray(pos+8,pos+8+n);
  if(code==='IHDR'&&(v[8]!==8||v[9]!==3||v[12]!==0))throw Error('Expected indexed PNG');
  if(code==='PLTE')palette=v;
  if(code==='IDAT')parts.push(v);
  pos+=n+12;
 }
 if(!palette||palette.length>256*3)throw Error('Missing palette');
 const whole=Buffer.concat(parts);
 const raw=zlib.inflateSync(whole);
 if(raw.length!==(W+1)*split)throw Error('Wrong header size');
 // libvips rounds palette sizes to a power of two. Merge the closest
 // pairs by weighted colour error to reserve the text ramps.
 const entries=Array.from({length:palette.length/3},(_,i)=>({i,count:0,r:palette[i*3],g:palette[i*3+1],b:palette[i*3+2]}));
 for(let i=0;i<raw.length;i++){
  if(i%(W+1))entries[raw[i]].count++;
  else if(raw[i])throw Error('Unexpected row predictor');
 }
 const pairs=[];
 for(const p of entries)for(const q of entries){
  if(p.i>=q.i)continue;
  const dist=2*(p.r-q.r)**2+4*(p.g-q.g)**2+(p.b-q.b)**2;
  pairs.push([dist*Math.min(p.count,q.count),p,q]);
 }
 pairs.sort((a,b)=>a[0]-b[0]);
 const taken=new Set(),merge=new Map();
 for(const [,p,q]of pairs){
  if(entries.length-merge.size<=ink)break;
  if(taken.has(p)||taken.has(q))continue;
  taken.add(p);taken.add(q);
  if(p.count>q.count)merge.set(q,p);else merge.set(p,q);
 }
 const left=entries.filter(e=>!merge.has(e));
 const remap=entries.map(e=>left.indexOf(merge.get(e)||e));
 palette=Buffer.from(left.flatMap(e=>[e.r,e.g,e.b]));
 let a=1,b=0;
 for(let i=0;i<raw.length;i++){
  if(i%(W+1))raw[i]=remap[raw[i]];
  a=(a+raw[i])%65521;b=(a+b)%65521;
 }
 // A full flush ends a block and clears the dictionary. The next part of
 // the same stream can be drawn independently when an article is published.
 const stream=zlib.deflateSync(raw,{level:8,finishFlush:zlib.constants.Z_FULL_FLUSH});
 const checksum=(b<<16)|a;
 const packed=Buffer.alloc(ink*3);
 palette.copy(packed);
 return Buffer.concat([Buffer.from(pack(checksum)),packed,Buffer.from(tag('IDAT',stream))]);
}
const photos={};
// Keep people in portrait photographs recognisable inside a landscape frame.
async function newsFrame(source,src){
 const position=/virsliga|mihals-probezs|telpu-futbols|tiesnesi|volejbols|zemgus|zagars|bmx|prata-vetra|florbols|dziedatajs-dons|latvijas-bruna/.test(src)?'north':
  /doma-pulkstenis|ostapenko/.test(src)?'south':'centre';
 const portrait=/zemgus|zagars|dziedatajs-dons|ostapenko|nilzirgs|latvijas-bruna/.test(src);
 let frame=sharp(source).rotate().resize(748,split,{fit:'cover',position});
 if(portrait){
  const width=/nilzirgs|latvijas-bruna/.test(src)?578:/ostapenko/.test(src)?433:388;
  const detail=await sharp(source).rotate().resize(width,split,{fit:'cover',position}).png().toBuffer();
  frame=sharp(await frame.blur(26).modulate({brightness:.62}).composite([{input:detail,left:Math.round((748-width)/2)+26,top:0}]).png().toBuffer());
 }
 return sharp(await frame.extend({left:452,background:'#8b1d36'}).png().toBuffer());
}
const master=alphabet();
async function make(key,src){
 const source=fs.readFileSync('.'+src);
 const wx=key.startsWith('w:');
 const hash=digest(sourceVersion,wx?'w':'n',src,source);
 if(fs.existsSync(directory+'/'+hash+'.bin'))return hash;
 const frame=wx?sharp(source).rotate().resize(W,split,{fit:'cover',position:'centre'}):await newsFrame(source,src);
 const bytes=await frame
 .composite([{input:layers[wx?'w':'n']}]).removeAlpha()
 .png({palette:true,colours:256,dither:.45,effort:2,compressionLevel:3}).toBuffer();
 return file(pngPart(bytes),hash);
}
const entries=Object.entries(heroFiles(newsroom.photos,weather));
const queue=[...entries];
async function worker(){
 while(queue.length){
  const [key,src]=queue.shift();photos[key]=await make(key,src);
  if(queue.length%50===0)console.log('remaining',queue.length);
 }
}
await Promise.all([worker(),worker(),worker()]);
const ordered=Object.fromEntries(entries.map(([k])=>[k,photos[k]]));
const manifest={master,photos:ordered};
const json=JSON.stringify(manifest,null,1)+'\n';
const referenced=new Set([master,...Object.values(ordered)]);
if(process.argv.includes('--site')){
 if(fs.readFileSync(list,'utf8')!==json)throw Error('Refresh previews with node tooling/social-cards/edition.mjs');
 const target='_site/assets/priekskats';
 fs.mkdirSync(target,{recursive:true});
 for(const hash of referenced)fs.copyFileSync(directory+'/'+hash+'.bin',target+'/'+hash+'.bin');
 for(const f of fs.readdirSync(target))if(/^[a-f0-9]{20}\.bin$/.test(f)&&!referenced.has(f.slice(0,-4)))fs.unlinkSync(target+'/'+f);
}else fs.writeFileSync(list,json);
console.log('Assets',referenced.size,'bytes',[...referenced].reduce((a,k)=>a+fs.statSync(directory+'/'+k+'.bin').size,0));
