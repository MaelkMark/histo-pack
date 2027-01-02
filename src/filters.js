function timelineControls(tools,data,full,resetDemo) {
  tools.replaceChildren();
  const countries=recordsOf('country').map(key=>{
    const item=topic.records[key];
    return {id:key.slice(8),name:item.title,color:item.color};
  });
  const categories=data.groups.map(({name,color})=>({id:name,name,color}));
  const lives=recordsOf('person').flatMap(key=>{
    const item=topic.records[key];
    if(!item.born || !item.died) return [];
    const start=instant(item.born),end=instant(item.died,true);
    if(start>=data.last || end<=data.first) return [];
    return [{key,item,start,end,label:item.title,dates:[item.born,item.died].map(dateLabel).join(' – ')}];
  });
  const filters=[
    {id:'category',name:tr('Kategóriák','Categories'),values:categories,off:new Set()},
    {id:'country',name:tr('Országok','Countries'),values:countries,off:new Set()}
  ];
  if(countries.length<2) filters.pop();
  let lifespan=false,active=null;
  const labels=tr('Életrajzi sávok','Life spans');
  const menu=node('div','filterMenu');
  menu.hidden=true;
  const wide=node('div','filterWide');
  const wrapper=node('div','filters');
  const reset=action('',resetAll,'chip resetTimeline');
  reset.innerHTML=resetIcon;
  reset.title=tr('Idővonal alaphelyzetbe','Reset timeline');
  reset.setAttribute('aria-label',reset.title);
  const united=dropdown(tr('Szűrők','Filters'),'unified');
  wrapper.append(wide,united,menu);
  const line=action(tr('Dátumvonal','Date line'),()=>showLine(line.getAttribute('aria-pressed')!=='true'),'switch');
  line.prepend(node('i'));
  function showLine(shown){
    line.setAttribute('aria-pressed',shown);
    full.showLine(shown);
  }
  line.setAttribute('aria-pressed',true);
  tools.append(line,reset,wrapper);
  function dropdown(name,id) {
    const button=action(name,()=>open(button,id),'chip '+id+'Filter');
    button.insertAdjacentHTML('beforeend',down);
    button.setAttribute('aria-expanded','false');
    return button;
  }
  function switchButton(inMenu=false){
    const button=action(labels,()=>{
      lifespan=!lifespan;
      apply();
    },inMenu?'filterRow lifespans':'switch lifespans');
    if(inMenu) button.insertAdjacentHTML('beforeend',checkIcon);
    else button.prepend(node('i'));
    button.setAttribute('role',inMenu?'checkbox':'switch');
    button.setAttribute('aria-checked',lifespan);
    button.disabled=!lives.length;
    return button;
  }
  for(const f of filters) wide.append(dropdown(f.name,f.id));
  wide.append(switchButton());
  function close(){
    active?.setAttribute('aria-expanded','false');
    menu.hidden=true;
    active=null;
  }
  function open(button,id) {
    const same=active===button;
    close();
    if(same) return;
    active=button;
    button.setAttribute('aria-expanded','true');
    menu.replaceChildren();
    if(id==='unified') menu.append(switchButton(true));
    for(const f of filters) {
      if(id!==f.id && id!=='unified') continue;
      if(id==='unified') menu.append(node('div','ey',f.name));
      const rows=[];
      function sync(){
        for(const [row,value] of rows)
          row.setAttribute('aria-checked',value?!f.off.has(value.id):!f.off.size);
      }
      for(const value of [null,...f.values]){
        const row=action(value?value.name:tr('Mind','All'),()=>{
          // All shows everything, or hides everything when all are already shown.
          if(!value){
            if(f.off.size) f.off.clear();
            else f.values.forEach(v=>f.off.add(v.id));
          }
          else if(f.off.has(value.id)) f.off.delete(value.id);
          else f.off.add(value.id);
          sync();
          apply();
        },value?'filterRow choice':'filterRow all');
        row.setAttribute('role','checkbox');
        if(value?.color){
          const dot=node('span','swatch');
          dot.style.backgroundColor=value.color;
          row.prepend(dot);
        }
        row.insertAdjacentHTML('beforeend',checkIcon);
        rows.push([row,value]);
        menu.append(row);
      }
      sync();
    }
    menu.hidden=false;
    menu.style.right=Math.max(0,wrapper.getBoundingClientRect().right-button.getBoundingClientRect().right)+'px';
  }
  function apply(){
    wrapper.querySelectorAll('.lifespans').forEach(el=>el.setAttribute('aria-checked',lifespan));
    for(const f of filters) wide.querySelector('.'+f.id+'Filter').classList.toggle('filtered',!!f.off.size);
    united.classList.toggle('filtered',lifespan || filters.some(f=>f.off.size));
    const off=filters[1]?.off;
    const matches=e=>!off?.size || e.item.countries?.some(id=>!off.has(id));
    const groups=data.groups.filter(g=>!filters[0].off.has(g.name)).map(g=>({...g,events:g.events.filter(matches)}));
    if(lifespan) groups.push({name:tr('Személyek','People'),color:'#e0b85c',events:lives.filter(matches),life:true});
    full.filter(groups.filter(g=>g.events.length));
  }
  function resetAll(){
    close();
    resetDemo();
    filters.forEach(f=>f.off.clear());
    lifespan=false;
    showLine(true);
    apply();
    full.restore();
  }
  document.addEventListener('pointerdown',e=>{if(!wrapper.contains(e.target))close()});
  document.addEventListener('focusin',e=>{if(!wrapper.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(active && e.key==='Escape'){active.focus();close()}});
  const nav=tools.parentElement;
  function fit(){
    if(!tools.offsetWidth){close();return}
    const available=nav.clientWidth-48-nav.firstElementChild.offsetWidth-12;
    const required=tools.offsetWidth-wrapper.offsetWidth+wide.offsetWidth;
    const grouped=required>available;
    if(grouped!==wrapper.classList.contains('grouped')){
      close();
      wrapper.classList.toggle('grouped',grouped);
    }
  }
  const observer=new ResizeObserver(fit);
  for(const el of [nav,nav.firstElementChild,wide,tools]) observer.observe(el);
  requestAnimationFrame(fit);
}

