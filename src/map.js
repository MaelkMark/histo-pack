import "./war-icons.js";
import "./campaign.js";
import "./collapse.js";
import "./map-prefs.js";
import "./map-fullscreen.js";
import "./map-drawing.js";
import "./map-scenes.js";
import "./map-compare.js";
import "./map-info.js";
import "./map-time.js";
import "./map-controls.js";
import "./map-camera.js";
import "./map-reveal.js";

function mountMap(data) {
  const geometry=atlasGeometry(data);
  const prefs=mapPreferences();
  mountMapGroup(data,geometry,'.map',true,prefs);
  for(const holder of root.querySelectorAll('.battleHolder')){
    mountMapGroup(data,geometry,'#'+holder.id,false)('event:'+holder.dataset.event);
  }
  root.bookScene=mountMapGroup(data,geometry,'.bookMap',false,prefs);
  playKey();
}

// Space plays and pauses the map in view. Controls outside the map and timeline keep their own use of it.
function playKey(){
  document.addEventListener('keydown',e=>{
    if(e.key!==' '||e.defaultPrevented||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey) return;
    const view=root.querySelector('article:not([hidden])'), target=e.target;
    if(!view||!(target instanceof Element)||document.querySelector('dialog:modal')) return;
    if(target.isContentEditable||target.closest('input:not(.mapSlider),textarea,select')) return;
    if(target.closest('button,a,summary,[role=button],[role=option],[role=separator]')
      &&!target.closest('.mapPlay,.mark,[role=tab]')) return;
    // In the textbook space scrolls the text, unless the map has the focus.
    if(view.id==='view3'&&!target.closest('.bookMap')) return;
    const play=view.querySelector('.map .mapPlay, .bookMap .mapPlay');
    if(!play?.closest('.mapViewport').offsetHeight) return;
    e.preventDefault();
    play.click();
  });
}

function mountMapGroup(data,geometry,selector,lockable,prefs){
  const names=new Set((data.style?.alliances||[]).map(group=>group[uiLang]).filter(Boolean));
  const scheme=names.size>1?'alliances':'countries';
  const state={day:data.initial,raw:!data.adjusted&&!data.generic,names:true,legend:null,slider:null,scheme};
  Object.assign(state,{participants:true,military:true,limited:false,off:new Set(),cities:true,routes:true,transfers:true,modern:false,compare:false,legendOpen:true,warOpen:true,legendHeight:null});
  const panels=[];
  const clock=mapPlayback(data,state,panels,render);
  if(data.edition) sceneController(data,geometry,state,panels,clock,render);
  const defaults={...state};
  // Turning the battle layer on shows the selected war as choosing its event would.
  function setMilitary(on){
    clock.stop();
    state.military=on;
    const campaign=topic.campaigns?.[state.war];
    if(!on) state.limited=state.overview=false;
    else if(campaign&&!state.compare){
      if(state.day<campaign.stages[0][0]||state.day>campaign.stages.at(-1)[0]) state.day=campaign.stages[0][0];
      state.limited=true;
      state.overview=!!state.scene;
    }
  }
  function apply(name,value){
    if(state.overrides) delete state.overrides[name];
    if(name==='military') setMilitary(value);
    else state[name]=value??defaults[name];
  }
  function redraw(){
    render();
    for(const panel of panels) panel.camera.paint();
  }
  function follow(name,value){apply(name,value);redraw()}
  if(prefs){
    Object.assign(state,prefs.saved);
    if(!data.adjusted) state.raw=defaults.raw;
    prefs.join(follow);
  }
  state.remember=(name,value)=>{
    follow(name,value);
    prefs?.set(name,value,follow);
  };
  function render(){
    for(const panel of panels) {
      panel.hideTip();
      const sliderChanged=panel.timeBar.hidden===panel.visible('slider');
      panel.time();
      if(panel.main) panel.box.closest('article').timeline?.markDate(atlasDate(state.day));
      const changed=drawCountries(panel,data,state,geometry);
      const peerChanged=panel.updateCompare?.();
      panel.locator.hidden=!state.locator;
      if(state.locator) panel.locator.textContent=tr('Sematikus helyszín · nincs határadat','Schematic locator · no border data')+' · '+atlasDate(state.scene.date);
      if(changed||peerChanged) updateMapLegend(panel,state);
      const visibilityChanged=panel.legend.hidden===panel.visible('legend');
      panel.warControls?.();
      panel.menus(changed);
      if(changed||visibilityChanged||sliderChanged||peerChanged) panel.camera.paint();
    }
  }
  for(const holder of root.querySelectorAll(selector)){
    const box=node('div','mapViewport');
    const stage=node('div','mapCanvas');
    box.append(stage);
    holder.append(box);
    const panel={box,stage,key:'missing-'+(holder.id||holder.closest('article').id),stop:clock.stop,lockable,
      main:!holder.dataset.event};
    mapCountryInfo(panel,data,state);
    panel.home=()=>state.homeView;
    panel.camera=mapCamera(panel,geometry.height);
    panel.siblings=panels;
    panel.locator=node('div','locatorBadge');
    box.append(panel.locator);
    if(data.presets?.length) panel.compareButton=compareMap(panel,data,state,geometry,clock,render);
    mapMenus(panel,data,state,render);
    mapTimeBar(panel,data,state,clock);
    if(topic.campaigns) campaignControls(panel,state,clock,render);
    panel.visible=key=>state[key]??!panel.small;
    if(holder.dataset.event){
      holder.closest('.insert').resetInsert=()=>{
        clock.stop();
        state.clearScene();
        Object.assign(state,defaults,{off:new Set(),overrides:{}});
        delete state.leftDay;
        panel.resetComparison?.();
        panel.styleKey=null;
        state.selectScene('event:'+holder.dataset.event);
      };
    }
    new ResizeObserver(()=>{
      if(!box.offsetHeight){panel.dismiss();panel.hideTip();if(holder.dataset.event) clock.stop();return}
      const small=box.clientWidth<420||box.clientHeight<260;
      if(small!==panel.small){
        panel.small=small;
        render();
        panel.camera.paint();
      }
    }).observe(box);
    panels.push(panel);
    holder.countryMap=countryMap(data,geometry,state,panel,clock);
  }
  if(data.edition && lockable && topic.records){
    root.showEventMap=state.selectScene;
    state.selectScene(topic.start?'event:'+topic.start:recordsOf('event')[0]);
  }else render();
  document.fonts.ready.then(()=>{
    textWidths.clear();
    for(const panel of panels) panel.styleKey=null;
    render();
  });
  return state.selectScene;
}
