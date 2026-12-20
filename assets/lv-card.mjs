// Greeting text remains on the visitor's device.
const palettes={
  wine:['#60192f','#fff9eb','#f0bd78','#c77075'],
  mint:['#174438','#fffbea','#fdcc87','#8ebead'],
  navy:['#163552','#fffaf1','#d8e7ff','#83aece']
};
function flourish(c,x,y,angle,size,gold,accent){
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(size,size);
  c.lineWidth=2;
  c.strokeStyle=gold;
  for(const flip of [1,-1]){
    c.save();
    c.scale(flip,1);
    c.beginPath();c.moveTo(0,8);c.quadraticCurveTo(90,28,191,-36);c.stroke();
    for(let n=1;n<=5;n++){
      const t=n*.15,b=1-t;
      c.save();
      c.translate(180*b*t+191*t*t,8*b*b+56*b*t-36*t*t);
      c.rotate(-t*.7);
      for(const side of [-1,1]){
        c.save();c.scale(1,side);
        c.fillStyle=(n%2===0)===(side>0)?gold:accent;
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(8,24,37,28);
        c.quadraticCurveTo(29,3,0,0);c.fill();c.restore();
      }
      c.restore();
    }
    c.fillStyle=gold;c.beginPath();c.arc(194,-38,6,0,Math.PI*2);c.fill();
    c.restore();
  }
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    c.fillStyle=i%2?accent:gold;
    c.beginPath();c.moveTo(0,0);c.lineTo(8,-23);c.lineTo(0,-44);c.lineTo(-8,-23);c.closePath();c.fill();
  }
  c.fillStyle=gold;c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fill();
  c.restore();
}
function fit(c,text,width,maxHeight,initial,family){
  for(let size=initial;size>=18;size-=2){
    c.font=size+'px '+family;
    const lines=[];
    for(const paragraph of text.split('\n')){
      let current='';
      for(const word of paragraph.split(/\s+/)){
        const trial=current?current+' '+word:word;
        if(c.measureText(trial).width<=width){current=trial;continue;}
        if(current)lines.push(current);
        current='';
        for(const letter of word){
          if(c.measureText(current+letter).width>width){lines.push(current);current='';}
          current+=letter;
        }
      }
      if(current)lines.push(current);
    }
    const lh=size*1.36;
    if(lh*lines.length<=maxHeight)return {size,lines,lh,family};
  }
  // Many deliberate line breaks still have to fit in the printed card.
  return fit(c,text.replace(/\s+/g,' '),width,maxHeight,initial,family);
}
export function greeting(root,card,filename){
  const canvas=card.querySelector('canvas'),ctx=canvas.getContext('2d'),status=card.querySelector('[role=status]');
  const field=name=>card.querySelector('[name="'+name+'"]').value.trim();
  const ui='"DM Sans", sans-serif',display='"LV Literata", Georgia, serif';
  function draw(){
    const [bg,ink,gold,accent]=palettes[field('style')];
    const c=ctx;
    c.fillStyle=bg;c.fillRect(0,0,1200,1200);
    c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(42,42,1116,1116);
    c.lineWidth=1;c.strokeRect(53,53,1094,1094);
    for(const x of [75,1125])for(const y of [75,1125]){
      c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=gold;c.fillRect(-6,-6,12,12);c.restore();
    }
    flourish(c,600,153,Math.PI,1,gold,accent);
    flourish(c,600,1047,0,1,gold,accent);
    const sections=[
      [field('person'),920,90,52,ui,gold],
      [canvas.dataset.title,965,222,81,display,ink],
      [field('message'),913,300,49,ui,ink],
      [field('sender'),920,84,44,display,gold]
    ].filter(x=>x[0]).map(([s,w,h,size,font,color])=>({...fit(c,s,w,h,size,font),color}));
    const gap=38;
    let y=600-(sections.reduce((v,t)=>v+t.lines.length*t.lh,0)+(sections.length-1)*gap)/2;
    c.textAlign='center';c.textBaseline='middle';
    for(const t of sections){
      c.fillStyle=t.color;c.font=t.size+'px '+t.family;
      for(const row of t.lines){c.fillText(row,600,y+t.lh/2);y+=t.lh;}
      y+=gap;
    }
    canvas.setAttribute('aria-label',sections.map(t=>t.lines.join(' ')).join(' '));
    status.textContent='';
  }
  card.hidden=false;
  card.addEventListener('input',draw);
  card.addEventListener('change',draw);
  draw();
  if(document.fonts)Promise.all([document.fonts.load('48px "DM Sans"'),document.fonts.load('80px "LV Literata"')]).then(draw,draw);
  for(const button of root.querySelectorAll('[data-pick]')){
    button.hidden=false;
    button.addEventListener('click',()=>{
      const text=card.querySelector('textarea');
      text.value=button.closest('li').querySelector('p').textContent;
      draw();
      text.focus({preventScroll:true});
      card.scrollIntoView({block:'center'});
    });
  }
  card.querySelector('[data-card-save]').addEventListener('click',()=>{
    draw();
    canvas.toBlob(blob=>{
      if(!blob){status.textContent='Neizdevās izveidot attēlu.';return;}
      globalThis.Calendar365Downloads.save(blob,filename+'.png','image/png');
      status.textContent='PNG kartīte sagatavota.';
    },'image/png');
  });
  card.querySelector('[data-card-copy]').addEventListener('click',async()=>{
    const text=[field('person'),canvas.dataset.title,field('message'),field('sender')].filter(Boolean).join('\n');
    try{await navigator.clipboard.writeText(text);status.textContent='Teksts nokopēts.';}
    catch{status.textContent='Pārlūks neatļauj kopēšanu. Iezīmē un nokopē tekstu.';card.querySelector('textarea').select();}
  });
}
