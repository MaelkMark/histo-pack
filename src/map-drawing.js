function mapColor(data,state,r) {
  const style=data.style||{};
  const group=style.alliances?.find(a=>a.from<=state.day && state.day.slice(0,7)<a.untilMonth && a.members.includes(r.id));
  const focus=r.id===style.focus;
  const individual=style.countries?.[r.id]||'#655e50';
  const base=data.generic?(group?.color||'#686859'):(focus?individual:group?.color||'#69794e');
  const neutral=state.scheme==='neutral';
  return {focus:focus&&!neutral,group:group?.[uiLang], allianceLabels:group?.labels?.[r.id]||[],
    color:neutral?'#686859':state.scheme==='countries'?individual:base};
}

// Parsing a border outline is slow, so each panel keeps its path elements between redraws.
function outline(panel,layer,d,attrs){
  // One map per layer: joining the layer name to the long outline would rehash it every time.
  const pools=panel.outlines??={}, pool=pools[layer]??=new Map();
  let path=pool.get(d);
  if(!path) pool.set(d,path=atlasSvg('path',{d,'fill-rule':'evenodd'}));
  for(const [name,value] of Object.entries(attrs)) path.setAttribute(name,value);
  return path;
}

// Measuring text forces a layout; between the label moves that means one layout per label.
const textWidths=new Map();
function textWidth(label){
  const key=label.getAttribute('class')+phone.matches+label.textContent;
  let width=textWidths.get(key);
  if(!width) textWidths.set(key,width=label.getComputedTextLength());
  return width;
}

function drawCountries(panel,data,state,geometry) {
  const {stage,key}=panel;
  const rows=state.locator?[]:geometry.active(state.day,state.raw);
  const groups=data.style?.alliances?.filter(a=>a.from<=state.day && state.day.slice(0,7)<a.untilMonth);
  const war=activeWar(state);
  const styleKey=[state.participants,state.overview,state.limited,war?state.day:'',...state.off,state.scene?.key,state.scene?.day===state.day,state.day<'1918-10-28',state.compare,state.cities,state.transfers,state.modern,state.routes,state.locator,state.raw,state.names,state.scheme,groups?.map(g=>data.style.alliances.indexOf(g))].join('/');
  if(styleKey===panel.styleKey && panel.rows.length===rows.length && rows.every((r,i)=>panel.rows[i]===r)){
    panel.svg.setAttribute('aria-label',mapName+' · '+state.day);
    return false;
  }
  panel.styleKey=styleKey;
  const svg=atlasSvg('svg',{viewBox:'0 0 900 '+geometry.height,role:'group',
    'aria-label':mapName+' · '+state.day});
  if(war) svg.classList.add('warMap');
  const pattern=atlasSvg('pattern',{id:key,width:10,height:10,patternUnits:'userSpaceOnUse'});
  pattern.append(atlasSvg('path',{d:'M0 10L10 0',stroke:'#e0b85c','stroke-width':3}));
  svg.append(pattern);
  if(!state.locator) for(const r of geometry.active(data.first,false)) {
    svg.append(outline(panel,'missing',r.d,{fill:'url(#'+key+')','pointer-events':'none'}));
  }
  const countries=rows.map(r=>({...r,...mapColor(data,state,r)}));
  for(const r of countries.slice().sort((a,b)=>Number(a.focus)-Number(b.focus))){
    const path=outline(panel,'land',r.d,{'data-id':r.id,fill:r.color,
      class:r.focus?'land focusLand':'land',tabindex:0,role:'button',
      'aria-label':r[uiLang],'vector-effect':'non-scaling-stroke'});
    svg.append(path);
  }
  if(state.participants && state.scene){
    for(const [role,width,opacity] of [['activeCountries',3,.35],['relatedCountries',1,.20]]){
      const ids=state.scene[role];
      if(!ids?.length) continue;
      const id=key+'-'+role;
      const stripes=atlasSvg('pattern',{id,class:'eventStripes',width:14,height:14,patternUnits:'userSpaceOnUse'});
      stripes.append(atlasSvg('rect',{width,height:14,fill:'white',opacity}));
      svg.append(stripes);
      for(const r of countries) if(ids.includes(r.id)){
        svg.append(outline(panel,role,r.d,{fill:'url(#'+id+')',
          'data-participant':r.id,'pointer-events':'none'}));
      }
    }
  }
  const labels=[];
  if(state.names) for(const r of countries){
    const {x,y,score}=r.label;
    if(!score) continue;
    const name=r.id==='shs'?tr('SHS Királyság','Kingdom of SCS'):r[uiLang];
    const label=atlasSvg('text',{x,y,'font-size':16,class:r.focus?'focusName':'placeName'},r.focus?name.toLocaleUpperCase(topic.lang):name);
    svg.append(label);
    labels.push({label,name,slots:r.label.slots,focus:r.focus});
  }
  stage.replaceChildren(svg);
  Object.assign(panel,{svg,labels,rows,countries});
  if(data.edition) sceneGraphics(panel,data,state,geometry);
  return true;
}

