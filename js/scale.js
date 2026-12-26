import {CALIPER_LAYOUT,caliperScaleSpec,mainMarks,vernierMarks,matchMainMark} from './caliper-scale.js?v=2.4.0';
import {mm,readCaliper,readMicrometer} from './measurement.js';
import {drawDialFace,drawAnalogFace,drawDigitalFace} from './faces.js';
const C={ink:'#30464d',muted:'#667a80',accent:'#087c72',line:'#a8b7ba',background:'#edf2f2'};
function line(c,x1,y1,x2,y2,color=C.ink,width=1){c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function label(c,text,x,y,size=11,color=C.ink,align='center',bold=false){c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=(bold?'700 ':'500 ')+size+'px system-ui, sans-serif';c.fillText(text,x,y);}
function plate(c,x,y,w,h,light=true){
  if(w<=0)return;
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,light?'#f9fbfb':'#dbe4e5');g.addColorStop(.45,light?'#d2dddf':'#c2d0d2');g.addColorStop(1,light?'#b4c3c6':'#eef3f3');
  c.fillStyle=g;c.fillRect(x,y,w,h);c.strokeStyle='#a4b5b8';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,h-1);
}
function band(c,x,y,w,h){c.fillStyle='#0b9b8b21';c.fillRect(x,y,w,h);}
function caliper(c,w,h,value,res,show){
  const r=readCaliper(value,res),v=mm(value),spec=caliperScaleSpec(res);
  const origin=Math.max(mm(CALIPER_LAYOUT.beamStart),Math.floor(v)-5),finish=Math.min(mm(CALIPER_LAYOUT.beamEnd),v+mm(spec.right)+2);
  const margin=22,unit=(w-2*margin)/(finish-origin),x=p=>margin+(p-origin)*unit,mid=79;
  const match=matchMainMark(value,res);
  c.fillStyle=C.background;c.fillRect(0,0,w,h);
  label(c,'SKALA UTAMA · cm (1 garis kecil = 1 mm)',18,14,10,C.muted,'left',true);
  plate(c,margin,25,w-margin*2,mid-25,true);
  if(show)band(c,x(mm(match.position))-3,25,6,111);
  for(const mark of mainMarks()){
    const p=mm(mark.x);if(p<origin||p>finish)continue;
    const px=x(p),len=mark.major?25:mark.half?19:13;
    const selected=show&&(mark.x===r.main||mark.x===match.position);
    line(c,px,mid,px,mid-len,selected?C.accent:C.ink,selected?2:1);
    if(mark.label!==null)label(c,mark.label,px,39,11,selected?C.accent:C.ink,'center',selected);
  }
  const start=x(v+mm(spec.left)),end=x(v+mm(spec.right)),verY=mid+2;
  plate(c,start,verY,end-start,62,false);
  for(const mark of vernierMarks(res)){
    const px=x(v+mm(mark.x)),matched=show&&mark.index===match.index;
    if(matched)band(c,px-3,verY,6,60);
    line(c,px,verY,px,verY+(mark.major?25:15),matched?C.accent:C.ink,matched?2.5:mark.major?1.5:1);
    if(mark.label!==null)label(c,mark.label,px,118,11,matched?C.accent:C.ink,'center',matched);
  }
  label(c,'NONIUS · 1 garis = '+String(res/1000).replace('.',',')+' mm',18,h-12,10,C.muted,'left',true);
}
function micro(c,w,h,value,res,show){
  const r=readMicrometer(value),v=mm(value),th=r.thimble+r.vernier/10;
  c.fillStyle=C.background;c.fillRect(0,0,w,h);
  const margin=20,edge=Math.round(w*.68),center=81,ds=14,origin=Math.max(0,Math.floor(v)-5);const unit=Math.min(78,(edge-margin-12)/Math.max(2,v-origin+.3)),x=p=>edge+(p-v)*unit;
  label(c,'SKALA UTAMA (mm)',margin,14,10,C.muted,'left',true);
  label(c,'SKALA PUTAR',edge+12,14,10,C.muted,'left',true);
  plate(c,margin,25,edge-margin,113,true);plate(c,edge,25,w-edge-margin,113,false);
  line(c,margin,center,edge,center,C.ink,1.4);
  for(let k=Math.max(0,Math.ceil(origin*2));k/2<=v+.000001;k++){
    const p=k/2,px=x(p);if(px<margin||px>edge+.1)continue;
    const major=k%2===0,selected=show&&k*500===r.main;
    if(selected)band(c,px-4,33,8,97);
    line(c,px,center,px,center+(major?-23:18),selected?C.accent:C.ink,selected?2:1);
    if(major)label(c,String(p),Math.min(px,edge-9),48,12,selected?C.accent:C.ink,'center',selected);
  }
  line(c,edge,25,edge,138,'#536a70',2);
  for(let i=Math.floor(th)-6;i<=Math.ceil(th)+6;i++){
    const y=center-(i-th)*ds;if(y<29||y>133)continue;
    const tick=((i%50)+50)%50,selected=show&&i===Math.floor(th);
    if(selected)band(c,edge,y-4,w-edge-margin,8);
    line(c,edge,y,edge+(tick%5===0?45:30),y,selected?C.accent:C.ink,selected?2.2:1.15);
    label(c,String(tick).padStart(2,'0'),edge+57,y,11,selected?C.accent:C.ink,'left',selected);
  }
  if(show&&res===10)line(c,edge-10,center,edge+45,center,C.accent,2);
  if(res===1){
    // Unwrapped view: sleeve vernier spacing is 9/10 of one thimble division.
    const y0=277,d=12.7,ex=edge;
    label(c,'NONIUS MIKROMETER (0,001 mm) — tampilan garis dibentangkan',margin,158,10,C.muted,'left',true);
    plate(c,margin,170,ex-margin,120,true);plate(c,ex,170,w-ex-margin,120,false);
    for(let k=0;k<=9;k++){
      const y=y0-.9*k*d,match=show&&k===r.vernier;
      if(match)band(c,margin,y-4,w-margin*2,8);
      label(c,String(k),ex-72,y,11,match?C.accent:C.ink,'center',match);
      line(c,ex-58,y,ex,y,match?C.accent:C.ink,match?2.2:1);
      if(match)line(c,ex-4,y,ex+40,y,C.accent,2);
    }
    for(let i=Math.floor(th)-2;i<=Math.ceil(th)+10;i++){
      const y=y0-(i-th)*d;if(y<173||y>286)continue;
      const tick=((i%50)+50)%50;line(c,ex,y,ex+38,y,C.ink,1);label(c,String(tick).padStart(2,'0'),ex+50,y,10,C.ink,'left');
    }
  }
}
export class ScaleView {
  constructor(canvas,scroll){
    this.canvas=canvas;this.scroll=scroll;this.zoom=false;
    this.resizeObserver=new ResizeObserver(()=>this.draw());this.resizeObserver.observe(scroll);
  }
  set(tool,res,value,show,extra={}){this.tool=tool;this.res=res;this.value=value;this.show=show;this.extra=extra;this.draw();}
  setZoom(zoom){this.zoom=zoom;this.draw();}
  draw(){
    if(!this.tool)return;
    const portrait=['dial','analog','digital'].includes(this.tool);
    const base=this.tool==='caliper'?(this.res===20?760:this.res===50?680:510):this.tool==='micrometer'?475:285;
    const available=Math.max(base,this.scroll.clientWidth);
    const baseWidth=portrait?Math.min(680,available):available;
    const width=baseWidth*(this.zoom?1.55:1);
    const height=this.tool==='dial'?Math.min(width,460*(this.zoom?1.55:1)):this.tool==='analog'?width*.59:this.tool==='digital'?width*.42:this.tool==='micrometer'?(this.res===1?298:150):170;
    const dpr=Math.min(window.devicePixelRatio||1,2.5);
    this.canvas.style.width=width+'px';this.canvas.style.height=height+'px';
    const pw=Math.round(width*dpr),ph=Math.round(height*dpr);if(this.canvas.width!==pw||this.canvas.height!==ph){this.canvas.width=pw;this.canvas.height=ph;}
    const ctx=this.canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
    if(this.tool==='caliper')caliper(ctx,width,height,this.value,this.res,this.show);
    else if(this.tool==='micrometer')micro(ctx,width,height,this.value,this.res,this.show);
    else if(this.tool==='dial')drawDialFace(ctx,width,height,this.value,this.res,this.show);
    else if(this.tool==='analog')drawAnalogFace(ctx,width,height,this.extra.result,this.extra.setup);
    else drawDigitalFace(ctx,width,height,this.extra.result,this.extra.setup);
    this.canvas.setAttribute('aria-label',this.tool==='caliper'?'Pembesaran skala utama dan nonius':this.tool==='micrometer'?'Pembesaran skala utama dan putar':this.tool==='dial'?'Pembesaran dial indikator dan penghitung putaran':'Pembesaran skala multimeter');
  }
}
