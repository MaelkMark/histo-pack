// Keep original indices: saved attempts and the answer key refer to them.
function examChoices(q,item,lang){
  const collator=new Intl.Collator(lang,{numeric:true,sensitivity:'accent'});
  const months=new Intl.DateTimeFormat(lang,{month:'long',timeZone:'UTC'});
  const names=Array.from({length:12},(_,i)=>months.format(Date.UTC(2000,i,1)).toLocaleLowerCase(lang));
  function key(label,type){
    const text=label.trim().toLocaleLowerCase(lang);
    if(type==='date'||type==='year'||(!type&&(/^-?\d{3,4}[.-]\d/.test(text)||names.some(name=>text.includes(name))))){
      const nums=text.match(/\d+/g)?.map(Number)||[];
      const month=names.findIndex(name=>text.includes(name));
      const yearFirst=/^(?:kr\.?\s*e\.?\s*)?-?\d+/.test(text) && (nums.length===1||nums[0]>31||/^-?\d{4}-|^kr\.?\s*e/.test(text));
      const year=yearFirst?nums[0]:nums.at(-1);
      const sign=/^-|kr\.?\s*e\.?|\bbc(e)?\b/.test(text)?-1:1;
      if(year) return sign*year*10000+(month>=0?month+1:nums[1]||0)*100+
        (yearFirst?nums[month<0?2:1]||0:nums.length>1?nums[0]:0);
    }
    return Number(text.replace(/\s/g,'').replace(',','.'));
  }
  const type=q.optionTypes?.[q.answer[item]];
  return q.options.map((o,k)=>[String(k),o])
    .filter(([k])=>item===null||!q.optionTypes||q.optionTypes[k]===type)
    .sort((a,b)=>key(a[1],type)-key(b[1],type)||collator.compare(a[1],b[1]));
}

