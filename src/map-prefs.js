// Display choices survive a reload: one set per document, shared by its Events, Terms and textbook maps.
const mapPrefChecks={
  scheme:v=>['alliances','countries','neutral'].includes(v),
  delay:v=>v>=500&&v<=5000,
  legendHeight:v=>v>0
};
for(const name of ['names','legend','slider','raw','participants','cities','routes','transfers','modern','military','legendOpen','warOpen'])
  mapPrefChecks[name]=v=>typeof v==='boolean';

function mapPreferences(){
  const key='histo-pack.map:'+topic.title;
  const saved={};
  // Embedded or private viewers may refuse storage; the choices then last until the page closes.
  try{
    for(const [name,value] of Object.entries(JSON.parse(localStorage.getItem(key))||{}))
      if(mapPrefChecks[name]?.(value)) saved[name]=value;
  }catch{}
  const listeners=[];
  return {
    saved,
    join(listener){listeners.push(listener)},
    set(name,value,from){
      if(value===undefined) delete saved[name];else saved[name]=value;
      try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
      for(const listener of listeners) if(listener!==from) listener(name,value);
    }
  };
}
