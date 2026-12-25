import {weatherHub} from '../lib/lv-weather/hub.mjs';
import {newsHub} from '../lib/edition/render.mjs';
import {places,url} from '../lib/lv-weather/places.mjs';
import fs from 'node:fs';
import {directories,manual} from '../lib/edition/content.mjs';
const origin='https://kalendars365.lv';
const entries=[...places.values()].map(p=>url(p)).sort();
if(entries.length!==new Set(entries).size||entries.some(href=>!/^\/laikapstakli\/[a-z-]+\/$/.test(href)))throw Error('Nederīgs vietu saraksts');
const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries.map(href=>`<url><loc>${origin}${href}</loc></url>`).join('\n')+'\n</urlset>\n';
fs.mkdirSync('generated/laikapstakli',{recursive:true});
fs.writeFileSync('generated/laikapstakli/karte.xml','---\nlayout: null\npermalink: /laikapstakli/karte.xml\n---\n'+xml);
const live=[...entries,...directories.keys(),...manual.keys(),'/zinas/rss.xml','/zinas/karte.xml','/zinas/jaunumi.xml'];
fs.writeFileSync('docs/live-routes.json',JSON.stringify(live.sort(),null,2)+'\n');
process.stdout.write(JSON.stringify({weather_hub:weatherHub(),news_hub:newsHub()}));

