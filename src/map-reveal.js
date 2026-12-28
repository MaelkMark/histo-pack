// "Reveal on map": brings a country into view on the current tab's map and flashes it white.
function revealHolder(view){
  if(view.id==='view3') return view.querySelector('.bookMap');
  // People, and terms without a map, have none of their own: the Events map stands in.
  const own=view.classList.contains('noMap')?null:view.querySelector('.columns>.map');
  return own||root.querySelector('#view0 .map');
}
function canReveal(view,id){
  return !!revealHolder(view)?.countryMap?.has(id);
}
function revealCountry(view,id,day){
  let holder=revealHolder(view);
  closeSide(view);
  view.querySelector('.enlarged .insertBar button')?.click();
  if(!view.contains(holder)){
    document.getElementById('tab0').click();
    view=root.querySelector('#view0');
    closeSide(view);
  }
  let delay=30;
  if(view.id==='view3'){
    if(phone.matches) view.openDrawer?.('side');
    else{
      const columns=view.querySelector('.columns');
      if(columns.classList.contains('railClosed')){columns.querySelector('.railToggle').click();delay=320}
      if(holder.classList.contains('closed')){holder.querySelector('.fold').click();delay=320}
    }
  }else if(phone.matches) view.scrollTop+=holder.getBoundingClientRect().top-view.getBoundingClientRect().top;
  // The map needs its final size before it can frame the country.
  setTimeout(()=>holder.countryMap.reveal(id,day),delay);
}
// The bounds of the largest outline, so that far-off islands and colonies do not zoom the map out.
function mainlandBounds(paths){
  let best=null;
  for(const path of paths) for(const ring of path.getAttribute('d').split('M').slice(1)){
    const n=ring.match(/-?[\d.]+/g).map(Number);
    let area=0,left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let i=0;i<n.length;i+=2){
      const j=(i+2)%n.length;
      area+=n[i]*n[j+1]-n[j]*n[i+1];
      left=Math.min(left,n[i]);right=Math.max(right,n[i]);
      top=Math.min(top,n[i+1]);bottom=Math.max(bottom,n[i+1]);
    }
    if(!best||Math.abs(area)>best.area) best={area:Math.abs(area),x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top};
  }
  return best;
}
// The controller one map holder offers; day is the date the reader saw the country on, if any.
function countryMap(data,geometry,state,panel,clock){
  const shows=(day,id)=>geometry.active(day,state.raw).some(r=>r.id===id);
  return {
    has:id=>[...data.records,...data.adjusted||[]].some(r=>r.id===id),
    reveal(id,day){
      clock.stop();
      let target=day||state.day;
      if(state.locator||target!==state.day||!shows(target,id)){
        // Move to the closest date on which the country exists.
        const distance=d=>Math.abs(Date.parse(d)-Date.parse(target));
        if(!shows(target,id)) target=mapDates(data,state.raw).filter(d=>shows(d,id)).sort((a,b)=>distance(a)-distance(b))[0];
        if(!target) return;
        clock.change(target);
      }
      const paths=()=>panel.svg.querySelectorAll('path.land[data-id="'+id+'"]');
      const bounds=mainlandBounds(paths());
      if(bounds) panel.camera.fly(bounds,()=>{
        for(const path of paths()){
          const fill=path.getAttribute('fill');
          path.animate([{fill},{fill:'#fff',offset:.25},{fill:'#fff',offset:.45},{fill}],{duration:900,easing:'ease-in-out'});
        }
      });
    }
  };
}
