function quizStorage(e,recordKey,id,occurrence){
  const key='histo-pack:quiz:'+JSON.stringify([window.location.pathname,topic.lang,topic.title,recordKey,id,occurrence]);
  const signature=JSON.stringify(e.mode==='order'
    ?[e.mode,e.title,e.options,e.events,e.events.map(id=>topic.records['event:'+id]?.date)]
    :[e.mode,e.title,e.options,e.answer]);
  function report(error){
    console.error('Quiz progress storage error:',error);
    if(root.querySelector('.storageWarning')) return;
    const warning=node('span','storageWarning',tr('A kvízhaladás nem olvasható vagy menthető','Quiz progress cannot be read or saved'));
    warning.setAttribute('role','alert');
    root.querySelectorAll('.tools')[3].append(warning);
  }
  return {
    load(){
      let raw;
      try {raw=window.localStorage.getItem(key)}
      catch(error){report(error);return null}
      if(raw===null) return null;
      let saved;
      try {saved=JSON.parse(raw)}
      catch(error){report(error);return null}
      if(!saved||typeof saved!=='object'||!Object.hasOwn(saved,'signature')||!Object.hasOwn(saved,'answer')){
        report(new Error('Invalid saved quiz progress'));
        return null;
      }
      if(saved.signature!==signature) return {stale:true};
      return saved;
    },
    save(answer){
      try {window.localStorage.setItem(key,JSON.stringify({signature,answer}))}
      catch(error){report(error)}
    },
    remove(){
      try {window.localStorage.removeItem(key)}
      catch(error){report(error)}
    }
  };
}

