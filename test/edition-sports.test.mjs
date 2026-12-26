import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Edition} from '../tooling/edition/database.mjs';
import {feedsAt,fixtures,volleyResult,DAY} from '../tooling/edition/fixtures.mjs';
import {readCalendar,verifiedGames,gameCards,mergeChecks} from '../tooling/edition/sports.mjs';
import {scoreboard} from '../lib/edition/scoreboard.mjs';
import {topicUrl,relatedTo,classify} from '../lib/edition/topics.mjs';
const now=Date.parse('2026-12-26T14:30Z');
const feeds=Object.fromEntries(feedsAt(now).map(f=>[f.id,f]));
const store=()=>{
 const s=new DatabaseSync(':memory:');
 return new Edition({exec(q,...args){return s.prepare(q).all(...args);}},{EDITION_MODE:'test'});
};
const example=(score,option={})=>`<tr><td class="wide-date"><a name="${option.date||'20261226'}" href="#">.</a></td></tr>
<tr class="event-data"><td class="title">${option.title||'Basketbols — NBA<br/>NBA 26/27'}</td>
<td class="teams colored">${option.teams||(score?'<strong>Celtics</strong> &mdash; Heat':'Celtics — Heat')}<div class="game-notes">10+9</div></td>
<td class="${score?'score':'date'}"><a href="https://outside.example/">${score||'22:00'}</a></td>
<td class="betway"><a onclick="return ajax_game_relations(${option.id||'12345'});">odds</a></td></tr>`;
const response=s=>async()=>new Response(s,{headers:{'content-type':'text/html'}});
test('A match clock is never a score. NBA is distinct and still belongs to basketball',()=>{
 const [g]=fixtures(feeds.sc,example(null),now);
 assert.equal(g.time,'22:00');assert.equal(g.x,undefined);
 assert.equal(g.beat,'nba');assert(relatedTo(g,'basketbols'));
 assert.equal(topicUrl(g.beat),'/zinas/sports/nba/');
 assert.equal(classify('NBA spēļu rezultāti').beat,'nba');
 assert.equal(classify('WNBA spēļu rezultāti').beat,'basketbols');
 assert.match(g.url,/^https:\/\/sportacentrs\.com\/kalendars\//);
 assert(!JSON.stringify(g).match(/outside|odds|10\+9/));
 assert.equal(fixtures(feeds.sc,example('80:80'),now).length,0);
 for(const bad of [{date:'20261227'},{date:'20261220'},{teams:'Celtics — Heat'},{teams:'Celtics — <strong>Heat</strong>'},{teams:'<strong>Foo</strong> — Heat'},{date:'20260230'}])
  assert.equal(fixtures(feeds.sc,example('106:99',bad),now).length,0);
 assert.equal(fixtures(feeds.sc,example('106:99')+example('107:99'),now).length,0);
 assert.equal(feedsAt(Date.parse('2026-12-27T22:01Z'))[0].start,'2026-12-28');
});
test('Shared Latvian and Estonian competition needs a domestic participant',()=>{
 const title='Basketbols — Latvijas-Igaunijas līga <br> Latvijas - Igaunijas līga 26/27';
 const games=fixtures(feeds.sc,example(null,{title,teams:'Tartu — Pärnu'})+example(null,{title,id:'8283',teams:'BK Ogre — Tartu'}),now);
 assert.equal(games.length,1);assert.equal(games[0].a,'BK Ogre');
});
test('Only repeated scores are public. A correction, withdrawal and stale cache hide the old result',async()=>{
 const db=store();
 let t=now;
 const scan=async s=>{await readCalendar(db,feeds.sc,t,response(s));const ms=verifiedGames(db,t);t+=240000;return ms;};
 const [start]=await scan(example(null));
 assert.equal((await scan(example('98:97'))).length,0);
 const [finished]=await scan(example('98:97'));
 assert.equal(finished.id,start.id);assert.equal(finished.x,98);
 assert.equal(gameCards(db,t).length,1);
 assert.equal((await scan(example('99:97'))).length,0);
 assert.equal((await scan(example('99:97')))[0].x,99);
 assert.equal(gameCards(db,t+DAY).length,0);
 assert.equal((await scan(example('99:97',{teams:'Celtics — Heat'}))).length,0);
 assert.equal((await scan(example('99:97'))).length,0);
 assert.equal((await scan(example('99:97'))).length,1);
 assert.equal(db.sitemap().length,0);
 assert(!scoreboard({...db.snapshot(t),now:t},'futbols'));
 const page=scoreboard({...db.snapshot(t),now:t},'nba');
 assert(page.includes('Spēļu rezultāti')&&!page.includes('Tuvākās spēles')&&!page.includes('odds'));
 assert(!scoreboard({...db.snapshot(t),now:t+DAY},'sports'));
 assert.equal(mergeChecks([{...finished,seen:t-30000}],[finished],t)[0].confirmed,false);
});
test('Football permits a goalless draw, keeps scheduled matches separate and validates protocol IDs',()=>{
 const fixture=`<div class="tr match " data-id="4321"><div class="date"><h4>piektdiena</h4><h5>25</h5><h6>dec</h6><div class="h7">18:00</div><div class="h8">2026</div></div>
 <div class="club"><div class="title">FK Liepāja</div><span class="res1">0</span></div>
 <div class="club"><div class="title">FK Jelgava</div><span class="res2">0</span></div>
 <a href="/speles/fk-liepaja-fk-jelgava-4321/"></a></div>`;
 const [game]=fixtures(feeds.football,fixture,now);
 assert.deepEqual([game.x,game.y],[0,0]);assert.equal(game.date,'2026-12-25');
 for(const bad of [fixture.replace('-4321/','-0123/'),fixture.replace('25<','28<'),fixture.replace('>0<','>-<')])
  assert.equal(fixtures(feeds.football,bad,now).length,0);
 assert(!fixtures(feeds.women,fixture.replace('25<','28<').replaceAll('>0<','>-<'),now)[0].x);
});
test('Latvian handball uses the selected season for January and rejects wrong weekdays',()=>{
 const page=`<option value="206" selected> Season 2026/2027 </option>
 <div class="calendar-day"><div>Saturday,</div><div>9. January</div></div>
 <div class="row calendar-row"><a href="https://handball.lv/league/1071">Virslīga</a><div>19:00 · Dobele</div>
 <a href="https://handball.lv/calendar/456">
 <div class="calendar-team"><div>Tenax</div><div class="calendar-team-result"></div></div>
 <div class="calendar-team"><div>ASK/MSĢ</div><div class="calendar-team-result"></div></div></a></div>`;
 assert.equal(fixtures(feeds.handNext,page,now)[0].date,'2027-01-09');
 assert.equal(fixtures(feeds.handLast,page,now).length,0);
 assert.equal(fixtures(feeds.handNext,page.replace('Saturday','Sunday'),now).length,0);
});
test('Volleyball only takes a complete set score from the named teams on the match page',()=>{
 const match={a:'RSU',b:'Ogre'};
 const page=`<span class="game-card__team-name">RSU</span><div class="h3 game-card__score" js-match-sets-home>3</div><span class="game-card__team-name">Ogre</span><div class="h3 game-card__score">2</div>`;
 assert.equal(volleyResult(match,page).x,3);
 assert(!volleyResult(match,page.replace('>3<','>2<')));
 assert(!volleyResult(match,page.replace('RSU','RVS')));
});

import {matchReport} from '../lib/edition/scoreboard.mjs';
import {followGames} from '../tooling/edition/sports.mjs';
test('A preview follows the same ID after tip-off, through a correction and after calendar rotation',async()=>{
 const db=store(),a={games:['sc:12345']};
 const scan=async (at,page)=>{
  await readCalendar(db,feeds.sc,at,response(page));
  return matchReport(a,{now:at,tracked:followGames(db,a.games,at)});
 };
 const post=Date.parse('2026-12-26T21:56Z');
 assert.match(await scan(now,example(null)),/22:00/);
 assert.equal(await scan(post,example(null)),'');
 assert.equal(await scan(post+240000,example('99:97')),'');
 const live=await scan(post+480000,example('99:97'));
 assert(live.includes('<b>99</b>')&&live.includes('<b>97</b>'));
 assert.equal(await scan(post+720000,example('100:97')),'');
 assert.match(await scan(post+960000,example('100:97')),/<b>100<\/b>/);
 const archived=followGames(db,a.games,post+45*DAY);
 assert.equal(archived[0].changed,post+960000);
 assert.match(matchReport(a,{now:post+45*DAY,tracked:archived}),/<b>100<\/b>/);
 assert.equal(matchReport(a,{now:post+45*DAY,tracked:[{...archived[0],url:'https://example.org/'}]}),'');
 assert.deepEqual(followGames(db,['sc:12345','abc'],now),[]);
 assert.deepEqual(followGames(db,Array(21).fill(a.games[0]),now),[]);
 assert.equal(await scan(post+1200000,example('100:97',{teams:'Heat — Celtics'})),'');
 assert.deepEqual(followGames(db,a.games,post+45*DAY),[]);
});
test('Reusing a cached volleyball detail page cannot confirm its result',()=>{
 const g={id:'vb:11',a:'RSU',b:'Ogre',x:3,y:0,checked:now};
 const observations=mergeChecks([], [g], now);
 const same=mergeChecks(observations,[g],now+30*60000);
 assert.equal(same[0].confirmed,false);
 assert.equal(mergeChecks(same,[{...g,checked:now+35*60000}],now+35*60000)[0].confirmed,true);
 assert.equal(mergeChecks(same,[{...g,checked:now+DAY}],now+DAY)[0].confirmed,false);
});


test('NHL calendar requires two verified clubs and a Latvian connection for this season',()=>{
 const title='Hokejs — NHL <br>NHL 26/27';
 const game=(teams,t=title)=>fixtures(feeds.sc,example(null,{title:t,teams,date:'20261227'}).replace('22:00','00:00'),now);
 assert.equal(game('Panthers — Lightning')[0].time,'00:00');
 assert.equal(game('Hurricanes — Penguins')[0].beat,'hokejs');
 assert.equal(game('Canadiens — Maple Leafs')[0].league,'NHL');
 assert.equal(game('Kings — Mammoth').length,0);
 assert.equal(game('Leafs — Lightning').length,0);
 assert.equal(game('Panthers — Lightning',title.replace('26/27','27/28')).length,0);
});

test('Busy volleyball calendar confirms each match on a fresh second visit and tracks corrections',async()=>{
 const db=store(),min=60000;
 const row=(id,clock='13:00')=>`<li data-kind="game" data-date="2026-12-26" data-status="past" data-group="Latvijas Kauss" data-home="RSU ${id}" data-away="Ogre ${id}"><span class="year-cal-item__time">${clock}</span><a href="https://volejbols.lv/spele/${id}/">Spēle</a></li>`;
 // At 16:30 in Rīga, a score for 16:10 should not even trigger a details fetch.
 assert.equal(fixtures(feeds.volley,row(123,'16:10'),now).length,0);
 const page=Array.from({length:12},(_,i)=>row(i+100)).join('');
 const counts=new Map();
 let correction=false;
 const lookup=async url=>{
  if(url===feeds.volley.url)return response(page)();
  const id=Number(url.split('/').at(-2));
  counts.set(id,(counts.get(id)||0)+1);
  return response(`<span class="game-card__team-name">RSU ${id}</span><div class="h3 game-card__score">3</div><span class="game-card__team-name">Ogre ${id}</span><div class="h3 game-card__score">${correction?2:1}</div>`)();
 };
 const run=async i=>{const t=now+i*18*min;await readCalendar(db,feeds.volley,t,lookup);return verifiedGames(db,t);};
 assert.equal((await run(0)).length,0);
 assert.equal((await run(1)).length,3);
 const third=await run(2);
 assert.equal(third.length,3);
 assert.equal(third[0].asOf,now+18*min);
 for(let i=3;i<=8;i++)await run(i);
 assert.equal(counts.size,12);
 assert([...counts.values()].every(n=>n>=2));
 const games=await run(9);
 assert.equal(games.length,12);
 const ids=games.map(m=>m.id);
 correction=true;
 const first=await run(10);
 assert.equal(first.length,9);
 assert.equal(followGames(db,ids,now+180*min).length,9);
 assert.equal((await run(11)).filter(m=>m.y===2).length,3);
});
