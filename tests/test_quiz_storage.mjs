import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync('src/quiz.js','utf8');

function element(tag,cls='',text=''){
  const classes=new Set(cls.split(/\s+/).filter(Boolean));
  const el={
    tagName:tag.toUpperCase(),children:[],dataset:{},attrs:{},listeners:{},style:{},textContent:text,
    classList:{
      add:name=>classes.add(name),
      remove:name=>classes.delete(name),
      contains:name=>classes.has(name),
      toggle(name,on){if(on===undefined) on=!classes.has(name);on?classes.add(name):classes.delete(name);return on}
    },
    append(...children){for(const child of children) this.insertBefore(child,null)},
    insertBefore(child,before){
      if(child===before) return;
      if(child.parentElement){
        child.parentElement.children.splice(child.parentElement.children.indexOf(child),1);
        if(child.captured!==undefined){
          const pointerId=child.captured;
          delete child.captured;
          child.onlostpointercapture?.({pointerId});
        }
      }
      const index=before===null?this.children.length:this.children.indexOf(before);
      this.children.splice(index,0,child);
      child.parentElement=this;
    },
    getBoundingClientRect(){return {top:(this.parentElement?.children.indexOf(this)||0)*40,height:40}},
    animate(frames,options){this.animation={frames,options,cancel(){}};return this.animation},
    setPointerCapture(pointerId){this.captured=pointerId},
    focus(){},
    setAttribute(name,value){this.attrs[name]=String(value);if(name.startsWith('data-')) this.dataset[name.slice(5)]=String(value)},
    insertAdjacentHTML(){},
    addEventListener(name,fn){this.listeners[name]=fn},
    matches(selector){
      if(selector.startsWith('.')) return classes.has(selector.slice(1));
      if(selector==='[aria-pressed]') return 'aria-pressed' in this.attrs;
      return this.tagName.toLowerCase()===selector;
    },
    querySelectorAll(selector){
      return this.children.flatMap(child=>[
        ...(child.matches(selector)?[child]:[]),
        ...child.querySelectorAll(selector)
      ]);
    },
    querySelector(selector){return this.querySelectorAll(selector)[0]||null}
  };
  Object.defineProperty(el,'firstChild',{get(){return el.children[0]}});
  Object.defineProperty(el,'nextSibling',{get(){
    return el.parentElement?.children[el.parentElement.children.indexOf(el)+1]||null;
  }});
  return el;
}

function environment(existing=new Map(),fail=false){
  const tools=Array.from({length:4},()=>element('div'));
  const root={
    querySelector:selector=>tools[3].querySelector(selector),
    querySelectorAll:()=>tools,
    updateScore(){}
  };
  const storage={
    getItem:key=>{if(fail) throw Error('unavailable');return existing.has(key)?existing.get(key):null},
    setItem:(key,value)=>{if(fail) throw Error('unavailable');existing.set(key,value)},
    removeItem:key=>{if(fail) throw Error('unavailable');existing.delete(key)}
  };
  const errors=[];
  const context={
    root,window:{location:{pathname:'/demo.html'},localStorage:storage,matchMedia:()=>({matches:false})},
    topic:{lang:'en',title:'History',records:{
      'person:a':{portrait:'data:image/png;base64,AA'},
      'event:first':{date:'1920-06-04'},'event:second':{date:'1938-11-02'}
    },atlas:{initial:1920}},
    tr:(_hu,en)=>en,lower:value=>value.normalize('NFC').toLocaleLowerCase('en'),
    dateLabel:date=>date,
    serialYear:y=>y<0?y+1:y,
    node:element,action:(text,fn,cls='chip')=>Object.assign(element('button',cls,text),{onclick:fn}),
    choiceMenu:(_label,_entries,value,change)=>Object.assign(element('div','choiceMenu'),{
      value,setValue(next){this.value=next},close(){},choose(next){this.value=next;change(next)}
    }),
    atlasGeometry:()=>({height:600,active:()=>[{id:'right',d:'',en:'Right'},{id:'wrong',d:'',en:'Wrong'}]}),
    atlasSvg:(tag,attrs)=>{const el=element(tag);for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);return el},
    console:{error:(...args)=>errors.push(args)}
  };
  const mount=runInNewContext(source+'\nworkbookQuiz',context);
  return {mount,existing,tools,errors,context};
}