function workbookQuiz(box,e,recordKey,id,occurrence){
  const area=node('div','answers'), feedback=node('div','feedback');
  feedback.setAttribute('role','status');
  const actions=node('div','quizActions');
  box.append(area,actions);
  const storage=quizStorage(e,recordKey,id,occurrence);
  const restore=[];
  let showAnswer,readAnswer,applyAnswer,isCorrect,submitButton;
  box.resetInsert=()=>{
    for(const reset of restore) reset();
    for(const picked of area.querySelectorAll('.picked')) picked.classList.remove('picked');
    invalidate();
  };
  const check=(ok,persist=true)=>{
    if(submitButton) submitButton.disabled=false;
    feedback.textContent=ok
      ?tr('Helyes!','Correct!')+(e.mode==='order'?'':' '+e.why)
      :tr('Próbáld újra!','Try again!');
    box.dataset.result=ok?'right':'wrong';
    if(persist){
      if(ok) storage.save(readAnswer());
      else storage.remove();
    }
    root.updateScore?.();
  };
  function submit(fn){
    submitButton=action(tr('Ellenőrzés','Check'),()=>check(fn()),'chip submitAnswer');
    actions.append(submitButton);
  }
  if(e.mode==='map'){
    const geo=atlasGeometry(topic.atlas);
    const svg=atlasSvg('svg',{viewBox:'0 0 900 '+geo.height});
    let picked=null;
    for(const [index,r] of geo.active(topic.atlas.initial).entries()){
      const path=atlasSvg('path',{d:r.d,tabindex:0,role:'button','aria-label':tr(r.hu,r.en),
        'data-id':r.id,'fill-rule':'evenodd'});
      path.onclick=()=>{
        applyAnswer({id:r.id,index});
        check(r.id===e.answer);
      };
      path.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();path.onclick()}};
      svg.append(path);
    }
    readAnswer=()=>picked;
    isCorrect=value=>value&&typeof value==='object'&&value.id===e.answer&&
      Number.isInteger(value.index)&&svg.querySelectorAll('path')[value.index]?.dataset.id===value.id;
    applyAnswer=value=>{
      picked=value;
      svg.querySelectorAll('path').forEach((path,index)=>path.classList.toggle('picked',index===value.index));
    };
    showAnswer=()=>{
      for(const path of svg.querySelectorAll('path')) path.classList.toggle('picked',path.dataset.id===e.answer);
    };
    restore.push(()=>picked=null);
    area.append(svg);
  }else if(e.mode==='fill'){
    const input=node('input');
    input.placeholder=tr('Válasz','Answer');
    input.setAttribute('aria-label',e.title);
    area.append(input);
    restore.push(()=>input.value='');
    readAnswer=()=>input.value;
    applyAnswer=value=>input.value=value;
    isCorrect=value=>typeof value==='string'&&e.answer.some(a=>lower(a)===lower(value.trim()));
    showAnswer=()=>applyAnswer(e.answer[0]);
    submit(()=>isCorrect(readAnswer()));
    input.onkeydown=ev=>{if(ev.key==='Enter') actions.firstChild.click()};
  }else if(e.mode==='order'){
    const correct=e.options;
    const dates=e.events.map(id=>topic.records['event:'+id].date);
    const precision=dates.map(()=>1);
    const bindRow=sortableRows(area,invalidate);
    for(let i=1;i<dates.length;i++){
      const a=dates[i-1],b=dates[i];
      const parts=value=>{
        const [year,month=1,day=1]=value.replace(/^-/,'').split('-').map(Number);
        return [serialYear(value.startsWith('-')?-year:year),month,day];
      };
      const [ay,am,ad]=parts(a),[by,bm,bd]=parts(b);
      if(by===ay || (by===ay+1 && (bm<am || (bm===am && bd<ad)))){
        precision[i-1]=Math.max(precision[i-1],2);
        precision[i]=Math.max(precision[i],2);
        if(ay===by && am===bm){
          precision[i-1]=precision[i]=3;
        }
      }
    }
    const rows=correct.map((label,i)=>{
      const row=node('div','orderItem');
      row.tabIndex=0;
      row.setAttribute('role','button');
      row.setAttribute('aria-label',label+' — '+tr('Nyilakkal mozgatható','Use arrow keys to reorder'));
      const date=dates[i].match(/^-?\d+(?:-\d\d){0,2}/)[0];
      const parts=date.replace(/^-/,'').split('-').slice(0,precision[i]);
      const formatted=(date.startsWith('-')?'-':'')+parts.join('-');
      row.append(node('span','orderLabel',label),node('span','orderDate',dateLabel(formatted)));
      bindRow(row);
      return row;
    });
    const setOrder=values=>values.forEach(value=>area.append(rows[correct.indexOf(value)]));
    const shuffle=()=>{
      const values=correct.slice();
      for(let i=values.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [values[i],values[j]]=[values[j],values[i]];
      }
      if(values.every((value,i)=>value===correct[i])) [values[0],values[1]]=[values[1],values[0]];
      setOrder(values);
    };
    readAnswer=()=>[...area.children].map(row=>row.querySelector('.orderLabel').textContent);
    applyAnswer=setOrder;
    isCorrect=values=>Array.isArray(values)&&values.length===correct.length&&values.every((v,i)=>v===correct[i]);
    showAnswer=()=>applyAnswer(correct);
    restore.push(shuffle);
    shuffle();
    submit(()=>isCorrect(readAnswer()));
  }else if(e.mode==='match'){
    const correct=e.answer;
    const inputs=e.options.map(label=>{
      const row=node('div','pair',label);
      const select=choiceMenu(row.textContent,[['','—'],...[...correct.slice(1),correct[0]].map(v=>[v,v])],'',invalidate);
      restore.push(()=>{select.close();select.setValue('')});
      row.append(select);
      area.append(row);
      return select;
    });
    readAnswer=()=>inputs.map(s=>s.value);
    applyAnswer=values=>inputs.forEach((s,i)=>s.setValue(values[i]));
    isCorrect=values=>Array.isArray(values)&&values.length===correct.length&&values.every((v,i)=>v===correct[i]);
    showAnswer=()=>applyAnswer(correct);
    submit(()=>isCorrect(readAnswer()));
  }else{
    if(e.mode==='image'){
      const img=node('img');
      img.alt=tr('Arckép','Portrait');
      img.src=e.image||topic.records[e.person].portrait;
      if(e.image) img.alt=e.alt;
      area.append(img);
    }
    const multi=e.mode==='multiple',selected=new Set();
    let picked=null;
    const options=e.mode==='boolean'?[true,false]:e.options;
    for(const opt of options){
      const label=typeof opt==='boolean'?(opt?tr('Igaz','True'):tr('Hamis','False')):opt;
      const button=action(label,()=>{
        if(!multi){
          applyAnswer(opt);
          check(opt===e.answer);
        }else{
          if(selected.has(opt)) selected.delete(opt);else selected.add(opt);
          button.setAttribute('aria-pressed',selected.has(opt));
        }
      },'quizChoice');
      if(multi) button.setAttribute('aria-pressed',false);
      area.append(button);
    }
    readAnswer=()=>multi?[...selected]:picked;
    isCorrect=value=>multi
      ?Array.isArray(value)&&value.length===e.answer.length&&new Set(value).size===value.length&&e.answer.every(a=>value.includes(a))
      :value===e.answer;
    applyAnswer=value=>{
      picked=multi?null:value;
      selected.clear();
      area.querySelectorAll('.quizChoice').forEach((button,i)=>{
        const opt=options[i],right=multi?value.includes(opt):opt===value;
        if(multi){
          button.setAttribute('aria-pressed',right);
          if(right) selected.add(opt);
        }else button.classList.toggle('picked',right);
      });
    };
    showAnswer=()=>applyAnswer(e.answer);
    restore.push(()=>{
      picked=null;
      selected.clear();
      for(const b of area.querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed',false);
    });
    if(multi) submit(()=>isCorrect(readAnswer()));
  }
  const reveal=action(tr('Megoldás','Solution'),()=>{
    showAnswer();
    if(box.dataset.result!=='right') box.dataset.result='shown';
    feedback.textContent=e.mode==='order'
      ?(box.dataset.result==='right'?tr('Helyes!','Correct!'):'')
      :e.why;
    if(submitButton) submitButton.disabled=true;
  },'chip solutionAnswer');
  actions.append(reveal,feedback);
  function invalidate(){
    if(submitButton) submitButton.disabled=false;
    delete box.dataset.result;
    feedback.textContent='';
    storage.remove();
    root.updateScore?.();
  }
  area.onchange=invalidate;
  area.oninput=invalidate;
  if(e.mode==='multiple') area.addEventListener('click',ev=>{if(ev.target.matches('.quizChoice')) invalidate()},true);
  const saved=storage.load();
  if(saved){
    if(!saved.stale&&isCorrect(saved.answer)){
      applyAnswer(saved.answer);
      check(true,false);
    }else{
      storage.remove();
      feedback.textContent=tr('A mentett válasz megváltozott vagy érvénytelen.','The saved answer is outdated or invalid.');
    }
  }
}

