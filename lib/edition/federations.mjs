// Official marks identify the linked associations. Keep their original artwork and colour variants.
const links=[
 ['lbs.svg','Basketbols','Latvijas Basketbola savienība','https://www.basket.lv/','wine'],
 ['lff.png','Futbols','Latvijas Futbola federācija','https://lff.lv/','navy'],
 ['handball.svg','Handbols','Latvijas Handbola federācija','https://handball.lv/','blue'],
 ['lhf.svg','Hokejs','Latvijas Hokeja federācija','https://www.lhf.lv/','paper'],
 ['lvf.svg','Volejbols','Latvijas Volejbola federācija','https://volejbols.lv/','paper'],
 ['athletic.png','Vieglatlētika','Latvijas Vieglatlētikas savienība','https://athletics.lv/','paper']
];
export function officialLinks(){
 return `<div class="zn-unions" data-topic-unions>
  <div class="zn-union-title"><span>Federāciju vietnes</span><a href="/zinas/sports/#federacijas">Visas federācijas</a></div>
  <div class="zn-union-links">${links.map(([src,short,label,href,tone])=>`<a class="zn-union zn-union-${tone}" href="${href}" aria-label="${short} · ${label}" title="${label}"><img src="/assets/zinas/federacijas/${src}" width="102" height="42" loading="lazy" decoding="async" alt=""><span>${short}</span></a>`).join('')}</div></div>`;
}
