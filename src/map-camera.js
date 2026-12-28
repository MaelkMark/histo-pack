// Store the center in projected coordinates so a new date never resets the camera.
function mapCamera(panel,height) {
  const {stage,box}=panel;
  let zoom=1,cx=450,cy=height/2,scale=1,base=1,drag=null,pending,frame=0,flight=0;
  const halt=()=>cancelAnimationFrame(flight);
  const controls=node('div','mapZoom');
  const more=mapButton('plus',tr('Nagyítás','Zoom in'),()=>step(1.35),'mapPlus');
  const less=mapButton('minus',tr('Kicsinyítés','Zoom out'),()=>step(1/1.35),'mapMinus');
  const reset=mapButton('reset',tr('Térkép alaphelyzetbe','Reset map'),home,'mapHome');
  controls.append(more,less,reset);
  // Locked: choosing another event leaves this map's position and zoom alone.
  if(panel.lockable){
    const lock=mapButton('lock-open',tr('Nézet rögzítése','Lock view'),()=>{
      panel.locked=!panel.locked;
      lock.setAttribute('aria-pressed',panel.locked);
      lock.innerHTML=mapIcons[panel.locked?'lock':'lock-open'];
      lock.title=panel.locked?tr('Nézet feloldása','Unlock view'):tr('Nézet rögzítése','Lock view');
    },'mapLock');
    lock.setAttribute('aria-pressed','false');
    controls.append(lock);
  }
  box.append(controls);
  function requestPaint(){
    if(!frame) frame=requestAnimationFrame(paint);
  }
  function paint() {
    cancelAnimationFrame(frame);
    frame=0;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h||!panel.svg) return;
    base=Math.min(w/900,h/height);
    scale=base*zoom;
    const dx=w/scale/2,dy=h/scale/2;
    // dx and dy are half the viewport: keep a quarter visible at either edge.
    cx=clamp(cx,-dx/2,900+dx/2);
    cy=clamp(cy,-dy/2,height+dy/2);
    panel.svg.setAttribute('viewBox',[cx-dx,cy-dy,2*dx,2*dy].join(' '));
    panel.syncView?.();
    sizeMapLabels(panel,scale);
    if(panel.peer) sizeMapLabels(panel.peer,scale);
    more.disabled=zoom>=64;
    less.disabled=zoom<=1;
    stage.dataset.zoom=zoom;
  }
  function home(){
    halt();
    clearTimeout(pending);
    // Back to how the selected event is first shown; maps without events show everything.
    [cx,cy,zoom]=panel.home?.()||[450,height/2,1];
    delete panel.kept;
    panel.hideTip();paint();
    box.dispatchEvent(new Event('mapreset',{bubbles:true}));
  }
  function step(factor,x=0,y=0) {
    halt();
    clearTimeout(pending);
    panel.hideTip();
    const next=clamp(zoom*factor,1,64);
    if(next===zoom) return;
    // The logical zoom can advance more than once before the next paint.
    const delta=1/zoom-1/next;
    cx+=x/base*delta;
    cy+=y/base*delta;
    zoom=next;
    requestPaint();
  }
  stage.addEventListener('wheel',e=>{
    e.preventDefault();
    const r=stage.getBoundingClientRect();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?r.height:1);
    step(Math.exp(-clamp(delta,-300,300)*.003),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
  },{passive:false});
  stage.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary) return;
    halt();
    clearTimeout(pending);
    if(frame) paint();
    panel.hideTip();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cy,target:e.target.closest('.warSite,.land')};
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    if(drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!panel.dragging && Math.hypot(dx,dy)<4) return;
    panel.dragging=true;
    stage.classList.add('panning');
    cx=drag.cx-dx/scale;cy=drag.cy-dy/scale;
    requestPaint();
  };
  function finish(e){
    if(drag?.id!==e.pointerId) return;
    const {target,x,y}=drag;
    const click=e.type==='pointerup' && !panel.dragging && Math.hypot(e.clientX-x,e.clientY-y)<4;
    drag=null;panel.dragging=false;stage.classList.remove('panning');
    if(click&&target) pending=setTimeout(()=>{
      if(target.isConnected && target.getClientRects().length) panel.inspectCountry(target);
    },280);
  }
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=finish;
  stage.ondblclick=e=>{e.preventDefault();home()};
  stage.onkeydown=e=>{
    const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(moves[e.key]){
      halt();
      const [x,y]=moves[e.key];
      cx+=x*45/scale;cy+=y*45/scale;paint();
    }else if(e.key==='+'||e.key==='=') step(1.35);
    else if(e.key==='-') step(1/1.35);
    else if(e.key==='Home'||e.key==='0') home();
    else if((e.key==='Enter'||e.key===' ')&&e.target.matches('.warSite,.land')) panel.inspectCountry(e.target);
    else return;
    e.preventDefault();
    panel.hideTip();
  };
  new ResizeObserver(paint).observe(stage);
  // Glides until the given bounds fill about half the map, then calls done.
  function fly(bounds,done){
    clearTimeout(pending);
    halt();
    paint();
    const fit=Math.min(stage.clientWidth/base/bounds.width,stage.clientHeight/base/bounds.height);
    const from=[cx,cy,Math.log(zoom)],to=[bounds.x,bounds.y,Math.log(clamp(fit*.55,1,24))];
    const length=matchMedia('(prefers-reduced-motion: reduce)').matches?0:600;
    let start;
    function move(now){
      start??=now;
      const t=length?Math.min(1,(now-start)/length):1,k=t*t*(3-2*t);
      const at=from.map((v,i)=>v+(to[i]-v)*k);
      cx=at[0];cy=at[1];zoom=Math.exp(at[2]);
      paint();
      if(t<1) flight=requestAnimationFrame(move);
      else done?.();
    }
    flight=requestAnimationFrame(move);
  }
  function focus(x,y,level){
    halt();
    clearTimeout(pending);
    cx=x;cy=y;zoom=level;
  }
  return {paint,focus,fly,view:()=>[cx,cy,zoom]};
}
