import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAds} from '../assets/advertising.mjs';

function fixture({url='https://kalendars365.lv/', width=720, nonce='nonce', visible=true,contextOnly=false}={}){
  const tags=[],events={},timers=new Set(),ins=[],queries=[];
  const bootstrap={dataset:{contextOnly:String(contextOnly),k365AdClient:'ca-pub-2597035827677267'},nonce};
  const doc={head:{append:s=>tags.push(s)},visibilityState:visible?'visible':'hidden',
    createElement:()=>({}),querySelector:s=>s.startsWith('link')?{href:'https://kalendars365.lv/'}:bootstrap,
    getElementById:id=>id==='main'?{}:null,
    querySelectorAll:()=>[slot],addEventListener:(k,f)=>events[k]=f};
  const slot={hidden:true,clientWidth:width,dataset:{advertisingSlot:'home'},
    setAttribute(){},removeAttribute(){},append(n){ins.push(n);},
    querySelector(selector){
      if(selector==='template')return {content:{querySelector:()=>({cloneNode:()=>({
        dataset:{adClient:bootstrap.dataset.k365AdClient,adSlot:'8805781924'},
        remove(){ins.splice(ins.indexOf(this),1);},
        getAttribute(){return this.status;}
      })})}};
      return ins[0];
    }};
  const win={document:doc,location:{href:url},get localStorage(){throw Error('ad code must not consult site preferences');},
    matchMedia:()=>({matches:false}),addEventListener:(k,f)=>events[k]=f,
    adsbygoogle:{push:q=>queries.push(q)},setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:t=>timers.delete(t),
    IntersectionObserver:class{constructor(fn){events.intersect=()=>fn([{isIntersecting:true,target:slot}]);}observe(){}unobserve(){}disconnect(){}},
    ResizeObserver:class{constructor(fn){events.resize=()=>fn([{target:slot}]);}observe(){}unobserve(){}disconnect(){}},
    MutationObserver:class{constructor(fn){events.status=fn;}observe(){}disconnect(){}}
  };
  mountAds(win);
  return {tags,slot,doc,win,events,ins,queries,timers,};
}
test('no Google library outside a visible canonical public page with a response nonce',()=>{
  for(const opts of [{nonce:''},{visible:false},{url:'https://preview.pages.dev/'},
    {url:'https://kalendars365.lv/?q=private'},{url:'https://kalendars365.lv/#note=private'},
    {url:'https://kalendars365.lv/private/'},{url:'http://kalendars365.lv/'}]){
    const f=fixture(opts);
    assert.equal(f.tags.length,0);assert(f.slot.hidden);
  }
});
test('AdSense starts once on entry with no site decision, scroll or analytics dependency',()=>{
  const f=fixture();
  assert.equal(f.tags.length,1);
  assert.equal(f.queries.length,0);
  f.tags[0].onload();
  assert.equal(f.ins.length,1);assert.deepEqual(f.queries,[{}]);
  f.events.pageshow();f.events.intersect();f.events.visibilitychange();
  assert.equal(f.queries.length,1);
  assert.equal(f.win.adsbygoogle.pauseAdRequests,undefined);
  assert.equal(f.win.googlefc,undefined);
  assert.equal(f.win.__tcfapi,undefined);
});
test('a tall intro leaves room for auto-sized ads before the first request on phones and desktops',()=>{
  for(const width of [375,1440])for(const top of [380,580,581,640,1280]){
    const f=fixture();
    f.win.innerHeight=760;f.win.innerWidth=width;f.win.scrollY=0;
    let moves=0;
    const intro={matches:s=>s.includes('header'),querySelector:()=>true,
      before(node){assert.equal(node,f.slot);assert.equal(f.queries.length,0);moves++;}};
    f.slot.previousElementSibling={matches:s=>s==='.share-content-row',previousElementSibling:intro};
    f.slot.getBoundingClientRect=()=>({top});
    f.tags[0].onload();f.events.pageshow();f.events.intersect();
    assert.equal(moves,Number(top>580));assert.equal(f.queries.length,1);
  }
});
test('the publisher code does not read or synthesize a user decision',()=>{
  const f=fixture();
  const cmp={callbackQueue:[]};
  f.win.googlefc=cmp;
  f.win.__tcfapi=()=>assert.fail('site does not read Google consent data');
  f.tags[0].onload();f.events.pageshow();
  assert.equal(f.win.googlefc,cmp);assert.deepEqual(cmp.callbackQueue,[]);
  assert.equal(f.queries.length,1);assert.equal(f.win.adsbygoogle.pauseAdRequests,undefined);
});
test('single AdSense tag, waiting for width and no refresh on resize, tab switch or re-entry',()=>{
  const f=fixture({visible:false,width:0});
  f.doc.visibilityState='visible';f.events.visibilitychange();
  mountAds(f.win);
  assert.equal(f.tags.length,1);const s=f.tags[0];
  assert.equal(s.src,'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2597035827677267');
  assert.equal(s.nonce,'nonce');assert.equal(s.crossOrigin,'anonymous');assert(s.async);
  s.onload();assert.equal(f.timers.size,0);assert.deepEqual(f.queries,[]);
  f.events.intersect();assert.equal(f.ins.length,0);
  f.slot.clientWidth=360;f.events.resize();
  f.events.intersect();f.events.visibilitychange();f.events.resize();f.events.pageshow();
  assert.deepEqual(f.queries,[{}]);assert.equal(f.tags.length,1);assert.equal(f.ins.length,1);
  f.win.location.href+="?q=private";f.events.popstate();assert(f.slot.hidden);assert.equal(f.ins.length,0);
  f.win.location.href="https://kalendars365.lv/";f.events.popstate();f.events.intersect();assert.equal(f.queries.length,1);
});
test('private navigation mid-load, a failed library and unfilled units leave no reserved space',()=>{
  const a=fixture();a.win.location.href+='#private=data';a.events.hashchange();a.tags[0].onload();a.events.intersect();assert(a.slot.hidden);assert.equal(a.queries.length,0);
  const b=fixture();b.tags[0].onerror();assert(b.slot.hidden);assert.equal(b.timers.size,0);
  const c=fixture();c.tags[0].onload();c.events.intersect();c.ins[0].status='unfilled';c.events.status();
  assert(c.slot.hidden);c.events.pageshow();assert(c.slot.hidden);
  const slow=fixture();[...slow.timers][0]();slow.tags[0].onload();slow.events.intersect();assert(slow.slot.hidden);assert.equal(slow.queries.length,0);
});

test('contextual requests are marked before the library loads, with no consent inferred',()=>{
 const f=fixture({contextOnly:true});
 assert.equal(f.tags.length,1);assert.equal(f.win.adsbygoogle.requestNonPersonalizedAds,1);
 assert.equal(f.queries.length,0);
 f.tags[0].onload();f.events.intersect();assert.equal(f.queries.length,1);
});
