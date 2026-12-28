// The map fills the browser window; the sidebar then opens over it.
let leaveFullMap=null;
function exitFullMap(){leaveFullMap?.()}
function fullscreenButton(panel){
  const {box}=panel;
  const button=mapButton('expand','',()=>set(!box.classList.contains('fullscreen')),'mapFullButton');
  function set(on){
    if(on){
      exitFullMap();
      closeSide(box.closest('article'));
      leaveFullMap=()=>set(false);
    }else leaveFullMap=null;
    panel.hideTip();
    panel.dismiss();
    box.classList.toggle('fullscreen',on);
    box.parentElement.classList.toggle('mapFullHolder',on);
    root.classList.toggle('mapFull',on);
    label(on);
  }
  function label(on){
    const text=on?tr('Kilépés a teljes képernyőből','Exit full screen'):tr('Teljes képernyő','Full screen');
    button.innerHTML=mapIcons[on?'compress':'expand'];
    button.title=text;
    button.setAttribute('aria-label',text);
  }
  label(false);
  // Escape closes what is on top first: an open list, a map popup, the sidebar, then full screen.
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!box.classList.contains('fullscreen')) return;
    if(e.target.closest?.('.choiceMenu,.filters')?.querySelector('[aria-expanded=true]')) return;
    e.preventDefault();
    e.stopPropagation();
    panel.hideTip();
    const view=box.closest('article');
    if(box.querySelector('.mapSettings:not([hidden]),.mapSources:not([hidden]),.mapPicker:not([hidden]),.compareTools:not([hidden])')) panel.dismiss();
    else if(view.querySelector('.sidebar')) closeSide(view);
    else{set(false);button.focus()}
  },true);
  return button;
}