function mountExam(){
  const view=root.querySelector('#view4'), exam=topic.exam;
  const questions=exam.sections.flatMap(s=>s.questions);
  // Undo the viewBox scale so markers stay the same size at every map extent.
  const markerObserver=new ResizeObserver(entries=>{
    for(const {target:svg} of entries){
      const scale=svg.getScreenCTM()?.a;
      if(!(scale>0)) continue;
      for(const pin of svg.querySelectorAll('.examPin')){
        pin.firstElementChild.setAttribute('transform','scale('+1/scale+')');
      }
    }
  });
  const points=tr('pont','pts'), unsure=tr('Bizonytalan','Unsure');
  const total=list=>list.reduce((n,q)=>n+q.points,0);
  const summary=list=>list.length+tr(' kérdés · ',' questions · ')+total(list)+' '+points;
  const key='histo-pack:exam:'+location.pathname+':'+JSON.stringify(exam);
  let state=null, away=false, timer, warning=false;
  function warn(){
    warning=true;
    if(!view.querySelector('.examWarning')) view.prepend(node('div','examWarning',tr('A mentés nem érhető el. Újratöltéskor elveszhet a kitöltés.','Storage unavailable. Reload may lose answers.')));
  }
  try {state=JSON.parse(localStorage.getItem(key))} catch {warn()}
  function save(){
    try {
      if(state) localStorage.setItem(key,JSON.stringify(state));
      else localStorage.removeItem(key);
    } catch {warn()}
  }
  const running=()=>state && !state.end;
  const selected=()=>state.ids.map(i=>questions[i]);
  function start(ids,original=null){
    state={ids,original,start:Date.now(),answers:{},flags:{},exits:0,orders:{}};
    away=false;
    save();
    render();
  }
  function examPrompt(title,message,label,accept){
    const dialog=node('dialog','examPrompt');
    const heading=node('h2','',title), body=node('p','',message);
    heading.id='examPromptTitle';
    body.id='examPromptBody';
    dialog.setAttribute('aria-labelledby',heading.id);
    dialog.setAttribute('aria-describedby',body.id);
    const buttons=node('div','examActions');
    function dismiss(){
      dialog.close();
      dialog.remove();
    }
    dialog.oncancel=e=>{e.preventDefault();dismiss()};
    const cancel=action(tr('Mégse','Cancel'),dismiss);
    cancel.autofocus=true;
    buttons.append(cancel,action(label,()=>{dismiss();accept()},'examPrimary'));
    dialog.append(heading,body,buttons);
    view.append(dialog);
    dialog.showModal();
  }
  function reset(){
    examPrompt(tr('Eldobod ezt a kitöltést?','Discard this attempt?'),
      state.original?tr('A gyakorlás válaszai elvesznek, az eredeti eredményed megmarad.','Your practice answers will be lost. Your original score will be kept.'):
        tr('A válaszaid és a jelöléseid elvesznek. Visszatérsz a teszt kezdőlapjára.','Your answers and flags will be lost. You’ll return to the test start screen.'),
      tr('Eldobás','Discard'),()=>{
        state=state.original;
        save();
        render();
      });
  }
  function clock(ms){
    const s=Math.floor(ms/1000);
    return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');
  }
  function track(){
    const out=document.hidden||!document.hasFocus();
    if(running() && out && !away){state.exits++;save()}
    away=out;
  }
  window.addEventListener('blur',track);
  window.addEventListener('focus',track);
  document.addEventListener('visibilitychange',track);
  window.addEventListener('beforeunload',e=>{
    if(running()){e.preventDefault();e.returnValue=true}
  });
  function material(box,q){
    if(q.type==='source') box.append(node('blockquote','',q.passage));
    if(q.type==='figure'){
      const e=topic.embeds[q.embed];
      box.append(node('div','ey',e.title));
      if(e.rows){
        const max=Math.max(1,...e.rows.map(r=>r[1]));
        for(const [label,n] of e.rows){
          const bar=node('div','examColumn');
          bar.style.width=100*n/max+'%';
          box.append(node('div','',label+' · '+n),bar);
        }
      }else{
        const img=node('img');
        img.src=e.image||topic.records[e.person].portrait;
        img.alt=e.alt||topic.records[e.person].title;
        box.append(img);
      }
    }
    if(q.type==='map'){
      const geo=atlasGeometry(topic.atlas);
      const svg=atlasSvg('svg',{viewBox:'0 0 900 '+geo.height});
      const rows=geo.active(q.date||topic.atlas.initial);
      for(const r of rows){
        svg.append(atlasSvg('path',{d:r.d,'fill-rule':'evenodd',stroke:'#241e17',fill:r.id===q.highlight?'#c9a14a':topic.atlas.style?.countries?.[r.id]||'#746950'}));
      }
      const anchors=q.markers?.map(mark=>{
        let x,y;
        if(mark.country){
          const found=rows.filter(r=>r.id===mark.country).sort((a,b)=>b.label.score-a.label.score)[0];
          ({x,y}=found.label);
          if(x===undefined){
            // Too narrow for a label chord: use the mean of the outline points.
            const points=found.d.split(/[MLZ]/).filter(Boolean).map(p=>p.split(' ').map(Number));
            [x,y]=[0,1].map(k=>points.reduce((sum,p)=>sum+p[k],0)/points.length);
          }
        }else [x,y]=geo.project([mark.lon,mark.lat]);
        return [x,y];
      })||[];
      let frame=[0,0,900,geo.height];
      if(q.bounds){
        const [w,s,e,n]=q.bounds;
        const [left,top]=geo.project([w,n]), [right,bottom]=geo.project([e,s]);
        frame=[left,top,right,bottom];
      }
      const padding=Math.min(frame[2]-frame[0],frame[3]-frame[1])*.04;
      const left=Math.min(frame[0],...anchors.map(([x])=>x-padding));
      const top=Math.min(frame[1],...anchors.map(([,y])=>y-padding));
      const right=Math.max(frame[2],...anchors.map(([x])=>x+padding));
      const bottom=Math.max(frame[3],...anchors.map(([,y])=>y+padding));
      svg.setAttribute('viewBox',[left,top,right-left,bottom-top].join(' '));
      anchors.forEach(([x,y],n)=>{
        const pin=atlasSvg('g',{class:'examPin',transform:'translate('+x+' '+y+')'});
        const label=atlasSvg('g',{});
        label.append(atlasSvg('circle',{r:9,fill:'#1b1712',stroke:'#e8dcc3','stroke-width':1}),
          atlasSvg('text',{'text-anchor':'middle','dominant-baseline':'central',fill:'#e8dcc3','font-size':12,'font-weight':700},String(n+1)));
        pin.append(label);
        svg.append(pin);
      });
      const expand=action(tr('Térkép nagyítása','Enlarge map'),()=>{
        const dialog=node('dialog','examPrompt examMap');
        dialog.setAttribute('aria-label',q.prompt);
        const bar=node('div','insertBar');
        bar.append(node('b','',q.prompt),action(tr('Vissza','Back'),()=>dialog.close()));
        const fullMap=svg.cloneNode(true);
        dialog.append(bar,fullMap);
        dialog.onclose=()=>{
          markerObserver.unobserve(fullMap);
          dialog.remove();
          expand.focus({preventScroll:true});
        };
        view.append(dialog);
        dialog.showModal();
        if(anchors.length) markerObserver.observe(fullMap);
      },'chip examExpand');
      expand.setAttribute('aria-haspopup','dialog');
      svg.onclick=()=>expand.click();
      box.append(expand,svg);
      if(anchors.length) markerObserver.observe(svg);
    }
  }
  function paper(page){
    for(const s of exam.sections){
      const list=s.questions.filter(q=>selected().includes(q));
      if(!list.length) continue;
      page.append(node('h2','',s.title));
      for(const q of list){
        const i=questions.indexOf(q), box=node('div','examCard insert');
        const head=node('div','insertBar'), area=node('div','answers');
        const flag=action(unsure,()=>{
          state.flags[i]=!state.flags[i];
          flag.setAttribute('aria-pressed',state.flags[i]);
          save();
        });
        flag.setAttribute('aria-pressed',!!state.flags[i]);
        head.append(node('span','ey',(i+1)+'. · '+q.points+' '+points),flag);
        box.append(head,node('h3','',q.prompt));
        material(box,q);
        const answer=state.answers[i]??=[];
        if(q.type==='input'){
          const field=node('input','examInput');
          field.type='text';
          field.maxLength=120;
          field.autocomplete='off';
          field.spellcheck=false;
          field.setAttribute('aria-label',q.prompt);
          field.value=answer[0]||'';
          field.oninput=()=>{
            answer.splice(0,1,...(field.value.trim()?[field.value]:[]));
            save();
          };
          area.append(field);
        }else if(['match','group','gap','source','figure','map'].includes(q.type)){
          if(q.type==='gap') box.append(node('p','',examChoices(q,null,topic.lang).map(row=>row[1]).join('  ·  ')));
          q.items.forEach((item,j)=>{
            const row=node('div','examLine');
            const choices=examChoices(q,j,topic.lang);
            const menu=choiceMenu(item,[['','—'],...choices],String(answer[j]??''),v=>{
              answer[j]=v===''?null:Number(v);
              save();
            });
            row.append(node('span','',item),menu);
            area.append(row);
          });
        }else if(['order','chain'].includes(q.type)){
          box.append(node('p','',tr('Húzd a sorokat vagy használd a ↑ ↓ billentyűket.','Drag rows or use ↑ ↓.')));
          if(!state.orders[i]){
            const order=q.options.map((_,k)=>k);
            for(let k=order.length-1;k>0;k--){
              const j=Math.floor(Math.random()*(k+1));
              [order[k],order[j]]=[order[j],order[k]];
            }
            if(order.every((x,j)=>x===q.answer[j])) order.reverse();
            state.orders[i]=order;
          }
          const bind=sortableRows(area,()=>{
            state.answers[i]=[...area.children].map(row=>Number(row.dataset.index));
            save();
          });
          for(const k of answer.length?answer:state.orders[i]){
            const row=node('div','orderItem',q.options[k]);
            row.dataset.index=k;
            row.tabIndex=0;
            bind(row);
            area.append(row);
          }
        }else{
          const multi=q.type==='multiple';
          if(multi) box.append(node('p','',tr('Több válasz jelölhető. Helyes: +1, téves: −1, minimum 0 pont.','Select all that apply. Correct +1, wrong −1, minimum 0.')));
          q.options.forEach((o,k)=>{
            const button=action(o,()=>{
              if(answer.includes(k)) answer.splice(answer.indexOf(k),1);
              else if(multi) answer.push(k);
              else answer.splice(0,1,k);
              [...area.children].forEach((el,j)=>el.setAttribute('aria-pressed',answer.includes(j)));
              save();
            },'quizChoice');
            button.setAttribute('aria-pressed',answer.includes(k));
            area.append(button);
          });
        }
        box.append(area);
        page.append(box);
      }
    }
    page.append(action(tr('Beadás','Submit'),submit,'examPrimary'));
    save();
  }
  function submit(){
    const missing=state.ids.filter(i=>{
      const a=state.answers[i];
      return !a.length || questions[i].items?.some((_,j)=>a[j]==null);
    });
    if(!missing.length) return finish();
    examPrompt(tr('Beadod a hiányos tesztet?','Submit an incomplete test?'),
      tr('Hiányos vagy üres válaszok: ','Incomplete or unanswered questions: ')+missing.map(i=>i+1).join(', ')+
      tr('. Beadás után már nem módosíthatod a válaszaidat.','. You cannot change your answers after submitting.'),
      tr('Beadás így is','Submit anyway'),finish);
  }
  function finish(){
    state.end=Date.now();
    save();
    render();
  }
  function results(page){
    const original=state.original||state;
    const score=(attempt,i)=>examScore(questions[i],attempt.answers[i]);
    const sum=(attempt,ids)=>ids.reduce((n,i)=>n+score(attempt,i),0);
    const card=node('div','examCard');
    const line=(label,value)=>{
      const row=node('div','examLine');
      row.append(node('span','',label),node('span','',value));
      card.append(row);
    };
    card.append(node('div','ey',state.original?tr('Gyakorlás','Retry'):tr('Eredmény','Results')),
      node('h2','',sum(state,state.ids)+' / '+total(selected())+' '+points));
    if(state.original) line(tr('Eredeti eredmény','Original score'),sum(original,original.ids)+' / '+total(questions));
    line(tr('Eltelt idő · ablakváltások','Time · window exits'),clock(original.end-original.start)+' · '+original.exits);
    for(const tag of new Set(selected().map(q=>q.topic))){
      const ids=state.ids.filter(i=>questions[i].topic===tag);
      line(tag,sum(state,ids)+' / '+total(ids.map(i=>questions[i])));
    }
    const actions=node('div','examActions'), review=node('div');
    let shown=false;
    const toggle=action(tr('Megoldások mutatása','Show solutions'),()=>{
      shown=!shown;
      toggle.textContent=shown?tr('Megoldások elrejtése','Hide solutions'):tr('Megoldások mutatása','Show solutions');
      draw();
    });
    actions.append(toggle);
    const mistakes=state.ids.filter(i=>score(state,i)<questions[i].points);
    if(mistakes.length) actions.append(action(tr('Hibák újrapróbálása','Retry mistakes'),()=>start(mistakes,original),'examPrimary'));
    if(state.original) actions.append(action(tr('Eredeti eredmény','Original result'),()=>{state=original;save();render()}));
    actions.append(action(tr('Új teszt','New test'),()=>{state=null;save();render()}));
    card.append(actions);
    page.append(card,review);
    function draw(){
      for(const svg of review.querySelectorAll('svg:has(>.examPin)')) markerObserver.unobserve(svg);
      review.replaceChildren();
      for(const i of state.ids){
        const q=questions[i], value=score(state,i), answer=state.answers[i];
        const box=node('div','examCard insert'),head=node('div','insertBar');
        head.append(node('span','ey',(i+1)+'. '+q.topic+(state.flags[i]?' · '+unsure:'')),
          node('strong',value===q.points?'examRight':'examMiss',value+' / '+q.points+' '+points));
        box.append(head,node('h3','',q.prompt));
        if(shown){
          material(box,q);
          const format=(values,solution)=>values.map(k=>{
            if(k==null) return '—';
            if(q.type==='input') return k;
            const date=q.events && solution && q.type==='order'?dateLabel(topic.records['event:'+q.events[k]].date):'';
            return q.options[k]+(date?' ('+date+')':'');
          }).join(['chain','order'].includes(q.type)?' → ':' · ')||'—';
          const rows=q.items||[''];
          rows.forEach((item,j)=>{
            if(item) box.append(node('p','',item));
            const correct=item?answer[j]===q.answer[j]:value===q.points;
            box.append(node('div',correct?'examCorrect':'examIncorrect',
              tr('Válaszod: ','Your answer: ')+format(item?[answer[j]]:answer,correct)));
            if(!correct) box.append(node('div','examCorrect',
              tr('Megoldás: ','Solution: ')+format(item||q.type==='input'?[q.answer[item?j:0]]:q.answer,true)));
          });
          box.append(node('p','',q.explanation));
        }
        box.append(action(tr('Tananyag: ','Read: ')+topic.records[q.source].title,()=>navigate(q.source),'examLink'));
        review.append(box);
      }
    }
    draw();
  }
  function render(){
    clearInterval(timer);
    markerObserver.disconnect();
    root.classList.toggle('examLocked',!!running());
    view.replaceChildren();
    view.scrollTop=0;
    const page=node('div','examPage');
    if(running()){
      const bar=node('div','examBar'),time=node('strong');
      const tick=()=>time.textContent=state.original?tr('Gyakorlás · időmérés nélkül','Untimed retry'):clock(Date.now()-state.start);
      tick();
      if(!state.original) timer=setInterval(tick,500);
      bar.append(time,node('span','ey',summary(selected())),action(tr('Visszaállítás','Reset'),reset));
      view.append(bar);
    }
    view.append(page);
    if(warning) warn();
    if(!state){
      const intro=node('div','examCard intro');
      intro.append(node('div','ey',summary(questions)),node('h2','',exam.description),
        node('p','',tr('A teszt alatt a tananyag nem érhető el. Az óra folyamatosan jár, az ablakváltásokat számoljuk. A válaszokat beadásig módosíthatod, értékelést csak utána kapsz.','The document is locked during the test. Time runs continuously and window exits are counted. Edit answers until submission; feedback follows only afterwards.')));
      exam.sections.forEach((s,i)=>{
        const row=node('div','examLine');
        row.append(node('span','',(i+1)+'. '+s.title),node('span','',summary(s.questions)));
        intro.append(row);
      });
      intro.append(action(tr('Teszt indítása','Start test'),()=>start(questions.map((_,i)=>i)),'examPrimary'));
      page.append(intro);
    }else if(running()) paper(page);
    else results(page);
  }
  if(running()) root.querySelector('#tab4').click();
  render();
}

function examScore(q,a){
  if(q.type==='input'){
    const normalize=value=>value.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
    return typeof a[0]==='string'&&q.answer.some(value=>normalize(value)===normalize(a[0]))?q.points:0;
  }
  if(q.type==='multiple') return Math.max(0,a.reduce((n,x)=>n+(q.answer.includes(x)?1:-1),0));
  if(q.type==='order'||q.type==='chain'){
    return a.slice(1).filter((x,j)=>q.answer.indexOf(x)===q.answer.indexOf(a[j])+1).length;
  }
  if(q.items) return q.answer.filter((x,j)=>a[j]===x).length;
  return a[0]===q.answer[0]?q.points:0;
}
