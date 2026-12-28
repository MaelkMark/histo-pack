import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync('src/navigation.js','utf8');

function viewer(hash=''){
  const listeners={},entries=[],warnings=[],calls=[];
  const window={location:{hash},addEventListener:(type,fn)=>listeners[type]=fn};
  const history={
    pushState(_state,_title,value){if(window.refuse) throw new Error('SecurityError');entries.push(['push',value]);window.location.hash=value},
    replaceState(_state,_title,value){if(window.refuse) throw new Error('SecurityError');entries.push(['replace',value]);window.location.hash=value}
  };
  const topic={records:{
    'event:first':{},'event:second':{},'person:alice':{},'term:peace':{},'section:chapter':{}
  }};
  let context;
  const document={getElementById(id){
    if(id.startsWith('tab')) return {click(){context.locationTabSelected(Number(id.slice(3)))}};
    return {querySelector(){return null}};
  }};
  context=runInNewContext(source+`
    for(const kind of locationKinds) routes[kind]=key=>{
      calls.push(key);
      locationSelection(kind,key);
    };
    ({mountLocation,locationSelection,locationTabSelected,locationAction,navigate})`,
    {window,history,document,topic,URLSearchParams,calls,exitFullMap(){},console:{warn:message=>warnings.push(message)},
      kindOf:key=>key.split(':')[0]});
  context.locationSelection('event','event:first');
  context.locationSelection('person','person:alice');
  context.locationSelection('term','term:peace');
  context.locationSelection('section','section:chapter');
  return {context,window,entries,listeners,warnings,calls};
}

test('initial URL is replaced and subsequent tab and item choices are pushed',()=>{
  const {context,entries}=viewer();
  context.mountLocation();
  context.locationSelection('event','event:second');
  context.locationSelection('event','event:second');
  context.locationTabSelected(1);
  assert.deepEqual(entries,[
    ['replace','#tab=events&id=first'],
    ['push','#tab=events&id=second'],
    ['push','#tab=people&id=alice']
  ]);
});

test('direct links and history restore the selected tab and item without extra entries',()=>{
  const {context,window,entries,listeners,calls}=viewer('#tab=textbook&id=chapter');
  context.mountLocation();
  assert.deepEqual(calls,['section:chapter']);
  context.locationTabSelected(2);
  assert.equal(window.location.hash,'#tab=terms&id=peace');
  window.location.hash='#tab=events&id=second';
  listeners.popstate();
  listeners.hashchange();
  assert.deepEqual(calls,['section:chapter','event:second']);
  assert.deepEqual(entries,[['push','#tab=terms&id=peace']]);
});

test('cross-tab navigation creates one history entry',()=>{
  const {context,entries}=viewer();
  context.mountLocation();
  context.navigate('term:peace');
  assert.deepEqual(entries,[
    ['replace','#tab=events&id=first'],
    ['push','#tab=terms&id=peace']
  ]);
});

test('invalid links warn and are replaced with the current valid selection',()=>{
  for(const hash of ['#tab=unknown&id=first','#tab=events&id=missing']){
    const {context,entries,warnings}=viewer(hash);
    context.mountLocation();
    assert.equal(warnings.length,1);
    assert.deepEqual(entries,[['replace','#tab=events&id=first']]);
  }
});

test('a tab without a selected result has no item in its URL',()=>{
  const {context,entries}=viewer();
  context.mountLocation();
  context.locationTabSelected(2);
  context.locationSelection('term',null);
  assert.deepEqual(entries.at(-1),['push','#tab=terms']);
});

test('a tab-only link reflects its default item when opened',()=>{
  const {context,entries}=viewer('#tab=terms');
  context.mountLocation();
  assert.deepEqual(entries,[['replace','#tab=terms&id=peace']]);
});

test('a host that refuses URL changes does not break tabs or links',()=>{
  const {context,window,calls}=viewer();
  window.refuse=true;
  context.mountLocation();
  context.locationTabSelected(1);
  context.navigate('term:peace');
  assert.deepEqual(calls,['term:peace']);
  assert.equal(window.location.hash,'');
});
