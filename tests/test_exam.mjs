import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const score=vm.runInNewContext(fs.readFileSync('src/exam.js','utf8')+';examScore');
const choices=vm.runInNewContext(fs.readFileSync('src/exam.js','utf8')+';examChoices');
test('typed choices retain keys and sort dates, names and numbers',()=>{
  const q={options:['1241. május 1.','Zoltán','1241. április 11.','Ábel','1241. április 9.'],
    optionTypes:['date','person','date','person','date'],answer:[2,1]};
  assert.equal(choices(q,0,'hu').map(r=>r[0]).join(), '4,2,0');
  assert.equal(choices(q,1,'hu').map(r=>r[0]).join(), '3,1');
  assert.equal(choices({options:['10','2','-4'],answer:[0]},0,'en').map(r=>r[1]).join(),'-4,2,10');
  assert.equal(choices({options:['May 1, 1241','April 11, 1241','44 BCE'],answer:[0],optionTypes:Array(3).fill('date')},0,'en').map(r=>r[0]).join(),'2,1,0');
});
const qs=JSON.parse(fs.readFileSync('tests/fixtures/exam.json')).sections.flatMap(s=>s.questions);
test('each task has balanced full credit and no credit when blank',()=>{
  for(const q of qs){
    assert.ok([2,3].includes(q.points));
    assert.equal(score(q,[]),0);
    assert.equal(score(q,q.answer),q.points);
  }
});
test('multiple choice penalties stop at zero',()=>{
  assert.equal(score(qs[1],[1,3]),0);
  assert.equal(score(qs[1],[0,2,3]),1);
});
test('adjacent pairs count even if shifted; partial item scores survive blanks',()=>{
  assert.equal(score(qs[4],[2,1,0]),1);
  assert.equal(score(qs[6],[1,0,2]),1);
  assert.equal(score(qs[3],[null,2,0]),2);
});

test('short input accepts explicit variants and normalized spelling, but not guesses',()=>{
  const q={type:'input',answer:['IV. Béla','IV. Béla király'],points:1};
  assert.equal(score(q,['   iv.   Béla  ']),1);
  assert.equal(score(q,['IV. BÉLA KIRÁLY']),1);
  assert.equal(score(q,['IV. Bela']),0);
  assert.equal(score(q,[]),0);
});
