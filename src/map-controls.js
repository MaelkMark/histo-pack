function mapButton(icon,label,fn,cls) {
  const button=action('',fn,cls);
  button.innerHTML=icon==='reset'?resetIcon:mapIcons[icon];
  button.title=label;
  button.setAttribute('aria-label',label);
  return button;
}

function mapMenus(panel,data,state,render) {
  const {box}=panel;
  let active,trigger;
  panel.dismiss=()=>{
    if(!active) return;
    panel.closeDates();
    scheme.close();
    active.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    active=null;
  };
  panel.popup=(sheet,button)=>{
    const same=active===sheet;
    panel.dismiss();
    if(same) return;
    panel.stop();
    panel.hideTip();
    active=sheet;trigger=button;
    button.setAttribute('aria-expanded','true');
    sheet.hidden=false;sheet.scrollTop=0;
    if(sheet.matches('.mapPicker')) sheet.firstChild.focus();
  };
  document.addEventListener('pointerdown',e=>{
    if(active && !active.contains(e.target) && !trigger.contains(e.target)) panel.dismiss();
  });
  box.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.stopPropagation();
      panel.hideTip();
      if(active){panel.dismiss();trigger.focus()}
    }
  });
  const settings=node('div','mapSettings');
  const report=node('div','mapSources');
  report.hidden=settings.hidden=true;
  const title=tr('Térkép beállításai','Map settings');
  const toggle=mapButton('sliders',title,()=>panel.popup(settings,toggle),'mapSettingsButton');
  toggle.setAttribute('aria-expanded','false');
  const info=tr('Források és pontosság','Sources & accuracy');
  const warning=mapButton('triangle-exclamation',info,()=>panel.popup(report,warning),'mapWarning');
  function heading(label){
    const row=node('div','mapHead ey',label);
    row.append(mapButton('xmark',tr('Bezárás','Close'),()=>{panel.dismiss();trigger.focus()},'mapClose'));
    return row;
  }
  function option(label,key){
    const btn=action(label,()=>state.remember(key,btn.getAttribute('aria-checked')!=='true'),'mapOption');
    btn.insertAdjacentHTML('afterbegin',checkIcon);
    btn.setAttribute('role','checkbox');
    btn.dataset.option=key;
    return btn;
  }

  const schemes=tr(['Szövetségek','Országok','Semleges'],['Alliances','Countries','Neutral']);
  const scheme=choiceMenu(tr('Színezés','Coloring'),['alliances','countries','neutral'].map((id,i)=>[id,schemes[i]]),
    state.scheme,value=>state.remember('scheme',value));
  scheme.classList.add('mapScheme');
  const sources=action(info,()=>panel.popup(report,toggle),'mapSourceLink');
  const raw=option(tr('Eredeti adatok','Original data'),'raw');
  raw.hidden=!data.adjusted;
  settings.append(heading(title),node('div','ey',tr('Színezés','Coloring')),scheme,
    node('div','ey',tr('Megjelenítés','Display')),option(tr('Országnevek','Country names'),'names'),
    option(tr('Jelmagyarázat','Legend'),'legend'),option(tr('Dátumcsúszka','Date slider'),'slider'),raw,sources);
  if(data.edition){
    settings.querySelector('.mapHead').after(node('div','ey',tr('Rétegek','Layers')),
      option(tr('Érintett országok','Event countries'),'participants'),
      option(tr('Városok','Cities'),'cities'),option(tr('Hadmozdulatok','Campaign arrows'),'routes'),
      option(tr('Elcsatolt területek','Transferred territories'),'transfers'),
      option(tr('Magyar határ · 2019','Hungarian border · 2019'),'modern'));
    if(topic.campaigns) settings.insertBefore(option(tr('Hadtérkép','Military map'),'military'),sources);
    if(panel.compareButton) settings.insertBefore(panel.compareButton,sources);
  }
  const speedLabel=tr('Lejátszási sebesség','Playback speed');
  const speed=node('input','mapSpeed');
  speed.type='range';speed.min=0;speed.max=45;speed.step=1;
  speed.setAttribute('aria-label',speedLabel);
  function syncSpeed(){
    speed.value=(5000-state.delay)/100;
    speed.style.setProperty('--played',100*speed.valueAsNumber/45+'%');
    speed.setAttribute('aria-valuetext',state.delay+tr(' ms lépésenként',' ms per step'));
  }
  panel.syncSpeed=syncSpeed;
  speed.oninput=()=>{
    state.delay=5000-speed.valueAsNumber*100;
    for(const sibling of panel.siblings) sibling.syncSpeed();
  };
  speed.onchange=()=>state.remember('delay',state.delay);
  const group=node('label','ey',speedLabel);
  group.append(speed);
  (panel.compareButton||sources).before(node('hr'),group,node('hr'));
  if(panel.compareButton) sources.before(node('hr'));
  const detail=node('div','mapSourceBody');
  report.append(heading(info),detail);
  const legend=node('div','mapLegend');
  const legendHead=action(tr('Jelmagyarázat','Legend'),()=>state.remember('legendOpen',!state.legendOpen),'legendHead');
  legendHead.insertAdjacentHTML('beforeend',down);
  const rows=node('div','mapLegendRows');
  const edge=node('div','mapLegendEdge');
  edge.setAttribute('role','separator');
  edge.setAttribute('aria-label',tr('Jelmagyarázat magassága','Legend height'));
  edge.setAttribute('aria-orientation','horizontal');
  function resize(height){
    if(legend.offsetHeight<1) return;
    const floor=54;
    const max=Math.max(floor,Math.floor(legend.getBoundingClientRect().bottom-box.getBoundingClientRect().top-12));
    legend.style.setProperty('--legend-height',clamp(height,floor,max)+'px');
    edge.setAttribute('aria-valuenow',legend.offsetHeight);
    edge.setAttribute('aria-valuemin',Math.min(floor,legend.offsetHeight));
    edge.setAttribute('aria-valuemax',Math.max(max,legend.offsetHeight));
    panel.hideTip();
    panel.camera.paint();
  }
  const keepHeight=()=>state.remember('legendHeight',parseFloat(legend.style.getPropertyValue('--legend-height')));
  let drag;
  edge.onpointerdown=e=>{
    if(e.button!==0) return;
    e.preventDefault();
    edge.setPointerCapture(e.pointerId);
    drag={y:e.clientY,height:legend.offsetHeight};
  };
  edge.onpointermove=e=>{
    if(edge.hasPointerCapture(e.pointerId)) resize(drag.height+drag.y-e.clientY);
  };
  edge.onpointerup=()=>{if(legend.offsetHeight!==drag.height) keepHeight()};
  edge.onkeydown=e=>{
    const height=legend.offsetHeight;
    if(e.key==='ArrowUp') resize(height+16);
    else if(e.key==='ArrowDown') resize(height-16);
    else if(e.key==='Home') reset();
    else return;
    e.preventDefault();
    if(e.key!=='Home') keepHeight();
  };
  function reset(){state.remember('legendHeight',undefined)}
  edge.ondblclick=reset;
  edge.tabIndex=0;
  legend.append(edge,legendHead,rows);
  Object.assign(panel,{legend,legendRows:rows});
  const tools=node('div','mapTools');
  // Battle maps inside the textbook have their own enlarge button and are always about one war.
  const battle=panel.main&&mapButton('explosion','',()=>state.remember('military',!activeWar(state)),'mapBattleButton');
  tools.append(warning);
  if(battle) tools.append(battle);
  tools.append(toggle);
  if(panel.main) tools.append(fullscreenButton(panel));
  box.append(legend,tools,settings,report);
  panel.menus=changed=>{
    syncSpeed();
    scheme.setValue(state.scheme);
    scheme.firstChild.disabled=!!state.locator;
    for(const btn of settings.querySelectorAll('.mapOption')){
      const key=btn.dataset.option;
      btn.setAttribute('aria-checked',panel.visible(key));
      btn.hidden=(key==='military'&&!activeWar({...state,military:true})&&!(state.compare&&campaignAt(state.leftDay,state)))||
        (key==='raw'&&!data.adjusted)||(key==='routes'&&!state.scene?.arrows?.length)||
        (key==='modern'&&!data.regionPaths.hu2019)||
        (key==='transfers'&&!state.scene?.losses)||(state.locator&&['participants','modern','names','legend','raw','cities'].includes(key));
    }
    legend.hidden=!panel.visible('legend');
    const fold=()=>legend.classList.toggle('folded',!state.legendOpen);
    // Only a change the reader makes moves; the first drawing is simply in place.
    if(legend.open===undefined||legend.open===state.legendOpen) fold();
    else glide(legend,fold,()=>panel.camera.paint());
    legend.open=state.legendOpen;
    legendHead.setAttribute('aria-expanded',state.legendOpen);
    if(state.legendHeight) legend.style.setProperty('--legend-height',state.legendHeight+'px');
    else legend.style.removeProperty('--legend-height');
    if(battle){
      // state.war is the selected event, which stays selected while the date slider moves.
      battle.hidden=!topic.campaigns?.[state.war];
      const on=!!activeWar(state);
      const text=on?tr('Hadtérkép kikapcsolása','Hide battle map'):tr('Hadtérkép megjelenítése','Show battle map');
      battle.setAttribute('aria-pressed',on);
      battle.title=text;
      battle.setAttribute('aria-label',text);
    }
    const note=state.locator?tr('A helyszín az atlaszon kívül esik.','Outside atlas coverage.'):mapNote(data,state);
    warning.hidden=!note;
    warning.title=note;
    warning.setAttribute('aria-label',info+': '+note);
    box.classList.toggle('rawLayer',state.raw);
    const summary=node('p','mapNote',(state.raw?tr('Eredeti adatok','Original data'):tr('Közelítő határok','Approximate borders'))+' · '+atlasDate(state.day)+' · '+note);
    if(!changed && !state.compare && detail.dataset.day===state.day) return;
    detail.dataset.day=state.day;
    detail.replaceChildren(summary,atlasReport(data,panel.rows,state.day,state.raw));
    if(activeWar(state)||panel.peer&&activeWar(panel.peer.state)) detail.prepend(node('p','mapNote',tr('A nyilak a hadművelet irányát, nem napi helyzetet vagy létszámot jelölnek. A politikai háttér nem mutatja a megszállási övezeteket. A halvány jelek lezárult események.','Arrows show general directions, not daily positions or strength. Political borders do not show occupation zones. Faded symbols mark past events.')));
    if(state.locator) detail.prepend(node('p','mapNote',tr('A pontok egymáshoz viszonyított helyzete látható, országhatárok nélkül.','Only relative locations are shown; no borders are inferred.')));
    if(panel.peer){
      const other=node('details');
      other.append(node('summary','',tr('Bal oldal','Left')+' · '+state.leftDay),
        node('p','mapNote',mapNote(data,panel.peer.state)),atlasReport(data,panel.peer.rows,state.leftDay,state.raw));
      detail.prepend(other);
    }
    for(const group of data.style?.alliances||[]){
      const period=atlasDate(group.from)+' – '+atlasDate(group.untilMonth);
      detail.append(node('p','mapNote',group[uiLang]+' · '+period+tr(
        ' · A felbomlás hónapjától már nincs közös színezés. A színek nem az összes szövetséget jelölik.',
        ' · Group coloring ends at the start of the dissolution month. Not all alliances are shown.')));
    }
  };
}
