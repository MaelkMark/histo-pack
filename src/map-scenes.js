// Scene-specific layer choices are temporary. An explicit user change wins.
function sceneController(data,geometry,state,panels,clock,render){
  const [west,south,east,north]=data.bounds;
  const inside=([x,y])=>x>=west && x<=east && y>=south && y<=north;
  state.overrides={};
  state.clearScene=()=>{
    Object.assign(state,state.overrides);
    state.overrides={};
    state.scene=null;
    state.locator=false;
  };
  // keep: apply the new date, borders and layers, but leave the camera where the reader put it.
  state.selectScene=(key,keep=false)=>{
    const wasLocator=state.locator, compare=keep&&state.compare;
    clock.stop();
    state.clearScene();
    state.compare=compare;
    const event=topic.records[key];
    const scene=topic.scenes?.[key.slice(6)]||{};
    const date=scene.date||atlasDay(event.date);
    const day=date.length===4?date+'-01-01':date.length===7?date+'-01':date;
    state.day=day<data.first?data.first:day>data.last?data.last:day;
    state.scene={...scene,key,day,date};
    state.war=key.slice(6);
    const campaign=topic.campaigns?.[state.war];
    // A battle layer the reader switched off stays off; the battle button brings it back.
    state.limited=state.overview=!!campaign&&state.military;
    const points=(scene.places||[]).map(id=>data.places[id]).filter(Boolean);
    let fitted;
    if(points.length){
      const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
      const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),t=Math.max(...ys);
      const span=Math.max((r-l)/(east-west),(t-b)/(north-south));
      fitted=[(l+r)/2,(b+t)/2,clamp(.58/span,1,clamp((east-west)/12,2,32))];
    }
    const focus=campaign?.focus||scene.focus||fitted||data.defaultFocus||[(west+east)/2,(south+north)/2,1];
    state.locator=!inside(focus)||day!==state.day||!geometry.active(day,state.raw).length;
    state.scene.focus=focus;
    for(const [k,v] of Object.entries(scene.layers||{})){
      state.overrides[k]=state[k];
      state[k]=v;
    }
    const [x,y]=geometry.project(focus);
    // Where the reset button returns to; it outlives the scene, so it still works after the date has moved.
    state.homeView=state.locator?[450,geometry.height/2,1]:[x,y,focus[2]];
    for(const panel of panels) {
      const hold=keep||panel.locked;
      panel.dismiss();
      // The schematic locator needs its own framing; the reader's view returns afterwards.
      if(state.locator){
        if(!hold) delete panel.kept;
        else if(!wasLocator) panel.kept=panel.camera.view();
        panel.camera.focus(450,geometry.height/2,1);
      }else{
        if(hold&&panel.kept) panel.camera.focus(...panel.kept);
        else if(!hold||wasLocator) panel.camera.focus(x,y,focus[2]);
        delete panel.kept;
      }
    }
    render();
    for(const panel of panels) panel.camera.paint();
  };
}

