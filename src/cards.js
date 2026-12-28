function mountCards(view,kind,keys,list,select){
  const people=kind==='person';
  const tools=root.querySelectorAll('.tools')[people?1:2];
  const input=tools.querySelector('input');
  tools.querySelectorAll('.chip').forEach(el=>el.remove());
  const line=node('div','cardLine'),count=node('span');
  const strip=view.querySelector('.strip');
  strip.append(line);
  // People cards show as many summary lines as their current height holds.
  function fitSummaries(){
    if(!people) return;
    const fits=Array.from(list.querySelectorAll('.record'),card=>{
      const text=card.querySelector('.excerpt'),css=getComputedStyle(text);
      const room=card.getBoundingClientRect().bottom-parseFloat(getComputedStyle(card).paddingBottom)-text.getBoundingClientRect().top;
      return [text,card.offsetHeight?Math.floor((room+2)/parseFloat(css.lineHeight)):null];
    });
    for(const [text,lines] of fits) if(lines!==null){
      text.style.webkitLineClamp=Math.max(1,lines);
      text.style.visibility=lines<1?'hidden':'';
    }
  }
  if(people){
    new ResizeObserver(fitSummaries).observe(list);
    document.fonts.ready.then(fitSummaries);
  }
  strip.cardHeight=()=>{
    // The fitted height holds three summary lines on every person card.
    if(people) for(const text of list.querySelectorAll('.excerpt')) text.style.webkitLineClamp=3;
    list.classList.add('measuring');
    const height=Math.max(0,...Array.from(list.children,c=>c.offsetHeight));
    list.classList.remove('measuring');
    const css=getComputedStyle(list);
    requestAnimationFrame(fitSummaries);
    return strip.offsetHeight-list.clientHeight+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)+height;
  };
  strip.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY)||list.scrollWidth<=list.clientWidth) return;
    e.preventDefault();
    list.scrollLeft+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?list.clientWidth:1);
  },{passive:false});
  const items=topic.records;
  const filters=[];
  let letter='',current='';
  const initial=k=>items[k].title.normalize('NFD')[0].toUpperCase();
  function menu(label,values,get){
    const host=node('div','filters cardFilter');
    const caption=node('span');
    const button=node('button','chip');
    button.append(caption);
    button.insertAdjacentHTML('beforeend',down);
    const popup=node('div','filterMenu');
    const toggle=customSelect(host,button,popup,label);
    const options=['',...values];
    const box={
      get value(){return this.selected||''},
      set value(value){
        this.selected=value;
        caption.textContent=value||label;
        button.title=label+(value?' · '+value:'');
        button.classList.toggle('filtered',!!value);
        [...popup.children].forEach((el,i)=>el.setAttribute('aria-selected',options[i]===value));
      }
    };
    for(const value of options){
      const title=get?(value||tr('Mind','All')):(value?tr('Név','Name'):tr('Születés','Birth'));
      const option=action(title,()=>{
        box.value=value;
        toggle(false);
        button.focus();
        refresh();
      },'filterRow');
      option.setAttribute('role','option');
      option.insertAdjacentHTML('beforeend',checkIcon);
      popup.append(option);
    }
    box.value='';
    toggle(false);
    filters.push({box,get});
    host.append(button,popup);
    tools.append(host);
    return box;
  }
  const unique=get=>[...new Set(keys.flatMap(k=>get(items[k])))].sort((a,b)=>a.localeCompare(b,topic.lang));
  let sort;
  if(people){
    // Older topics have no groups: their comma-separated role names stand in.
    const roles=i=>[...new Set((i.groups||i.roles.flatMap(r=>r.name.split(','))).map(s=>s.trim()).filter(Boolean).map(s=>
      s[0].toLocaleUpperCase(topic.lang)+s.slice(1)))];
    const countries=i=>(i.countries||[]).map(id=>items['country:'+id].title);
    menu(tr('Szerep','Role'),unique(roles),roles);
    if(unique(countries).length) menu(tr('Ország','Country'),unique(countries),countries);
    sort=menu(tr('Rendezés: születés','Sort: birth'),[tr('Rendezés: név','Sort: name')],null);
  }else{
    menu(tr('Típus: mind','Type: all'),unique(i=>i.type),i=>[i.type]);
    input.readOnly=false;
    input.oninput=refresh;
    for(const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
      const b=action(l,()=>{letter=letter===l?'':l;refresh()},'letter');
      line.append(b);
    }
  }
  line.append(count);
  const byName=(a,b)=>items[a].title.localeCompare(items[b].title,topic.lang);
  const born=k=>items[k].born?instant(items[k].born):Infinity;
  function refresh(){
    const matches=keys.filter(k=>filters.every(({box,get})=>
      !get||!box.value||get(items[k]).includes(box.value)));
    const available=input?.value.trim()?ranked(input.value,matches):matches.sort((a,b)=>
      (people&&!sort.value && born(a)-born(b))||byName(a,b));
    const initialsShown=new Set(available.map(initial));
    if(!initialsShown.has(letter)) letter='';
    for(const b of line.querySelectorAll('button')) b.disabled=!initialsShown.has(b.textContent);
    const shown=letter?available.filter(k=>initial(k)===letter):available;
    count.textContent=people?shown.length+tr(' személy · születési év szerint',' people · by birth'): ' · '+shown.length+tr(' fogalom',' terms');
    if(people&&sort.value) count.textContent=shown.length+tr(' személy · név szerint',' people · by name');
    for(const b of line.querySelectorAll('button')) b.setAttribute('aria-pressed',b.textContent===letter);
    list.replaceChildren();
    for(const k of shown){
      const i=items[k],card=action('',()=>choose(k),'record');
      card.dataset.key=k;
      if(people) card.append(profile(i));
      const copy=node('span','copy');
      copy.append(node('span','ey',i.type||i.roles[0].short||i.roles[0].name),node('b','',i.title));
      if(people) copy.append(node('span','cardDates',[i.born,i.died].filter(Boolean).map(yearLabel).join(' – ')));
      copy.append(node('span','excerpt',(memory(i)?tr('Nem ellenőrzött · ','Not source-checked · '):'')+leadOf(i)));
      card.append(copy);
      list.append(card);
    }
    fitSummaries();
    if(shown.length) choose(shown.includes(current)?current:shown[0]);
    else {
      list.append(node('span','ey',tr('Nincs találat','No results')));
      view.querySelector('.detail .scroll').replaceChildren();
      if(!people) view.classList.add('noMap');
      locationSelection(kind,null);
    }
  }
  function choose(key){
    current=key;
    select(key);
    const card=list.querySelector('[aria-pressed=true]');
    if(!card) return;
    // On phones only the card row moves; the page itself keeps its place.
    if(!phone.matches) card.scrollIntoView({block:'nearest',inline:'nearest'});
    else{
      const row=list.getBoundingClientRect(),box=card.getBoundingClientRect();
      if(box.left<row.left+12||box.right>row.right-12) list.scrollLeft+=box.left-row.left-12;
    }
  }
  view.moveCard=direction=>{
    const cards=[...list.querySelectorAll('.record')];
    const index=cards.findIndex(card=>card.dataset.key===current);
    const next=index<0?null:cards[index+direction];
    if(!next) return false;
    const focused=list.contains(document.activeElement);
    choose(next.dataset.key);
    if(focused) next.focus({preventScroll:true});
    return true;
  };
  routes[kind]=key=>{
    current=key;
    if(input) input.value='';
    letter='';
    filters.forEach(({box,get})=>{if(get) box.value=''});
    refresh();
  };
  refresh();
}