function sizeMapLabels(panel,scale) {
  const {box,svg}=panel;
  // Keep the stripe pitch in screen pixels as the camera moves.
  for(const stripes of svg.querySelectorAll('.eventStripes')){
    stripes.setAttribute('patternTransform','scale('+1/scale+') rotate(45)');
  }
  const {x,y}=svg.viewBox.baseVal;
  const w=box.clientWidth,h=box.clientHeight;
  const blocked=[...box.querySelectorAll('.mapTime,.mapTools,.mapLegend,.mapZoom,.compareBadge,.compareHandle,.locatorBadge,.warCaption,.warLegend')]
    .filter(el=>el.offsetWidth).map(el=>[el.offsetLeft-4,el.offsetTop-4,el.offsetLeft+el.offsetWidth+4,el.offsetTop+el.offsetHeight+4]);
  if(panel.clip) blocked.push(panel.clip());
  positionBattles(panel,scale,blocked);
  placeLabels(panel,scale,blocked);
  for(const item of panel.labels){
    const capitalized=item.focus&&scale>=.4;
    if(item.capitalized!==capitalized){
      item.capitalized=capitalized;
      item.label.textContent=capitalized?item.name.toLocaleUpperCase(topic.lang):item.name;
      item.label.style.display='';
      item.label.setAttribute('font-size',16);
      item.width=null;
    }
  }
  for(const item of panel.labels) item.width??=textWidth(item.label)/16;
  for(const {label,slots,focus,width} of panel.labels.slice().sort((a,b)=>Number(b.focus)-Number(a.focus))) {
    let best=null;
    for(const slot of slots){
      const top=(slot.y-y)*scale;
      const left=Math.max(4,(slot.left-x)*scale),right=Math.min(w-4,(slot.right-x)*scale);
      if(right<=left||top<2||top>h-2) continue;
      let segments=[[left,right]];
      for(const [a,b,c,d] of blocked) {
        if(top+13<b||top-13>d) continue;
        segments=segments.flatMap(([l,r])=>c<=l||a>=r?[[l,r]]:[[l,a],[c,r]].filter(([u,v])=>v>u));
      }
      for(const [l,r] of segments){
        const px=Math.min(focus?21:17,(r-l-5)/width);
        if(px<9.5||top<px*.7+2||top>h-px*.7-2) continue;
        const center=(l+r)/2;
        const score=px*20+Math.min(450,r-l)-Math.abs(top-h/2)*.1;
        if(!best||score>best.score) best={center,top,px,score};
      }
    }
    label.style.display=best?'':'none';
    if(!best) continue;
    const {center,top,px}=best;
    label.setAttribute('x',x+center/scale);
    label.setAttribute('y',y+top/scale);
    label.setAttribute('font-size',px/scale);
    label.setAttribute('stroke-width',3/scale);
    blocked.push([center-width*px/2-3,top-px*.6,center+width*px/2+3,top+px*.6]);
  }
}