const quizzes=[
  {mode:'single',options:['A','B'],answer:'B',correct:'B',wrong:'A'},
  {mode:'image',options:['A','B'],answer:'B',correct:'B',wrong:'A',person:'person:a'},
  {mode:'boolean',answer:false,correct:false,wrong:true},
  {mode:'multiple',options:['A','B','C'],answer:['A','C'],correct:['A','C'],wrong:'B'},
  {mode:'fill',answer:['Kormányzó'],correct:'  KORMÁNYZÓ  ',wrong:'incorrect'},
  {mode:'match',options:['one','two'],answer:['A','B'],correct:['A','B'],wrong:'B'},
  {mode:'order',options:['first','second'],events:['first','second'],correct:['first','second'],wrong:'second'},
  {mode:'map',answer:'right',correct:'right',wrong:'wrong'}
];
const definition=q=>({...q,title:'Question '+q.mode,why:'Explanation'});
const mountQuiz=(env,q,section='section:one',id=q.mode,occurrence=0)=>{
  const box=element('div','quiz');
  env.mount(box,definition(q),section,id,occurrence);
  return box;
};
const controls=box=>({area:box.children[0],actions:box.children[1]});
function answer(box,q,value,submit=true){
  const {area,actions}=controls(box);
  if(q.mode==='fill'){
    area.querySelector('input').value=value;
    area.oninput();
  }else if(q.mode==='order'){
    for(let i=0;i<value.length;i++){
      const row=area.children.find(item=>item.querySelector('.orderLabel').textContent===value[i]);
      while(area.children.indexOf(row)>i) row.onkeydown({key:'ArrowUp',preventDefault(){},stopPropagation(){}});
    }
  }else if(q.mode==='match'){
    const menus=area.querySelectorAll('.choiceMenu');
    value.forEach((v,i)=>menus[i].choose(v));
  }else if(q.mode==='map'){
    area.querySelectorAll('path').find(p=>p.dataset.id===value).onclick();
    return;
  }else{
    const options=q.mode==='boolean'?[true,false]:q.options;
    const selected=q.mode==='multiple'?value:[value];
    for(const choice of selected){
      const button=area.querySelectorAll('.quizChoice')[options.indexOf(choice)];
      area.listeners.click?.({target:button});
      button.onclick();
    }
    if(q.mode!=='multiple') return;
  }
  if(submit) actions.querySelector('.submitAnswer').onclick();
}
function displayed(box,q){
  const area=controls(box).area;
  if(q.mode==='fill') return area.querySelector('input').value;
  if(q.mode==='order') return area.children.map(row=>row.querySelector('.orderLabel').textContent);
  if(q.mode==='match') return area.querySelectorAll('.choiceMenu').map(menu=>menu.value);
  if(q.mode==='map') return area.querySelector('.picked')?.dataset.id;
  const options=q.mode==='boolean'?[true,false]:q.options;
  const buttons=area.querySelectorAll('.quizChoice');
  if(q.mode==='multiple') return options.filter((_,i)=>buttons[i].attrs['aria-pressed']==='true');
  return options[buttons.findIndex(button=>button.classList.contains('picked'))];
}

for(const q of quizzes){
  test(`${q.mode}: correct answer survives reload and reset clears it`,()=>{
    const env=environment(),first=mountQuiz(env,q);
    answer(first,q,q.correct);
    assert.equal(first.dataset.result,'right');
    assert.equal(env.existing.size,1);
    const restored=mountQuiz(env,q);
    assert.equal(restored.dataset.result,'right');
    assert.deepEqual(displayed(restored,q),q.correct);
    assert.equal(controls(restored).actions.querySelector('.feedback').textContent,
      q.mode==='order'?'Correct!':'Correct! Explanation');
    restored.resetInsert();
    assert.equal(restored.dataset.result,undefined);
    assert.equal(env.existing.size,0);
    assert.equal(mountQuiz(env,q).dataset.result,undefined);
  });
}

test('changing a correct answer removes the saved result',()=>{
  for(const q of quizzes){
    const env=environment(),box=mountQuiz(env,q);
    answer(box,q,q.correct);
    if(q.mode==='order'){
      controls(box).area.children[0].onkeydown({key:'ArrowDown',preventDefault(){},stopPropagation(){}});
    }else if(q.mode==='match'){
      controls(box).area.querySelector('.choiceMenu').choose(q.wrong);
    }else if(q.mode==='multiple'){
      answer(box,q,[q.wrong],false);
    }else answer(box,q,q.wrong,false);
    assert.notEqual(box.dataset.result,'right',q.mode);
    assert.equal(env.existing.size,0,q.mode);
    assert.equal(mountQuiz(env,q).dataset.result,undefined,q.mode);
  }
});

