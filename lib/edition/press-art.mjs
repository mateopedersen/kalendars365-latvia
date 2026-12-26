// Small two-colour drawings for the newspaper. Keep SVG entirely local and
// decorative. The visible label, not a picture of a flag, names the link.
const ink={
 calendar:'<rect x="4" y="6" width="24" height="22" rx="3" fill="#fff"/><path fill="#f8e5d9" d="M4 12V9q0-3 3-3h18q3 0 3 3v3Z"/><path d="M10 4v4m12-4v4M10 17h1m4 0h1m4 0h1m-11 5h1m4 0h1"/><path d="m19 22 2 2 4-5" stroke="#846036"/>',
 photo:'<rect x="3" y="5" width="26" height="22" rx="3"/><circle cx="20.5" cy="11.5" r="2.4" fill="#f1c172"/><path d="m4 23 8-9 6 7 4-4 6 6"/>',
 report:'<path d="M7 29V4m0 1c8-5 10 5 19 0v14c-9 5-11-5-19 0" fill="#fae6de"/>',
 external:'<path d="M8 24 24 8M10 8h14v14"/>',
 news:'<path fill="#fff7e7" d="M4 5h21v21H7q-3 0-3-3z"/><path d="M25 12h4v12q0 2-2 2t-2-2M8 10h13M8 21h5m3-7h5m-5 3.5h5M16 21h5"/><path fill="#d79355" d="M8 14h5v4H8Z"/>',
 time:'<circle cx="16" cy="17" r="11" fill="#fff6e0"/><path d="M13 3h6M16 4v2m9 2 2-2M16 10v7l5 3"/><circle cx="16" cy="17" r="1.4" fill="currentColor"/>',
 flag:'<path d="M5 29V4m0 2c8-6 14 4 23-1v15c-8 5-15-5-23 1Z" fill="#9c2540"/><path d="M5 13.5c8-5.5 15 4.5 23-1" stroke="white" stroke-linecap="butt" stroke-width="3"/>',
 cup:'<path d="M8 8H3q0 10 10 10M24 8h5q0 10-10 10M16 20v5m-6 2h12M7 5h18c-1 20-17 20-18 0Z" fill="#ffdca0"/><path d="M12 9q0 4 2 5"/>',
 globe:'<circle cx="16" cy="16" r="12" fill="#efe9ce"/><path d="M4 16h24M16 4C8 10 8 22 16 28 24 22 24 10 16 4Zm-9 4q9 6 18 0M7 24q9-6 18 0"/>',
 wallet:'<path d="M4 10 22 4l2 5M7 9h20v17H7q-3 0-3-3V12q0-3 3-3Z" fill="#fff6de"/><path fill="#e4a459" d="M28 14v7h-7a3.5 3.5 0 0 1 0-7Z"/><path d="M21 17.5h.2"/>',
 bus:'<rect x="6" y="4" width="20" height="21" rx="4" fill="#fff4e2"/><path d="M9 9h14v7H9z" fill="#aad1ce"/><path d="M10 25v3m12-3v3M3 11v4m26-4v4M10 20h1m10 0h1m-8-14h4"/>',
 art:'<path d="m3 12 13-8 13 8H3Zm2 14h22M3 29h26M7 15v8m6-8v8m6-8v8m6-8v8" fill="#f3ce9c"/><circle cx="16" cy="9" r=".8"/>',
 weather:'<circle cx="20" cy="12" r="6" fill="#ffcc61" stroke="#ae6223"/><path d="M20 2v1m-7 2 1 1m13-1-1 1m4 6h-1" stroke="#ae6223"/><path fill="#e0efee" stroke="#395764" d="M8 26a5 5 0 0 1 0-10 7 7 0 0 1 13-1c9-1 10 11 2 11Z"/>',
 tree:'<path d="M16 5 8 14h4L5 21h5l-5 5h22l-5-5h5l-7-7h4Z" fill="#46816a" stroke="#235d53"/><path d="M16 26v3M16 2v5M13 4h6" stroke="#ac6321"/><path d="m11 17 9-2m-8 7 10-2" stroke="#ffe1a2"/><path d="M14 12h.1M19 23h.1" stroke="#fff9e8" stroke-width="3"/>',
 star:'<path stroke="#b56628" fill="#f5c454" d="m16 3 3 10 10 3-10 3-3 10-3-10L3 16l10-3Z"/><path d="m6 5 3 4m16-4-3 4M7 26l2-3m16 3-2-3"/>',
 city:'<path fill="#fff0cf" d="M3 26V16l5-4 4 4v10m0 0V12l4-9 4 9v14m0 0v-8l4-5 5 5v8Z"/><path d="M2 27h28M12 13h8m-4 3v3M7 20v2m17-2v2"/>',
 hockey:'<path d="m22 4-9 18H4v4h11L26 6Z" fill="#e9c392"/><ellipse cx="24" cy="25" rx="5" ry="2" fill="currentColor"/>',
 basket:'<circle cx="16" cy="16" r="12" fill="#f39b61"/><path d="M4 16h24M16 4v24M8 7q9 9 0 18M24 7q-9 9 0 18"/>',
 ball:'<circle cx="16" cy="16" r="12" fill="#fff8e7"/><path fill="currentColor" d="m16 10 6 5-3 6h-6l-3-6Z"/><path d="M16 10V5m6 10 5-3m-17 3-5-3m8 9-4 4m10-4 4 4"/>',
 ua:'<path d="M3 7h26v18H3z" fill="#ffd541" stroke="none"/><path d="M3 7h26v9H3z" fill="#1c62b1" stroke="none"/><path d="M3 7h26v18H3z" stroke="#122535" opacity=".24"/>',
 us:'<path fill="#fff" stroke="none" d="M1 8h30v15.6H1z"/><path d="M1 8.6h30M1 11h30M1 13.4h30M1 15.8h30M1 18.2h30M1 20.6h30M1 23h30" stroke="#b22234" stroke-linecap="butt" stroke-width="1.2"/><path fill="#3c3b6e" stroke="none" d="M1 8h12v8.4H1z"/><path d="'+Array.from({length:9},(_,i)=>'M'+(i%2?3:2)+' '+(8.8+i*.85)+'h.01'+('m1.99 0h.01').repeat(i%2?4:5)).join('')+'" stroke="#fff" stroke-width=".55"/>',
 eu:'<rect x="2" y="6" width="28" height="20" rx="1" fill="#21468e" stroke="none"/><circle cx="16" cy="16" r="6.5" stroke="#ffda41" stroke-width="2.4" stroke-dasharray=".3 3.105"/>',
 coins:'<path d="M4 17v7c0 4 17 4 17 0v-7" fill="#ffd783"/><path d="M4 20c0 4 17 4 17 0"/><ellipse cx="12.5" cy="17" rx="8.5" ry="3" fill="#fff4c7"/><circle cx="21" cy="11" r="7" fill="#ffe19b"/><path d="M23 8q-5-1-5 3t5 3m-6-3h4"/>',
 notes:'<path d="M9 14h14M9 19h10m-10 4h7M7 4h19v24H6V4Z" fill="#fff5db"/><path d="M10 9h12m-12 6h12m-12 5h8"/>',
 movie:'<path d="M4 12h24v14H4Z" fill="#ffedc9"/><path d="m4 12-1-5 23-5 1 5ZM9 6l-3 5m11-7-3 5m10-6-3 5M14 16l6 3-6 3Z"/>',
 music:'<path d="M11 23V8l15-4v15M11 13l15-4"/><g fill="#edbd83"><ellipse cx="7" cy="23" rx="4" ry="3"/><ellipse cx="22" cy="19" rx="4" ry="3"/></g>',
 chip:'<rect x="7" y="7" width="18" height="18" rx="3" fill="#fcedd4"/><path d="M12 12h8v8h-8ZM12 3v4m7-4v4M12 25v4m7-4v4M3 12h4m-4 7h4m18-7h4m-4 7h4"/>',
 planet:'<circle cx="16" cy="16" r="9" fill="#eac299"/><path d="M8 16C-11 34 42 11 24 12M7 4v5M4 6h6m16 17v5m-2-3h4"/>',
 shield:'<path d="m16 3 11 4v7c0 6-4 11-11 15C9 25 5 20 5 14V7z" fill="#fff4df"/><path d="m10 16 4 4 8-9"/>',
 sprout:'<path d="M15 26Q11 6 27 5q2 16-12 16Q4 23 4 12q11-2 11 8" fill="#d8e9c6" stroke="#225c51"/><path d="m15 21 7-10m-7 10-6-5" stroke="#225c51"/>',
 book:'<path d="M16 8Q11 5 3 6v18q8-1 13 2 5-3 13-2V6q-8-1-13 2v18" fill="#fff0d3"/><path d="M7 11l5 1m-5 4 5 1m8-5 5-1m-5 6 5-1"/>',
 chart:'<path d="M4 26V16m7 10V12m7 14v-7m7 7V9M3 11l8-5 7 6 9-9m-6 0h6v6"/>',
 arrow:'<path d="M5 16h22m-8-8 8 8-8 8"/>',
 rss:'<circle cx="7" cy="25" r="2.3" fill="currentColor"/><path d="M6 14a12 12 0 0 1 12 12M6 6a20 20 0 0 1 20 20"/>'
};
const sections={latvija:'flag',novadi:'city',pasaule:'globe',ukraina:'ua',ekonomika:'wallet',sports:'cup',satiksme:'bus',laikapstakli:'weather',jaunakas:'time',svetki:'tree',zinatne:'planet',tehnologijas:'chip',drosiba:'shield',kultura:'art',vide:'sprout',izglitiba:'book'};
const subjects={'Ziemassvētki':'tree','Jaunais gads':'star','Laikapstākļi':'weather','Rīga':'city','Ukraina':'ua','ASV':'us','Eiropas Savienība':'eu','Hokejs':'hockey','Basketbols':'basket','Futbols':'ball','Nodokļi':'notes','Darba samaksa':'wallet','Pensijas':'coins','Kino':'movie','Koncerti':'music','Sabiedriskais transports':'bus','Mākslīgais intelekts':'chip','Kosmoss':'planet'};
export function art(k,size=26){
 const name=Object.hasOwn(subjects,k)?subjects[k]:Object.hasOwn(sections,k)?sections[k]:k;
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9">${Object.hasOwn(ink,name)?ink[name]:ink.news}</svg>`;
}
