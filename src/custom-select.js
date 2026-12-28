// Shared keyboard and selection behavior for the card filters and map date list.
function customSelect(host,button,popup,label) {
  popup.setAttribute('role','listbox');
  popup.setAttribute('aria-label',label);
  button.setAttribute('aria-haspopup','listbox');
  function floatMenu(){
    const r=button.getBoundingClientRect();
    const below=innerHeight-r.bottom-14,above=r.top-14;
    const width=Math.min(330,innerWidth-16);
    const up=below<300 && above>below;
    Object.assign(popup.style,{
      left:clamp(r.left,8,innerWidth-width-8)+'px',width:width+'px',
      top:up?'auto':r.bottom+6+'px',bottom:up?innerHeight-r.top+6+'px':'auto',
      maxHeight:Math.min(360,up?above:below)+'px'
    });
  }
  function toggle(open){
    if(!open && popup.matches(':popover-open')){
      popup.hidePopover();
      window.removeEventListener('resize',floatMenu);
      window.removeEventListener('scroll',floatMenu,true);
    }
    popup.hidden=!open;
    if(open && host.closest('.compareColumn,.choiceMenu')){
      popup.popover='manual';
      floatMenu();
      popup.showPopover();
      window.addEventListener('resize',floatMenu);
      window.addEventListener('scroll',floatMenu,true);
    }
    button.setAttribute('aria-expanded',open);
    if(open){
      const selected=popup.querySelector('[aria-selected=true]')||popup.firstElementChild;
      selected?.focus({preventScroll:true});
      if(selected) popup.scrollTop=selected.offsetTop-popup.clientHeight/2+selected.offsetHeight/2;
    }
  }
  button.onclick=()=>toggle(popup.hidden);
  host.onkeydown=e=>{
    if(e.key==='Escape'&&!popup.hidden){e.stopPropagation();toggle(false);button.focus();return}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
    e.preventDefault();
    if(popup.hidden) return toggle(true);
    const i=[...popup.children].indexOf(document.activeElement);
    const last=popup.children.length-1;
    popup.children[e.key==='Home'?0:e.key==='End'?last:clamp(i+(e.key==='ArrowDown'?1:-1),0,last)].focus();
  };
  for(const event of ['pointerdown','focusin','click']) document.addEventListener(event,e=>{
    if(!host.contains(e.target)) toggle(false);
  });
  toggle(false);
  return toggle;
}

function choiceMenu(label,entries,selected,change){
  const host=node('div','choiceMenu');
  const trigger=node('button','chip choiceTrigger');
  const menu=node('div','filterMenu');
  host.append(trigger,menu);
  const toggle=customSelect(host,trigger,menu,label);
  host.close=()=>toggle(false);
  host.setValue=value=>{
    host.value=value;
    trigger.textContent=entries.find(([id])=>id===value)?.[1]||label;
    trigger.setAttribute('aria-label',label+': '+trigger.textContent);
    trigger.insertAdjacentHTML('beforeend',down);
    for(const option of menu.children) option.setAttribute('aria-selected',option.value===value);
  };
  for(const [id,title] of entries){
    const option=action(title,()=>{
      host.setValue(id);
      toggle(false);
      trigger.focus({preventScroll:true});
      change(id);
    },'filterRow');
    option.value=id;
    option.setAttribute('role','option');
    option.insertAdjacentHTML('beforeend',checkIcon);
    menu.append(option);
  }
  host.setValue(selected);
  return host;
}

