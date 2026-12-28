import "./war-icons.js";

// Wars overlap: the one last selected wins over any other covering the same day.
function campaignAt(day,state){
  const covers=c=>c&&c.stages[0][0]<=day&&day<=c.stages.at(-1)[0];
  const own=topic.campaigns?.[state?.war];
  return covers(own)?own:Object.values(topic.campaigns||{}).find(covers);
}
function warStage(c,day){
  return c.stages.findLastIndex(([date])=>date<=day);
}
function activeWar(state){
  if(!state.military || state.scrubbing) return;
  if(!state.scene) return campaignAt(state.day,state);
  const c=topic.campaigns?.[state.scene.key.slice(6)];
  return c && c.stages[0][0]<=state.day && state.day<=c.stages.at(-1)[0] ? c : undefined;
}
// Month and day within one year; year and month once a war spans several.
function siteDate(site,campaign){
  const long=campaign.stages[0][0].slice(0,4)!==campaign.stages.at(-1)[0].slice(0,4);
  const short=d=>{
    if(!en) return (long?d.slice(0,7):d.slice(5)).replace('-','.')+'.';
    const [,year,month,day]=d.match(/^(-?\d+)-(\d\d)-(\d\d)/);
    return shortMonth(month)+' '+(long?Number(year):Number(day));
  };
  const from=short(site.first),to=short(site.last);
  return from===to?from:from+' – '+to;
}
function warSidebar(body,info){
  const {site,campaign}=info;
  const prose=node('div','prose compact');
  prose.append(node('div','ey',dateLabel(atlasDate(site.first))+(site.first===site.last?'':' – '+dateLabel(atlasDate(site.last)))),
    node('h2','',site.title),node('p','lead',site.summary),
    node('div','ey',tr('Résztvevők','Participants')),
    node('p','',site.forces.map(id=>campaign.forces[id][en?1:0]).join(' · ')),
    node('p','',site.body),sourceList(site.sources));
  body.append(prose);
}

function campaignControls(panel,state,clock,render){
  const {box}=panel;
  const legend=node('div','warLegend');
  const label=tr('Haderők','Forces');
  const head=action(label,()=>state.remember('warOpen',!state.warOpen),'warHead');
  head.insertAdjacentHTML('beforeend',down);
  const list=node('div','warList');
  legend.append(head,list);
  const caption=node('div','warCaption');
  const range=action('',()=>{
    clock.stop();state.limited=!state.limited;
    state.overview=state.limited&&state.military&&!state.compare;
    if(state.overview) state.day=campaignAt(state.day,state).stages[0][0];
    render();
  },'warRange');
  panel.box.querySelector('.mapTime').append(range);
  box.append(legend,caption);
  function emphasize(id){
    for(const el of box.querySelectorAll('[data-force]')) el.classList.toggle('subdued',!!id&&!el.dataset.force.split(' ').includes(id));
  }
  panel.warControls=()=>{
    const c=activeWar(state),left=state.compare&&activeWar({...state,day:state.leftDay});
    const war=c||left;
    legend.hidden=!war||!panel.visible('legend');
    const fold=()=>{list.hidden=!state.warOpen};
    if(legend.open===undefined||legend.open===state.warOpen) fold();
    else glide(legend,fold,()=>panel.camera.paint());
    legend.open=state.warOpen;
    head.setAttribute('aria-expanded',state.warOpen);
    if(!state.scrubbing) range.hidden=!campaignAt(state.day,state)||!!(state.scene&&!topic.campaigns?.[state.scene.key.slice(6)]);
    range.textContent=state.limited?tr('Teljes','Full'):tr('Hadjárat','Campaign');
    range.title=state.limited?tr('Teljes időszak','Full range'):tr('Csak a hadjárat','Campaign only');
    caption.hidden=!c||state.compare;
    box.classList.toggle('campaignMode',!!war);
    if(!war) return;
    if(c) caption.textContent=state.overview?tr('A hadjárat fő irányai · sematikus','Campaign overview · schematic'):
      c.stages[warStage(c,state.day)][en?2:1]+tr(' · sematikus',' · schematic');
    if(legend.campaign!==war){
      legend.campaign=war;
      list.replaceChildren();
      for(const [id,names] of Object.entries(war.forces)){
        const row=action(names[en?1:0],()=>{
          if(state.off.has(id)) state.off.delete(id);else state.off.add(id);
          emphasize(null);render();
        },'forceRow');
        row.dataset.team=id;
        row.style.setProperty('--team',names[2]);
        row.insertAdjacentHTML('beforeend',checkIcon);
        row.onpointerenter=()=>emphasize(id);
        row.onpointerleave=()=>emphasize(null);
        list.append(row);
      }
      list.append(node('small','',tr('Folytonos: támadás\nSzaggatott: visszavonulás\nPontozott ív: bekerítés','Solid: advance\nDashed: retreat\nDotted loop: encirclement')));
    }
    for(const row of list.querySelectorAll('button')) row.setAttribute('aria-pressed',!state.off.has(row.dataset.team));
  };
}

