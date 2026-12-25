const news=document.querySelector('[data-front-news]'),weather=document.querySelector('[data-front-weather]');
if(news&&weather){
 fetch('/api/zinas').then(r=>r.json()).then(([first])=>{
 if(first&&/^\/zinas\/[a-z-]+\/[a-z0-9-]+\/$/.test(first.url)){news.href=first.url;news.textContent=first.title}
 }).catch(()=>{});
 fetch('/api/vide?vieta=riga').then(r=>r.json()).then(({data})=>{
 const now=data?.hourly?.values.find(v=>v.t<=Date.now()&&Date.now()-v.t<3600000);
 if(now)weather.textContent='Rīga · '+now.temp.toLocaleString('lv-LV')+' °C · MET Norway';
 }).catch(()=>{});
}
