// The inspection view uses source dates, not event scenes or legal corrections.
function atlasSvg(tag, attrs, text) {
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
  if(text!==undefined) el.textContent=text;
  return el;
}

// Find a wide interior chord, away from narrow tips and the frame edge.
function atlasLabel(paths,height) {
  let best={score:0};
  const slots=[];
  // Bucket edge crossings once, so small countries get candidates even on world maps.
  const scans=new Map();
  for(const ring of paths) for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1],[c,d]=ring[i];
    for(let y=Math.ceil(Math.min(b,d));y<Math.max(b,d);y++){
      if(!scans.has(y)) scans.set(y,[]);
      scans.get(y).push(a+(y-b)*(c-a)/(d-b));
    }
  }
  function spans(y) {
    const cuts=scans.get(y)||[];
    cuts.sort((a,b)=>a-b);
    const result=[];
    for(let i=1;i<cuts.length;i+=2) result.push([cuts[i-1],cuts[i]]);
    return result;
  }
  const lines=[];
  for(let y=0;y<height;y++) {
    lines.push(spans(y));
    if(lines.length<5) continue;
    lines.splice(0,lines.length-5);
    for(const [a,b] of lines[2]) {
      let left=a,right=b;
      for(const row of lines) {
        const span=row.find(([l,r])=>l<(a+b)/2 && r>(a+b)/2);
        if(!span){right=left;break}
        left=Math.max(left,span[0]);
        right=Math.min(right,span[1]);
      }
      const score=right-left;
      if(score>0) slots.push({left,right,y:y-2});
      if(score>best.score) best={x:(left+right)/2,y:y-2,score};
    }
  }
  return {...best,slots};
}

function atlasGeometry(data) {
  const [w,s,e,n]=data.bounds;
  const scale=900/(e-w)/Math.cos((n+s)*Math.PI/360);
  const height=(n-s)*scale;
  const rings=data.rings.map(r=>r.map(([x,y])=>[(x-w)*900/(e-w),(n-y)*scale]));
  const paths=rings.map(r=>'M'+r.map(([x,y])=>x.toFixed(4)+' '+y.toFixed(4)).join('L')+'Z');
  const cache=new Map();
  function shape(r) {
    const key=r.rings.join(',');
    if(!cache.has(key)) cache.set(key,{
      d:r.rings.map(i=>paths[i]).join(''),label:atlasLabel(r.rings.map(i=>rings[i]),height)
    });
    return {...r,...cache.get(key)};
  }
  const original=data.records.map(shape);
  const shapes=data.adjusted?.map(shape)||original;
  const active=(day,raw)=> (raw?original:shapes).filter(r=>r.first<=day && day<=r.last);
  const project=([x,y])=>[(x-w)*900/(e-w),(n-y)*scale];
  const region=name=>data.regionPaths[name].map(i=>paths[i]).join('');
  return {active,height,project,paths:region};
}

function atlasDrawing(data) {
  const {active,height}=atlasGeometry(data);
  const palette={magyarorszag:'#89692e',monarchia:'#846332',ausztria:'#6b5b72',
    csehszlovakia:'#506f84',romania:'#506f84',shs:'#506f84',jugoszlavia:'#506f84',
    lengyelorszag:'#69794e',nemetorszag:'#4f5b86',szerbia:'#665b4c',bulgaria:'#796050'};
  return (day,key,raw)=>{
    const svg=atlasSvg('svg',{viewBox:'0 0 900 '+height,role:'img',
      'aria-label':tr('Közép-Európa','Central Europe')+' · '+day});
    const pattern=atlasSvg('pattern',{id:key,width:10,height:10,patternUnits:'userSpaceOnUse'});
    pattern.append(atlasSvg('path',{d:'M0 10L10 0',stroke:'#e0b85c','stroke-width':3}));
    svg.append(pattern);
    // Reference coverage only. No country identity is borrowed from the baseline.
    for(const r of active(data.first)) svg.append(atlasSvg('path',{d:r.d,fill:'url(#'+key+')','fill-rule':'evenodd'}));
    const rows=active(day,raw);
    for(const r of rows) svg.append(atlasSvg('path',{d:r.d,'data-id':r.id,'fill-rule':'evenodd',
      fill:palette[r.id]||'#5b7467',stroke:'#191b1e','stroke-width':1.7,'stroke-linejoin':'round'}));
    for(const r of rows) {
      const {x,y,score}=r.label;
      const name=r.id==='shs'?tr('SHS Királyság','Kingdom of SCS'):r[uiLang];
      const size=Math.min(25,(score-8)/(name.length*.51));
      if(size>=16) svg.append(atlasSvg('text',{x,y,'font-size':size,
        class:score>360?'wide':score>180?'medium':'short'},name));
    }
    return {svg,rows};
  };
}

