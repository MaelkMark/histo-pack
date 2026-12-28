function expandable(body,title,kind){
  const box=node('div','insert '+kind);
  const bar=node('div','insertBar');
  const label=tr('Nagyítás','Expand');
  const toggle=action(label,()=>{
    const view=body.closest('article');
    closeSide(view);
    if(box.parentNode===view){
      anchor.replaceWith(box);
      box.classList.remove('enlarged');
      anchor.style.height='';
      toggle.textContent=label;
      document.removeEventListener('keydown',escape);
      view.querySelectorAll(':scope > .strip,:scope > .columns').forEach(el=>el.inert=false);
    }else{
      anchor.style.height=box.offsetHeight+'px';
      box.replaceWith(anchor);
      view.append(box);
      box.classList.add('enlarged');
      toggle.textContent=tr('Vissza','Back');
      document.addEventListener('keydown',escape);
      view.querySelectorAll(':scope > .strip,:scope > .columns').forEach(el=>el.inert=true);
    }
    toggle.focus({preventScroll:true});
  });
  const anchor=node('div');
  const escape=e=>{if(e.key==='Escape') toggle.click()};

  bar.append(node('b','',title),toggle);
  box.append(bar);
  body.append(box);
  return box;
}
function workbookInsert(body,b,recordKey,occurrence){
  const e=topic.embeds[b.kind+':'+b.target];
  if(b.kind==='remember'){
    const note=node('div','remember');
    note.append(node('div','ey',e.title),node('strong','',e.text));
    body.append(note);
    return;
  }
  if(b.kind==='quiz'){
    const quiz=node('div','insert quiz');
    quiz.dataset.mode=e.mode;
    quiz.append(node('b','insertBar',e.title));
    body.append(quiz);
    return workbookQuiz(quiz,e,recordKey,b.target,occurrence);
  }
  const box=expandable(body,e.title,b.kind);
  if(b.kind==='figure'){
    const item=topic.records[e.person],img=node('img');
    img.src=e.image||item.portrait;
    img.alt=e.alt||item.title;
    box.append(img,sourceList([e.image?e.source:item.portraitSource]));
  }
  if(b.kind==='document') box.append(node('blockquote','',e.text),node('small','',e.credit));
  if(b.kind==='table'){
    const table=node('table');
    e.rows.forEach((row,i)=>{
      const r=table.insertRow();
      row.forEach(value=>r.append(node(i?'td':'th','',value)));
    });
    box.append(table);
  }
  if(b.kind==='chart'){
    const max=Math.max(1,...e.rows.map(r=>r[1]));
    for(const [name,n] of e.rows){
      const bar=node('div','column');
      bar.style.width=100*n/max+'%';
      box.append(node('div','',name+' · '+n.toLocaleString(topic.lang)),bar);
    }
  }
  if(b.kind==='family-tree'){
    e.rows.forEach(row=>{
      const level=node('div','generation');
      row.forEach(name=>level.append(node('span','',name)));
      box.append(level);
    });
  }
  if(b.kind==='battle-map'){
    const holder=node('div','battleHolder');
    holder.id='battle'+(++battleCount);
    holder.dataset.event=e.event;
    box.append(holder);
  }
}
let battleCount=0;
