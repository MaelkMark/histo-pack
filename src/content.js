function node(tag, cls, text) {
  const el = document.createElement(tag);
  if(cls) el.className = cls;
  if(text!==undefined) el.textContent = text;
  return el;
}
function action(text, fn, cls='chip') {
  const el = node('button',cls,text);
  el.onclick = fn;
  return el;
}
function external(url,text) {
  const a = node('a','external',text);
  a.insertAdjacentHTML('beforeend',' '+externalIcon);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function appendParts(el, parts) {
  for(const p of parts) {
    if(typeof p==='string') el.append(p);
    else if(p.kind==='strong'||p.kind==='em') {
      const styled=node(p.kind);
      if(p.parts) appendParts(styled,p.parts);
      else styled.textContent=p.text;
      el.append(styled);
    }
    else if(p.kind==='url') el.append(external(topic.sources[p.target]?.url ?? p.target,p.text));
    else el.append(entityLink(p.kind+':'+p.target,p.text));
  }
}
function sourceList(ids) {
  const box = node('details','sources');
  box.append(node('summary','ey',tr('Források','Sources')+' · '+ids.length));
  box.firstChild.insertAdjacentHTML('afterbegin',down);
  const list = node('ol');
  for(const id of ids) {
    const source = topic.sources[id];
    const row = node('li');
    row.append(external(source.url,source.title));
    if(source.locator) row.append(node('small','',source.locator));
    list.append(row);
  }
  box.append(list);
  return box;
}
// BCE topics keep their atlas days shifted by yearShift so that date arithmetic works.
function moveYear(value,years) {
  if(!years||!value) return value;
  const [,year,rest]=value.match(/^(-?\d+)(.*)$/);
  const moved=Number(year)+years;
  return (moved<0?'-':'')+String(Math.abs(moved)).padStart(4,'0')+rest;
}
const atlasDay=date=>moveYear(date,topic.atlas?.yearShift);
const atlasDate=day=>moveYear(day,-(topic.atlas?.yearShift||0));
function dateLabel(date) {
  if(!date) return '';
  const [year,month,day] = date.replace(/^-/,'').split('-').map(Number);
  const suffix = date.startsWith('-');
  const label = suffix ? tr('Kr. e. '+year,year+' BCE') : String(year);
  if(!month) return label;
  if(!/^(hu|en)(-|$)/.test(topic.lang) && !suffix){
    const value=new Date(2000,month-1,day||1);
    value.setFullYear(year);
    return new Intl.DateTimeFormat(topic.lang,{year:'numeric',month:'long',day:day?'numeric':undefined}).format(value);
  }
  const name = new Intl.DateTimeFormat(topic.lang,{month:'long'}).format(new Date(2000,month-1,1));
  return topic.lang.split('-')[0]==='en' ? name+(day?' '+day+',':'')+' '+label : label+'. '+name+(day?' '+day+'.':'');
}
const roleNames=item=>(item.roles||[]).map(r=>r.name).join(', ');
const roleText=item=>(item.roles||[]).map(r=>r.period?r.name+' ('+r.period+')':r.name).join(', ');
const yearLabel=date=>date?dateLabel(date.match(/^-?\d+/)[0]):'';
function initials(item) {
  return item.title.split(/\s+/).slice(0,2).map(s=>s[0]).join('');
}
function profile(item){
  const circle=node('span','monogram',initials(item));
  if(item.portrait){
    const img=node('img');
    img.alt='';
    img.title=topic.sources[item.portraitSource].title;
    img.onload=()=>circle.replaceChildren(img);
    img.src=item.portrait;
  }
  return circle;
}
function renderRecord(parent,key,compact=false) {
  const item = topic.records[key];
  const kind = key.split(':')[0];
  const content = node('div','prose'+(compact?' compact':''));
  const years = [item.born,item.died].filter(Boolean).map(dateLabel).join(' – ');
  const meta = [[item.date,item.end].filter(Boolean).map(dateLabel).join(' – '),item.category,item.place,
    ['person','term','country'].includes(kind)?kindName(kind):null,compact?roleText(item):roleNames(item),item.type,item.chapter].filter(Boolean);
  if(kind==='person') content.append(profile(item));
  content.append(node('div','ey',meta.join(' · ')),node('h2','',item.title));
  content.dataset.kind=kind;
  if(years) content.append(node('div','years',years));
  if(item.summary) content.append(node('p','lead',item.summary));
  let paragraph = 0;
  const quizInstances=new Map();
  for(const b of item.blocks||[]) {
    if(b.type==='embed'){
      if(!compact){
        const occurrence=quizInstances.get(b.target)||0;
        if(b.kind==='quiz') quizInstances.set(b.target,occurrence+1);
        workbookInsert(content,b,key,occurrence);
      }
    } else if(b.type==='table') {
      const table = node('table');
      b.rows.forEach((row,i)=>{
        const r = table.insertRow();
        for(const cell of row) {
          const td = node(i?'td':'th');
          appendParts(td,cell);
          r.append(td);
        }
      });
      content.append(table);
    } else {
      const heading = b.type==='heading';
      const el = heading ? node('h3','ey') : node('p',['lead','drop'][paragraph++]);
      appendParts(el,b.parts);
      if(b.event) el.dataset.event=b.event;
      if(el.classList.contains('drop') && !/^[\s\p{P}]*\p{L}/u.test(el.textContent)) el.classList.remove('drop');
      content.append(el);
    }
  }
  const verified=item.sources.filter(id=>!topic.sources[id].unverified);
  if(verified.length!==item.sources.length) {
    content.prepend(node('div','ey memory',tr('Forrással nem ellenőrzött','Not source-checked')));
  }
  if(kind!=='section'||compact) facts(content,key,compact);
  if(item.portraitSource&&!verified.includes(item.portraitSource)) verified.push(item.portraitSource);
  if(verified.length) content.append(sourceList(verified));
  parent.querySelector('.prose')?.remove();
  parent.append(content);
  parent.scrollTop = 0;
}
function recordsOf(kind) {
  return Object.keys(topic.records).filter(k=>k.startsWith(kind+':'));
}
function populate(view,kind) {
  const strip = view.querySelector('.strip');
  const book = kind==='section';
  const holder = view.querySelector(book?'.reader':'.detail');
  const scroll = node('div','scroll');
  const heading=kind==='event'?node('div','eventHeading'):null;
  const pager=kind==='event'?node('footer','eventPager'):null;
  if(kind==='event') holder.append(heading,scroll,pager);
  else holder.append(scroll);
  const keys = recordsOf(kind);
  const eventKeys=kind==='event'?[...keys].sort((a,b)=>instant(topic.records[a].date)-instant(topic.records[b].date)):null;
  const list = node('div','recordList '+kind+'List');
  const select = (key,tour=false)=>{
    renderRecord(scroll,key);
    if(kind==='event'){
      const prose=scroll.querySelector('.prose'),title=prose.querySelector('h2');
      const meta=title.previousElementSibling,notice=meta.previousElementSibling;
      heading.replaceChildren();
      if(notice?.classList.contains('memory')) heading.append(notice);
      heading.append(meta,title);
      heading.scrollTop=0;
      const i=eventKeys.indexOf(key);
      pager.replaceChildren();
      if(i>0) pager.append(action('‹ '+topic.records[eventKeys[i-1]].title,()=>routes.event(eventKeys[i-1])));
      if(i+1<eventKeys.length) pager.append(action(topic.records[eventKeys[i+1]].title+' ›',()=>routes.event(eventKeys[i+1]),'chip next'));
      pager.scrollTop=0;
      if(!tour) root.showEventMap?.(key);
    }
    if(kind==='term') view.classList.toggle('noMap',!topic.records[key].map);
    for(const button of list.children) button.setAttribute('aria-pressed',button.dataset.key===key);
    // On phones the tab is one scrolling page: go back up to the new event if the reader is past its start.
    if(kind==='event'&&phone.matches&&!tour) showTop(view,view.querySelector('.columns'));
    locationSelection(kind,key);
  };
  routes[kind]=select;
  if(kind==='event'){
    select(topic.start?'event:'+topic.start:keys[0]);
    return select;
  }
  if(book) return mountReader(view,scroll,keys,list);
  else {strip.append(list);mountCards(view,kind,keys,list,select);return}

}
function mountContent() {
  if(!topic.records) return;
  indexText();
  indexRelations();
  mountSearch();
  const views = [...root.querySelectorAll('article')];
  const choose=populate(views[0],'event');
  ['person','term','section'].forEach((kind,i)=>populate(views[i+1],kind));
  shortcuts(views);
  const data=timelineData();
  const full=mountTimeline(views[0],data,false,key=>{
    if(key.startsWith('person:')) openRecord(views[0],key);
    else choose(key);
  });
  const mini=mountTimeline(views[3],data,true,key=>openRecord(views[3],key));
  views[3].mini=mini;
  const compactSwitch=root.querySelector('.compactTimeline');
  compactSwitch.disabled=false;
  compactSwitch.setAttribute('aria-pressed',true);
  compactSwitch.onclick=()=>{
    const on=compactSwitch.getAttribute('aria-pressed')!=='true';
    compactSwitch.setAttribute('aria-pressed',on);
    mini.setCompact(on);
  };
  // Each map reports its date to the timeline above it.
  views[0].timeline=full;
  views[3].timeline=mini;
  // Playback: the main tab follows with its article; the textbook stays on the passage being read.
  views[0].tour={events:full.events,show:key=>{
    // Replaces the history entry, so Back does not step through every event of a playback.
    locationAction(()=>{full.follow(key);choose(key,true)},true);
  }};
  views[3].tour={events:mini.events,show:mini.follow};
  routes.event=key=>locationAction(()=>{full.reveal(key);choose(key)});
  previews();
  if(topic.sidebar) openRecord(views[0],'person:'+topic.sidebar);
  else closeSide(views[0]);
  timelineControls(root.querySelector('.tools'),data,full,()=>{
    closeSide(views[0]);
    if(topic.sidebar) openRecord(views[0],'person:'+topic.sidebar);
  });
}