function sceneGraphics(panel,data,state,geometry) {
  const {svg,key}=panel;
  const overlay=atlasSvg('g',{class:'sceneArt','pointer-events':'none'});
  panel.marks=[];
  panel.points=[];
  panel.extras=[];
  const edited=!state.raw;
  const prewar=edited && state.day<'1918-10-28' && !!data.regionPaths.hu1910;
  const event=state.scene;
  const route=event?.arrows?.length && state.routes && event.day===state.day;
  const losses=event?.losses && data.regionPaths.hu1921 && state.transfers && !state.compare && event.day===state.day;
  const region=name=>geometry.paths(name);
  if(!state.locator){
    if(prewar){
      overlay.append(atlasSvg('path',{d:region('hu1910'),class:'historicLine','vector-effect':'non-scaling-stroke'}));
      panel.extras.push(['historic',tr('Magyarország · 1910','Hungary · 1910')]);
    }
    if(losses){
      const mask=atlasSvg('mask',{id:key+'-loss',maskUnits:'userSpaceOnUse',x:0,y:0,width:900,height:geometry.height});
      mask.append(atlasSvg('path',{d:region('hu1910'),fill:'white'}),atlasSvg('path',{d:region('hu1921'),fill:'black'}));
      const pattern=atlasSvg('pattern',{id:key+'-stripes',width:15,height:15,patternUnits:'userSpaceOnUse'});
      pattern.append(atlasSvg('path',{d:'M0 0L15 15',stroke:'#e8bd66','stroke-width':1.6}));
      overlay.append(mask,pattern,atlasSvg('rect',{width:900,height:geometry.height,fill:'url(#'+key+'-stripes)',mask:'url(#'+key+'-loss)',class:'lostArea'}));
      overlay.append(atlasSvg('path',{d:region('hu1921'),class:'treatyLine','vector-effect':'non-scaling-stroke'}));
      panel.extras.push(['lost',tr('Elcsatolt terület · 1910 → 1921','Territory lost · 1910 → 1921')]);
    }
    if(state.modern&&data.regionPaths.hu2019){
      overlay.append(atlasSvg('path',{d:region('hu2019'),class:'modernLine','vector-effect':'non-scaling-stroke'}));
      panel.extras.push(['modern',tr('Magyarország · 2019','Hungary · 2019')]);
    }
  }
  const ids=event?.places||data.defaultPlaces||[];
  const places=ids.map(id=>data.places[id]).filter(Boolean);
  let project=p=>geometry.project([p.x,p.y]);
  if(state.locator){
    const [x,y]=event.focus;
    const cos=Math.cos(y*Math.PI/180);
    const extent=Math.max(.01,...places.map(p=>Math.max(Math.abs(p.x-x)*cos,Math.abs(p.y-y))));
    project=p=>[450+300*(p.x-x)*cos/extent,geometry.height/2-300*(p.y-y)/extent];
    overlay.append(atlasSvg('path',{class:'locatorGrid',d:'M450 80V'+(geometry.height-80)+' M90 '+geometry.height/2+'H810'}));
    if(!places.length) places.push({x,y,hu:topic.records[event.key].title,en:topic.records[event.key].title});
  }
  if(route){
    const marker=atlasSvg('marker',{id:key+'-arrow',orient:'auto',markerWidth:6,markerHeight:6,refX:6,refY:3});
    marker.append(atlasSvg('path',{d:'M0 0L6 3L0 6Z',fill:'#f7a58d'}));
    overlay.append(marker);
    for(const ids of event.arrows){
      const pts=ids.map(id=>project(data.places[id]));
      overlay.append(atlasSvg('polyline',{points:pts.map(p=>p.join(',')).join(' '),class:'routeArrow',
        'marker-end':'url(#'+key+'-arrow)','vector-effect':'non-scaling-stroke'}));
    }
    panel.extras.push(['route',tr('Hadmozdulat · sematikus','Advance · schematic')]);
  }
  svg.append(overlay);
  const campaign=activeWar(state);
  if(campaign){
    drawCampaign(panel,campaign,state,geometry);
    return;
  }
  if(state.cities||state.locator) for(const place of places) {
    const [x,y]=project(place);
    const city=atlasSvg('g',{class:'mapCity',tabindex:0,role:'img','aria-label':place[uiLang]});
    const label=atlasSvg('text',{class:'cityName','font-size':14},place[uiLang]);
    city.append(atlasSvg('circle',{r:5}),label);
    city.place=place;
    svg.append(city);
    panel.points.push({x,y,city,label});
  }
}

// City text stays at screen size and yields to controls, earlier labels and other city dots.
function placeLabels(panel,scale,blocked) {
  const {x,y}=panel.svg.viewBox.baseVal;
  const w=panel.box.clientWidth,h=panel.box.clientHeight;
  const points=panel.points||[];
  for(const p of points){
    p.cx=(p.x-x)*scale;p.cy=(p.y-y)*scale;
    p.city.setAttribute('transform','translate('+p.x+' '+p.y+') scale('+1/scale+')');
    p.label.style.display='';
  }
  for(const p of points){
    const {cx,cy,label,city}=p;
    const visible=cx>=0&&cy>=0&&cx<=w&&cy<=h&&!blocked.some(([a,u,c,v])=>cx>a&&cx<c&&cy>u&&cy<v);
    city.style.visibility=visible?'visible':'hidden';
    city.setAttribute('tabindex',visible?0:-1);
    if(!visible){label.style.display='none';continue}
    const width=textWidth(label)+4;
    let found=false;
    for(const [dx,dy] of [[10,0],[-10-width,0],[-width/2,-17],[-width/2,17]]){
      const l=cx+dx,r=l+width,t=cy+dy-10,b=t+20;
      if(l<3||r>w-3||t<3||b>h-3||blocked.some(([a,u,c,v])=>a<r&&c>l&&u<b&&v>t)) continue;
      if(points.some(q=>q!==p&&q.cx>l-6&&q.cx<r+6&&q.cy>t-6&&q.cy<b+6)) continue;
      label.setAttribute('x',dx+2);label.setAttribute('y',dy);
      blocked.push([l,t,r,b]);found=true;break;
    }
    if(!found) label.style.display='none';
    blocked.push([cx-6,cy-6,cx+6,cy+6]);
  }
}
