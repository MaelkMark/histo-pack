const routes={};
const locationKinds=['event','person','term','section'];
const locationTabs=['events','people','terms','textbook'];
const locationSelections=[null,null,null,null];
let locationTab=0,locationReady=false,restoringLocation=false,synchronizedHash=null;
function writeLocation(replace=false){
  if(!locationReady||restoringLocation) return;
  const params=new URLSearchParams({tab:locationTabs[locationTab]});
  const key=locationSelections[locationTab];
  if(key) params.set('id',key.slice(locationKinds[locationTab].length+1));
  const hash='#'+params.toString();
  synchronizedHash=hash;
  if(hash===window.location.hash) return;
  // Embedded viewers (about:srcdoc, sandboxed frames) refuse URL changes; the page must work without them.
  try {history[replace?'replaceState':'pushState'](null,'',hash)}
  catch {synchronizedHash=window.location.hash}
}
function locationSelection(kind,key){
  const index=locationKinds.indexOf(kind);
  locationSelections[index]=key;
  if(index===locationTab) writeLocation();
}
function locationTabSelected(index){
  locationTab=index;
  writeLocation();
}
function locationAction(fn,replace=false){
  const previous=restoringLocation;
  restoringLocation=true;
  try {fn()} finally {restoringLocation=previous}
  if(!previous) writeLocation(replace);
}
function restoreLocation(){
  if(locationTab===4 && root.classList.contains('examLocked')) return writeLocation(true);
  if(window.location.hash===synchronizedHash) return;
  const params=new URLSearchParams(window.location.hash.slice(1));
  const index=locationTabs.indexOf(params.get('tab'));
  const id=params.get('id');
  const key=id?locationKinds[index]+':'+id:null;
  if(index<0 || (id && (!topic.records[key]||!routes[locationKinds[index]]))){
    console.warn('Invalid viewer URL; keeping the current selection.');
    writeLocation(true);
    return;
  }
  restoringLocation=true;
  try {
    document.getElementById('tab'+index).click();
    if(key) routes[locationKinds[index]](key);
    synchronizedHash=window.location.hash;
  } finally {restoringLocation=false}
  if(!id) writeLocation(true);
}
function mountLocation(){
  if(!topic.records) return;
  locationReady=true;
  if(window.location.hash) restoreLocation();
  else writeLocation(true);
  window.addEventListener('popstate',restoreLocation);
  window.addEventListener('hashchange',restoreLocation);
}
function shortcuts(views){
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing) return;
    if(e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&e.key.toLowerCase()==='k'){
      if(document.querySelector('dialog:modal')) return;
      e.preventDefault();
      exitFullMap();
      root.openSearch?.();
      return;
    }
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    const target=e.target;
    if(target instanceof Element && (target.isContentEditable||target.closest(
      'input,textarea,select,[role=tablist],[role=separator],.filters,.choiceMenu,.chronology,.mapViewport,.sidebar,.insert,dialog,.results'
    ))) return;
    const view=views.find(view=>!view.hidden);
    if(!view) return;
    const direction=e.key==='ArrowRight'?1:-1;
    if(view.moveCard){
      e.preventDefault();
      view.moveCard(direction);
      return;
    }
    const pager=view.querySelector(view.id==='view0'?'.eventPager':'.sheet:not([hidden]) footer');
    const button=pager?.querySelector(direction>0?'.next':'button:not(.next)');
    if(button){e.preventDefault();button.click()}
  });
}
function navigate(key){
  const kind=kindOf(key);
  if(kind==='country') return openRecord(root.querySelector('article:not([hidden])'),key);
  exitFullMap();
  locationAction(()=>{
    const index=locationKinds.indexOf(kind);
    document.getElementById('tab'+index).click();
    const view=document.getElementById('view'+index);
    if(view.querySelector('.overlay')) closeSide(view);
    routes[kind](key);
  });
}
function closeSide(view){
  const side=view.querySelector('.sidebar');
  if(!side) return;
  side.remove();
  view.sideChanged?.();
}
function openRecord(view,key,back=false,mapInfo=null){
  let side=view.querySelector('.sidebar');
  if(!side){
    side=node('section','sidebar overlay');
    (view.querySelector('.enlarged')||view.querySelector('.columns')).append(side);
  }
  side.setAttribute('aria-label',tr('Oldalsáv','Sidebar'));
  const stack=side.history??=[];
  if(back) stack.pop();
  else if(stack.at(-1)?.key!==key || stack.at(-1)?.mapInfo?.day!==mapInfo?.day || stack.at(-1)?.mapInfo?.raw!==mapInfo?.raw){
    if(stack.length) stack.at(-1).top=side.querySelector('.scroll').scrollTop;
    stack.push({key,top:0,mapInfo});
  }
  const current=stack.at(-1);
  const bar=node('div','sideTools');
  const prev=action(tr('‹ Vissza','‹ Back'),()=>openRecord(view,null,true));
  prev.disabled=stack.length<2;
  bar.append(prev);
  const country=kindOf(current.key)==='country'&&current.key.slice(8);
  if(country&&canReveal(view,country)){
    bar.append(action(tr('Mutasd a térképen','Reveal on map'),()=>revealCountry(view,country,current.mapInfo?.day),'chip reveal'));
  }
  if(!['country','battle'].includes(kindOf(current.key))){
    const go=action(tr('Megnyitás','Open'),()=>{closeSide(view);navigate(current.key)},'chip go');
    go.insertAdjacentHTML('beforeend',externalIcon);
    bar.append(go);
  }
  const close=action('×',()=>closeSide(view),'chip closeSide');
  close.setAttribute('aria-label',tr('Bezárás','Close'));
  bar.append(close);
  const body=node('div','scroll');
  side.replaceChildren(bar,body);
  if(view.id==='view0') resizeSidebar(view,side);
  if(current.mapInfo?.site) warSidebar(body,current.mapInfo);
  else if(current.mapInfo) mapSidebar(body,current.key,current.mapInfo);
  else renderRecord(body,current.key,true);
  body.scrollTop=current.top;
  view.sideChanged?.(current.key);
}
function previews(){
  const tip=node('div','linkTip');
  tip.hidden=true;
  tip.setAttribute('role','tooltip');
  document.body.append(tip);
  function show(e){
    const button=e.target.closest('.entity');
    if(!button||button.closest('.secret')) return;
    const key=button.dataset.target,item=topic.records[key];
    const dates=[item.date,item.end,item.born,item.died].filter(Boolean).map(dateLabel).join(' – ');
    tip.replaceChildren(node('div','ey '+kindOf(key),[kindName(kindOf(key)),dates||item.type].filter(Boolean).join(' · ')),
      node('strong','',item.title),...(item.roles?[node('div','previewRole',roleText(item))]:[]),
      node('div','previewText',leadOf(item)),
      node('small','',memory(item)?tr('Forrással nem ellenőrzött','Not source-checked'):tr('Kattints a megnyitáshoz','Click to open')));
    tip.hidden=false;
    const r=button.getBoundingClientRect();
    tip.style.left=clamp(r.left,6,innerWidth-tip.offsetWidth-6)+'px';
    tip.style.top=Math.max(6,r.bottom+tip.offsetHeight+12<innerHeight?r.bottom+6:r.top-tip.offsetHeight-6)+'px';
  }
  const hide=()=>tip.hidden=true;
  for(const name of ['pointerover','focusin']) root.addEventListener(name,show);
  for(const name of ['pointerout','focusout','click','resize','scroll']) window.addEventListener(name,hide,true);
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape') return;
    if(!tip.hidden) hide();
    else if(!e.target.closest('input,dialog,.filters,.tools,.results')) closeSide(root.querySelector('article:not([hidden])'));
  });
}
