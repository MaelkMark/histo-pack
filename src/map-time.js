const mapDay=86400000;
function mapDates(data,raw){
  const days=new Set([data.first,data.last,...(data.dates||[])]);
  for(const row of (raw?data.records:data.adjusted||data.records)){
    days.add(row.first);
    if(row.last<data.last) days.add(new Date(Date.parse(row.last)+mapDay).toISOString().slice(0,10));
  }
  for(const group of data.style?.alliances||[]){
    days.add(group.from);
    days.add(group.untilMonth+'-01');
  }
  for(const key of recordsOf('event')){
    const item=topic.records[key];
    for(const date of [item.date,item.end]){
      const stamp=atlasDay(date);
      if(stamp?.length===10) days.add(stamp);
    }
  }
  return [...days].filter(d=>d>=data.first&&d<=data.last).sort();
}

function mapPlayback(data,state,panels,render){
  state.delay=1800;
  let timer,frame,owner;
  function stop(){
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    owner?.playing(false);
    owner=null;
  }
  function change(day,overview=false){
    stop();
    state.clearScene?.();
    if(!campaignAt(day,state)) state.limited=false;
    state.overview=overview;
    state.day=day;
    render();
  }
  function play(panel){
    if(owner) return stop();
    owner=panel;
    panel.playing(true);
    const campaign=state.limited&&campaignAt(state.day,state);
    // With the slider at its very end, play starts over at once.
    const ended=!state.overview&&state.day>=(campaign?campaign.stages.at(-1)[0]:data.last);
    // Outside a campaign or comparison, play tours the events; battle maps inside the text keep their dates.
    // A map without its own timeline (the terms tab) tours the main one.
    const source=!campaign&&!state.compare&&data.edition&&panel.main&&
      (panel.box.closest('article').tour||root.querySelector('#view0').tour);
    if(source && tour(panel,source,ended)) return;
    const dates=campaign?campaign.stages.map(s=>s[0]):mapDates(data,state.raw);
    let i=state.overview||ended?0:dates.findIndex(d=>d>state.day);
    if(i<0) i=0;
    function next(){
      if(!panel.box.offsetHeight || document.hidden) return stop();
      state.clearScene?.();
      state.overview=false;
      state.day=dates[i++];
      render();
      if(i===dates.length) stop();
      else timer=setTimeout(next,state.delay);
    }
    // Neither the end of the slider nor a campaign overview is a step to pause on.
    if(ended||state.overview) next();
    else timer=setTimeout(next,state.delay);
  }
  // Glides the date to each event in turn and pauses on it; the playback speed sets the pause.
  function tour(panel,source,ended){
    const stops=source.events().map(key=>({key,day:state.sceneDay(key)})).sort((a,b)=>a.day.localeCompare(b.day));
    if(!stops.length) return false;
    const at=stops.findIndex(s=>s.key===state.scene?.key && s.day===state.day);
    let i=at<0?stops.findIndex(s=>s.day>state.day):at+1;
    if(ended||i<0||i===stops.length) i=0;
    const hidden=()=>!panel.box.offsetHeight||document.hidden;
    function arrive(){
      const {key}=stops[i++];
      source.show(key);
      state.selectScene(key,false,true);
      if(i===stops.length) stop();
      else timer=setTimeout(travel,state.delay);
    }
    function travel(){
      if(hidden()) return stop();
      const from=Date.parse(state.day),to=Date.parse(stops[i].day);
      // Longer for a bigger gap, within limits. Going back to the start is a plain jump.
      if(!(to>from)) return arrive();
      const length=Math.min(1500,400+(to-from)/mapDay*3);
      state.clearScene();
      state.war=undefined;
      state.limited=state.overview=false;
      let began;
      function step(now){
        if(hidden()) return stop();
        began??=now;
        const part=Math.max(0,(now-began)/length);
        if(part>=1) return arrive();
        state.day=new Date(from+(to-from)*part).toISOString().slice(0,10);
        render();
        frame=requestAnimationFrame(step);
      }
      frame=requestAnimationFrame(step);
    }
    travel();
    return true;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});
  root.addEventListener('click',e=>{if(owner && !owner.box.offsetHeight) stop()});
  return {stop,change,play};
}

function mapStamp(day){
  const date=atlasDate(day);
  const bce=date.startsWith('-'),[year,month,dayOfMonth]=date.replace(/^-?0*/,'').split('-');
  if(!en) return (bce?'Kr. e. ':'')+[year,month,dayOfMonth].join('.')+'.';
  return shortMonth(month)+' '+Number(dayOfMonth)+', '+year+(bce?' BCE':'');
}
function shortMonth(month){
  return new Intl.DateTimeFormat(topic.lang,{month:'short'}).format(new Date(2000,month-1,1));
}