function studyTools(view,scroll){
  const tools=root.querySelectorAll('.tools')[3],toggle=tools.querySelector('.switch.study');
  const score=node('span','score'),quizzes=[...scroll.querySelectorAll('.quiz')];
  tools.append(score);
  root.updateScore=()=>score.textContent=quizzes.length?tr('Helyes: ','Correct: ')+quizzes.filter(q=>q.dataset.result==='right').length+'/'+quizzes.length:'';
  root.updateScore();
  const facts=[...scroll.querySelectorAll('p .entity,p strong,h2 .entity,.remember strong,td .entity,.insert.table td')].filter(el=>!el.parentElement.closest('strong'));
  for(const p of scroll.querySelectorAll('p,td')){
    const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT),texts=[];
    while(walker.nextNode()) if(!walker.currentNode.parentElement.closest('strong,.entity,a,.insert.table')) texts.push(walker.currentNode);
    for(const t of texts){
      const parts=t.data.split(/(\b\d{3,4}(?:\.\s*\p{L}+\s+\d{1,2}\.)?)/gu);
      if(parts.length>1) t.replaceWith(...parts.map((v,i)=>{
        if(!(i%2)) return v;
        const span=node('span','',v);
        facts.push(span);
        return span;
      }));
    }
  }
  toggle.disabled=false;
  toggle.setAttribute('aria-pressed',false);
  const hint=tr('Kattints a felfedéshez vagy elrejtéshez.','Click to reveal or hide.');
  toggle.title=hint;
  toggle.onclick=()=>{
    const active=view.classList.toggle('studying');
    toggle.setAttribute('aria-pressed',active);
    for(const el of facts){
      el.classList.toggle('secret',active);
      el.classList.remove('revealed');
      if(active){el.tabIndex=0;el.title=hint;el.setAttribute('aria-label',hint)}
      else{el.removeAttribute('tabindex');el.removeAttribute('title');el.removeAttribute('aria-label')}
    }
  };
  for(const el of facts){
    el.addEventListener('click',ev=>{
      if(!el.matches('.secret')) return;
      ev.stopImmediatePropagation();
      if(el.classList.toggle('revealed')) el.removeAttribute('aria-label');
      else el.setAttribute('aria-label',hint);
    },true);
    if(el.tagName!=='BUTTON') el.onkeydown=ev=>{
      if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();el.click()}
    };
  }
}

