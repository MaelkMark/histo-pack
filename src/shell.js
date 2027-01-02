const root = document.getElementById('viewer');
const uiLang = topic.uiLang || (topic.lang.split('-')[0]==='hu'?'hu':'en');
const en = uiLang === 'en';
const tr = (hu, English) => en ? English : hu;
// Below the desktop minimum width, and on short touch screens (phones held sideways).
const phone = matchMedia('(max-width:959px), (max-height:500px) and (pointer:coarse)');
const names = tr(['IDŐVONAL','SZEMÉLYEK','FOGALMAK','TANKÖNYV'], ['TIMELINE','PEOPLE','TERMS','TEXTBOOK']);
const mapName = tr('Térkép','Map');
const timeline = tr('Idővonal','Timeline');
const search = label => `<label class="sr">${glass}<input type="search" aria-label="${label}" placeholder="${label}…" readonly></label>`;
const chips = labels => labels.map(label=>`<button disabled class="chip">${label}${down}</button>`).join('');
const toggle = (label,cls='') => `<button disabled class="switch${cls}"><i></i>${label}</button>`;
const controls = [
  toggle(tr('Dátumvonal','Date line'))+chips(tr(['Kategóriák','Országok'],['Categories','Countries']))+toggle(tr('Életrajzi sávok','Life spans')),
  chips(tr(['Szerep','Ország','Rendezés: születés'],['Role','Country','Sort: birth'])),
  search(tr('Fogalom keresése','Find term'))+chips([tr('Típus: mind','Type: all')]),
  toggle(tr('Tömör idővonal','Compact timeline'),' compactTimeline')+toggle(tr('Tanulási mód','Study mode'),' study')
];
const panel = (id,label) => `<section class="${id}" aria-label="${label}"></section>`;
const mapPanel = panel('map',mapName);
const bookLayout = panel('toc',tr('Tartalomjegyzék','Contents'))+panel('reader',tr('Olvasó','Reader'))+
  `<aside><section class="bookMap"><div class="ph ey">${mapName}</div></section>
  <section class="related"><div class="ph ey">${tr('Ebben a szakaszban','In this section')}</div></section></aside>`;
if(topic.exam){
  names.push(tr('TESZT','TEST'));
  controls.push('');
}
function layout(index) {
  if(index===4) return '<div id="view4" role="tabpanel" aria-labelledby="tab4" hidden></div>';
  const book = index===3;
  const strip = book ? `<div class="ph ey">${timeline}</div>` : '';
  const columns = [
    mapPanel+panel('detail',tr('Esemény','Event')),
    panel('detail',tr('Személy','Person')),
    mapPanel+panel('detail',tr('Fogalom','Term')),
    bookLayout
  ];
  return `<article id="view${index}" role="tabpanel" aria-labelledby="tab${index}" hidden>
    <section class="strip">${strip}</section><div class="columns">${columns[index]}</div></article>`;
}
function mount() {
  document.documentElement.lang = topic.lang;
  document.title = topic.title;
  root.innerHTML = `<header><h1></h1>${search(tr('Keresés','Search'))}</header>
    <nav><div role="tablist">${names.map((name,i)=>`<button role="tab" id="tab${i}" aria-controls="view${i}">${name}</button>`).join('')}</div>
    ${controls.map(content=>`<div class="tools" hidden>${content}</div>`).join('')}</nav>
    ${names.map((_,i)=>layout(i)).join('')}`;
  root.querySelector('h1').textContent = topic.title;
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const tablist = tabs[0].parentElement;
  const line = document.createElement('span');
  line.className = 'indicator';
  tablist.append(line);
  let current;
  function alignIndicator() {
    const rect = tabs[current].getBoundingClientRect();
    line.style.width = rect.width+'px';
    line.style.transform = 'translateX('+(rect.left-tablist.getBoundingClientRect().left)+'px)';
  }
  function select(index) {
    if (root.classList.contains("examLocked") || index===current) return;
    const previous = current;
    exitFullMap();
    current = index;
    alignIndicator();
    if (previous!==undefined && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const old = document.getElementById('view'+previous);
      const next = document.getElementById('view'+index);
      next.classList.remove('leaving');
      next.inert = false;
      old.inert = true;
      old.classList.add('leaving');
      old.onanimationend = event=>{
        if(event.target===old && event.animationName==='depart') old.classList.remove('leaving');
      };
      root.querySelectorAll('.tools')[index].classList.add('enter');
      next.classList.add('enter');
    } else {
      document.getElementById('view'+index).inert = false;
    }
    tabs.forEach((tab,i)=>{
      tab.setAttribute('aria-selected',i===index);
      tab.tabIndex = i===index ? 0 : -1;
      document.getElementById('view'+i).hidden = i!==index;
      root.querySelectorAll('.tools')[i].hidden = i!==index;
    });
    locationTabSelected(index);
  }
  // A document without textbook sections has no Textbook tab.
  tabs[3].hidden = !Object.keys(topic.records||{}).some(key=>key.startsWith('section:'));
  tabs.forEach((tab,i)=>{
    tab.onclick = ()=>select(i);
    tab.onkeydown = e=>{
      const open = tabs.map((_,n)=>n).filter(n=>!tabs[n].hidden), at = open.indexOf(i);
      const next = {ArrowRight:open[(at+1)%open.length],ArrowLeft:open[(at+open.length-1)%open.length],Home:open[0],End:open.at(-1)}[e.key];
      if(next!==undefined){e.preventDefault();select(next);tabs[next].focus()}
    };
  });
  select(0);
  const tabObserver = new ResizeObserver(alignIndicator);
  tabs.forEach(tab=>tabObserver.observe(tab));
}