function mapDateSelect(data,choose,caption=''){
  const host=node('div','filters mapDates');
  const label=tr('Kiemelt dátumok','Key dates');
  const button=node('button','chip',label);
  button.insertAdjacentHTML('beforeend',down);
  const popup=node('div','filterMenu');
  const toggle=customSelect(host,button,popup,caption?caption+' · '+label:label);
  host.append(button,popup);
  host.hidden=!data.dates?.length;
  for(const day of data.dates||[]){
    const option=action('',()=>{
      toggle(false);
      button.focus();
      choose(day);
    },'filterRow');
    option.dataset.date=day;
    option.setAttribute('role','option');
    option.append(node('span','shortDate',mapStamp(day)),node('span','eventCaption',data.dateTitles?.[day]?.[en?1:0]||''));
    option.insertAdjacentHTML('beforeend',checkIcon);
    popup.append(option);
  }
  host.closeDates=()=>toggle(false);
  host.selectDate=day=>{
    for(const option of popup.children) option.setAttribute('aria-selected',day===option.dataset.date);
  };
  return host;
}

function mapTimeBar(panel,data,state,clock){
  let start=Date.parse(data.first);
  const bar=panel.timeBar=node('div','mapTime');
  const play=mapButton('play',tr('Lejátszás','Play'),()=>clock.play(panel),'mapPlay');
  panel.playing=on=>{
    play.setAttribute('aria-pressed',on);
    play.innerHTML=mapIcons[on?'pause':'play'];
    play.title=on?tr('Szünet','Pause'):tr('Lejátszás','Play');
    play.setAttribute('aria-label',play.title);
  };
  panel.playing(false);
  const slider=node('input','mapSlider');
  slider.type='range';slider.min=0;slider.max=(Date.parse(data.last)-start)/mapDay;slider.step=1;
  slider.setAttribute('aria-label',tr('Térkép dátuma','Map date'));
  const stamp=()=>new Date(start+Number(slider.value)*mapDay).toISOString().slice(0,10);
  slider.oninput=()=>slider.valueAsNumber<0?clock.change(new Date(start).toISOString().slice(0,10),true):clock.change(stamp());
  slider.onkeydown=clock.stop;
  slider.onpointerdown=e=>{
    clock.stop();
    if(state.limited||state.compare||e.button!==0) return;
    const initial=state.day;
    state.scrubbing=true;
    slider.setPointerCapture(e.pointerId);
    slider.onlostpointercapture=()=>{
      slider.onlostpointercapture=null;
      state.scrubbing=false;
      if(state.day===initial && state.scene) return;
      clock.change(state.day,state.overview);
    };
  };
  const picker=node('div','mapPicker');
  picker.hidden=true;
  const year=action('',()=>panel.popup(picker,year),'mapYear');
  year.setAttribute('aria-expanded','false');
  const field=node('input','mapExact');
  field.type='date';field.min=data.first;field.max=data.last;
  field.setAttribute('aria-label',tr('Pontos dátum','Exact date'));
  field.hidden=!!data.yearShift;
  const shortcuts=mapDateSelect(data,day=>{clock.change(day);panel.dismiss();year.focus()});
  panel.closeDates=()=>panel.box.querySelectorAll('.mapDates').forEach(menu=>menu.closeDates());
  field.onchange=()=>{if(field.value && field.validity.valid) clock.change(field.value)};
  field.onblur=()=>{field.value=state.day};
  field.onkeydown=e=>{if(e.key==='Enter'&&field.validity.valid&&field.value){
    clock.change(field.value);panel.dismiss();year.focus();
  }};
  picker.append(field,shortcuts);
  const heading=node('div','campaignHeading');
  bar.append(heading,play,slider,year);
  panel.box.prepend(bar,picker);
  // Names the event that playback is paused on.
  const tourCaption=node('div','tourCaption');
  panel.box.append(tourCaption);
  panel.time=()=>{
    const toured=state.scene?.tour&&topic.records[state.scene.key];
    tourCaption.hidden=!toured;
    if(toured) tourCaption.replaceChildren(node('span','',dateLabel(toured.date)),node('strong','',toured.title));
    bar.hidden=!panel.visible('slider');
    const campaign=state.limited&&campaignAt(state.day,state);
    panel.box.classList.toggle('narrowCampaign',!!campaign);
    heading.hidden=!campaign;
    if(campaign) heading.replaceChildren(node('strong','',topic.records['event:'+campaign.event].title),
      node('span','',mapStamp(campaign.stages[0][0])+' – '+mapStamp(campaign.stages.at(-1)[0])));
    slider.min=campaign&&state.military&&!state.compare?-1:0;
    start=Date.parse(campaign?campaign.stages[0][0]:data.first);
    slider.max=(Date.parse(campaign?campaign.stages.at(-1)[0]:data.last)-start)/mapDay;
    const caption=state.overview?tr('Összesített','Overview'):dateLabel(atlasDate(state.day));
    slider.value=state.overview?-1:(Date.parse(state.day)-start)/mapDay;
    slider.setAttribute('aria-valuetext',caption);
    slider.style.setProperty('--played',(100*(slider.value-slider.min)/Math.max(1,slider.max-slider.min))+'%');
    if(state.overview) year.textContent=caption;
    else{
      // The year stays when a narrow bar hides the rest of the date.
      const [,head,rest]=mapStamp(state.day).match(en?/^()(.*?)$/:/^(\D*\d+)(.*)$/);
      year.replaceChildren(node('span','',head),node('span','dateRest',rest));
    }
    year.title=caption;
    year.setAttribute('aria-label',tr('Dátum kiválasztása: ','Choose date: ')+year.title);
    field.value=state.day;
    shortcuts.selectDate(state.overview?'':state.day);
  };
}
