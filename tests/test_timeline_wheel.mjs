import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync('src/timeline.js','utf8');
const horizontalWheelPixels=runInNewContext(source+'\nhorizontalWheelPixels');
const wheel=(deltaX,deltaY,shiftKey=false,deltaMode=0)=>
  horizontalWheelPixels({deltaX,deltaY,shiftKey,deltaMode},500);

test('horizontal gestures and shift-wheel pan in either direction',()=>{
  assert.equal(wheel(120,0),120);
  assert.equal(wheel(-120,0),-120);
  assert.equal(wheel(0,120,true),120);
  assert.equal(wheel(0,-120,true),-120);
  assert.equal(wheel(120,0,true),120);
});

test('vertical and vertical-dominant gestures retain their existing behavior',()=>{
  assert.equal(wheel(0,120),0);
  assert.equal(wheel(5,120),0);
  assert.equal(wheel(120,5),120);
});

test('line and page gestures convert to pixels',()=>{
  assert.equal(wheel(2,0,false,1),32);
  assert.equal(wheel(1,0,false,2),500);
});

test('timeline wheel pans without changing zoom and preserves other wheel actions',()=>{
  function element(){
    return {
      style:{setProperty(){}},dataset:{},children:[],listeners:{},
      classList:{add(){},remove(){},toggle(){}},clientWidth:1000,clientHeight:100,scrollTop:0,
      append(...children){this.children.push(...children)},
      replaceChildren(){this.children=[]},
      setAttribute(){},
      addEventListener(name,fn){this.listeners[name]=fn},
      getBoundingClientRect(){return {left:0}}
    };
  }
  const panel=element();
  panel.fitContent=()=>{};
  panel.manualHeight=()=>false;
  const document={
    body:element(),
    createElement:()=>({getContext:()=>({measureText:()=>({width:0})})}),
    fonts:{ready:{then(){}}}
  };
  const mount=runInNewContext(source+'\nmountTimeline',{
    document,window:{addEventListener(){}},
    ResizeObserver:class {observe(){}},
    node:element,topic:{start:'start'},timeline:'Timeline',tr:(hu)=>hu,
    clamp:(value,min,max)=>Math.max(min,Math.min(max,value)),
    scaleTicks:()=>[],instant:Number,Math,innerHeight:900,phone:{matches:false,addEventListener(){}}
  });
  const timeline=mount({querySelector:()=>panel},{
    first:0,last:10,groups:[],bands:[],yearText:String
  },false,()=>{});
  const chart=panel.children[0],rows=chart.children.at(-1);
  const send=options=>{
    const event={deltaX:0,deltaY:0,deltaMode:0,shiftKey:false,ctrlKey:false,metaKey:false,
      clientX:600,preventDefault(){this.defaultPrevented=true},...options};
    chart.listeners.wheel(event);
    return event;
  };
  send({deltaY:-300});
  const span=Number(chart.dataset.span),before=Number(chart.dataset.left);
  assert.ok(span<10);
  send({deltaX:160});
  assert.ok(Number(chart.dataset.left)>before);
  assert.equal(Number(chart.dataset.span),span);
  send({deltaY:-160,shiftKey:true});
  assert.ok(Math.abs(Number(chart.dataset.left)-before)<1e-10);
  send({clientX:5,deltaY:30});
  assert.equal(rows.scrollTop,30);
  assert.equal(Number(chart.dataset.span),span);
  assert.equal(send({deltaX:160,ctrlKey:true}).defaultPrevented,undefined);
  assert.ok(Math.abs(Number(chart.dataset.left)-before)<1e-10);
  send({deltaX:-100000});
  assert.equal(Number(chart.dataset.left),0);
  send({deltaX:100000});
  assert.equal(Number(chart.dataset.left),10-span);
  // A new map date pans the view to keep its line off the edges, except at the ends.
  const position=date=>(date-Number(chart.dataset.left))/span;
  timeline.markDate('5');
  assert.ok(position(5)>.17 && position(5)<.83);
  timeline.markDate('0');
  assert.equal(Number(chart.dataset.left),0);
  timeline.markDate('10');
  assert.equal(Number(chart.dataset.left),10-span);
  send({deltaX:-100000});
  timeline.markDate('10');
  assert.equal(Number(chart.dataset.left),0,'the same date leaves the reader\'s pan alone');
});
