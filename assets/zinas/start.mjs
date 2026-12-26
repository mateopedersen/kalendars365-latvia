const root=document.querySelector('.zn'),key='kalendars365:lasit:v1';
const saved=root?.querySelector('[data-saved]'),statusEl=root?.querySelector('[data-save-status]');
const valid=url=>/^\/zinas\/[a-z-]+\/[a-z0-9-]+\/$/.test(url);
function read(){
 const data=JSON.parse(localStorage.getItem(key)||'[]');
 return Array.isArray(data)?data.filter(x=>x&&valid(x.url)&&typeof x.title==='string'):[];
}
function draw(){
 try{
 const rows=read();
 for(const b of root.querySelectorAll('button[data-save][aria-pressed]')){
 const yes=rows.some(x=>x.url===b.dataset.save);
 b.setAttribute('aria-pressed',String(yes));b.querySelector('span').textContent=yes?'Saglabāts':'Lasīt vēlāk';
 }
 if(!saved)return;
 saved.textContent=rows.length?'':'Vēl nav saglabātu rakstu. Izvēlies “Lasīt vēlāk” pie ziņas.';
 for(const row of rows){
 const box=document.createElement('div'),a=document.createElement('a'),b=document.createElement('button');
 a.href=row.url;a.textContent=row.title;b.dataset.save=row.url;b.textContent='Noņemt';b.setAttribute('aria-label','Noņemt: '+row.title);box.append(a,b);saved.append(box);
 }
 }catch{(saved||statusEl).textContent='Pārlūka krātuve nav pieejama.'}
}
if(root){
 if(root.querySelector('[data-scene]'))import('../laiks/sky.mjs').then(({animate})=>animate(root)).catch(()=>{});
 draw();window.addEventListener('storage',draw);window.addEventListener('pageshow',draw);
 root.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-save]');if(!b)return;
 const url=b.dataset.save;if(!valid(url))return;
 try{
 const rows=read(),rest=rows.filter(x=>x.url!==url),add=rows.length===rest.length&&!!b.dataset.title;
 if(add)rest.unshift({url,title:b.dataset.title});
 localStorage.setItem(key,JSON.stringify(rest));draw();
 statusEl.textContent=add?'Raksts saglabāts šajā pārlūkā.':'Raksts noņemts no saraksta.';
 }catch{statusEl.textContent='Neizdevās saglabāt. Pārbaudi pārlūka krātuvi.'}
 });
 const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const field=root.querySelector('[data-zn-search]');
 if(field){
  const section=root.querySelector('[data-edition]'),results=root.querySelector('[data-results]'),rows=root.querySelector('[data-found]'),count=root.querySelector('[data-matches]');
  const all=[...root.querySelector('template[data-index]').content.querySelectorAll('a')].map(a=>({a,hay:fold(a.textContent+' '+a.dataset.days),filters:a.dataset.tags.split(' ')}));
  let lane='';
  function filter(){
   const words=fold(field.value.trim()).split(/\s+/).filter(Boolean);
   const on=!!(words.length||lane);
   section.hidden=on;
   results.hidden=!on;
   for(const button of root.querySelectorAll('[data-lane]'))button.setAttribute('aria-pressed',String(button.dataset.lane===lane));
   if(!on){rows.replaceChildren();return;}
   const matches=all.filter(r=>(!lane||r.filters.includes(lane))&&words.every(q=>r.hay.includes(q)));
   count.textContent=matches.length?'Atrasti raksti: '+matches.length:'Nekas nav atrasts. Pamēģini citu vārdu.';
   rows.replaceChildren(...matches.map(r=>r.a.cloneNode(true)));
  }
  for(const button of root.querySelectorAll('[data-lane]'))button.addEventListener('click',()=>{lane=button.dataset.lane;filter();});
  root.querySelector('[data-cancel]').addEventListener('click',()=>{lane='';field.value='';filter();field.focus();});
  field.addEventListener('input',filter);
  window.addEventListener('pageshow',filter);
  filter();
 }
 if(['/zinas/','/zinas/jaunakas/'].includes(location.pathname))setInterval(async()=>{
 if(document.hidden)return;
 try{const [item]=await (await fetch('/api/zinas')).json();
 if(item&&valid(item.url)&&item.url!==root.querySelector('.zn-card a')?.pathname){
 const a=document.createElement('a');a.href=location.pathname;a.textContent='Jaunākās ziņas · '+item.title;root.querySelector('[data-refresh]').replaceChildren(a);
 }}catch{}
 },150000);
}
