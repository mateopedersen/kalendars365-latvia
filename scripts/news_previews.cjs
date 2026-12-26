// Run after adding photographs. Keep the large originals for downloads, metadata
// and credits. Only the web delivery copies are generated here.
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const output = 'assets/zinas/kartites';
const smallOnly = process.argv.includes('--small-only');
const current = smallOnly ? require('../lib/edition/card-images.json') : {};
const hash = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,20);

async function build() {
  const dir = path.join(root,output);
  await fs.mkdir(dir,{recursive:true});
  const sources = new Set(Object.values(require('../lib/edition/pictures.json')).map(photo=>photo.src));
  const index = {};
  let total = 0;
  for (const src of [...sources].sort()) {
    if (!src.startsWith('/assets/') || src.includes('..')) throw Error(src);
    const data = await fs.readFile(path.join(root,src));
    const sizes = [];
    for (const width of (smallOnly ? [192] : [192,480,880])) {
      const {data:bytes,info} = await sharp(data).rotate().resize({width,withoutEnlargement:true})
        .webp({quality:width===192?71:width===480?73:79,effort:5}).toBuffer({resolveWithObject:true});
      if (sizes.some(row=>row[0]===info.width) || bytes.length>=data.length) continue;
      const key = hash(bytes);
      await fs.writeFile(path.join(dir,key+'.webp'),bytes);
      sizes.push([info.width,key]);
      total += bytes.length;
    }
    if(smallOnly) {
      const old = current[src]?.filter(([w])=>w>192);
      if(!old?.length) throw Error('Run a full preview build for '+src);
      sizes.push(...old);
    }
    if(sizes.length) index[src] = sizes;
  }
  await fs.writeFile(path.join(root,'lib/edition/card-images.json'),JSON.stringify(index,null,1)+'\n');
  console.log({sources:sources.size,variants:Object.values(index).flat().length,bytes:total});
}
build().catch(e=>{console.error(e);process.exitCode=1});
