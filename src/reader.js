function mountReader(view,scroll,keys,list){
  if(!keys.length) return;
  keys.sort((a,b)=>topic.records[a].order-topic.records[b].order);
  view.querySelector('.toc').append(list);
  const columns=view.querySelector('.columns');
  const rail=action('',()=>setRail(!columns.classList.contains('railClosed')),'railToggle');
  const aside=columns.querySelector('aside');
  let openTracks='',motion;
  function setRail(closed){
    const from=getComputedStyle(columns).gridTemplateColumns;
    motion?.cancel();
    columns.classList.remove('railMoving');
    if(closed){
      openTracks=columns.style.gridTemplateColumns;
      columns.style.setProperty('--tocWidth',columns.querySelector('.toc').offsetWidth+'px');
      columns.style.setProperty('--railWidth',aside.offsetWidth+'px');
      columns.style.gridTemplateColumns='';
    }else columns.style.gridTemplateColumns=openTracks;
    columns.classList.toggle('railClosed',closed);
    aside.inert=closed;
    const to=getComputedStyle(columns).gridTemplateColumns;
    if(from!==to && columns.clientWidth && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      if(!closed) columns.style.setProperty('--railWidth',aside.offsetWidth+'px');
      columns.classList.add('railMoving');
      motion=columns.animate({gridTemplateColumns:[from,to]},
        {duration:260,easing:'cubic-bezier(.33,0,.2,1)'});
      motion.onfinish=()=>columns.classList.remove('railMoving');
    }
    rail.setAttribute('aria-expanded',!closed);
    rail.title=closed?tr('Oldalsáv megnyitása','Expand sidebar'):tr('Oldalsáv bezárása','Collapse sidebar');
    rail.setAttribute('aria-label',rail.title);
  }
  rail.innerHTML=down;
  columns.append(rail);
  setRail(false);
  const related=node('div','scroll');
  const section=view.querySelector('.related');
  section.append(related);
  const progress=node('div','progress'), meter=node('progress');
  meter.max=keys.length;
  list.append(progress,meter);
  const buttons=[], chapters=new Map();
  keys.forEach((key,i)=>{
    const item=topic.records[key];
    if(!chapters.has(item.chapter)){
      chapters.set(item.chapter,0);
      list.append(node('div','ey',chapters.size+'. '+item.chapter));
    }
    const sub=chapters.get(item.chapter)+1;
    chapters.set(item.chapter,sub);
    const button=action(chapters.size+'.'+sub+' '+item.title,()=>go(i),'tocEntry');
    list.append(button);
    buttons.push(button);
  });
  const sheets=keys.map((key,i)=>{
    const sheet=node('div','sheet');
    scroll.append(sheet);
    renderRecord(sheet,key);
    const body=sheet.firstChild;
    sheet.hidden=i!==0;
    const event=topic.records[key].event;
    if(event) body.querySelector('h2').append(entityLink('event:'+event,dateLabel(topic.records['event:'+event].date),'chip'));
    if(relations.get(key).size) conceptGraph(body,key);
    const pager=node('footer');
    if(i) pager.append(action('‹ '+buttons[i-1].textContent,()=>go(i-1)));
    if(i+1<keys.length) pager.append(action(buttons[i+1].textContent+' ›',()=>go(i+1),'chip next'));
    body.append(pager);
    return sheet;
  });
  studyTools(view,scroll);
  let current=-1;
  // The event being read is the last one mentioned above a faint line near the top of the text.
  // A paragraph that names its event ({event:id}) decides that by itself while the line is in it.
  // Over the last screenful the line slides down, so that the final mentions can be reached too.
  const line=node('i','readingLine');
  line.setAttribute('aria-hidden',true);
  scroll.parentElement.append(line);
  let reading=null, driver=null, settle=0;
  const textBlocks=()=>[...sheets[current].firstChild.querySelectorAll(':scope>:is(p,h3,table)')];
  const linksIn=block=>[...block.querySelectorAll('.entity.event')];
  // The page's period is the years of its event, as shaded on the timeline. A page without one has no limit.
  function inPeriod(key){
    const section=view.readEvent&&topic.records['event:'+view.readEvent];
    if(!section) return true;
    const item=topic.records[key], year=date=>parseInt(date,10);
    return year(item.date)<=year(section.end||section.date)&&year(item.end||item.date)>=year(section.date);
  }
  function lineOffset(){
    const height=scroll.clientHeight, distance=scroll.scrollHeight-height;
    const slide=distance>1?clamp(1-(distance-scroll.scrollTop)/Math.min(distance,height),0,1):0;
    return height*(.2+.8*slide);
  }
  function placeLine(){
    line.hidden=current<0||!scroll.clientHeight||!textBlocks().some(block=>block.dataset.event||linksIn(block).length);
    if(line.hidden) return;
    const offset=Math.min(lineOffset(),scroll.clientHeight-1);
    line.style.top=(scroll.offsetTop+offset)+'px';
    // Below the last of the text, over the quizzes and other inserts, there is nothing to read.
    const text=textBlocks().at(-1);
    line.hidden=text.getBoundingClientRect().bottom<scroll.getBoundingClientRect().top+offset;
  }
  // What the line points at: an event key, and the link to highlight if the text has one.
  function findReading(){
    const limit=scroll.getBoundingClientRect().top+lineOffset();
    const top=el=>el.getClientRects()[0]?.top;
    const blocks=textBlocks();
    const named=block=>{
      const key='event:'+block.dataset.event;
      return {key,link:linksIn(block).find(link=>link.dataset.target===key)};
    };
    // At the top of the page, and above the first mention, the first one counts.
    const opening=()=>{
      const block=blocks.find(block=>block.dataset.event||linksIn(block).length);
      if(!block) return null;
      if(block.dataset.event) return named(block);
      const links=linksIn(block), link=links.find(el=>inPeriod(el.dataset.target))||links[0];
      return {key:link.dataset.target,link};
    };
    if(scroll.scrollTop<4) return opening();
    let found=null;
    for(const block of blocks){
      if(!(top(block)<=limit)) continue;
      if(block.dataset.event){found=named(block);continue}
      const links=linksIn(block), above=links.filter(link=>top(link)<=limit).at(-1);
      if(!above) continue;
      let link=above;
      // A look back or ahead gives way to the nearest mention in the paragraph from the page's period.
      // In a paragraph with none from that period, it stays.
      if(!inPeriod(link.dataset.target)){
        const distance=el=>Math.abs(top(el)-limit);
        link=links.filter(el=>top(el)!==undefined&&inPeriod(el.dataset.target))
          .sort((a,b)=>distance(a)-distance(b))[0]||above;
      }
      found={key:link.dataset.target,link};
    }
    return found||opening();
  }
  function read(){
    if(view.hidden||!scroll.clientHeight) return;
    const found=findReading();
    const before=reading||(view.readEvent&&'event:'+view.readEvent);
    reading=found?.key||null;
    const after=reading||(view.readEvent&&'event:'+view.readEvent);
    mark(found?.link);
    // Playback has the map to itself: scrolling does not interrupt it.
    const playing=view.querySelector('.bookMap .mapPlay')?.getAttribute('aria-pressed')==='true';
    if(after&&after!==before&&!playing) showScene(after);
    view.sideChanged();
  }
  function mark(link){
    driver?.classList.remove('driving');
    driver=link;
    driver?.classList.add('driving');
  }
  function showScene(key){
    // Without map scenes there is no map date, so the timeline takes the event's own.
    if(root.bookScene) root.bookScene(key,touched.map);
    else view.mini?.markDate(topic.records[key].date);
  }
  // The timeline selects the event in the sidebar, or else the one being read.
  view.sideChanged=()=>{
    const side=view.querySelector('.sidebar')?.history.at(-1).key;
    view.mini?.select(side?.startsWith('event:')?side:reading||(view.readEvent?'event:'+view.readEvent:null));
  };
  // Phones show "In this section" at the end of the page, above the pager.
  function placeSection(){
    if(!phone.matches) return aside.append(section);
    const body=sheets[current].firstChild;
    body.insertBefore(section,body.querySelector(':scope>footer'));
  }
  phone.addEventListener('change',placeSection);
  function updateProgress(){
    if(current<0||!scroll.clientHeight) return;
    const distance=scroll.scrollHeight-scroll.clientHeight;
    const fraction=distance<=1||scroll.scrollTop>=distance-1?1:clamp(scroll.scrollTop/distance,0,1);
    meter.value=current+fraction;
    const percent=Math.floor(100*meter.value/meter.max);
    progress.textContent=tr('Haladás','Progress')+': '+percent+'%';
  }
  scroll.addEventListener('scroll',()=>{
    updateProgress();
    placeLine();
    // Waits for the scrolling to pause, so that the map does not jump from event to event.
    clearTimeout(settle);
    settle=setTimeout(read,300);
  });
  const sizes=new ResizeObserver(()=>{updateProgress();placeLine()});
  for(const el of [scroll,...sheets]) sizes.observe(el);
  function activate(i){
    if(i===current) return;
    current=i;
    placeSection();
    updateProgress();
    buttons.forEach((b,j)=>b.setAttribute('aria-current',i===j));
    const b=buttons[i];
    if(b.offsetTop<list.scrollTop||b.offsetTop+b.offsetHeight>list.scrollTop+list.clientHeight) list.scrollTop=b.offsetTop-list.clientHeight/2;
    related.replaceChildren();
    for(const [kind,title] of Object.entries({event:tr('Események','Events'),person:tr('Személyek','People'),term:tr('Fogalmak','Terms'),country:tr('Országok','Countries')})){
      const members=[...relations.get(keys[i])].filter(k=>kindOf(k)===kind);
      if(members.length) related.append(node('div','ey',title));
      for(const k of members) related.append(entityLink(k,topic.records[k].title,'tag'));
    }
    view.readEvent=topic.records[keys[i]].event;
    // A new section starts at its top, on its own event.
    clearTimeout(settle);
    reading=null;
    placeLine();
    view.syncBook?.();
    locationSelection('section',keys[i]);
  }
  function go(i){
    view.closeDrawer?.();
    view.querySelector('.enlarged .insertBar button')?.click();
    closeSide(view);
    sheets[current].hidden=true;
    sheets[i].hidden=false;
    scroll.scrollTop=0;
    activate(i);
  }
  routes.section=key=>go(keys.indexOf(key));
  // The map's camera and the timeline's view stop following separately, each only once the reader touches it.
  const touched={map:false,timeline:false};
  view.resumeSync=()=>{
    touched.map=touched.timeline=false;
    resume.hidden=true;
    view.syncBook();
  };
  const resume=action(tr('Követés folytatása','Resume sync'),view.resumeSync,'chip resumeSync');
  resume.hidden=true;
  const reset=action(tr('Alaphelyzet','Reset'),()=>{
    view.querySelector('.enlarged .insertBar button')?.click();
    closeSide(view);
    for(const el of scroll.querySelectorAll('.insert')) el.resetInsert?.();
    for(const el of scroll.querySelectorAll('.revealed')) el.dispatchEvent(new MouseEvent('click'));
    for(const el of scroll.querySelectorAll('details')) el.open=false;
    root.updateScore();
    go(0);
    view.mini?.resetView();
    resume.click();
    updateProgress();
  },'chip bookReset');
  reset.title=tr('A teljes tankönyv visszaállítása','Reset entire textbook');
  reset.insertAdjacentHTML('afterbegin',resetIcon);
  root.querySelectorAll('.tools')[3].prepend(resume,reset);
  view.syncBook=()=>{
    if(!view.mini||view.hidden) return;
    const found=findReading();
    mark(found?.link);
    reading=found?.key||null;
    const section=view.readEvent&&'event:'+view.readEvent, key=reading||section;
    view.mini.hold(touched.timeline);
    // The shaded period is the section's; the date line shows where in it the reader is.
    if(section) view.mini.reveal(section,touched.timeline);
    if(key){
      showScene(key);
      view.mini.panToDate();
    }
    view.sideChanged();
  };
  function hold(part){
    touched[part]=true;
    resume.hidden=false;
    if(part==='timeline') view.mini?.hold(true);
  }
  function pause(e){
    const part=e.target.closest('.mapViewport,.chronology');
    if(!part||e.target.closest('.fold')) return;
    // Opening an event from the timeline does not move it. Dragging still does, see below.
    if(e.target.closest('.mark')&&e.type!=='wheel'&&
      !(e.type==='keydown'&&/^(Arrow|Home|[-+=]$)/.test(e.key))) return;
    hold(part.classList.contains('chronology')?'timeline':'map');
  }
  view.addEventListener('pointermove',e=>{
    if(e.target.closest('.chronology.panning')) hold('timeline');
  });
  for(const name of ['pointerdown','wheel','keydown','click']) view.addEventListener(name,e=>{
    if(!e.target.closest('.reader,.enlarged')) pause(e);
  },true);
  // A reset map is back on the passage's event, so it follows the text again.
  view.addEventListener('mapreset',()=>{
    touched.map=false;
    resume.hidden=!touched.timeline;
  });
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting&&!entry.target.hidden) activate(sheets.indexOf(entry.target));
  },{root:scroll});
  sheets.forEach(s=>observer.observe(s));

  new MutationObserver(()=>{if(!view.hidden) view.syncBook()}).observe(view,{attributes:true,attributeFilter:['hidden']});
  activate(0);
}

