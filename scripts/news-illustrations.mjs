// Standalone Kalendārs365 illustrations. No publisher thumbnails or tracking.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const {Resvg}=createRequire(new URL('../tooling/social-cards/package.json',import.meta.url))('@resvg/resvg-js');
const dir='assets/zinas/art';
fs.mkdirSync(dir,{recursive:true});
const stops=(colors)=>colors.split(' ').map((fill,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${fill}"/>`).join('');
const grad=(name,cl,ball=false)=>ball?`<radialGradient id="${name}" cx=".29" cy=".18" r=".87">${stops(cl)}</radialGradient>`:`<linearGradient id="${name}" x1="0" y1="0" x2=".85" y2="1">${stops(cl)}</linearGradient>`;
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const ink='#172439',paper='#fffbf0',wine='#902740';
const materials={metal:'fffefe deeaf1 8daeC2 436680 203a56',steel:'c8e4f3 84acc0 496985 263c5b 131e39',cherry:'ffdbca fa8483 d23f57 9e203b 631329',onyx:'8193a1 485673 263145 172235 08101b',glass:'b8eff8 56b7ce 287a9d 145276 0d294e',sapphire:'93d3f5 3887c2 1557a0 0f3973 172847',gold:'fffcdc ffeaa0 fac852 e4912a 9b4a20',orange:'ffc599 ff9752 ee693a c43d29 86281f',jade:'c6fedd 69d3ad 2e9986 197575 0e3b52',violet:'e3d5ff ae95e8 8059bd 573d8b 302157',white:'ffffff f7fbff e5eff7 c2d2dd 91aabc'};
const fill=id=>id.startsWith('#')||id==='none'?id:'url(#'+id+')';
const path=(d,id,stroke='none',width=1)=>`<path d="${d}" fill="${fill(id)}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const line=(d,s=ink,w=3)=>path(d,'none',s,w);
const rect=(x,y,w,h,r,id)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill(id)}"/>`;
const ball=(x,y,r,id)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill(id)}"/>`;
const ellipse=(x,y,w,h,id,edge='none',t=1)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${fill(id)}" stroke="${edge}" stroke-width="${t}"/>`;
const g=(transform,a)=>`<g transform="${transform}">${a}</g>`;
const clip=(id,d,a)=>`<defs><clipPath id="${id}">${d}</clipPath></defs><g clip-path="url(#${id})">${a}</g>`;
const tilt=(deg,a)=>g(`rotate(${deg} 64 64)`,a);
const lens=ball(64,63,49,'white')+ellipse(53,32,22,8,'#ffffff55');
const rim=ellipse(64,63,48,48,'none','#142c4e44',2)+path('M23 43Q45 10 78 20Q40 17 23 43','#ffffffad');
const globe=ball(64,63,48,'glass')+clip('planet',ball(64,63,48,ink),
 path('M14 25 38 11 52 15 59 27 47 29 44 42 28 48 33 61 41 66 51 61 71 72 63 88 57 104 49 94 45 79 38 73 23 62 15 48Z M78 12 110 22 126 51 97 49 91 38 80 41 75 31 64 28Z M88 55 107 58 118 63 109 94 101 103 94 99 95 86 84 75 77 64Z M57 17 68 16 62 25 56 24Z','jade')+
 line('M17 62Q65 77 112 60 M26 33Q66 51 105 33 M23 87Q61 98 105 85 M64 14Q18 61 64 112 M64 14Q107 67 64 112','#f2fffc88',1.5))+rim;
const bus=rect(21,24,86,85,15,'cherry')+rect(23,18,82,86,14,'white')+rect(28,22,72,49,9,'onyx')+rect(31,35,66,32,6,'glass')+rect(49,26,30,5,2,'gold')+
 path('M36 37H76L45 65H31V41Q31 37 36 37M83 37H90L60 65H53Z','#ffffff55')+rect(23,79,82,20,3,'cherry')+rect(30,98,14,16,4,'onyx')+rect(84,98,14,16,4,'onyx')+rect(42,90,44,10,5,'steel')+ball(34,88,5,'gold')+ball(94,88,5,'gold')+rect(12,41,9,20,4,'steel')+rect(107,41,9,20,4,'steel');
const road=path('M50 109 37 71 45 37 30 16H70L85 35 75 70 109 109Z','onyx')+path('M20 109 26 77 54 44 52 36 36 16H58L76 36 74 49 61 77 88 109Z','steel')+
 line('M23 106Q19 86 49 55T37 16 M90 106Q60 82 75 55T60 16','#e8fdfe',3)+line('M51 106 50 91 M55 73 61 63 M66 44 66 39 M58 24 55 20',paper,4)+rect(92,55,6,48,2,'metal')+path('M70 64 94 18 118 64Z','gold',wine,6)+line('M94 37V47 M94 55v.1',ink,6);
const atom=times(3,i=>tilt(i*60-17,ellipse(64,64,53,21,'none',i===0?'#bdedff':i===1?'#ffe19f':'#f9f9ff',4)))+ball(64,64,18,'cherry')+ball(13,76,8,'jade')+ball(102,29,9,'gold')+ball(75,113,7,'metal');
const chip=tilt(-15,times(4,i=>tilt(90*i,times(6,j=>rect(36+10*j,9,6,25,2,'gold'))))+rect(23,26,82,82,10,'onyx')+rect(23,21,82,82,10,'metal')+rect(29,26,70,72,8,'jade')+rect(37,35,54,55,6,'onyx')+rect(42,39,44,44,4,'glass')+times(4,i=>rect(47+9*i,43,6,35,1,'sapphire'))+path('M43 43H83L44 79Z','#fff6'));
const flag=(one,two,three)=>line('M26 109V19','#121e3a',8)+line('M25 109V19','#e3edf1',4)+ball(26,14,6,'gold')+path('M29 22C61 0 79 45 112 20V89C83 111 55 69 29 91Z',one)+
 (three?path('M29 49C61 27 79 72 112 47V62C83 84 55 42 29 64Z',two):path('M29 56C61 34 79 79 112 54V89C83 111 55 69 29 91Z',two))+
 path('M34 22Q41 17 56 20V87Q42 83 34 90Z','#ffffff25')+path('M88 31Q100 31 105 27V94Q96 99 88 96Z','#00000024');
const shield=path('M64 13Q80 25 108 25Q114 91 64 118Q16 93 20 25Q42 27 64 13Z','metal')+path('M64 19Q80 31 102 31Q103 87 64 109Q26 88 26 31Q46 31 64 19Z','sapphire')+path('M64 22V105Q29 85 29 34Q48 34 64 22Z','#ffffff33')+line('M40 63 57 78 87 46','#ffe7a4',10);
const trophy=ellipse(34,47,23,23,'none','#ffc75a',8)+ellipse(94,47,23,23,'none','#ffc75a',8)+path('M54 70H74L70 86 83 101H45L58 86Z','gold')+path('M29 21H99Q98 77 64 81Q30 75 29 21Z','gold')+path('M37 25H49Q46 50 59 74Q37 64 37 25Z','#fff6')+rect(25,15,78,9,4,'gold')+rect(38,97,52,15,4,'onyx')+rect(32,110,64,7,3,'steel')+rect(49,101,30,8,2,'gold')+path('M65 33 70 43 81 44 73 52 75 63 65 58 55 63 57 52 49 44 60 43Z','#fff9d4');
const city=rect(14,51,33,57,3,'sapphire')+rect(82,39,32,69,3,'jade')+rect(42,24,44,84,4,'cherry')+path('M39 27 64 6 89 27Z','gold')+times(2,i=>times(3,j=>rect(21+12*i,58+15*j,7,8,1,'white')+rect(92+11*i,48+17*j,6,8,1,'white')+rect(50+17*i,34+16*j,11,10,2,'gold')))+rect(55,87,18,21,6,'onyx')+rect(9,107,110,7,3,'metal');
const medal=path('M14 12H39L60 56H33Z M72 12H105L83 56H49Z','cherry')+line('M27 15 46 53 M88 15 65 57',paper,6)+ball(61,77,36,'gold')+ellipse(61,77,29,29,'none','#8d4f23',2)+path('M61 55 67 69 83 70 71 81 75 97 61 89 47 97 51 81 39 70 55 69Z','#fff6be');
const ballFrame=(id,inside)=>ball(64,63,49,id)+clip('ball',ball(64,63,49,ink),inside)+rim;
const basketball=tilt(22,ballFrame('orange',line('M63 13Q85 58 64 114 M14 65Q62 45 114 67 M36 10C72 35 30 77 44 119 M87 13C72 39 110 77 85 116',ink,3.5)));
const football=tilt(-21,ballFrame('white',line('M49 47 37 19 M79 48 92 25 M44 63 20 74 M78 70 92 97 M56 76 41 99',ink,2)+path('M63 38 84 53 76 77 51 77 43 54Z M12 65 28 66 33 84 25 94 12 87Z M82 18 99 21 107 36 88 40 79 30Z M16 29 34 13 47 22 36 35 21 37Z M76 103 95 91 115 93 95 114 79 125Z M55 93 63 112 44 120 30 109 34 94Z M106 49 118 39 122 82 104 75Z','onyx')));
const hockey=tilt(-17,rect(21,48,86,39,4,'onyx')+ellipse(64,86,43,14,'onyx')+ellipse(64,50,43,16,'steel')+ellipse(64,47,42,15,'onyx')+ellipse(64,46,34,11,'none','#77829b',2)+line('M23 64Q66 89 105 64','#627b92',2))+line('M17 105 57 105 117 21','#ecb752',12)+line('M17 102 55 102 114 20','#fff2cc',5)+times(5,i=>line(`M${20+i*6} 99v11`,ink,3));
const tennis=tilt(24,ballFrame('tennis',line('M16 36C64 9 89 7 114 42M29 104C60 71 94 66 124 94',paper,5)));
const volleyball=ballFrame('white',times(3,i=>tilt(120*i,path('M63 63Q47 46 52 8L88 5Q70 34 82 66Z',i===1?'gold':'sapphire')+line('M64 64Q31 65 14 44M64 64Q39 41 52 10',ink,2))));
const handball=ballFrame('sapphire',times(5,i=>tilt(i*72,path('M59 62Q29 17 8 54L28 11Q75 4 66 62Z',i%2?'cherry':'white')))+ball(64,63,13,'gold'));
const floorball=ballFrame('white',ball(64,63,11,'steel')+times(7,i=>tilt(i*360/7,ellipse(64,34,9,8,'steel')+ellipse(64,32,8,6,'onyx')))+times(7,i=>tilt(i*360/7+25,ellipse(64,17,7,3,'steel'))));
const snow=times(6,i=>tilt(60*i,line('M64 64V13 M48 25 64 40 80 25M44 46 64 60 84 46','#e1f7ff',6)))+ball(64,64,11,'glass');
const race=tilt(11,ellipse(64,64,48,49,'onyx')+ball(64,64,37,'metal')+ball(64,64,31,'onyx')+times(8,i=>tilt(i*45,path('M59 65 58 30 69 30 68 65Z','metal')))+ball(64,64,14,'cherry')+ball(64,64,8,'gold'));
const heart=path('M64 112C49 99 7 68 13 39C18 14 48 9 64 35C81 10 112 15 115 42C119 68 81 101 64 112Z','cherry')+line('M25 62H46L53 44 66 80 77 53 81 62H104',paper,5);
const money=times(4,i=>rect(18,81-i*12,59,14,4,'gold')+ellipse(47,80-i*12,29,9,'gold'))+ball(77,77,34,'gold')+ellipse(77,77,28,28,'none','#a45f25',2)+line('M89 63C68 51 57 92 87 91 M59 74H84M59 81H82','#804225',4);
const clock=ball(64,64,49,'cherry')+ball(64,64,42,'white')+times(12,i=>tilt(i*30,line('M64 26V31',ink,2)))+line('M64 40V64L83 75',ink,5)+ball(64,64,6,'gold');
const camera=rect(10,34,108,68,12,'steel')+rect(36,22,56,26,5,'steel')+ball(65,68,31,'metal')+ball(65,68,26,'onyx')+ball(65,68,18,'glass')+ball(58,62,6,'white')+ball(102,49,5,'cherry');
const flagLV=flag('#a91e36',paper,true);
const badge={city,bus,road,technology:chip,science:atom,security:shield,health:heart,money,world:globe,ukraine:flag('#195fa8','#ffd449'),latvia:flagLV,clock,culture:camera,sports:trophy,
 basketbols:basketball,hokejs:hockey,futbols:football,handbols:handball,volejbols:volleyball,florbols:floorball,teniss:tennis,
 'ziemas-sports':snow,biatlons:snow,'renes-sports':medal,vieglatletika:medal,peldesana:medal,'motoru-sports':race,ritenbrauksana:race,'cinas-sports':trophy,sahs:trophy,'citi-sporta-veidi':medal};
const defs=Object.entries(materials).map(([name,colors])=>grad(name,colors,true)).join('')+grad('tennis','faffbc d7ec62 a6c327 759728 426611',true);
const palettes=['123952 285e7a 64abc1','481429 962840 e7825b','11334b 177277 77c9bd','272241 473c84 ab8cd9','283448 536984 c2b6a5'];
for(const [i,[id,symbol]]of Object.entries(badge).entries()){
 const color=palettes[i%palettes.length];
 const svg=(content,w,h,ex='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}${ex}</defs>${content}</svg>`;
 fs.writeFileSync(dir+'/'+id+'.svg',svg(ellipse(64,114,41,5,'#10193324')+symbol,128,128));
 const traces=times(10,j=>line(`M-50 ${360+j*29}C 450 ${150+j*32} 710 ${710-j*19} 1280 ${61+j*12}`,'#ffffff24',2));
 const pattern=times(18,x=>times(8,y=>ball(70+x*12,66+y*12,2.2,'#ffffff35')));
 const halo=ellipse(618,272,252,253,'#ffffff0d','#ffffff20',2)+ellipse(615,283,305,305,'none','#ffffff30',2);
 const art=svg(rect(0,0,1200,630,0,'back')+traces+pattern+halo+ellipse(600,530,221,22,'#0d132436')+g('translate(344 32) scale(4)',symbol),1200,630,grad('back',color));
 const png=new Resvg(art).render().asPng();
 fs.writeFileSync(dir+'/'+id+'-cover.png',png);
}