function drawCampaign(panel,c,state,geometry){
  const i=warStage(c,state.day);
  const art=atlasSvg('g',{class:state.overview?'militaryArt overviewArt':'militaryArt'});
  panel.svg.append(art);
  panel.marks=[];
  const named=new Set();
  for(const m of c.moves){
    if((!state.overview&&(i<m.start||i>m.end))||state.off.has(m.force)) continue;
    if(state.overview && m.overview===false) continue;
    const [a,b,z]=m.path.map(geometry.project);
    const color=c.forces[m.force][2];
    const g=atlasSvg('g',{'data-force':m.force,class:'axis '+m.type});
    const d='M'+a+' Q'+b+' '+z;
    const line=atlasSvg('path',{d,stroke:color,fill:'none','vector-effect':'non-scaling-stroke','stroke-width':m.type==='line'?2:2.6,'stroke-linecap':'round'});
    g.append(line);
    if(m.type!=='line'){
      const angle=Math.atan2(z[1]-b[1],z[0]-b[0])*180/Math.PI;
      g.append(atlasSvg('path',{d:'M1 0L-11 -5L-9 0L-11 5Z',fill:color,class:'arrowHead','data-base':'translate('+z+') rotate('+angle+')','data-length':Math.hypot(z[0]-a[0],z[1]-a[1])}));
    }
    const name=atlasSvg('text',{class:'axisName',x:(a[0]+2*b[0]+z[0])/4,y:(a[1]+2*b[1]+z[1])/4,fill:color},m[en?'en':'hu']);
    name.dataset.px=name.getAttribute('x');
    name.dataset.py=name.getAttribute('y');
    if(!state.overview||!named.has(m.hu)) g.append(name);
    named.add(m.hu);
    art.append(g);
  }
  for(const pocket of c.pockets||[]){
    if((!state.overview&&(i<pocket.start||i>pocket.end))||state.off.has(pocket.force)) continue;
    const [cx,cy]=geometry.project(pocket.center);
    art.append(atlasSvg('ellipse',{cx,cy,rx:pocket.rx,ry:pocket.ry,fill:'none',stroke:c.forces[pocket.force][2],'stroke-width':2,'stroke-dasharray':'4 5','data-force':pocket.force}));
  }
  for(const site of c.sites){
    if((!state.overview&&site.first>state.day)||site.forces.every(f=>state.off.has(f))) continue;
    const [x,y]=geometry.project([site.x,site.y]);
    const g=atlasSvg('g',{class:'warSite'+(site.last<state.day?' past':''),role:'button',tabindex:0,
      'data-force':site.forces.join(' '),'aria-label':site.title+' '+siteDate(site,c)});
    const pin=atlasSvg('g',{class:'sitePin'});
    const icon=atlasSvg('g',{transform:'translate(-7 -7)'});
    icon.innerHTML=warIcons[site.icon];
    pin.append(atlasSvg('circle',{r:12}),icon);
    const label=atlasSvg('text',{class:'siteName'},site.title);
    const when=atlasSvg('text',{class:'siteDate'},siteDate(site,c));
    const leader=atlasSvg('path',{stroke:'#edd295','stroke-width':1});
    g.append(leader,pin,label,when);
    g.battle={site,campaign:c};
    art.append(g);
    panel.marks.push({g,x,y,pin,label,when,leader,active:state.overview||site.last>=state.day});
  }
}