function conceptGraph(body,key){
  const graph=expandable(body,tr('Fogalmi háló','Concept graph'),'graph');
  const tree=node('div','tree');
  const home=action(tr('Kiindulópont','Start'),()=>show(key));
  graph.append(tree,home);
  const threads=atlasSvg('svg',{class:'threads','aria-hidden':true});
  function connect(){
    if(!tree.offsetWidth) return;
    const origin=tree.getBoundingClientRect();
    const rootBox=tree.querySelector('.chip').getBoundingClientRect();
    const x=rootBox.right-origin.left,y=rootBox.top-origin.top+rootBox.height/2;
    const paths=[];
    for(const button of tree.querySelectorAll('.branch')){
      const rect=button.getBoundingClientRect();
      const end=rect.left-origin.left,mid=(end+x)/2;
      const target=rect.top-origin.top+rect.height/2;
      const bend=Math.sign(target-y)*Math.min(9,Math.abs(target-y)/2);
      const r=Math.abs(bend);
      paths.push('M'+x+' '+y+' H'+(mid-r)+' Q'+mid+' '+y+' '+mid+' '+(y+bend)+
        ' V'+(target-bend)+' Q'+mid+' '+target+' '+(mid+r)+' '+target+' H'+end);
    }
    threads.replaceChildren(atlasSvg('path',{d:paths.join(' ')}));
  }
  const observer=new ResizeObserver(connect);
  function show(center){
    const row=node('div','branches');
    tree.replaceChildren(entityLink(center,topic.records[center].title,'chip'),row);
    for(const k of relations.get(center)){
      const button=action(topic.records[k].title,()=>show(k),'branch '+kindOf(k));
      button.title=kindName(kindOf(k));
      row.append(button);
    }
    tree.prepend(threads);
    observer.disconnect();
    for(const el of [tree,...tree.querySelectorAll('button')]) observer.observe(el);
    home.disabled=center===key;
  }
  graph.resetInsert=()=>show(key);
  show(key);
}
