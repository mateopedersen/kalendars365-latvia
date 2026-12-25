// A single, viewport-aware animation clock for all weather surfaces.
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const save=!!navigator.connection?.saveData;
const scenes=new Map(),visible=new Set();
let preference=null,raf=0,last=0,elapsed=0,clouds=null;
try{preference=sessionStorage.getItem('k365-motion');}catch{}
const enabled=()=>!reduce.matches&&!save&&preference!=='off';
const mod=(x,y)=>(x%y+y)%y;
function seeded(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function glow(c,x,y,r,stops) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function cloudBank(which) {
  const sheet=document.createElement('canvas');sheet.width=512;sheet.height=194;
  const c=sheet.getContext('2d'),r=seeded(889+which*331);
  // Volumetric lobes, shaded undersides and small translucent sunlit edges.
  for(let layer=0;layer<4;layer++)for(let i=0;i<42;i++){
    const u=r(),x=52+u*408,y=113-Math.sin(Math.PI*u)*(27+r()*41)+layer*10;
    const radius=(23+r()*33)*(1-.12*layer);
    const light=Math.floor(243-layer*13+r()*10);
    const g=c.createRadialGradient(x-radius*.16,y-radius*.33,1,x,y,radius);
    g.addColorStop(0,`rgba(${light},${light+3},255,.33)`);
    g.addColorStop(.58,`rgba(${light-9},${light+1},${Math.min(light+17,255)},.18)`);
    g.addColorStop(.87,'rgba(163,185,208,.095)');g.addColorStop(1,'rgba(163,185,208,0)');
    c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  return sheet;
}
function body(c,w,h,t,night,kind) {
  const x=w*(w>580?.54:.76),y=h*(.34+Math.sin(t*.075)*.018);
  const r=Math.max(12,Math.min(53,h*.144,w*.093));
  c.save();c.translate(x,y);
  if(night){
    glow(c,0,0,r*2.8,[[0,'#e5f3ff77'],[.47,'#d3e2ff32'],[1,'#b5caff00']]);
    glow(c,0,0,r*.78,[[0,'#fffee8'],[.9,'#dce7ef'],[1,'#c4d2ed00']]);
    const rand=seeded(635);
    for(let i=0;i<32;i++){
      c.fillStyle='rgba(65,93,121,.105)';
      c.beginPath();c.arc((rand()-.5)*r,(rand()-.5)*r,rand()*r*.085,0,Math.PI*2);c.fill();
    }
  } else {
    c.globalCompositeOperation='lighter';
    const fl=1+Math.sin(t*.83)*.035;
    glow(c,0,0,r*4.7*fl,[[0,'#ffffedf0'],[.18,'#fff7baaa'],[.44,'#ffc44833'],[1,'#ffcb5b00']]);
    c.rotate(t*.026);
    for(let i=0;i<22;i++){
      c.rotate(2*Math.PI/22);
      const reach=(2.1+.58*Math.cos(i*2.07))*fl*r;
      const g=c.createLinearGradient(0,r*.4,0,reach);g.addColorStop(0,'#ffd06b54');g.addColorStop(1,'#ffe18000');
      c.fillStyle=g;c.beginPath();c.moveTo(-r*.1,r*.73);c.lineTo(0,reach);c.lineTo(r*.1,r*.73);c.fill();
    }
    c.globalCompositeOperation='source-over';
    glow(c,0,0,r,[[0,'#ffffff'],[.73,'#fffee9'],[.96,'#fff099'],[1,'#ffe58a00']]);
  }
  c.restore();
}
function particles(c,info,t) {
  const {w,h,density,fall,kind,breeze}=info;
  const max=fall.length;
  for(let i=0;i<max;i++){
    const p=fall[i],z=p.z,flake=p.flake;
    const v=(flake?17+z*45:270+z*465)*(1+density*.09);
    const y=mod(p.y*(h+52)+t*v,h+52)-26;
    const lateral=breeze*(flake?4.2:13)*(z+.2);
    const x=mod(w*p.x+lateral*t+(flake?Math.sin(p.a+t*(.7+z))*12*z:0),w+16)-8;
    c.globalAlpha=flake?.29+z*.65:.21+z*.55;
    if(flake) {
      const r=p.r*(.45+z*z*2.3);
      if(z>.89&&w>450)glow(c,x,y,r*2.1,[[0,'#fff'],[.49,'#f8ffffae'],[1,'#ffffff00']]);
      else {c.fillStyle='#f5fbff';c.beginPath();c.ellipse(x,y,r,r*(.78+.22*Math.cos(t+p.a)),p.a+t,0,Math.PI*2);c.fill();}
    }else {
      const height=5+z*15;
      c.lineWidth=.45+z*.84;c.strokeStyle='#d2e9ff';
      c.beginPath();c.moveTo(x,y);c.lineTo(x-lateral*height/v,y-height);c.stroke();
    }
  }
  c.globalAlpha=1;
}
function draw(info,t) {
  const {c,w,h,kind,breeze}=info;if(!w||!h)return;
  c.clearRect(0,0,w,h);
  const night=['part-night','moon'].includes(kind);
  if(kind==='sun'||kind==='part'||night)body(c,w,h,t,night,kind);
  if(!['sun','moon','unknown'].includes(kind)) {
    clouds??=[0,1,2].map(cloudBank);
    const fog=kind==='fog',light=kind==='part';
    const opacity=fog?.44:light?.5:night?.15:.19;
    for(let layer=0;layer<4;layer++){
      const width=Math.max(w*.58,2*h)*(1+.25*layer);
      const height=Math.min(width*.38,h*.86);
      const x=mod((w+width)*(.14+layer*.31)+(breeze*.55+Math.sign(breeze)*1.8)*t*(.6+layer*.39),w+width)-width;
      const y=h*((fog?.02:light?.04:-.25)+layer*.155)+Math.cos(t*.08+layer)*.045*h;
      c.globalAlpha=opacity*(.85+layer*.05);c.drawImage(clouds[layer%3],x,y,width,height);
    }
    c.globalAlpha=1;
  }
  if(info.fall.length)particles(c,info,t);
}
function resize(info) {
  const {el,c}=info,{clientWidth:w,clientHeight:h}=el;
  if(!c||!w||!h||w===info.w&&h===info.h)return;
  const ratio=Math.min(1.6,devicePixelRatio||1,Math.sqrt(680000/(w*h)));
  c.canvas.width=Math.ceil(w*ratio);c.canvas.height=Math.ceil(h*ratio);
  c.setTransform(ratio,0,0,ratio,0,0);info.w=w;info.h=h;
  const snowy=info.kind==='snow',mixed=info.kind==='sleet';
  if(['rain','thunder','snow','sleet','precipitation-drop'].includes(info.kind)){
    const rand=seeded(822+w);
    const count=Math.min(390,Math.max(16,Math.round(w*h*(.0005+info.density*.00019))));
    info.fall=Array.from({length:count},()=>({z:rand(),x:rand(),y:rand(),r:.47+rand()*.95,a:rand()*6.28,flake:snowy||mixed&&rand()>.5}));
  }
  draw(info,elapsed);
}
function loop(stamp) {
  raf=0;if(document.hidden||!enabled()||!visible.size)return;
  if(stamp-last>=1000/26) {
    elapsed+=Math.min(90,stamp-last)/1000;last=stamp;
    for(const info of visible)draw(info,elapsed);
  }
  raf=requestAnimationFrame(loop);
}
function run(){
  if(document.hidden||!enabled()||!visible.size){if(raf)cancelAnimationFrame(raf);raf=0;}
  else if(!raf)raf=requestAnimationFrame(loop);
}
const io=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const info=scenes.get(entry.target);if(!info)continue;
    if(entry.isIntersecting){resize(info);visible.add(info);}
    else visible.delete(info);
  }
  run();
});
const ro=new ResizeObserver(entries=>{for(const {target} of entries){const info=scenes.get(target);if(info&&visible.has(info))resize(info);}});
function updateButtons() {
  const play=enabled();document.documentElement.toggleAttribute('data-still',!play);
  for(const button of document.querySelectorAll('[data-motion]')){
    button.hidden=save||reduce.matches;button.setAttribute('aria-pressed',String(play));
    button.querySelector('span').textContent=play?'Apturēt animāciju':'Rādīt animāciju';
    button.querySelector('path').setAttribute('d',play?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2v16l12-8Z');
  }
  run();
}
export function animate(scope=document) {
  for(const [node,info] of scenes)if(!node.isConnected){
    io.unobserve(node);ro.unobserve(node);visible.delete(info);scenes.delete(node);
  }
  for(const el of scope.querySelectorAll('[data-scene]')){
    if(scenes.has(el)||el.dataset.scene==='unknown')continue;
    const c=el.querySelector('canvas')?.getContext('2d');if(!c)continue;
    const speed=+el.dataset.speed||0,dx=-Math.sin(+el.dataset.from*Math.PI/180);
    const info={c,el,kind:el.dataset.scene,density:Math.min(+el.dataset.rain||0,5),breeze:Math.min(16,speed)*dx||.35,w:0,h:0,fall:[]};
    scenes.set(el,info);io.observe(el);ro.observe(el);
  }
  updateButtons();
}
document.addEventListener('click',event=>{
  if(!event.target.closest('[data-motion]'))return;
  preference=enabled()?'off':'on';
  try{sessionStorage.setItem('k365-motion',preference);}catch{}
  updateButtons();
});
document.addEventListener('visibilitychange',run);
reduce.addEventListener('change',updateButtons);
window.addEventListener('pageshow',run);

