function mapNote(data,state) {
  const war=activeWar(state);
  if(war) return topic.records['event:'+war.event].title+' · '+tr('A határok politikai tájékozódást szolgálnak. A mozgások sematikusak, nem napi állások.','Political reference boundaries, schematic movements, not daily positions.');
  const match=([a,b])=>a<=state.day && state.day<=b;
  const note=(!state.raw && data.adjustedNotes?.find(match)) || data.notes?.find(match);
  return note?.[en?3:2]||'';
}

function countryBorderNote(data,state,id) {
  return (data.borderIssues||[]).filter(issue=>issue.ids.includes(id) &&
    (!issue.rawOnly||state.raw) && issue.from<=state.day && (!issue.to||state.day<=issue.to))
    .map(issue=>issue[uiLang]).join(' ');
}

function mapCountryInfo(panel,data,state) {
  const {box,stage}=panel;
  const tip=node('div','mapTip');
  tip.hidden=true;
  tip.setAttribute('role','tooltip');
  box.append(tip);
  const side=el=>el.closest('.peerMap')?panel.peer:panel;
  const lookup=el=>side(el)?.countries.find(r=>r.id===el.dataset.id);
  panel.hideTip=()=>{tip.hidden=true};
  panel.inspectCountry=el=>{
    if(el.battle){
      panel.stop();panel.hideTip();
      openRecord(box.closest('article'),'battle:'+el.battle.site.title,false,el.battle);
      return;
    }
    const r=lookup(el);
    if(!r) return;
    panel.stop();
    panel.hideTip();
    const key='country:'+r.id;
    const inputs=(r.inputs||[]).map(i=>data.records[i]);
    if(!inputs.length) inputs.push(r);
    const shown=side(el).state||state;
    const info={title:r[uiLang],day:shown.day,group:r.group,allianceLabels:r.allianceLabels,raw:shown.raw,
      records:data.generic?[]:inputs.map(src=>src.name+' · GW '+src.code+' · '+src.start+' – '+src.end),
      note:countryBorderNote(data,shown,r.id),url:data.generic?data.source.url:data.source.publisher};
    openRecord(box.closest('article'),key,false,info);
  };
  function show(el,x,y) {
    const shown=side(el)?.state||state;
    const battle=el.closest('.warSite')?.battle;
    const place=el.closest('.mapCity')?.place;
    const r=lookup(el);
    if(panel.dragging) return;
    if(battle){
      const {site,campaign}=battle;
      tip.replaceChildren(node('strong','',site.title),node('span','',siteDate(site,campaign)+' · '+site.forces.map(k=>campaign.forces[k][en?1:0]).join(' / ')),
        node('div','battleSummary',shown.overview||site.last<=shown.day?site.summary:tr('Folyamatban · részletek kattintásra','Ongoing · click for details')));
    }else if(place){
      const alternate=en?place.hu:place.alt;
      tip.replaceChildren(node('strong','',place[uiLang]),node('span','',alternate&&alternate!==place[uiLang]?alternate:dateLabel(atlasDate(shown.day))));
    }else{
    if(!r) return;
    const title=node('strong','',r[uiLang]);
    const note=countryBorderNote(data,shown,r.id);
    if(note){
      const warning=node('span','mapCaution');
      warning.setAttribute('role','img');
      warning.setAttribute('aria-label',note);
      warning.innerHTML=mapIcons['triangle-exclamation'];
      title.append(warning);
    }
    tip.replaceChildren(title);
    for(const label of new Set([r.group,...r.allianceLabels])) if(label) tip.append(node('div','mapAlliance',label));
    tip.append(node('span','',dateLabel(atlasDate(shown.day))));
    }
    tip.hidden=false;
    const rect=box.getBoundingClientRect();
    const dx=x-rect.left,dy=y-rect.top;
    tip.style.left=clamp(dx+14+tip.offsetWidth>rect.width?dx-tip.offsetWidth-14:dx+14,4,rect.width-tip.offsetWidth-4)+'px';
    tip.style.top=clamp(dy-tip.offsetHeight-12<0?dy+15:dy-tip.offsetHeight-12,4,rect.height-tip.offsetHeight-4)+'px';
  }
  stage.addEventListener('pointermove',e=>{
    if(e.buttons || e.pointerType==='touch'||!e.target.closest('.land,.mapCity,.warSite')) panel.hideTip();
    else show(e.target,e.clientX,e.clientY);
  });
  stage.addEventListener('pointerleave',panel.hideTip);
  stage.addEventListener('focusin',e=>{
    if(!e.target.closest('.land,.mapCity,.warSite')||!e.target.matches(':focus-visible')) return;
    const rect=e.target.getBoundingClientRect();
    show(e.target,rect.left+rect.width/2,rect.top+rect.height/2);
  });
  stage.addEventListener('focusout',panel.hideTip);
}

function mapSidebar(body,key,info) {
  const known=topic.records[key];
  if(known) renderRecord(body,key,true);
  const prose=known?body.querySelector('.prose'):node('div','prose compact');
  if(!known) {
    prose.dataset.kind='country';
    prose.append(node('div','ey',kindName('country')),node('h2','',info.title));
    body.append(prose);
  }
  const details=node('div','mapFacts');
  details.append(node('div','ey',dateLabel(atlasDate(info.day))));
  for(const label of new Set([info.group,...(info.allianceLabels||[])])) if(label) details.append(node('div','',label));
  if(info.note) details.append(node('p','',info.note));
  const generic=topic.atlas.generic;
  details.append(node('div','ey',info.raw?tr('Eredeti adatok','Raw data'):tr('Térképi források','Map sources')));
  for(const record of info.records) details.append(node('small','',record));
  details.append(external(info.url,generic?topic.atlas.source.name:'ETH Zürich · CShapes 2.0'));
  prose.querySelector('.lead,h2:last-child')?.after(details);
  if(!details.parentNode) prose.append(details);
}

function updateMapLegend(panel,state) {
  const {countries}=panel;
  const swatches=new Map();
  const rows=[...countries,...(panel.peer?.countries||[])];
  rows.sort((a,b)=>Number(b.focus)-Number(a.focus)||Number(!!b.group)-Number(!!a.group));
  for(const r of rows){
    const name=state.scheme==='neutral'?tr('Szárazföld','Land'):
      state.scheme==='countries'||(r.focus&&!topic.atlas.generic)?r[uiLang]:r.group||tr('Egyéb','Other');
    const color=r.color.toLowerCase();
    if(!swatches.has(color)) swatches.set(color,new Set());
    swatches.get(color).add(name);
  }
  const list=panel.legendRows;
  list.replaceChildren();
  // Special layers come first, so a long country list cannot push them out of view.
  for(const [cls,name] of new Map([...(panel.extras||[]),...(panel.peer?.extras||[])])){
    const row=node('div','',name);
    row.prepend(node('i',cls));list.append(row);
  }
  for(const [color,names] of swatches){
    const row=node('div','',[...names].join(' · '));
    const swatch=node('i');
    swatch.style.background=color;
    row.prepend(swatch);
    list.append(row);
  }
  if(state.locator) list.replaceChildren();
}
