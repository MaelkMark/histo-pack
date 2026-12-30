import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({
  topic:{campaigns:{war:{stages:[['1950-06-25'],['1953-07-27']]}},
    records:{'event:city':{date:'1953-03-05'}},scenes:{city:{places:['city']}}},
  atlasDay:d=>d,clamp:(v,a,b)=>Math.max(a,Math.min(v,b))
});
for(const file of ['campaign','atlas','map-scenes']){
  vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8')
    .replace(/^import .*$/gm,''),context);
}

test('campaign art appears only for the selected battle event',()=>{
  const state={military:true,day:'1953-03-05'};
  assert.ok(!context.activeWar(state),'a date alone does not bring up a war');
  state.war='city';
  assert.ok(!context.activeWar(state));
  state.war='war';
  assert.ok(context.activeWar(state));
  state.day='1960-01-01';
  assert.ok(!context.activeWar(state));
  state.day='1953-03-05';
  state.scrubbing=true;
  assert.ok(!context.activeWar(state));
});

test('world map gives a small country interior label candidates',()=>{
  const result=context.atlasLabel([[[110,20],[134,20],[134,29],[110,29],[110,20]]],300);
  assert.equal(result.score,24);
  assert.ok(result.slots.length);
});

test('places-only scene centers and zooms on the city',()=>{
  const state={};let view;
  const panel={dismiss(){},camera:{focus(...args){view=args},paint(){}}};
  context.sceneController({bounds:[-100,-10,145,70],first:'1945-01-01',last:'1955-12-31',
    places:{city:{x:37.6,y:55.7}}},{project:p=>p,active:()=>[1]},state,[panel],{stop(){}},()=>{});
  state.selectScene('event:city');
  assert.deepEqual(view.slice(0,2),[37.6,55.7]);
  assert.ok(view[2]>12 && view[2]<=64);
});

test('losses compare one country across two dates, on any atlas',()=>{
  const borders=vm.createContext({tr:(_hu,en)=>en,uiLang:'en',atlasDate:day=>day});
  vm.runInContext(readFileSync(new URL('../src/map-scenes.js',import.meta.url),'utf8')
    .replace(/^import .*$/gm,''),borders);
  const rows={'1914-01-01':[{id:'germany',d:'A',en:'Germany'},{id:'france',d:'F',en:'France'}],
    '1920-01-10':[{id:'germany',d:'B',en:'Germany'}]};
  const geometry={active:day=>rows[day]||[]};
  const found=borders.lostAreas({country:'germany',since:'1914-01-01'},{regionPaths:{}},{day:'1920-01-10'},geometry);
  assert.equal(found.before.join(),'A');
  assert.equal(found.after.join(),'B');
  assert.equal(found.label,'Germany · territory lost · 1914 → 1920');
  assert.equal(borders.lostAreas(true,{regionPaths:{}},{},geometry),null);
});
