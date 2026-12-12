import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { walkPlan } from '../assets/jelgava-trip.mjs';

const basic = {day:'2027-02-06', arrive:'12:10', leave:'17:40', out:25, back:30, train:12, sun:20, pause:60};
test('Jelgava, February, June and December use the earlier cutoff in Riga local time', () => {
  for (const [day, sunset, end, duration] of [
    ['2027-02-06',1026,1006,191],
    ['2027-02-13',1042,1018,203],
    ['2027-06-12',1336,1018,203],
    ['2027-12-11',946,926,111]
  ]) {
    const plan = walkPlan({...basic,day});
    assert.deepEqual([plan.sunset,plan.end,plan.duration], [sunset,end,duration],day);
  }
  assert.equal(walkPlan({...basic,walkBack:true}).end,976);
  assert.equal(walkPlan({...basic,arrive:'12:35'}).duration,166);
  assert.equal(walkPlan({...basic,day:'2027-06-12',walkBack:true}).duration,203);
  assert.equal(walkPlan({...basic,arrive:'05:35'}).start,493);
  assert.equal(walkPlan({...basic,arrive:'17:05'}).duration,0);
  assert.throws(()=>walkPlan({...basic,arrive:'18:00'}),RangeError);
  assert.throws(()=>walkPlan({...basic,back:-1}),RangeError);
  assert.throws(()=>walkPlan({...basic,day:'2027-02-29'}),RangeError);
});
test('the 2027 flag import contains all ten legal dates once, each as one transparent local day', () => {
  const file=readFileSync(new URL('../assets/blog/karoga-dienas-2027.ics',import.meta.url),'utf8');
  assert.equal(file.replaceAll('\r\n','').includes('\n'),false);
  const events=file.split('BEGIN:VEVENT\r\n').slice(1);
  const days=['0325','0501','0504','0614','0617','0704','0821','1111','1118','1205'];
  assert.equal(events.length,days.length);
  for(const [i,key] of days.entries()){
    const start='2027'+key;
    const finish=new Date(Date.UTC(2027,Number(key.slice(0,2))-1,Number(key.slice(2))+1)).toISOString().slice(0,10).replaceAll('-','');
    assert(events[i].includes('DTSTART;VALUE=DATE:'+start+'\r\nDTEND;VALUE=DATE:'+finish+'\r\n'));
    assert.equal(events[i].includes('sēru noformējumā'),['0325','0614','0617','0704','1205'].includes(key));
    assert(events[i].includes('TRANSP:TRANSPARENT\r\n'));
    assert(events[i].includes('UID:karogs-'+start+'@kalendars365.lv\r\n'));
  }
  assert.doesNotMatch(file,/RRULE|VALARM/);
});
