const kindOf=key=>key.split(':')[0];
const kindName=kind=>({
  person:tr('Személy','Person'),term:tr('Fogalom','Term'),event:tr('Esemény','Event'),
  country:tr('Ország','Country'),section:tr('Fejezet','Section')
})[kind];
const plain=parts=>parts.map(p=>p.text??p).join('');
const leadOf=item=>item.summary||plain(item.blocks.find(b=>b.type==='paragraph')?.parts||[]);
const memory=item=>item.sources.some(id=>topic.sources[id].unverified);
const relations=new Map();
function indexRelations(){
  for(const key of Object.keys(topic.records)) relations.set(key,new Set());
  for(const [key,item] of Object.entries(topic.records)){
    function connect(target){
      if(target===key||!relations.has(target)) return;
      relations.get(key).add(target);
      relations.get(target).add(key);
    }
    for(const block of item.blocks||[]){
      for(const part of (block.parts||block.rows?.flat(2)||[]).flatMap(p=>p.parts||p)) if(part.target) connect(part.kind+':'+part.target);
    }
    for(const id of item.countries||[]) connect('country:'+id);
    if(item.event) connect('event:'+item.event);
  }
}
function entityLink(key,label,extra=''){
  const button=action(label,()=>openRecord(button.closest('article'),key),'entity '+kindOf(key)+' '+extra);
  button.dataset.target=key;
  return button;
}
function facts(content,key,compact){
  const item=topic.records[key],kind=kindOf(key);
  const panel=node('div','facts');
  if(!compact && (kind==='person'||kind==='term')){
    for(const [name,value] of [[tr('Született','Born'),dateLabel(item.born)],[tr('Elhunyt','Died'),dateLabel(item.died)],
      ...(item.roles||[]).flatMap(r=>[[tr('Szerep','Role'),r.name],[tr('Időszak','Period'),r.period]]),
      [tr('Típus','Type'),item.type]]){
      if(!value) continue;
      const row=node('div','fact',name);
      row.append(node('b','',value));
      panel.append(row);
    }
  }
  for(const [type,title] of Object.entries({event:tr('Események','Events'),person:tr('Személyek','People'),term:tr('Fogalmak','Terms'),country:tr('Országok','Countries'),section:tr('Fejezetek','Sections')})){
    const links=[...relations.get(key)].filter(k=>kindOf(k)===type);
    if(!links.length) continue;
    panel.append(node('div','ey',title));
    for(const target of links) panel.append(entityLink(target,topic.records[target].title,'tag'));
  }
  if(!panel.childElementCount) return;
  content.append(panel);
}
