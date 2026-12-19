(function(){
'use strict';
if(window.K365Analytics)return;
const id='G-5E1KZEJCNR', key='k365.analytics-consent.v1', adKey='k365.adsense-consent.v1';
const legacyKey='kalendars365.advertising-consent.v1', duration=180*86400000;
const allowedHost=location.hostname==='kalendars365.lv'||location.hostname==='www.kalendars365.lv';
const clean=value=>{try{const u=new URL(value);return /^https?:$/.test(u.protocol)?u.origin+u.pathname:'';}catch{return '';}};
const banner=document.getElementById('consent-banner');
const adTag=document.querySelector?.('script[data-k365-ad-client]');
const publicAdPage=Boolean(adTag?.nonce) &&
 allowedHost && !location.search && (!location.hash ||
 (/^#[a-z][\w-]*$/i.test(location.hash) && !!document.getElementById(location.hash.slice(1))));
// A Google CMP decision is never a site Analytics grant. In these regions
// ask about Analytics in the footer instead of presenting a second popup.
const managed=publicAdPage && adTag.dataset?.adCmp==='google';
const canAskAboutAds=publicAdPage && !managed;
const inlineAnalytics=document.querySelector?.('[data-inline-analytics]');
function read(storageKey,field){
 try{
  const value=JSON.parse(localStorage.getItem(storageKey));
  if(value?.version===1 && typeof value[field]==='boolean' && Number.isFinite(value.expiresAt) &&
     value.expiresAt>Date.now() && value.expiresAt<=Date.now()+duration)return value;
 }catch{}
 return null;
}
function adRecord(){
 const current=read(adKey,'advertising');
 if(current)return current;
 // An old opt-out remains valid. Permission for a different vendor never transfers.
 const old=read(legacyKey,'advertising');
 return old?.advertising===false ? old : null;
}
let saved=read(key,'analytics'), ads=adRecord(), loaded=false;
const adListeners=new Set();
function adAllowed(){return Boolean(ads?.advertising && ads.expiresAt>Date.now());}
function siteBlocked(){return ads?.advertising===false && ads.expiresAt>Date.now();}
function settled(){return managed || Boolean(saved && (!canAskAboutAds || ads));}
function sync(){
 const hidden=settled();
 if(inlineAnalytics)inlineAnalytics.hidden=!managed||!!saved;
 if(banner){
  banner.hidden=hidden;
  const metric=banner.querySelector?.('[data-notice-analytics]');
  const notice=banner.querySelector?.('[data-notice-ads]');
  if(metric && notice){
   metric.hidden=!!saved;
   notice.hidden=!canAskAboutAds || !!ads;
   const both=!metric.hidden && !notice.hidden;
   banner.querySelector('[data-consent="necessary"]').textContent=both?'Noraidīt visu':metric.hidden?'Neatļaut reklāmas':'Neatļaut analītiku';
   banner.querySelector('[data-consent="optional"]').textContent=both?'Atļaut visu':metric.hidden?'Atļaut reklāmas':'Atļaut analītiku';
  }
 }
 document.documentElement.toggleAttribute('data-consent-saved',hidden);
 document.body.classList.toggle('consent-open',!hidden);
 if(hidden)document.body.style.setProperty('--consent-space','0px');
}
function apply(){
 window['ga-disable-'+id]=!saved?.analytics;
 if(!saved?.analytics||!allowedHost){
  if(loaded)window.gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  return;
 }
 if(loaded){window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});return;}loaded=true;
 window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments);};
 gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 const settings={send_page_view:true,page_location:clean(location.href),page_referrer:clean(document.referrer),allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:15552000,cookie_update:false};
 gtag('set',settings);
 gtag('js',new Date());
 gtag('config',id,settings);
 const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.append(s);
}
function forgetCookies(pattern){
 for(const c of document.cookie.split(';')){
  const name=c.trim().split('=')[0];if(!pattern.test(name))continue;
  for(const domain of ['',location.hostname,'.kalendars365.lv'])document.cookie=name+'=;Max-Age=0;Path=/'+(domain?';Domain='+domain:'')+';SameSite=Lax;Secure';
 }
}
const modal=document.createElement('dialog');
modal.className='consent-dialog privacy-settings';
modal.setAttribute('aria-labelledby','analytics-choice-title');
modal.innerHTML=[
 '<h2 id="analytics-choice-title">Privātuma izvēles</h2>',
 '<p>Savu izvēli vari mainīt jebkurā laikā. Tā neietekmē kalendāra lietošanu vai failu lejupielādi.</p>',
 '<label><input type="checkbox" name="analytics"><span><strong>Atļaut analītiku</strong>Google Analytics apkopo apmeklējumu statistiku. Google Signals un reklāmu personalizācija pakalpojumā Analytics ir izslēgta.</span></label>',
 (managed ?
 '<p>Reklāmu sīkdatnes un personalizēšanu pārvaldi Google logā. Ja reklāmu sīkdatnēm nepiekrīti, vietnes reklāmu laukus nerādām.</p>'+
 '<label><input type="checkbox" name="block-ad-service"><span><strong>Neielādēt Google AdSense</strong>Aptur šīs vietnes reklāmu pieprasījumus šajā pārlūkā. Noņemot atzīmi, datus joprojām pārvalda tavas izvēles Google logā.</span></label>' :
 '<label><input type="checkbox" name="advertising"><span><strong>Atļaut reklāmas</strong>Google AdSense un tā partneri var izmantot sīkdatnes un ierīces informāciju, lai rādītu un mērītu reklāmas. Personalizēšanu nosaka arī tavas izvēles Google piekrišanas logā.</span></label>'),
 '<p><a href="/privatuma-politika/#reklama">Kā darbojas reklāmas</a> · <a href="/sikdatnu-politika/">Sīkdatnes</a></p>',
 '<button type="button" data-k365-ad-tools hidden>Google reklāmu privātuma iestatījumi</button>',
 '<p class="privacy-note">Kad atsauc atļauju, jaunus reklāmu pieprasījumus apturam. Lai apturētu jau ielādēto kodu, saglabā iesākto un pārlādē lapu.</p>',
 '<div class="consent-dialog-actions"><button type="button" data-analytics-close>Aizvērt</button><button class="consent-accept" type="button" data-privacy-save>Saglabāt izvēles</button></div>'
].join('');
document.body.append(modal);
function write(storageKey,field,value){
 const record={version:1,[field]:value,expiresAt:Date.now()+duration};
 try{localStorage.setItem(storageKey,JSON.stringify(record));}catch{}
 return record;
}
function choose(analytics,advertising){
 if(typeof analytics==='boolean'){
  saved=write(key,'analytics',analytics);
  if(!analytics)forgetCookies(/^_ga(?:_|$)/);
  apply();
 }
 if(typeof advertising==='boolean'){
  ads=write(adKey,'advertising',advertising);
  if(!advertising)forgetCookies(/^__(?:gads|gpi|eoi)$/);
 }
 sync();
 modal.close();
 if(typeof advertising==='boolean')for(const fn of adListeners)fn(adAllowed());
}
function savePreferences(){
 const ga=modal.querySelector('[name="analytics"]').checked;
 if(!managed){choose(ga,modal.querySelector('[name="advertising"]').checked);return;}
 const block=modal.querySelector('[name="block-ad-service"]').checked;
 if(block){choose(ga,false);return;}
 if(siteBlocked()){
  // Removing a local veto lets the Google message run. It never writes an
  // affirmative advertising choice, including when another tab is open.
  try{
   localStorage.removeItem(legacyKey);
   localStorage.removeItem(adKey);
   ads=adRecord();
  }catch{}
  for(const fn of adListeners)fn(adAllowed());
 }
 choose(ga);
}
function open(){
 if(modal.open)return;
 const ga=modal.querySelector?.('[name="analytics"]'), ad=modal.querySelector?.(managed?'[name="block-ad-service"]':'[name="advertising"]');
 if(ga && ad){
  ga.checked=!!saved?.analytics;
  ad.checked=managed?siteBlocked():adAllowed();
  modal.querySelector('[data-k365-ad-tools]').hidden=typeof window.googlefc?.showRevocationMessage!=='function';
 }
 modal.showModal();
}
window.K365Analytics={choose:value=>choose(value),choice:()=>saved,settled,open};
window.K365AdChoice={managed,siteBlocked,allowed:adAllowed,subscribe:fn=>adListeners.add(fn)};
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-consent],[data-analytics-choice],[data-analytics-close],[data-action="consent"],[data-privacy-save],[data-k365-ad-tools]');
 if(!b)return;
 e.preventDefault();e.stopImmediatePropagation();
 if(b.hasAttribute('data-analytics-close'))modal.close();
 else if(b.dataset.action==='consent')open();
 else if(b.hasAttribute('data-k365-ad-tools')){
  modal.close();
  window.googlefc?.showRevocationMessage?.();
 }else if(b.hasAttribute('data-privacy-save')){
  savePreferences();
 }else if(b.dataset.analyticsChoice || b.dataset.consent==='analytics'){
  choose(b.dataset.analyticsChoice==='yes'||b.dataset.consent==='analytics');
 }else{
  const granted=b.dataset.consent==='optional';
  // A returning visitor may have already answered one of the two questions.
  choose(saved ? undefined : granted, canAskAboutAds && !ads ? granted : undefined);
 }
},true);
window.addEventListener('storage',e=>{
 if(e.key===key||e.key===null){
  saved=read(key,'analytics');
  if(!saved?.analytics)forgetCookies(/^_ga(?:_|$)/);
  apply();
 }
 if(e.key===adKey || e.key===legacyKey || e.key===null){
  ads=adRecord();
  for(const fn of adListeners)fn(adAllowed());
 }
 sync();
});
sync();apply();
})();
