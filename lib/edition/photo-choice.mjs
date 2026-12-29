// Used both when the edition is created and when an older brief is read.
// Titles and leads are present in the archive snapshot as well as the full article.
export const pressPhoto='foto-avizu-izdevumi';
const snow='foto-ziemas-sniegs-riga',rain='foto-lietus-laukums',sky='foto-makoni-virs-rigas';

export function weatherPhoto(rows=[]){
 const wet=rows.filter(row=>Number.isFinite(row.rain)&&row.rain>0);
 if(!wet.length)return sky;
 // A low temperature alone does not imply snow.
 const snowfall=wet.filter(row=>/snow/.test(row.scene?.symbol||''));
 if(snowfall.length>wet.length/2)return snow;
 if(wet.some(row=>/rain|sleet/.test(row.scene?.symbol||'')||row.min>0))return rain;
 return sky;
}
export function editionPhoto(a){
 const slug=a.slug||'';
 if(slug.startsWith('latvijas-mediju-apskats-'))return pressPhoto;
 if(a.kind==='forecast'||slug.startsWith('laika-prognoze-latvijas-pilsetas-')){
  if([snow,rain,sky].includes(a.photo))return a.photo;
  const text=(a.title||'')+' '+(a.lead||'');
  if(/sausu laiku|neuzrāda izmērāmu nokrišņu/iu.test(text))return sky;
  if(/sniegputen|sniega sega|stipra snigšana/iu.test(text))return snow;
  return /lielākā nokrišņu summa|nokrišņi prognozēti|lietus/iu.test(text)?rain:sky;
 }
 return a.photo;
}
