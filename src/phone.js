// Scrolls a page-style tab so that el is at its top, only when the reader is already below that.
function showTop(view,el){
  const above=el.getBoundingClientRect().top-view.getBoundingClientRect().top;
  if(above<0) view.scrollTop+=above;
}
function mountPhone(){
  // Full-screen panels start where the tab content starts.
  const header=root.querySelector('header'),bar=root.querySelector('nav');
  // The header is only shown on phones while searching, so it takes no room there.
  const measure=()=>root.style.setProperty('--appTop',(phone.matches?0:header.offsetHeight)+bar.offsetHeight+'px');
  const sizes=new ResizeObserver(measure);
  sizes.observe(header);
  sizes.observe(bar);

  const view=root.querySelector('#view3');
  if(!view.querySelector('.toc .sectionList')) return;
  const parts={
    toc:[tr('Tartalom','Contents'),view.querySelector('.toc')],
    timeline:[timeline,view.querySelector('.strip')],
    side:[mapName,view.querySelector('aside')]
  };
  const buttons={};
  function show(name){
    const open=view.dataset.drawer===name?'':name;
    view.dataset.drawer=open;
    for(const [key,button] of Object.entries(buttons)) button.setAttribute('aria-expanded',key===open);
    if(!open) return;
    closeSide(view);
    // Phones have no resume button: opening the map or timeline shows the passage being read.
    if(open!=='toc') view.resumeSync?.();
  }
  view.openDrawer=name=>{if(view.dataset.drawer!==name) show(name)};
  view.closeDrawer=()=>{if(view.dataset.drawer) show('')};
  const shade=action('',()=>show(''),'drawerShade phoneOnly');
  shade.setAttribute('aria-label',tr('Bezárás','Close'));
  view.querySelector('.columns').append(shade);
  const group=node('div','drawerButtons phoneOnly');
  for(const [name,[label,panel]] of Object.entries(parts)){
    // Contents floats in the corner of the text; the other two sit in the toolbar.
    const menu=name==='toc';
    buttons[name]=action(menu?'':label,()=>show(name),menu?'tocMenu phoneOnly':'chip');
    buttons[name].setAttribute('aria-expanded','false');
    if(menu){
      buttons[name].innerHTML=barsIcon;
      buttons[name].title=label;
      buttons[name].setAttribute('aria-label',label);
      view.querySelector('.columns').append(buttons[name]);
    }else group.append(buttons[name]);
    const close=action('×',e=>{e.stopPropagation();show('')},'drawerClose phoneOnly');
    close.setAttribute('aria-label',label+' · '+tr('bezárás','close'));
    (panel.querySelector('.ph')||panel).append(close);
  }
  root.querySelectorAll('.tools')[3].prepend(group);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !view.hidden && !view.querySelector('.sidebar')) view.closeDrawer();
  });
  phone.addEventListener('change',view.closeDrawer);
}