function atlasReport(data,rows,day,raw) {
  const body=node('div','atlasReport');
  const source=data.source;
  if(data.generic){
    body.append(node('b','ey',source.name),
      node('p','',tr('A határok közelítőek, tájékozódásra szolgálnak. 1886 előtt egy-egy referenciaév állapotát mutatják, ezért a köztes változások hiányozhatnak.',
        'Borders are approximate and for orientation. Before 1886 they show reference years, so changes in between may be missing.')),
      node('p','',tr('Az adatokat a térképhez kivágtuk és egyszerűsítettük.','Data clipped and simplified for this map.')),
      external(source.url,tr('Eredeti adatok','Source data')),external(source.license,tr('Licenc','License')));
    return body;
  }
  if(data.edition){
    body.append(node('b','ey',source.name),node('p','',tr(
      '1910: GISta Hungarorum (OTKA K 111766), egyszerűsített vármegyehatár Fiume és Horvát-Szlavónország nélkül. Az arany sraffozás az 1910-es és az 1921-es terület különbsége, nem megszállási övezet. A 2019-es magyar határ a forrás felbontásán egybeesik az 1921-es vonallal.',
      '1910: GISta Hungarorum (OTKA K 111766), simplified county outline excluding Fiume and Croatia-Slavonia. Gold hatching shows losses from 1910 to 1921, not occupation. The 2019 Hungarian outline coincides with the 1921 line at source resolution.')),
      node('p','',tr('1938–41: Jxxy térképének illesztett határvonalai. A döntések és bevonulások dátumai nem jelentik a nemzetközi elismerést. A cseh és szlovák területek választóvonala közelítés. A kék háttér nem igazol felségjogot.',
      '1938–41: registered boundary strokes from Jxxy. Awards and military entries do not imply international recognition. The Czech–Slovak division is approximate. Blue background does not establish sovereignty.')));
  } else body.append(node('b','ey',source.name),node('p','',tr(
    'A cél a jogi államhatár, nem a katonai ellenőrzés. A nyers forrás az aláírás napját használhatja a hatálybalépés helyett. Kisebb és háborús változások kimaradhatnak. A sraffozás az első térképhez képest hiányzó adatot jelzi.',
    'The target is legal sovereignty, not military control. Raw dates can reflect signature rather than entry into force. Small and wartime changes may be absent. Hatching marks coverage missing relative to the first map.')));
  const edits=new Set(rows.map(r=>r.edit).filter(Boolean));
  if(edits.size) body.append(node('b','ey',tr('Alkalmazott javítás','Applied correction')));
  for(const id of edits) body.append(node('p','',data.correctionNotes[id][en?1:0]));
  if(data.edition&&!raw && day>='1938-11-02') body.append(node('p','',tr(
    'Területi változások: 1938. XI. 2. és 1940. VIII. 30. a bécsi döntések napja; a magyar törvények XI. 13-án, illetve X. 8-án léptek hatályba. Kárpátalja: 1939. III. 18., további határkiigazítás IV. 4., törvény VI. 23. Délvidék: 1941. IV. 13. és 16., törvény XII. 31. Ezek közelítő állapotok, nem napi frontvonalak.',
    'Vienna Awards: 2 Nov 1938 and 30 Aug 1940; Hungarian statutes took effect on 13 Nov and 8 Oct respectively. Subcarpathia: 18 Mar 1939, further adjustment 4 Apr, statute 23 Jun. Southern territories: 13 and 16 Apr 1941, statute 31 Dec. Approximate snapshots, not daily front lines.')));
  if(day>='1938-03-13') {
    const limits=raw?[tr('Ausztria az Anschluss után is külön szerepel.','Austria is still separate after the Anschluss.')]:[];
    if(day>='1939-03-16' && (raw||!data.edition)) limits.push(tr('Csehszlovákia felbomlása nem látható.','The dissolution of Czechoslovakia is absent.'));
    if(day>='1939-10-01') limits.push(tr('Lengyelország megszállását és felosztását a térkép nem ábrázolja.','The map does not show the occupation and partition of Poland.'));
    limits.push(tr('A megszállás és a jogi hovatartozás nem azonos.','Occupation does not establish legal sovereignty.'));
    body.append(node('p','',limits.join(' ')));
  }
  body.append(node('b','ey',tr('Forrásrekordok','Source records')+' · '+rows.length));
  for(const r of rows) {
    const item=node('div','atlasRow');
    item.append(node('span','',r[uiLang]+' · '+r.id));
    if(r.region) item.append(node('small','',tr('Rekonstrukció','Reconstruction')+' · '+r.first+' – '+r.last));
    for(const src of r.inputs?r.inputs.map(i=>data.records[i]):[r]) {
      item.append(node('small','',src.name+' · GW '+src.code+' · '+src.start+' – '+src.end));
    }
    body.append(item);
  }
  body.append(node('p','',tr('A dátumok a forrásrekordot, nem az állam fennállását jelölik.','Intervals describe source records, not state lifetimes.')),
    node('b','ey',tr('Források és licenc','Sources and license')),node('p','',source.authors));
  body.append(external(source.publisher,'ETH Zürich · CShapes 2.0'),external(source.codebook,tr('Módszertan · 2–3. o.','Codebook · pp. 2–3')),
    external(source.url,tr('Eredeti adatok · CSV','Source data · CSV')));
  body.append(node('p','',tr('A kivágott, kerekített, átcímkézett és helyenként javított térképadatok licence megegyezik az eredetivel.','Clipped, rounded, relabeled and selectively corrected data under the original license.')),
    external(source.licenseUrl,source.license),node('small','','SHA-256 · '+source.sha256));
  for(const [hu,english,url] of data.links||[]) body.append(external(url,tr(hu,english)));
  return body;
}

