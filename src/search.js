const lower=s=>s.normalize('NFC').toLocaleLowerCase(topic.lang);
const searchIndex=new Map();
function indexText(){
  const terms=new Map();
  for(const key of recordsOf('term')){
    const item=topic.records[key];
    for(const word of [item.title,...item.aliases||[]]){
      const name=lower(word);
      if(!terms.has(name)) terms.set(name,key);
      else if(terms.get(name)!==key) terms.set(name,null);
    }
  }
  const words=[...terms.keys()].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&'));
  const pattern=words.length?new RegExp('(?<![\\p{L}\\p{M}\\p{N}_])(?:'+words.join('|')+')(?![\\p{L}\\p{M}\\p{N}_])','giu'):null;
  for(const [key,item] of Object.entries(topic.records)){
    const seen=new Set([key]),body=[];
    function link(s){
      if(!pattern) return [s];
      s=s.normalize('NFC');
      const out=[];
      let start=0;
      for(const match of s.matchAll(pattern)){
        const target=terms.get(lower(match[0]));
        if(!target||seen.has(target)) continue;
        seen.add(target);
        out.push(s.slice(start,match.index),{kind:'term',target:target.slice(5),text:match[0]});
        start=match.index+match[0].length;
      }
      out.push(s.slice(start));
      return out;
    }
    function process(parts){
      body.push(plain(parts));
      return parts.flatMap(p=>{
        if(typeof p==='string') return link(p);
        if(p.kind==='term') seen.add('term:'+p.target);
        if(['strong','em'].includes(p.kind)) p.parts=link(p.text);
        return [p];
      });
    }
    for(const b of item.blocks||[]){
      if(b.parts) b.parts=process(b.parts);
      else if(b.rows) b.rows=b.rows.map(row=>row.map(process));
    }
    searchIndex.set(key,[[item.title],[...item.aliases||[],item.short].filter(Boolean),item.summary?[item.summary]:body].map(group=>group.map(lower)));
  }
}
function ranked(query,keys){
  const q=lower(query.trim()),scores=[];
  for(const key of keys){
    let score=Infinity;
    searchIndex.get(key).forEach((group,i)=>{
      for(const text of group){
        const at=text.indexOf(q);
        if(at>=0) score=Math.min(score,(text===q?0:at===0?3:6)+i);
      }
    });
    if(isFinite(score)) scores.push({key,score});
  }
  return scores.sort((a,b)=>a.score-b.score||topic.records[a.key].title.localeCompare(topic.records[b.key].title,topic.lang)).map(s=>s.key);
}
function mountSearch(){
  const input=root.querySelector('header input'),box=node('div','results');
  input.readOnly=false;
  box.hidden=true;
  root.querySelector('header').append(box);
  let index=-1;
  function hide(){box.hidden=true}
  // Phones have no header: a button beside the tabs opens the search over the whole screen.
  function setOpen(open){
    root.classList.toggle('searching',open);
    if(open) input.focus();
    else{hide();input.value='';input.blur()}
  }
  const opener=action('',()=>setOpen(true),'searchButton phoneOnly');
  opener.innerHTML=glass;
  opener.title=tr('Keresés','Search');
  opener.setAttribute('aria-label',opener.title);
  root.querySelector('[role=tablist]').after(opener);
  const close=action('×',()=>setOpen(false),'searchClose phoneOnly');
  close.setAttribute('aria-label',tr('Keresés bezárása','Close search'));
  root.querySelector('header').append(close);
  root.openSearch=()=>phone.matches?setOpen(true):input.focus();
  phone.addEventListener('change',()=>setOpen(false));
  function place(){
    const r=input.getBoundingClientRect();
    box.style.top=r.bottom+4+'px';
    box.style.left=clamp(r.right-box.offsetWidth,4,innerWidth-box.offsetWidth-4)+'px';
  }
  function update(){
    if(!input.value.trim()) return hide();
    box.replaceChildren();
    index=-1;
    for(const key of ranked(input.value,searchIndex.keys())){
      const item=topic.records[key];
      const b=action('',()=>{setOpen(false);navigate(key)},'result');
      b.dataset.key=key;
      b.append(node('span','ey '+kindOf(key),kindName(kindOf(key))+(memory(item)?tr(' · Nem ellenőrzött',' · Not source-checked'):'')),node('b','',item.title));
      if(item.roles) b.append(node('span','resultRole',roleText(item)));
      box.append(b);
    }
    if(!box.childElementCount) box.append(node('p','',tr('Nincs találat','No results')));
    box.hidden=false;
    box.scrollTop=0;
    place();
  }
  input.oninput=input.onfocus=update;
  input.onkeydown=e=>{
    if(box.hidden) return;
    if(e.key==='Enter') box.querySelectorAll('button')[Math.max(0,index)]?.click();
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      const buttons=box.querySelectorAll('button');
      if(!buttons.length) return;
      buttons[index]?.classList.remove('active');
      index=clamp(index+(e.key==='ArrowDown'?1:-1),0,buttons.length-1);
      buttons[index].classList.add('active');
      buttons[index].scrollIntoView({block:'nearest'});
    }
  };
  for(const name of ['pointerdown','focusin']) document.addEventListener(name,e=>{
    if(!root.classList.contains('searching')&&!box.contains(e.target)&&e.target!==input) hide();
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape') return;
    if(root.classList.contains('searching')){e.preventDefault();setOpen(false)}
    else hide();
  });
  window.addEventListener('resize',place);
}
