import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {manual,publicEntry,relevance,storyList} from '../lib/edition/content.mjs';
import {storyParts} from '../lib/edition/render.mjs';
import {copyPath} from '../lib/edition/prepared.mjs';
const now=Date.now();
let count=0;
for(const [path,a] of manual){
 if(!publicEntry(a,now))continue;
 const target='_site'+copyPath(a);
 const data={path,...storyParts(a),weights:storyList.map(relevance(a))};
 await mkdir(dirname(target),{recursive:true});
 await writeFile(target,JSON.stringify(data));
 count++;
}
console.log(count+' articles prepared');
