function horizontalWheelPixels(e,width) {
  const delta=e.shiftKey
    ?(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)
    :(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:0);
  return delta*(e.deltaMode===1?16:e.deltaMode===2?width:1);
}

function mountTimeline(view,data,compact,select) {
  const panel=view.querySelector('.strip');
  const chart=node('div','chronology');
  // The textbook strip is a small excerpt, except on phones where it opens full size.
  // Compact, it is a miniature: thinner rows and no labels.
  const excerpt=()=>compact&&!phone.matches;
  let small=true, mini=false;
  chart.classList.toggle('excerpt',compact);
  chart.setAttribute('aria-label',timeline);
  const axis=node('div','timeAxis');
  const scroller=node('div','timeRows');
  const canvas=node('div','timeCanvas');
  scroller.append(canvas);
  // The map's date. It lies over the period bands and grid lines, but under the events and years.
  const cursor=node('i','dateCursor');
  cursor.hidden=true;
  chart.append(axis,cursor,scroller);
  panel.append(chart);
  const {first,last,groups,bands,yearText}=data;
  let focus=data.focus;
  if(compact) panel.querySelector('.ph').firstChild.appendData(' · '+yearText(first)+'–'+yearText(last-1));
  const pen=document.createElement('canvas').getContext('2d');
  pen.font='400 12px "Atkinson Hyperlegible Next"';
  // Cached: every redraw measures every label. Cleared once the web fonts arrive.
  const widths=new Map();
  const measure=text=>widths.get(text)??widths.set(text,pen.measureText(text).width).get(text);
  const fullGutter=Math.max(112,...groups.map(g=>Math.min(230,Math.ceil(measure(g.name)*1.1)+36)));
  let gutter=fullGutter, origin=gutter+10;
  // The textbook's timeline selects nothing until the reader's position is known.
  let left=first, span=last-first, selected=compact?null:topic.start?'event:'+topic.start:groups[0].events[0].key;
  const initial=selected;
  let visible=groups;
  let width=0;
  const project=t=>(t-left)*width/span;
  let marked=null, follow=false, lineShown=true, held=false;
  // The pan that keeps the date line clear of both edges, as far as the ends of the timeline allow.
  function followed(){
    const edge=span*.18;
    return clamp(clamp(left,marked+edge-span,marked-edge),first,last-span);
  }
  function placeCursor(){
    const x=marked===null||width<1?-1:project(marked);
    cursor.hidden=!lineShown||x<0||x>width;
    if(!cursor.hidden) cursor.style.left=(origin+x)+'px';
  }
    const tip=node('div','timeTip');
  tip.hidden=true;
  tip.setAttribute('role','tooltip');
  document.body.append(tip);
  function hide(){tip.hidden=true}
  function preview(button) {
    if(!button || drag?.active) return;
    const item=topic.records[button.dataset.key];
    tip.replaceChildren(node('strong','',item.title),
      node('span','',[item.date,item.end].filter(Boolean).map(dateLabel).join(' – ')));
    if(item.sources.some(id=>topic.sources[id].unverified))
      tip.append(node('span','memory',tr('Forrással nem ellenőrzött','Not source-checked')));
    tip.hidden=false;
    const rect=button.getBoundingClientRect();
    const cx=rect.left+rect.width/2;
    tip.style.left=clamp(cx-tip.offsetWidth/2,4,innerWidth-tip.offsetWidth-4)+'px';
    tip.style.top=(rect.bottom+tip.offsetHeight+6<innerHeight?rect.bottom+5:rect.top-tip.offsetHeight-5)+'px';
  }
  let drag=null;
  chart.onpointerover=e=>preview(e.target.closest('.mark'));
  chart.onpointerout=hide;
  chart.onfocusin=e=>preview(e.target.closest('.mark'));
  chart.onfocusout=hide;
  scroller.addEventListener('scroll',hide);
  window.addEventListener('resize',hide);
  window.addEventListener('scroll',hide);
  new ResizeObserver(()=>{if(!chart.clientHeight)hide()}).observe(chart);
  // The default zoom: the widest one where no pan position makes the strip taller than half the window.
  let fit=null, zoomed=false, forced=false;
  function fitView(){
    const full=last-first, limit=fitLimit(), row=18;
    // Tallest strip over all pan positions; gives up as soon as it exceeds stop.
    function tallest(size,stop){
      let worst=0;
      const step=size*4/width;
      for(let i=0,from=first;;from=Math.min(first+ ++i*step,last-size)){
        let height=40;
        for(const group of visible)
          height+=packLane(group.events,t=>(t-from)*width/size,width,false,measure).rows*row+3;
        worst=Math.max(worst,height);
        if(worst>stop) return Infinity;
        if(from>=last-size) return worst;
      }
    }
    // If even a close zoom cannot fit (short window), keep the lowest one and let the rows scroll.
    let best={span:full,height:Infinity};
    for(let size=full;;size=Math.max(size*.93,Math.min(full,2))){
      const height=tallest(size,Math.max(limit,best.height-1));
      if(height<best.height) best={span:size,height};
      if(best.height<=limit || size<=Math.min(full,2)) break;
    }
    return {span:best.span,height:Math.min(best.height,limit),key:width+':'+limit};
  }
  // Phones give the timeline a fixed box; a little vertical scrolling beats an extreme zoom.
  const fitLimit=()=>Math.floor(phone.matches?chart.clientHeight*2:innerHeight*.5);
  function reset(auto=false){
    if(excerpt()) span=last-first;
    left=first;
    forced=true;
    zoomed=false;
    scroller.scrollTop=0;
    draw(auto);
  }
  function zoom(factor,ratio) {
    zoomed=true;
    const next=clamp(span*factor,Math.min(1,last-first)/12,last-first);
    left=clamp(left+(span-next)*ratio,first,last-next);
    span=next;
    draw();
  }
  chart.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey) return;
    e.preventDefault();
    const horizontal=horizontalWheelPixels(e,width);
    if(horizontal){
      if(width>0){
        const next=clamp(left+horizontal*span/width,first,last-span);
        if(next!==left){left=next;draw()}
      }
      return;
    }
    if(e.clientX-chart.getBoundingClientRect().left<gutter){
      scroller.scrollTop+=e.deltaY*(e.deltaMode?18:1);
      return;
    }
    const ratio=clamp((e.clientX-chart.getBoundingClientRect().left-origin)/width,0,1);
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.002,-.7,.7)),ratio);
  },{passive:false});
  chart.ondblclick=()=>reset();
  chart.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || e.offsetX>=scroller.clientWidth && e.target===scroller) return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,left,top:scroller.scrollTop};
  };
  chart.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId) return;
    if(!e.buttons){finish();return}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.active && Math.hypot(dx,dy)<4) return;
    drag.active=true;
    chart.setPointerCapture(e.pointerId);
    chart.classList.add('panning');
    hide();
    const next=clamp(drag.left-dx*span/width,first,last-span);
    if(next!==left){left=next;draw()}
    scroller.scrollTop=drag.top-dy;
  };
  function finish(){
    drag=null;
    chart.classList.remove('panning');
  }
  chart.onpointerup=chart.onpointercancel=chart.onlostpointercapture=finish;
  chart.onpointerleave=()=>{if(!drag?.active) finish();hide()};
  chart.tabIndex=0;
  chart.onkeydown=e=>{
    const jump=span*.15;
    switch(e.key){
      case '+':case '=':zoom(.7,.5);break;
      case '-':zoom(1/.7,.5);break;
      case 'Home':reset();break;
      case 'ArrowUp':scroller.scrollTop-=36;break;
      case 'ArrowDown':scroller.scrollTop+=36;break;
      case 'ArrowLeft':case 'ArrowRight':
        left=clamp(left+(e.key==='ArrowLeft'?-jump:jump),first,last-span);draw();break;
      case 'Escape':hide();break;
      default:return;
    }
    e.preventDefault();
    if(!chart.contains(document.activeElement))chart.focus({preventScroll:true});
  };

  function draw(auto=false,resizing=false){
    hide();
    if(!chart.clientWidth) return;
    mini=excerpt()&&small;
    chart.classList.toggle('mini',mini);
    gutter=phone.matches?Math.min(fullGutter,Math.max(96,Math.round(chart.clientWidth*.26))):fullGutter;
    origin=gutter+10;
    chart.style.setProperty('--gutter',gutter+'px');
    const row=mini?12:18;
    chart.dataset.span=span;
    chart.dataset.left=left;
    // Read once: asking again after adding lanes would force a layout per lane.
    const laneWidth=scroller.clientWidth;
    width=laneWidth-origin-14;
    if(width<1) return;
    if(!excerpt()){
      if(!(resizing&&fit) && fit?.key!==width+':'+fitLimit()) fit=fitView();
      // A dragged divider means the reader chose the layout: leave their view alone.
      if(forced || !zoomed && !panel.manualHeight()){
        span=fit.span;
        left=clamp(left,first,last-span);
        forced=false;
      }
      chart.dataset.span=span;
      chart.dataset.left=left;
    }
    if(follow){
      follow=false;
      left=followed();
      chart.dataset.left=left;
    }
    const saved=scroller.scrollTop;
    axis.replaceChildren();
    canvas.replaceChildren();
    bands.forEach((band,i)=>{
      const x=clamp(project(band.start),0,width);
      const end=clamp(project(bands[i+1]?.start??last),0,width);
      if(end>x) placed(axis,node('span','period',band.name),origin+x,2,end-x,mini?14:16);
    });
    let edge=gutter-2;
    const ticks=span===last-first && data.ticks
      ?data.ticks.map(t=>[t,yearText(t)])
      :scaleTicks(left,span,width,yearText).sort((a,b)=>a[0]-b[0]);
    for(const [t,text] of ticks) {
      const x=origin+project(t), w=Math.ceil(measure(text))+4;
      const start=clamp(x-w/2,gutter-2,origin+width+12-w);
      if(start<edge) continue;
      placed(axis,node('span','tick',text),start,mini?16:18,w,14);
      edge=start+w+5;
      const grid=node('i','yearLine');
      grid.style.left=x+'px';
      canvas.append(grid);
    }
    if(compact && focus) {
      const a=clamp(project(focus[0]),0,width),b=clamp(project(focus[1]+1),0,width);
      if(b>a) {
        const shade=node('i','chapterRange');
        shade.style.left=(origin+a)+'px';
        shade.style.width=(b-a)+'px';
        canvas.append(shade);
      }
    }
    let y=0;
    if(!visible.length) canvas.append(node('div','noEvents',tr('Nincs találat','No matching events')));
    for(const group of visible) {
      const entries=group.events.map(e=>({...e,instance:e.key}));
      const {marks,rows}=packLane(entries,project,width,mini,measure);
      const height=rows*row+(mini?2:3);
      const lane=placed(canvas,node('div','lane'),0,y,laneWidth,height);
      lane.style.setProperty('--lane',group.color);
      const name=placed(lane,node('span','category',group.name),0,0,gutter,row);
      name.title=group.name;
      const layer=placed(lane,node('div','plot'),origin,0,width,height);
      for(const m of marks){
        const button=timelineMark(layer,m,row*m.row,row,selected);
        button.onclick=()=>{
          hide();
          selected=m.entry.instance;
          for(const el of canvas.querySelectorAll('.mark[aria-pressed=true]')) el.setAttribute('aria-pressed',false);
          button.setAttribute('aria-pressed',true);
          select(m.entry.key);
        };
      }
      y+=height;
    }
    canvas.style.height=y+'px';
    placeCursor();
    scroller.scrollTop=saved;
    // The textbook section is sized for the miniature, so that showing labels never resizes it.
    const opening=excerpt()
      ?visible.reduce((sum,group)=>sum+packLane(group.events,project,width,true,measure).rows*12+2,64)
      :fit?.height;
    panel.fitContent(y+(excerpt()?64:40),auto,opening);
  }
  // Finding the best zoom is slow on crowded timelines, so while a window or sidebar edge
  // is being dragged the old zoom is kept and the new one is fitted once it stops.
  let previousWidth=0, settle=0;
  function resized(){
    draw(true,true);
    clearTimeout(settle);
    settle=setTimeout(()=>draw(true),150);
  }
  new ResizeObserver(()=>{
    if(chart.clientWidth && chart.clientWidth!==previousWidth) {
      previousWidth=chart.clientWidth;
      resized();
    // The date changed while this timeline was hidden.
    } else if(chart.clientWidth && follow) draw();
  }).observe(chart);
  if(!compact) window.addEventListener('resize',()=>requestAnimationFrame(resized));
  document.fonts.ready.then(()=>{fit=null;widths.clear();follow=marked!==null;draw(true)});
  phone.addEventListener('change',()=>{fit=null;forced=true;zoomed=false;left=first;span=last-first;draw(true)});
  draw(true);
  return {
    events:()=>visible.flatMap(group=>group.events.map(e=>e.key)),
    // Marks the event without changing the zoom, and scrolls its row into sight.
    follow(key){
      selected=key;
      draw();
      const mark=canvas.querySelector('.mark[data-key="'+key+'"]');
      if(!mark) return;
      const at=mark.getBoundingClientRect(),box=scroller.getBoundingClientRect();
      if(at.top<box.top||at.bottom>box.bottom) scroller.scrollTop+=at.top-box.top-scroller.clientHeight/2;
    },
    // Only a new date moves the view, so the reader can still pan away from the line.
    markDate(date){
      const next=instant(date);
      if(next===marked) return;
      marked=next;
      follow=!held;
      if(follow && chart.clientWidth && width>0){
        if(followed()!==left) return draw();
        follow=false;
      }
      placeCursor();
    },
    // While held, the date line moves but the view does not.
    hold(on){held=on;if(on) follow=false},
    // Brings the date line back into view after the view has moved elsewhere.
    panToDate(){
      if(held||marked===null) return;
      follow=true;
      if(chart.clientWidth && width>0){
        if(followed()!==left) return draw();
        follow=false;
      }
    },
    // Selects an event, or none, without moving the view; only its row is scrolled into sight.
    select(key){
      selected=key;
      for(const mark of canvas.querySelectorAll('.mark')) mark.setAttribute('aria-pressed',mark.dataset.instance===key);
      const mark=key&&!held&&canvas.querySelector('.mark[data-key="'+key+'"]');
      if(!mark) return;
      const at=mark.getBoundingClientRect(),box=scroller.getBoundingClientRect();
      if(at.top<box.top||at.bottom>box.bottom) scroller.scrollTop+=at.top-box.top-scroller.clientHeight/2;
    },
    // keep: mark the event without moving the reader's position or zoom.
    reveal(key,keep=false){
      if(compact){const e=topic.records[key];focus=[parseInt(e.date),parseInt(e.end||e.date)]}
      // In the textbook this only shades and centres the period; the reader does the selecting.
      if(!compact) selected=key;
      if(!compact&&!visible.some(group=>group.events.some(e=>e.key===key))) view.closest('#viewer').querySelector('.resetTimeline').click();
      if(!compact) selected=key;
      if(keep) return draw();
      if(compact){
        // The textbook keeps the reader's zoom: centre the highlighted range, zooming out only if it does not fit.
        const [from,to]=[focus[0],focus[1]+1];
        if(to-from>span){span=Math.min(last-first,(to-from)*1.1);zoomed=true}
        left=clamp((from+to-span)/2,first,last-span);
        draw();
      }else{
        // Back to the default zoom; pan only if the event would be off screen.
        forced=true;
        zoomed=false;
        scroller.scrollTop=0;
        draw();
        const e=topic.records[key], start=e.date&&instant(e.date);
        if(e.date && (start<left || start>left+span*.95)){
          left=clamp(start-span/2,first,last-span);
          draw();
        }
      }
      // The textbook scrolls to the section's row as well, though it does not select it.
      const mark=canvas.querySelector('.mark[data-key="'+key+'"]');
      if(mark) scroller.scrollTop+=mark.getBoundingClientRect().top-scroller.getBoundingClientRect().top-scroller.clientHeight/2;
    },
    // The timeline still follows the date while the line is hidden.
    showLine(shown){lineShown=shown;placeCursor()},
    resetView:()=>reset(),
    // Keeps the zoom and pan, and scrolls the marked event's row into sight.
    setCompact(on){
      small=on;
      this.follow(selected);
    },
    filter(next){visible=next;fit=null;scroller.scrollTop=0;draw(true)},
    restore(){
      selected=initial;
      panel.resetHeight();
      reset(true);
      select(initial);
    }
  };
}