function mountAtlas(data) {
  const draw=atlasDrawing(data);
  const panels=[];
  let raw=!data.adjusted;
  function render(day) {
    for(const {input,select,stage,warning,report,key,badge,mode} of panels) {
      badge.textContent=raw?tr('Nyers térkép','Raw map'):tr('Javított térkép','Adjusted map');
      mode.textContent=raw?tr('Javított térkép megjelenítése','Show adjusted map'):tr('Eredeti adatok megjelenítése','Show raw data');
      input.value=input.dataset.shown=day;
      select.setValue('');
      const {svg,rows}=draw(day,key,raw);
      stage.replaceChildren(svg);
      const matches=([start,end])=>start<=day && day<=end;
      const note=(!raw?data.adjustedNotes?.find(matches):null) || data.notes?.find(matches);
      warning.textContent=(raw?tr('Nyers adatok · közelítő határok','Raw data · approximate borders'):tr('Közelítő határok','Approximate borders'))+(note?' · '+note[en?3:2]:'');
      report.replaceChildren(mode,atlasReport(data,rows,day,raw));
    }
  }
  for(const panel of root.querySelectorAll('.map,.bookMap')) {
    const box=node('div','atlas');
    const stage=node('div','atlasStage'), bar=node('div','atlasBar');
    const input=node('input');
    input.type='date';input.min=data.first;input.max=data.last;
    input.setAttribute('aria-label',tr('Térkép dátuma','Map date'));
    const jump=tr('Kiemelt dátumok','Key dates');
    const select=choiceMenu(jump,(data.dates||[]).map(day=>[day,day]),'',render);
    select.hidden=!data.dates?.length;

    input.onchange=()=>{if(input.value && input.validity.valid) render(input.value)};
    input.onblur=()=>{if(!input.value || !input.validity.valid) input.value=input.dataset.shown};
    const warning=node('div','atlasWarning');
    warning.setAttribute('role','status');
    const report=node('div','atlasSheet');
    report.hidden=true;
    const toggle=action(tr('Források és pontosság','Sources & accuracy'),()=>{
      report.hidden=!report.hidden;
      toggle.setAttribute('aria-expanded',!report.hidden);
      if(!report.hidden) report.scrollTop=0;
    },'atlasToggle');
    toggle.insertAdjacentHTML('beforeend',down);
    toggle.setAttribute('aria-expanded','false');
    box.onkeydown=e=>{if(e.key==='Escape'&&!report.hidden){toggle.click();toggle.focus()}};
    const mode=action('',()=>{
      raw=!raw;
      render(input.dataset.shown);
      toggle.click();
      toggle.focus();
    },'chip atlasMode');
    mode.hidden=!data.adjusted;
    const badge=node('span','ey');
    bar.append(badge,input,select);
    box.append(bar,stage,warning,toggle,report);
    new ResizeObserver(()=>{
      const svg=stage.querySelector('svg');
      if(!svg) return;
      const scale=Math.min(stage.clientWidth/900,stage.clientHeight/svg.viewBox.baseVal.height);
      stage.classList.toggle('compactLabels',scale<.45);
      stage.classList.toggle('tinyLabels',scale<.26);
      stage.classList.toggle('noLabels',scale<.21);
    }).observe(stage);
    panel.append(box);
    panels.push({input,select,stage,warning,report,badge,mode,key:'missing-'+panels.length});
  }
  render(data.initial);
}
