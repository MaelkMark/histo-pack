// Geometry is in plot pixels; include the label footprint in the row assignment.
function packLane(entries, project, width, compact, measure) {
  const marks = [];
  for(const entry of entries) {
    const point = entry.end===null;
    const start = project(entry.start);
    const finish = point?start:project(entry.end);
    if(finish<0 || start>width) continue;
    const x = clamp(start,0,width-1);
    const bar = point?0:Math.min(width-x,Math.max(8,finish-x));
    let labelWidth = compact?0:Math.ceil(measure(entry.label))+2;
    let labelX;
    if(point){
      const flip = x+10+labelWidth>width;
      labelWidth = Math.min(labelWidth,Math.max(0,flip?x-10:width-x-10));
      labelX = flip?x-10-labelWidth:x+10;
    } else {
      labelX = labelWidth+16<=bar?x+(bar-labelWidth)/2:x;
      labelWidth = Math.min(labelWidth,width-labelX);
    }
    const a=point?x-6:x, b=point?x+6:x+bar;
    const left = labelWidth?Math.min(a,labelX):a;
    const right = labelWidth?Math.max(b,labelX+labelWidth):b;
    marks.push({entry,point,x,bar,labelWidth,labelX,left,right});
  }
  marks.sort((a,b)=>a.left-b.left || a.right-b.right);
  const ends = [];
  for(const mark of marks) {
    let row = ends.findIndex(end=>end+10<=mark.left);
    if(row===-1) row=ends.length;
    ends[row]=mark.right;
    mark.row=row;
  }
  return {marks,rows:Math.max(1,ends.length)};
}
function placed(parent,el,left,top,width,height) {
  Object.assign(el.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  parent.append(el);
  return el;
}
function timelineMark(layer,mark,y,h,selected) {
  const {entry,point,x,bar,labelX,labelWidth,left,right}=mark;
  const button = placed(layer,node('button','mark'),left,y,right-left,h);
  button.dataset.key=entry.key;
  button.dataset.instance=entry.instance;
  button.setAttribute('aria-label',entry.item.title+' · '+entry.dates);
  button.setAttribute('aria-pressed',selected===entry.instance);
  const size=point?10:h===18?12:8;
  placed(button,node('span',point?'dot':'interval'),x-left-(point?5:0),(h-size)/2,point?10:bar,size);
  if(labelWidth) placed(button,node('span','markText',entry.label),labelX-left,0,labelWidth,h);
  return button;
}