test('ordering supports pointer and keyboard moves and reveals only necessary date precision',()=>{
  const q={mode:'order',options:['A','B','C','D'],events:['a','b','c','d'],correct:['A','B','C','D']};
  const env=environment();
  Object.assign(env.context.topic.records,{
    'event:a':{date:'1920-01-02'},'event:b':{date:'1920-01-03'},
    'event:c':{date:'1920-05-01'},'event:d':{date:'1922-01-01'}
  });
  const box=mountQuiz(env,q),{area,actions}=controls(box);
  assert.notDeepEqual(displayed(box,q),q.correct);
  const row=area.children[0],label=row.querySelector('.orderLabel').textContent;
  row.onpointerdown({button:0,pointerId:1,clientY:10,preventDefault(){}});
  assert.equal(area.captured,1);
  area.onpointermove({pointerId:1,clientY:15});
  area.onpointermove({pointerId:1,clientY:65});
  assert.equal(area.children.indexOf(row),1);
  area.onpointermove({pointerId:1,clientY:200});
  area.onpointerup({pointerId:1});
  assert.equal(displayed(box,q).at(-1),label);
  assert.equal(row.style.transform,'');
  assert.ok(area.children.some(item=>item!==row&&item.animation?.options.duration===180));
  actions.querySelector('.solutionAnswer').onclick();
  assert.deepEqual(displayed(box,q),q.correct);
  assert.equal(box.dataset.result,'shown');
  assert.equal(actions.querySelector('.feedback').textContent,'');
  assert.deepEqual(area.children.map(item=>item.querySelector('.orderDate').textContent),
    ['1920-01-02','1920-01-03','1920-05','1922']);
  area.children[1].onkeydown({key:'ArrowUp',preventDefault(){},stopPropagation(){}});
  assert.equal(box.dataset.result,undefined);
  answer(box,q,q.correct);
  assert.equal(box.dataset.result,'right');
  assert.equal(actions.querySelector('.feedback').textContent,'Correct!');
  actions.querySelector('.solutionAnswer').onclick();
  assert.equal(actions.querySelector('.feedback').textContent,'Correct!');
});

test('ordering respects reduced motion',()=>{
  const q=quizzes.find(item=>item.mode==='order'),env=environment();
  env.context.window.matchMedia=()=>({matches:true});
  const {area}=controls(mountQuiz(env,q));
  area.children[0].onkeydown({key:'ArrowDown',preventDefault(){},stopPropagation(){}});
  assert.ok(area.children.every(item=>!item.animation));
});

test('ordering dates show months across a year boundary only for less than a full year',()=>{
  const q={mode:'order',options:['A','B','C'],events:['a','b','c'],correct:['A','B','C']};
  const env=environment();
  Object.assign(env.context.topic.records,{
    'event:a':{date:'2019-12-01'},'event:b':{date:'2020-03-01'},'event:c':{date:'2021-03-01'}
  });
  const box=mountQuiz(env,q);
  controls(box).actions.querySelector('.solutionAnswer').onclick();
  assert.deepEqual(controls(box).area.children.map(item=>item.querySelector('.orderDate').textContent),
    ['2019-12','2020-03','2021']);
});

test('revealing a solution without answering correctly is not saved',()=>{
  for(const q of quizzes){
    const env=environment(),box=mountQuiz(env,q);
    controls(box).actions.querySelector('.solutionAnswer').onclick();
    assert.equal(box.dataset.result,'shown',q.mode);
    assert.equal(env.existing.size,0,q.mode);
  }
});

test('revealing the solution after a correct fill-in keeps the actual submitted answer',()=>{
  const q=quizzes.find(item=>item.mode==='fill'),env=environment(),box=mountQuiz(env,q);
  answer(box,q,q.correct);
  controls(box).actions.querySelector('.solutionAnswer').onclick();
  assert.equal(displayed(mountQuiz(env,q),q),q.correct);
});

test('quiz instances are isolated and changed questions do not restore stale answers',()=>{
  const q=quizzes[0],env=environment(),first=mountQuiz(env,q);
  answer(first,q,q.correct);
  assert.equal(mountQuiz(env,q,'section:two').dataset.result,undefined);
  assert.equal(mountQuiz(env,q,'section:one',q.mode,1).dataset.result,undefined);
  env.context.window.location.pathname='/other.html';
  assert.equal(mountQuiz(env,q).dataset.result,undefined);
  env.context.window.location.pathname='/demo.html';
  const changed=mountQuiz(env,{...q,answer:'A'});
  assert.equal(changed.dataset.result,undefined);
  assert.equal(env.existing.size,0);
  assert.match(controls(changed).actions.querySelector('.feedback').textContent,/outdated/);
});

test('unavailable storage is reported without breaking quiz scoring',()=>{
  const q=quizzes[0],env=environment(new Map(),true),box=mountQuiz(env,q);
  answer(box,q,q.correct);
  assert.equal(box.dataset.result,'right');
  assert.equal(env.tools[3].querySelector('.storageWarning').attrs.role,'alert');
  assert.ok(env.errors.length);
});

test('malformed stored progress is reported',()=>{
  const q=quizzes[0],env=environment(),first=mountQuiz(env,q);
  answer(first,q,q.correct);
  const key=[...env.existing.keys()][0];
  env.existing.set(key,'not json');
  assert.equal(mountQuiz(env,q).dataset.result,undefined);
  assert.equal(env.tools[3].querySelector('.storageWarning').attrs.role,'alert');
  assert.ok(env.errors.length);
});
