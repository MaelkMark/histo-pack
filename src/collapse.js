// Collapsing and expanding glide from the old size to the new one; the leaving content stays until it arrives.
const stillMotion=matchMedia('(prefers-reduced-motion: reduce)');
function glide(box,change,done){
  const from=[box.offsetWidth,box.offsetHeight];
  box.glideEnd?.();
  change();
  if(!from[1]||!box.offsetHeight||stillMotion.matches) return false;
  const to=[box.offsetWidth,box.offsetHeight];
  const style=getComputedStyle(box);
  // The content keeps the wider layout, so that no line re-wraps on the way.
  box.style.setProperty('--glideWidth',Math.max(from[0],to[0])-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-
    parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth)+'px');
  box.classList.add('gliding');
  const motion=box.animate({width:[from[0]+'px',to[0]+'px'],height:[from[1]+'px',to[1]+'px']},
    {duration:220,easing:'cubic-bezier(.33,0,.2,1)',fill:'forwards'});
  box.glideEnd=()=>{
    box.glideEnd=null;
    motion.cancel();
    box.classList.remove('gliding');
    done?.();
  };
  motion.onfinish=()=>box.glideEnd?.();
  return true;
}
document.addEventListener('click',e=>{
  const summary=e.target.closest?.('summary'),box=summary?.parentElement;
  if(!box||stillMotion.matches) return;
  e.preventDefault();
  // A click while it is still closing turns it around.
  const open=!box.open||box.classList.contains('closing');
  let moving=false;
  moving=glide(box,()=>{box.classList.remove('closing');box.open=open},()=>{
    if(box.classList.contains('closing')){box.classList.remove('closing');box.open=false}
  });
  // The closed size is measured; now show the content again until the box has shrunk over it.
  if(moving&&!open){box.classList.add('closing');box.open=true}
});
