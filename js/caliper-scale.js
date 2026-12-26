// Metric vernier engineering coordinates. Linear calculations are integer micrometres.
// The 150 mm capacity is nominal; the beam carries extra marks to accommodate a long vernier.
export const CALIPER_LAYOUT=Object.freeze({
  beamStart:-17500,beamEnd:210000,mainLast:200000,
  beamTop:8500,beamBottom:-7500,
  insideX:-7000,insideY:21975,
  vernierLeft:-2500,vernierRightMargin:5000,vernierBottom:-17000
});
export function caliperScaleSpec(resolution){
  if(![100,50,20].includes(resolution))throw new RangeError('Resolusi jangka sorong tidak valid');
  const divisions=1000/resolution;
  // Long vernier: 10 marks/19 mm, 20 marks/39 mm, or 50 marks/49 mm.
  const mainMultiplier=resolution===20?1:2;
  const pitch=mainMultiplier*1000-resolution;
  const span=pitch*divisions;
  const labelEvery=divisions/10;
  return Object.freeze({resolution,divisions,pitch,span,labelEvery,
    left:CALIPER_LAYOUT.vernierLeft,right:span+CALIPER_LAYOUT.vernierRightMargin,
    width:span+CALIPER_LAYOUT.vernierRightMargin-CALIPER_LAYOUT.vernierLeft
  });
}
export function mainMarks(){
  const marks=[];for(let x=0;x<=CALIPER_LAYOUT.mainLast;x+=1000)
    marks.push({x,major:x%10000===0,half:x%5000===0,label:x%10000===0?String(x/10000):null});
  return marks;
}
export function vernierMarks(resolution){
  const s=caliperScaleSpec(resolution);
  return Array.from({length:s.divisions+1},(_,index)=>({
    index,x:index*s.pitch,major:index%s.labelEvery===0,
    label:index%s.labelEvery===0?String(index/s.labelEvery):null
  }));
}
export function matchMainMark(value,resolution){
  const s=caliperScaleSpec(resolution);
  const index=(value%1000)/resolution;
  if(!Number.isInteger(index)||index<0||index>=s.divisions)throw new RangeError('Pembacaan tidak sesuai resolusi');
  return {index,position:value+index*s.pitch};
}
