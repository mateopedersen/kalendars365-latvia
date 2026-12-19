import test from 'node:test';
import assert from 'node:assert/strict';
import {mountAds} from '../assets/advertising.mjs';

function fixture({url='https://kalendars365.lv/', granted=true, width=720, nonce='nonce', visible=true,contextOnly=false,managed=false,blocked=false}={}){
  const tags=[],events={},timers=new Set(),ins=[],queries=[];
  const bootstrap={dataset:{contextOnly:String(contextOnly),k365AdClient:'ca-pub-2597035827677267',adCmp:managed?'google':''},nonce};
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
  const win={document:doc,location:{href:url},K365AdChoice:{managed,siteBlocked:()=>blocked,allowed:()=>granted,subscribe:f=>events.consent=f},
    matchMedia:()=>({matches:false}),addEventListener:(k,f)=>events[k]=f,
    adsbygoogle:{push:q=>queries.push(q)},setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:t=>timers.delete(t),
    IntersectionObserver:class{constructor(fn){events.intersect=()=>fn([{isIntersecting:true,target:slot}]);}observe(){}unobserve(){}disconnect(){}},
    ResizeObserver:class{constructor(fn){events.resize=()=>fn([{target:slot}]);}observe(){}unobserve(){}disconnect(){}},
    MutationObserver:class{constructor(fn){events.status=fn;}observe(){}disconnect(){}}
  };
  mountAds(win);
  return {tags,slot,doc,win,events,ins,queries,timers,block(value){blocked=value;events.consent();},choose(value){granted=value;events.consent();}};
}
test('no Google library without an ad choice, visible public page and response nonce',()=>{
  for(const opts of [{granted:false},{nonce:''},{visible:false},{url:'https://preview.pages.dev/'},
    {url:'https://kalendars365.lv/?q=private'},{url:'https://kalendars365.lv/#note=private'},
    {url:'https://kalendars365.lv/private/'},{url:'http://kalendars365.lv/'}]){
    const f=fixture(opts);
    assert.equal(f.tags.length,0);assert(f.slot.hidden);
  }
});
test('the lead placement never needs a scroll or an intersection event after consent',()=>{
  const f=fixture({granted:false});
  assert.equal(f.tags.length,0);
  f.choose(true);
  assert.equal(f.tags.length,1);
  assert.equal(f.queries.length,0);
  f.tags[0].onload();
  assert.equal(f.ins.length,1);
  assert.deepEqual(f.queries,[{}]);
  f.events.pageshow();f.events.intersect();f.events.visibilitychange();
  assert.equal(f.queries.length,1);
});
test('a tall phone intro places only the empty container earlier, before the request',()=>{
  for(const top of [380,1280]){
    const f=fixture();
    f.win.innerHeight=760;f.win.innerWidth=375;f.win.scrollY=0;
    let moves=0;
    const intro={matches:s=>s.includes('header'),querySelector:()=>true,
      before(node){assert.equal(node,f.slot);assert.equal(f.queries.length,0);moves++;}};
    f.slot.previousElementSibling={matches:s=>s==='.share-content-row',previousElementSibling:intro};
    f.slot.getBoundingClientRect=()=>({top});
    f.tags[0].onload();f.events.pageshow();f.events.intersect();
    assert.equal(moves,Number(top>600));assert.equal(f.queries.length,1);
  }
});
const authorized = () => ({
  cmpId:300, cmpStatus:'loaded', gdprApplies:true, tcString:'test-fixture', eventStatus:'tcloaded',
  purpose:{consents:{1:true},legitimateInterests:{2:true,7:true,9:true,10:true}},
  vendor:{consents:{755:true},legitimateInterests:{755:true}}
});
function message(f){
  let listener, registrations=0;
  f.win.__tcfapi=(command,version,cb)=>{
    assert.equal(command,'addEventListener');assert.equal(version,2);listener=cb;registrations++;
  };
  for (const row of f.win.googlefc.callbackQueue) Object.values(row)[0]();
  assert.equal(registrations,1);
  return listener;
}
test('the European message starts on public pages without a second banner and respects a local veto',()=>{
  for(const options of [{blocked:true},{visible:false},{nonce:''},{url:'https://kalendars365.lv/?q=private'}]){
    const f=fixture({...options,managed:true});
    assert.equal(f.tags.length,0);assert(f.slot.hidden);
  }
  const f=fixture({managed:true,granted:false});
  assert.equal(f.tags.length,1);f.tags[0].onload();
  assert.equal(f.queries.length,0);assert(f.slot.hidden);
  assert.equal(f.win.adsbygoogle.pauseAdRequests,undefined);
  const signal=message(f);
  signal({...authorized(),eventStatus:'cmpuishown'},true);
  assert.equal(f.queries.length,0);assert.equal(f.win.adsbygoogle.pauseAdRequests,1);
  signal({...authorized(),eventStatus:'useractioncomplete'},true);
  assert.equal(f.win.adsbygoogle.pauseAdRequests,0);assert.equal(f.queries.length,1);
  assert.equal(f.win.K365AdChoice.allowed(),false);
  signal(authorized(),true);f.events.pageshow();assert.equal(f.queries.length,1);
  f.block(true);assert(f.slot.hidden);assert.equal(f.ins.length,0);assert.equal(f.win.adsbygoogle.pauseAdRequests,1);
});
test('TCF refusal, missing purpose, missing vendor, expired or invalid API response and review cannot start an ad',()=>{
  const f=fixture({managed:true});f.tags[0].onload();const signal=message(f);
  signal(authorized(),false);
  for (const veto of [{cmpStatus:'error'},{gdprApplies:false},{eventStatus:'cmpuishown'},
    {eventStatus:'unknown'},{tcString:''},{purpose:{consents:{1:false}}},{vendor:{consents:{}}},
    {vendor:{consents:{755:true},legitimateInterests:{}}},
    {publisher:{restrictions:{1:{755:0}}}},{publisher:{restrictions:{7:{755:0}}}}]){
    signal({...authorized(),...veto},true);f.events.intersect();f.events.visibilitychange();
    assert(f.slot.hidden);assert.equal(f.queries.length,0);assert.equal(f.ins.length,0);
    assert.equal(f.win.adsbygoogle.pauseAdRequests,1);
  }
});
test('a returning user needs no interaction and changing the CMP to deny removes the current unit',()=>{
  const f=fixture({managed:true,granted:false});
  const signal=message(f);signal(authorized(),true);assert.equal(f.queries.length,0);
  f.tags[0].onload();assert.equal(f.queries.length,1);assert.equal(f.ins.length,1);
  signal({...authorized(),eventStatus:'useractioncomplete',purpose:{consents:{1:false}}},true);
  assert.equal(f.ins.length,0);assert(f.slot.hidden);assert.equal(f.win.adsbygoogle.pauseAdRequests,1);
  f.events.pageshow();assert.equal(f.queries.length,1);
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
  f.choose(false);assert(f.slot.hidden);assert.equal(f.ins.length,0);
  f.choose(true);f.events.intersect();assert.equal(f.queries.length,1);
});
test('revocation mid-load, a failed library and unfilled units leave no reserved space',()=>{
  const a=fixture();a.choose(false);a.tags[0].onload();a.events.intersect();assert(a.slot.hidden);assert.equal(a.queries.length,0);
  const b=fixture();b.tags[0].onerror();assert(b.slot.hidden);assert.equal(b.timers.size,0);
  const c=fixture();c.tags[0].onload();c.events.intersect();c.ins[0].status='unfilled';c.events.status();
  assert(c.slot.hidden);c.events.pageshow();assert(c.slot.hidden);
  const slow=fixture();[...slow.timers][0]();slow.tags[0].onload();slow.events.intersect();assert(slow.slot.hidden);assert.equal(slow.queries.length,0);
});

test('contextual requests are marked before the library loads, with no consent inferred',()=>{
 const f=fixture({contextOnly:true,granted:false});
 assert.equal(f.tags.length,0);assert.equal(f.win.adsbygoogle.requestNonPersonalizedAds,undefined);
 f.choose(true);
 assert.equal(f.tags.length,1);assert.equal(f.win.adsbygoogle.requestNonPersonalizedAds,1);
 assert.equal(f.queries.length,0);
 f.tags[0].onload();f.events.intersect();assert.equal(f.queries.length,1);
});
