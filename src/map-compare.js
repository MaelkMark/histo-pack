// The two dates share one camera, but retain independent country identities and warnings.
function compareMap(panel,data,state,geometry,clock,render){
  const {box,stage}=panel;
  const badge=node('div','compareBadge');
  const handle=node('div','compareHandle');
  handle.setAttribute('role','slider');
  handle.setAttribute('aria-label',tr('Határvonal mozgatása','Move comparison divider'));
  handle.setAttribute('aria-orientation','horizontal');
  handle.setAttribute('aria-valuemin',5);
  handle.setAttribute('aria-valuemax',95);
  handle.tabIndex=0;
  let fraction=.5;
  panel.resetComparison=()=>{fraction=.5};
  const grip=node('span');
  grip.innerHTML=down+down;
  handle.append(grip);
  const controls=node('div','compareTools');
  const title=tr('Összehasonlítás','Compare dates');
  const launch=action(title,()=>panel.popup(controls,launch),'mapCompareOpen');
  const close=()=>{state.compare=false;panel.dismiss();render()};
  const end=mapButton('xmark',tr('Összehasonlítás vége','End comparison'),close,'mapClose');
  const left=node('span','dateA'),right=node('span','dateB');
  const edit=action('',()=>panel.popup(controls,edit),'editCompare');
  edit.append(left,node('span','',' / '),right);
  badge.append(edit,end);
  const heading=node('div','mapHead ey',title);
  heading.append(mapButton('xmark',tr('Bezárás','Close'),()=>panel.dismiss(),'mapClose'));
  const fields=node('div','compareFields');
  function input(label){
    const wrapper=node('label','ey',label);
    const field=node('input');
    field.type='date';field.required=true;field.min=data.first;field.max=data.last;
    const shortcuts=mapDateSelect(data,day=>{field.value=day;shortcuts.selectDate(day)},label);
    field.oninput=()=>shortcuts.selectDate(field.value);
    field.sync=()=>shortcuts.selectDate(field.value);
    const column=node('div','compareColumn');
    wrapper.append(field);column.append(wrapper,shortcuts);fields.append(column);
    return field;
  }
  const a=input(tr('Bal oldal','Left')),b=input(tr('Jobb oldal','Right'));
  function apply(){
    if(!a.reportValidity()||!b.reportValidity()) return;
    clock.stop();state.clearScene();state.overview=false;
    const campaign=campaignAt(b.value,state)||campaignAt(a.value,state);
    if(!campaignAt(b.value,state)) state.limited=false;
    if(!state.compare||campaign) for(const map of panel.siblings){
      if(campaign) map.camera.focus(...geometry.project(campaign.focus),campaign.focus[2]);
      else map.camera.focus(450,geometry.height/2,1);
    }
    state.leftDay=a.value;state.day=b.value;state.compare=true;
    panel.dismiss();render();
  }
  controls.append(heading,fields,action(tr('Dátumok összevetése','Compare selected dates'),apply,'chip applyCompare'));
  for(const preset of data.presets) controls.append(action(preset[uiLang],()=>{
    a.value=preset.a;b.value=preset.b;apply();
  },'preset'));
  badge.hidden=controls.hidden=handle.hidden=true;
  box.append(controls,badge,handle);
  const peerStage=node('div','peerMap');
  function sync(){
    if(!panel.peer) return;
    const pos=fraction*100;
    panel.peer.svg.setAttribute('viewBox',panel.svg.getAttribute('viewBox'));
    panel.svg.style.clipPath='inset(0 0 0 '+pos+'%)';
    peerStage.style.clipPath='inset(0 '+(100-pos)+'% 0 0)';
    handle.style.left=pos+'%';
    handle.setAttribute('aria-valuenow',Math.round(pos));
  }
  panel.syncView=sync;
  function move(pos){
    fraction=clamp(pos,.05,.95);
    panel.hideTip();panel.camera.paint();
  }
  function drag(e){
    const r=box.getBoundingClientRect();
    move((e.clientX-r.left)/r.width);
  }
  handle.onpointerdown=e=>{
    if(e.button!==0) return;
    handle.setPointerCapture(e.pointerId);drag(e);
  };
  handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId)) drag(e)};
  handle.onkeydown=e=>{
    const v={ArrowLeft:fraction-.025,ArrowRight:fraction+.025,Home:.05,End:.95}[e.key];
    if(v!==undefined){e.preventDefault();move(v)}
  };
  handle.ondblclick=()=>move(.5);
  panel.updateCompare=()=>{
    badge.hidden=handle.hidden=!state.compare;
    if(controls.hidden){
      a.value=state.leftDay||data.presets[0]?.a||data.first;
      b.value=state.day;
      a.sync();b.sync();
    }
    if(!state.compare){
      peerStage.remove();panel.peer=null;panel.clip=null;
      panel.svg.style.clipPath='';
      return false;
    }
    left.textContent=mapStamp(state.leftDay);right.textContent=mapStamp(state.day);
    panel.clip=()=>[0,0,fraction*box.clientWidth+4,box.clientHeight];
    const peer=panel.peer??={box,stage:peerStage,key:panel.key+'-before',
      clip:()=>[fraction*box.clientWidth-4,0,box.clientWidth,box.clientHeight]};
    peer.state={...state,day:state.leftDay};
    const changed=drawCountries(peer,data,peer.state,geometry);
    if(peerStage.parentNode!==stage) stage.append(peerStage);
    sync();
    return changed;
  };
  return launch;
}