function positionBattles(panel,scale,blocked){
  if(!panel.svg.classList.contains('warMap')) return;
  const {x,y}=panel.svg.viewBox.baseVal;
  const width=panel.box.clientWidth,height=panel.box.clientHeight;
  for(const head of panel.svg.querySelectorAll('.arrowHead')){
    const size=Math.min(1/scale,Number(head.dataset.length)/30);
    head.setAttribute('transform',head.dataset.base+' scale('+size+')');
  }
  const marks=panel.marks;
  for(const m of marks){
    m.u=(m.x-x)*scale;m.v=(m.y-y)*scale;
    m.g.setAttribute('transform','translate('+m.x+' '+m.y+') scale('+1/scale+')');
    m.label.style.display=m.when.style.display='';
  }
  const free=(l,t,r,b)=>l>1&&t>1&&r<width-1&&b<height-1&&blocked.every(([a,u,c,v])=>l>=c||r<=a||t>=v||b<=u);
  const ordered=marks.slice().sort((a,b)=>Number(b.active)-Number(a.active));
  for(const m of ordered){
    const {g,u,v,pin,leader}=m;
    g.style.visibility='hidden';g.setAttribute('tabindex',-1);
    m.shown=false;
    if(u<0||u>width||v<0||v>height) continue;
    for(const [dx,dy] of [[0,0],[0,-30],[-30,0],[30,0],[0,30],[-28,-28],[28,-28],[-28,28],[28,28]]){
      const a=u+dx,b=v+dy;
      if(!free(a-13,b-13,a+13,b+13)) continue;
      pin.setAttribute('transform','translate('+dx+' '+dy+')');
      leader.setAttribute('d','M0 0L'+dx+' '+dy);
      g.style.visibility='visible';g.setAttribute('tabindex',0);
      m.shown=true;m.dx=dx;m.dy=dy;
      blocked.push([a-13,b-13,a+13,b+13]);break;
    }
  }
  for(const {u,v,dx,dy,shown,label,when} of ordered){
    const w=Math.max(label.getComputedTextLength(),when.getComputedTextLength())+4;
    label.style.display=when.style.display='none';
    if(!shown) continue;
    for(const [ox,oy] of [[16,0],[-w-16,0],[-w/2,-31],[-w/2,31]]){
      const l=u+dx+ox,t=v+dy+oy-15;
      if(!free(l,t,l+w,t+30)) continue;
      for(const [el,h] of [[label,-6],[when,8]]){
        el.style.display='';el.setAttribute('x',dx+ox+2);el.setAttribute('y',dy+oy+h);
      }
      blocked.push([l,t,l+w,t+30]);break;
    }
  }
  for(const label of panel.svg.querySelectorAll('.axisName')){
    const px=(Number(label.dataset.px)-x)*scale,py=(Number(label.dataset.py)-y)*scale;
    label.style.display='';
    label.style.fontSize=11/scale+'px';
    label.style.strokeWidth=3/scale;
    const half=label.getComputedTextLength()*scale/2+3;
    label.style.display='none';
    for(const dy of [-5,14,-20,28,-34]){
      const cy=py+dy;
      if(!free(px-half,cy-7,px+half,cy+7)) continue;
      label.setAttribute('y',y+cy/scale);
      label.style.display='';
      blocked.push([px-half,cy-7,px+half,cy+7]);break;
    }
  }
}
