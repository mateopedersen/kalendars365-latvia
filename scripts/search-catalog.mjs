import {writeFileSync} from 'node:fs';
import {storyList} from '../lib/edition/content.mjs';
import {newsCatalogue} from '../lib/edition/search.mjs';
const rows=new Map(newsCatalogue(storyList).map(row=>[row[0],row]));
writeFileSync(new URL('../assets/zinas/meklet.json',import.meta.url),JSON.stringify([...rows.values()]));
