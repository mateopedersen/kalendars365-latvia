// Load and rank all three catalogues away from the browser's UI thread.
const workerURL=new URL(self.location.href);
function asset(path){
 const url=new URL(path,workerURL);
 url.searchParams.set('v',workerURL.searchParams.get('v')||'');
 return url.href;
}
importScripts(asset('/assets/search-core.js'));
importScripts(asset('/assets/search-catalog.js'));
const index=K365Catalog.client(K365Search,asset);
self.onmessage=async({data})=>{
 if(data.type==='warm'){await index.warm();return;}
 if(data.type!=='search')return;
 try{
  const result=await index.search(data.query,data.options);
  result.results=result.results.map(({url,title,description,family,kind,nameKind,score})=>({url,title,description,family,kind,nameKind,score}));
  self.postMessage({id:data.id,result});
 }catch{self.postMessage({id:data.id,error:'Meklēšanas dati pašlaik nav pieejami.'});}
};
