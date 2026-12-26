// Only the intentionally chosen public place slug is retained on this device.
const key='k365-favourite-lv';
export function favourite(){
 try{const text=localStorage.getItem(key);return text&&text.length<195&&/^[a-z]+(?:-[a-z]+)*$/.test(text)?text:null;}catch{return null;}
}
export function chooseFavourite(root,place){
 const button=root.querySelector('[data-choose-place]');
 if(!button)return;
 const state=root.querySelector('[data-choose-result]');
 function draw(){
  const chosen=favourite()===place.slug;
  button.setAttribute('aria-pressed',String(chosen));
  button.querySelector('span').textContent=chosen?'Noņemt no sākumlapas':'Rādīt sākumlapā';
  button.hidden=false;
 }
 draw();
 button.addEventListener('click',()=>{
  try{
   if(favourite()===place.slug)localStorage.removeItem(key);
   else localStorage.setItem(key,place.slug);
   draw();state.textContent=favourite()===place.slug?'Sākumlapā redzēsi šīs vietas prognozi. Izvēle saglabāta šajā pārlūkā.':'Vietas izvēle noņemta.';
  }catch{state.textContent='Pārlūks neatļāva saglabāt izvēli.';}
 });
 window.addEventListener('pageshow',draw);
 window.addEventListener('storage',ev=>{if(ev.key===key||ev.key===null){draw();state.textContent='';}});
}
