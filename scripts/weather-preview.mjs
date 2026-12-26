import fs from 'node:fs';
import data from '../lib/lv-weather/datasets.cjs';
import {countryCard,social} from '../lib/edition/social.mjs';
import {hubMetadata} from '../lib/edition/shell.mjs';
import {decodeFont,renderPng} from '../lib/edition/png.mjs';
import manifest from '../lib/edition/social-data.cjs';

const hub='/laikapstakli/',card=countryCard(data.geo.points),image=social(hub,card);
const asset=k=>fs.readFileSync('_site/assets/priekskats/'+k+'.bin');
const png=await renderPng(card,await decodeFont(asset(manifest.master)),asset(card.photo));
fs.writeFileSync('_site'+image.src,png);
const page='_site'+hub+'index.html';
const html=hubMetadata(fs.readFileSync(page,'utf8'),image);
if(!html.includes('property="og:image" content="https://kalendars365.lv'+image.src+'"'))throw Error('Missing weather metadata');
// Jekyll retains the JPEG fallback. The request handler returns this HTML and the shared PNG.
console.log(image.src,png.length);
