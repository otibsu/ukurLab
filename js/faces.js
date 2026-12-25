import {readDial,format,DIAL_CONFIG} from './measurement.js';
import {ohmFraction,OHM_MARKS,formatNumber,rangeLabel,FUNCTIONS} from './meter.js';
const TAU=Math.PI*2;
function line(c,x1,y1,x2,y2,col='#34474d',width=1){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function text(c,t,x,y,size=14,color='#20353d',align='center',weight=600){c.font=(weight>=700?'bold':'normal')+' '+Math.max(8,Math.round(size))+'px sans-serif';c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y);}
function circle(c,x,y,r,fill,stroke,width=1){c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}}
function polar(x,y,r,a){return {x:x+Math.cos(a)*r,y:y+Math.sin(a)*r};}
function tick(c,x,y,r,l,a,col,width){const p=polar(x,y,r,a),q=polar(x,y,r-l,a);line(c,p.x,p.y,q.x,q.y,col,width);}
function arc(c,x,y,r,a,b,color,width=1){c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
export function drawDialFace(c,w,h,value,res,show=false){
  c.clearRect(0,0,w,h);
  const size=Math.min(w,h),x=w/2,y=h/2,R=size*.465,scale=size/400;
  circle(c,x,y,R+size*.021,'#a4b1b6','#73868c',size*.007);circle(c,x,y,R,'#f8faf7','#d7dddb',size*.005);
  const r=readDial(value,res);
  for(let i=0;i<100;i++){
    const a=-Math.PI/2+i/100*TAU,major=i%10===0,mid=i%5===0;
    const hit=show&&i===r.index;
    tick(c,x,y,R-size*.022,size*(major?.074:mid?.051:.029),a,hit?'#08776c':'#2a3337',size*(major?.004:mid?.003:.002));
    if(major){const p=polar(x,y,R-size*.125,a);text(c,String(i),p.x,p.y,16*scale,'#23373e','center',700);}
  }
  const sy=y+R*.44,sx=x,sr=R*.245;
  circle(c,sx,sy,sr+R*.025,'#f7f9f7','#a5b1b1',1.5*scale);
  const start=135*Math.PI/180,span=270*Math.PI/180;
  arc(c,sx,sy,sr*.88,start,start+span,'#8a999b',1.1*scale);
  for(let i=0;i<=10;i++){
    const a=start+span*i/10;tick(c,sx,sy,sr*.88,sr*.19,a,'#35464b',scale);
    if(i%2===0){const p=polar(sx,sy,sr*.61,a);text(c,String(i),p.x,p.y,9*scale,'#43545a');}
  }
  const sa=start+span*(value/r.turn)/10,sp=polar(sx,sy,sr*.83,sa);line(c,sx,sy,sp.x,sp.y,'#c24e36',2.25*scale);circle(c,sx,sy,2.6*scale,'#4c595b');
  text(c,'PUTARAN',x,sy-sr-10*scale,8.5*scale,'#52666b');
  text(c,'UKURLAB',x,y-R*.43,15*scale,'#233c43','center',800);
  text(c,format(res,res)+' mm / garis',x,y-R*.25,11*scale,'#52666b');
  const a=-Math.PI/2+r.fraction*TAU,p=polar(x,y,R-size*.059,a),back=polar(x,y,R*.13,a+Math.PI);
  line(c,back.x,back.y,p.x,p.y,'#b72f36',3.2*scale);
  circle(c,x,y,8*scale,'#324348','#a5b9b8',1.8*scale);
}
export function drawAnalogFace(c,w,h,result,setup){
  c.clearRect(0,0,w,h);c.fillStyle='#f7f7ee';c.fillRect(0,0,w,h);
  const cx=w/2,cy=h*.89,R=Math.min(w*.49,h*.77),a0=-155*Math.PI/180,span=130*Math.PI/180;
  const u=Math.min(w/600,h/340),green='#26785e',ink='#303937';
  const ohm=setup?.fn==='ohm',active=result?.ok;
  arc(c,cx,cy,R,a0,a0+span,green,1.6*u);
  for(const m of OHM_MARKS){
    const f=ohmFraction(m),a=a0+span*f;const major=[0,2,5,10,20,50,100,200,Infinity].includes(m);
    tick(c,cx,cy,R,R*(major?.043:.025),a,green,(major?1.7:1)*u);
    if(major){const p=polar(cx,cy,R+11*u,a);text(c,m===Infinity?'∞':String(m),p.x,p.y,13*u,green);}
  }
  text(c,'Ω',w*.065,h*.07,16*u,green,'center',800);
  const lr=R*.78;
  arc(c,cx,cy,lr,a0,a0+span,ink,1.4*u);
  for(let i=0;i<=50;i++){
    const a=a0+span*i/50;tick(c,cx,cy,lr,lr*(i%10===0?.085:i%5===0?.06:.035),a,ink,(i%5===0?1.5:1)*u);
    if(i%10===0){const p=polar(cx,cy,lr-24*u,a);text(c,String(i),p.x,p.y,14*u,ink,'center',700);}
  }
  const ir=R*.53;
  arc(c,cx,cy,ir,a0,a0+span,'#7c5146',1.1*u);
  for(let i=0;i<=10;i++){
    const a=a0+span*i/10;tick(c,cx,cy,ir,ir*.06,a,'#7c5146',1.1*u);
    if(i%2===0){const p=polar(cx,cy,ir-16*u,a);text(c,String(i),p.x,p.y,12*u,'#7c5146');}
  }
  text(c,'V / mA  0–50',cx,cy-55*u,12*u,ink,'center',750);
  text(c,'0–10',cx,cy-36*u,11*u,'#7c5146');
  const f=Math.max(0,Math.min(1,result?.fraction||0)),a=a0+span*f,p=polar(cx,cy,R*(ohm?1:.99),a);
  const color=active?'#bc302b':'#9b554d';
  line(c,cx,cy,p.x,p.y,color,2.5*u);
  circle(c,cx,cy,7*u,'#344342','#d6dfd9',1.4*u);
}
export function drawDigitalFace(c,w,h,result,setup){
  c.clearRect(0,0,w,h);
  c.fillStyle='#1b2e32';c.fillRect(0,0,w,h);
  c.fillStyle='#c9dbbe';c.fillRect(w*.025,h*.045,w*.95,h*.91);
  const u=Math.min(w/600,h/250);
  const label=FUNCTIONS[setup?.fn]?.short||'V DC';
  text(c,label,w*.07,h*.19,22*u,'#3e594b','left',750);
  text(c,result?.beep?'BEEP':'',w*.92,h*.19,18*u,'#28583a','right',800);
  const str=result?.text||'—';
  text(c,str,w*.86,h*.55,Math.min(89*u,w*.7/(Math.max(2,str.length)*.6)),'#18382a','right',750);
  text(c,result?.unit||'',w*.87,h*.8,21*u,'#284936','right',700);
}
export function drawCircuit(c,w,h,scenario,setup,show){
  c.fillStyle='#f3f6f5';c.fillRect(0,0,w,h);
  const xL=w*.145,xR=w*.86,yT=h*.28,yB=h*.78,yM=(yT+yB)/2,mid=w*.5,r=18;
  const wire='#49616a',red='#c13c3b',blue='#202d32',power=setup.power;
  // Simplified source/load training circuit, wiring follows selected topology.
  line(c,xL,yT,mid-36,yT,wire,2);line(c,mid+36,yT,xR,yT,wire,2);
  c.strokeStyle='#48626d';c.lineWidth=2;c.strokeRect(mid-36,yT-9,72,18);
  text(c,show?(Number.isFinite(scenario.load)?formatNumber(scenario.load,2)+' Ω':'Terbuka'):'Beban',mid,yT-20,12,'#354c55');
  line(c,xL,yT,xL,yM-17,wire,2);line(c,xL,yM+17,xL,yB,wire,2);
  circle(c,xL,yM,16,power?'#e2eee3':'#e1e6e6',wire,1.5);
  text(c,power?(scenario.kind==='vac'?'~':'+ −'):'OFF',xL,yM,10,'#365852');
  line(c,xL,yB,xR,yB,wire,2);line(c,xR,yT,xR,yB,wire,2);
  if(setup.connection==='parallel'){
    const mY=yT+50,mX=mid;line(c,mid-52,yT,mid-52,mY,red,2);line(c,mid-52,mY,mX-r,mY,red,2);line(c,mid+52,yT,mid+52,mY,blue,2);line(c,mid+52,mY,mX+r,mY,blue,2);circle(c,mX,mY,r,'#fff',wire,1.5);text(c,FUNCTIONS[setup.fn].short,mX,mY,10);
    circle(c,mid-52,yT,3,red);circle(c,mid+52,yT,3,blue);
  }else if(setup.connection==='series'){
    c.fillStyle='#f3f6f5';c.fillRect(xR-5,yM-25,10,50);
    line(c,xR,yM-26,xR,yM-r,red,2);line(c,xR,yM+r,xR,yM+26,blue,2);circle(c,xR,yM,r,'#fff',wire,1.5);text(c,FUNCTIONS[setup.fn].short,xR,yM,10);
  }
  text(c,'Skema virtual • '+(setup.connection==='none'?'probe lepas':setup.connection==='series'?'seri':'paralel'),w/2,h-12,11,'#617780','center',600);
}
