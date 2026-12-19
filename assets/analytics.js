(function(){
'use strict';
// This preference only controls GA4. It never starts, stops or configures AdSense.
if(window.K365Analytics)return;
const id='G-5E1KZEJCNR', key='k365.analytics-consent.v1', duration=180*86400000;
const allowedHost=location.hostname==='kalendars365.lv'||location.hostname==='www.kalendars365.lv';
const setting=document.querySelector('[data-analytics-setting]');
const control=setting?.querySelector('[data-measure-visits]');
const clean=value=>{try{const u=new URL(value);return /^https?:$/.test(u.protocol)?u.origin+u.pathname:'';}catch{return '';}};
function read(){
 try{
  const value=JSON.parse(localStorage.getItem(key));
  const now=Date.now();
  if(value?.version===1 && typeof value.analytics==='boolean' && Number.isFinite(value.expiresAt) &&
     value.expiresAt>now && value.expiresAt<=now+duration)return value;
 }catch{}
 return null;
}
let saved=read(), loaded=false;
function clearMetrics(){
 try{
  for(const c of document.cookie.split(';')){
   const name=c.trim().split('=')[0];
   if(!/^_ga(?:_|$)/.test(name))continue;
   for(const domain of ['',location.hostname,'.kalendars365.lv'])document.cookie=name+'=;Max-Age=0;Path=/'+(domain?';Domain='+domain:'')+';SameSite=Lax;Secure';
  }
 }catch{}
}
function apply(){
 const enabled=!!saved?.analytics && saved.expiresAt>Date.now();
 if(control){control.checked=enabled;setting.hidden=false;}
 window['ga-disable-'+id]=!enabled||!allowedHost;
 if(!enabled||!allowedHost){
  if(loaded)window.gtag('consent','update',{analytics_storage:'denied'});
  return;
 }
 if(loaded){window.gtag('consent','update',{analytics_storage:'granted'});return;}
 loaded=true;
 window.dataLayer=window.dataLayer||[];
 window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
 gtag('consent','default',{analytics_storage:'denied'});
 gtag('consent','update',{analytics_storage:'granted'});
 const settings={send_page_view:true,page_location:clean(location.href),page_referrer:clean(document.referrer),allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:15552000,cookie_update:false};
 gtag('set',settings);
 gtag('js',new Date());
 gtag('config',id,settings);
 const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.append(s);
}
function choose(value){
 if(typeof value!=='boolean')return;
 saved={version:1,analytics:value,expiresAt:Date.now()+duration};
 try{localStorage.setItem(key,JSON.stringify(saved));}catch{}
 if(!value)clearMetrics();
 apply();
}
window.K365Analytics={choice:()=>saved};
control?.addEventListener('change',()=>choose(control.checked));
window.addEventListener('storage',e=>{
 if(e.key!==key&&e.key!==null)return;
 saved=read();
 if(!saved?.analytics)clearMetrics();
 apply();
});
apply();
})();
