// Civil years mapped to a continuous scale: 1 BCE immediately precedes 1 CE.
const serialYear = y=>y<0?y+1:y;
const civilYear = y=>y<=0?y-1:y;
function instant(value, after=false) {
  const [year,month,day] = value.replace(/^-/,'').split('-').map(Number);
  const y = serialYear(value.startsWith('-')?-year:year);
  if(!month) return y+Number(after);
  const leap = y%4===0 && (y%100!==0 || y%400===0);
  const lengths = [31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  const before = lengths.slice(0,month-1).reduce((a,b)=>a+b,0);
  return y+(before+(day?day-1+Number(after):after?lengths[month-1]:0))/(leap?366:365);
}
function timelineData() {
  const config = topic.timeline||{};
  const entries = recordsOf('event').map(key=>{
    const item = topic.records[key];
    return {key,item,start:instant(item.date),end:item.end?instant(item.end,true):null,
      label:item.short||item.title,dates:[item.date,item.end].filter(Boolean).map(dateLabel).join(' – ')};
  });
  const first = Math.min(config.first?serialYear(config.first):Infinity,...entries.map(e=>Math.floor(e.start)));
  const last = Math.max(config.last?serialYear(config.last)+1:-Infinity,...entries.map(e=>e.end?Math.ceil(e.end):Math.floor(e.start)+1));
  const names = new Set([...(config.categories||[]),...entries.map(e=>e.item.category)]);
  const palette = ['#d98a76','#7fa6c9','#d9b45a','#79b8a4','#b9a6d6'];
  const groups = [...names].map((name,i)=>({name,color:palette[i]||'hsl('+(i*137.5%360)+' 48% 68%)',
    events:entries.filter(e=>e.item.category===name)})).filter(g=>g.events.length);
  const bands = (config.periods||[]).map(([y,name])=>({start:serialYear(y),name}));
  const yearText = y=>y>0?String(y):tr('Kr. e. '+(1-y),(1-y)+' BCE');
  return {first,last,groups,bands,yearText,ticks:config.ticks?.map(serialYear),focus:config.focus?.map(serialYear)};
}
function scaleTicks(left,span,width,yearText) {
  const ticks = [];
  const pad=n=>String(n).padStart(2,'0');
  // Month and day ticks: 1066.10.14. in Hungarian, 10/14/1066 (14/10/1066 for en-GB) in English.
  const locale=en && (topic.lang.split('-')[0]==='en'?topic.lang:'en-US');
  const numeric=(y,m,day)=>{
    if(!en) return yearText(y)+'.'+pad(m+1)+'.'+(day?pad(day)+'.':'');
    const format=new Intl.DateTimeFormat(locale,{year:'numeric',month:'2-digit',day:day?'2-digit':undefined});
    return format.formatToParts(new Date(2000,m,day||1)).map(p=>p.type==='year'?yearText(y):p.value).join('');
  };
  if(span<.7) {
    for(let y=Math.floor(left);y<=Math.floor(left+span);y++){
      for(let m=0;m<12;m++){
        for(const day of [1,6,11,16,21,26]){
          const t=instant(String(civilYear(y))+'-'+(m+1)+'-'+day);
          if(t>=left && t<=left+span) ticks.push([t,numeric(y,m,day)]);
        }
      }
    }
  } else if(span<2) {
    for(let i=Math.ceil(left*12);i<=(left+span)*12;i++){
      const y=Math.floor(i/12), m=i-y*12;
      ticks.push([i/12,numeric(y,m)]);
    }
  } else {
    const target=span/Math.max(1,width/155);
    const unit=10**Math.floor(Math.log10(target));
    const step=Math.max(1,[1,2,5,10].find(n=>n*unit>=target)*unit);
    for(let y=Math.ceil(left/step)*step;y<left+span;y+=step) ticks.push([y,yearText(y)]);
    for(const y of [Math.ceil(left),Math.ceil(left+span)-1]){
      if(!ticks.some(([t])=>Math.abs(t-y)*width/span<52)) ticks.push([y,yearText(y)]);
    }
  }
  return ticks;
}
