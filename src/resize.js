function makeGrip(parent, vertical, label, adjust) {
  const grip = document.createElement('div');
  grip.className = 'grip '+(vertical?'vertical':'horizontal');
  grip.tabIndex = 0;
  grip.setAttribute('role','separator');
  grip.setAttribute('aria-orientation',vertical?'vertical':'horizontal');
  grip.setAttribute('aria-label',label);
  parent.append(grip);
  const position = e=>vertical?e.clientX:e.clientY;
  let start, move;
  grip.onpointerdown = e=>{
    if(e.button!==0 || !e.isPrimary) return;
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    start = position(e);
    move = adjust();
  };
  grip.onpointermove = e=>{
    if(grip.hasPointerCapture(e.pointerId)) move(position(e)-start);
  };
  grip.onkeydown = e=>{
    const deltas = vertical ? {ArrowLeft:-10,ArrowRight:10} : {ArrowUp:-10,ArrowDown:10};
    if(e.key in deltas){e.preventDefault();adjust()(deltas[e.key])}
  };
  return grip;
}
const clamp = (x,min,max)=>Math.max(min,Math.min(x,max));
function splitColumns(grid, minimums, labels) {
  const panels = [...grid.children];
  const sizes = ()=>panels.map(p=>p.getBoundingClientRect().width);
  labels.forEach((label,i)=>{
    const grip = makeGrip(panels[i],true,label,()=>{
      const initial = sizes();
      const sum = initial[i]+initial[i+1];
      return delta=>{
        const next = initial.slice();
        next[i] = clamp(initial[i]+delta,minimums[i],sum-minimums[i+1]);
        next[i+1] = sum-next[i];
        grid.style.gridTemplateColumns = next.map((w,j)=>`minmax(${minimums[j]}px,${w}fr)`).join(' ');
      };
    });
    new ResizeObserver(()=>{
      const widths = sizes();
      if(grid.clientWidth) grip.setAttribute('aria-valuenow',Math.round(100*widths.slice(0,i+1).reduce((a,b)=>a+b)/grid.clientWidth));
    }).observe(panels[i]);
  });
}
function splitRows(grid,variable,base,min,reserve,label,closedHeight) {
  const panel = grid.firstElementChild;
  let preferred = base, closed = false, manual = false;
  let natural = base;
  panel.manualHeight = ()=>manual;
  // natural fits the rows on screen now (double-click); opening is the automatic height.
  panel.fitContent = (height,auto,opening=height)=>{
    natural = height;
    if(auto && !manual) {
      preferred = Math.max(base,opening);
      update();
    }
  };
  function update() {
    if(!grid.clientHeight) return;
    const height = closed ? closedHeight : clamp(preferred,min,grid.clientHeight-reserve);
    grid.style.setProperty(variable,height+'px');
    grip.setAttribute('aria-valuenow',Math.round(100*height/grid.clientHeight));
  }
  const grip = makeGrip(panel,false,label,()=>{
    grid.classList.remove('folding');
    const initial = panel.offsetHeight;
    return delta=>{
      manual = true;
      preferred = clamp(initial+delta,min,grid.clientHeight-reserve);
      update();
    };
  });
  panel.resetHeight = ()=>{manual=false;preferred=base;update()};
  if(panel.classList.contains('strip')){
    grip.ondblclick=()=>{
      manual=true;
      preferred=Math.max(min,panel.cardHeight?.()??natural);
      update();
    };
  }
  new ResizeObserver(update).observe(grid);
  if(!closedHeight) return;
  const button = document.createElement('button');
  button.className = 'fold';
  button.innerHTML = down;
  (panel.querySelector('.ph') || panel).append(button);
  function fold(value) {
    closed = value;
    grip.hidden = value;
    panel.classList.toggle('closed',value);
    button.setAttribute('aria-expanded',!value);
    button.setAttribute('aria-label',label+' '+(value?tr('kinyitása','expand'):tr('összecsukása','collapse')));
    update();
  }
  let cleanup;
  button.onclick = ()=>{
    // Without motion the content goes at once.
    grid.classList.toggle('folding',!matchMedia('(prefers-reduced-motion: reduce)').matches);
    fold(!closed);
    clearTimeout(cleanup);
    cleanup = setTimeout(()=>grid.classList.remove('folding'),320);
  };
  const header=panel.querySelector('.ph');
  if(header) header.onclick=e=>{if(!phone.matches && !button.contains(e.target)) button.click()};
  else panel.addEventListener('click',e=>{if(closed && e.target===panel) button.click()});
  fold(false);
}
function resizeSidebar(view,side){
  const grip=makeGrip(side,true,tr('Oldalsáv szélessége','Sidebar width'),()=>{
    const initial=side.offsetWidth;
    return delta=>{
      const width=clamp(initial-delta,240,view.clientWidth*.65);
      view.style.setProperty('--sidebarWidth',width+'px');
      grip.setAttribute('aria-valuenow',Math.round(width));
    };
  });
  grip.setAttribute('aria-valuemin',240);
  grip.setAttribute('aria-valuemax',Math.round(view.clientWidth*.65));
  grip.setAttribute('aria-valuenow',side.offsetWidth);
}
function enableSplits() {
  const views = [...root.querySelectorAll('article')];
  const columns = i=>views[i].querySelector('.columns');
  splitColumns(columns(0),[280,320],[mapName]);
  splitColumns(columns(2),[280,320],[mapName]);
  splitColumns(columns(3),[165,350,250],[tr('Tartalomjegyzék','Contents'),tr('Olvasó','Reader')]);
  views.forEach((view,i)=>splitRows(view,'--strip',i===3?120:i===1?222:196,i===3?74:100,i===3?245:180,names[i],i===0?0:26));
  splitRows(root.querySelector('aside'),'--map',258,110,110,mapName,32);
}