function sortableRows(area,invalidate){
    const animations=new WeakMap();
    function moveRow(row,before){
      const items=[...area.children],old=items.indexOf(row);
      if(before===row || before===row.nextSibling || (!before && old===items.length-1)) return false;
      const positions=items.filter(item=>item!==row).map(item=>[item,item.getBoundingClientRect().top]);
      area.insertBefore(row,before);
      if([...area.children].indexOf(row)===old) return false;
      if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        for(const [item,top] of positions){
          animations.get(item)?.cancel();
          const delta=top-item.getBoundingClientRect().top;
          if(delta) animations.set(item,item.animate(
            [{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],
            {duration:180,easing:'ease-out'}));
        }
      }
      return true;
    }
    return row=>{
      row.onkeydown=ev=>{
        if(!['ArrowUp','ArrowDown'].includes(ev.key)) return;
        ev.preventDefault();
        ev.stopPropagation();
        const items=[...area.children],index=items.indexOf(row),next=index+(ev.key==='ArrowUp'?-1:1);
        if(next<0||next>=items.length) return;
        if(moveRow(row,ev.key==='ArrowUp'?items[next]:items[next].nextSibling)) invalidate();
        row.focus();
      };
      row.onpointerdown=ev=>{
        if(ev.button!==0 || area.onpointermove) return;
        ev.preventDefault();
        animations.get(row)?.cancel();
        const offset=ev.clientY-row.getBoundingClientRect().top;
        area.setPointerCapture(ev.pointerId);
        row.classList.add('dragging');
        row.ownerDocument?.documentElement.classList.add('orderDragging');
        area.onpointermove=move=>{
          if(move.pointerId!==ev.pointerId) return;
          row.style.transform='';
          const items=[...area.children];
          const target=items.find(item=>item!==row && move.clientY<item.getBoundingClientRect().top+item.getBoundingClientRect().height/2);
          const changed=moveRow(row,target||null);
          row.style.transform='translateY('+(move.clientY-offset-row.getBoundingClientRect().top)+'px)';
          if(changed) invalidate();
        };
        const finish=event=>{
          if(event.pointerId!==ev.pointerId) return;
          area.onpointermove=null;
          area.onpointerup=null;
          area.onpointercancel=null;
          area.onlostpointercapture=null;
          row.classList.remove('dragging');
          row.ownerDocument?.documentElement.classList.remove('orderDragging');
          row.style.transform='';
        };
        area.onpointerup=finish;
        area.onpointercancel=finish;
        area.onlostpointercapture=finish;
      };
    };
}
