import * as THREE from '../vendor/three.module.min.js';
import { mm, partSize, DIAL_CONFIG } from './measurement.js';
import {caliperPartSize,CALIPER_MODES} from './caliper.js';
import { drawDialFace,drawAnalogFace,drawDigitalFace } from './faces.js';
import { defaultSetup,evaluateMeter,DEFAULT_SCENARIOS,isMeter } from './meter.js';

const metal = new THREE.MeshStandardMaterial({color:0xb9c8cc,metalness:.66,roughness:.27});
const chrome = new THREE.MeshStandardMaterial({color:0xd5e1e2,metalness:.78,roughness:.2});
const darkMetal = new THREE.MeshStandardMaterial({color:0x647b83,metalness:.65,roughness:.36});
const paint = new THREE.MeshStandardMaterial({color:0x147a78,metalness:.32,roughness:.32});
const black = new THREE.MeshStandardMaterial({color:0x253b42,metalness:.2,roughness:.46});
const specimenMaterial = new THREE.MeshStandardMaterial({color:0xc48a4d,metalness:.4,roughness:.4});
const ink = new THREE.MeshBasicMaterial({color:0x263a40});
const TAU = Math.PI*2;
function mesh(geometry,material,x=0,y=0,z=0,parent) {
  const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);parent?.add(m);return m;
}
function box(w,h,d,material,x,y,z,parent) {return mesh(new THREE.BoxGeometry(w,h,d),material,x,y,z,parent);}
function cylX(r,l,material,x,y,z,parent,segments=64) {
  const m=mesh(new THREE.CylinderGeometry(r,r,l,segments),material,x,y,z,parent);m.rotation.z=Math.PI/2;return m;
}
function profile(points,depth,mat,parent) {
  const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.35,bevelThickness:.35});g.translate(0,0,-depth/2);
  return mesh(g,mat,0,0,0,parent);
}
function canvasTexture(width,height,draw) {
  const c=document.createElement('canvas');c.width=width;c.height=height;
  draw(c.getContext('2d'),width,height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function labelPlane(parent,w,h,x,y,z,tex) {
  const m=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),x,y,z,parent);return m;
}
function metalFace(ctx,w,h) {
  const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#f3f7f7');grad.addColorStop(.35,'#becbce');grad.addColorStop(.75,'#d7e0e1');grad.addColorStop(1,'#a6b9be');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(35,58,65,.06)';ctx.lineWidth=1;
  for(let y=1;y<h;y+=3){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
}
function caliperMainTexture() {
  return canvasTexture(4096,230,(ctx,w,h)=>{
    metalFace(ctx,w,h);const unit=w/222;
    ctx.fillStyle='#23363c';ctx.strokeStyle='#23363c';ctx.textAlign='center';ctx.font='bold 47px sans-serif';ctx.lineWidth=2.8;
    for(let i=0;i<=200;i++){const x=(i+12)*unit;const length=i%10===0?90:i%5===0?62:40;ctx.beginPath();ctx.moveTo(x,h-2);ctx.lineTo(x,h-length);ctx.stroke();if(i%10===0)ctx.fillText(String(i),x,65);}
    ctx.textAlign='left';ctx.font='32px sans-serif';ctx.fillText('mm',13,105);
  });
}
function caliperVernierTexture(res) {
  return canvasTexture(2048,320,(ctx,w,h)=>{
    metalFace(ctx,w,h);const divisions=1000/res,spacing=1-1/divisions,scale=w/(divisions+5),offset=1.5;
    ctx.strokeStyle='#203540';ctx.fillStyle='#203540';ctx.lineWidth=3.5;ctx.textAlign='center';ctx.font='bold 52px sans-serif';
    for(let i=0;i<=divisions;i++){let x=(offset+i*spacing)*scale;const lx=i%5===0?100:60;ctx.beginPath();ctx.moveTo(x,3);ctx.lineTo(x,lx);ctx.stroke();if(i===0||i===divisions||i% (divisions===50?10:5)===0)ctx.fillText(String(i),x,164);}
    ctx.textAlign='left';ctx.font='32px sans-serif';ctx.fillText('NONIUS  '+String(res/1000).replace('.',',')+' mm',offset*scale,260);
  });
}
// All contact planes are un-bevelled: exact x=0, x=opening, or x=beam end + opening.
export const CALIPER_BEAM_END=210;
const INNER_Y=24;
function exactProfile(points,depth,mat,parent,z=0,name=''){
  const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1});g.translate(0,0,-depth/2);
  const m=mesh(g,mat,0,0,z,parent);m.name=name;return m;
}
function caliperModel(res) {
  const root=new THREE.Group(),moving=new THREE.Group();root.add(moving);
  // Main beam with a channel at the back for the sliding depth blade.
  box(222,12,3.4,metal,99,1,.35,root).name='mainBeam';
  labelPlane(root,222,12,99,1,2.08,caliperMainTexture());
  box(222,2,1.6,darkMetal,99,6,-2.2,root);box(222,2,1.6,darkMetal,99,-4,-2.2,root);
  // Outside jaws have inward flat faces. Their straight working faces coincide at zero.
  const fixed=[[-12,7],[0,7],[0,-34],[-2,-42],[-7,-42],[-13,-21],[-15,-8],[-15,2]];
  const slide=[[0,-5],[11,-5],[14,-16],[12,-31],[6,-42],[2,-42],[0,-34]];
  const outerFixed=exactProfile(fixed,5.2,chrome,root,0,'outsideFixedJaw');
  const outerMoving=exactProfile(slide,5.2,chrome,moving,0,'outsideMovingJaw');
  // Inside jaws have outward-facing tips; offset thickness permits closed overlap.
  const inner=[[-11,7],[-1,7],[1,15],[4.3,21.5],[3.5,25.8],[1.6,26.5],[0,24],[1.7,21.5],[-5.1,14],[-9,11]];
  const innerFixed=exactProfile(inner,2.1,chrome,root,1.25,'insideFixedJaw');
  const innerMoving=exactProfile(inner.map(([x,y])=>[-x,y]),2.1,chrome,moving,-1.25,'insideMovingJaw');
  const divisions=1000/res,length=divisions+5;
  // Slider wraps the beam; scale zero at the same x-coordinate as the travelling contact.
  box(length,10.5,5.8,metal,length/2-1.5,-10.25,0.65,moving);
  labelPlane(moving,length,10.5,length/2-1.5,-10.25,3.61,caliperVernierTexture(res));
  box(length,2,6.4,metal,length/2-1.5,8.0,0,moving);
  box(length,15,1.3,darkMetal,length/2-1.5,1.4,-3.7,moving);
  box(length+2,2.3,6.4,darkMetal,length/2-1.5,-16.3,0,moving);
  // Depth blade passes through the longitudinal rear slot, flush at x=210 when zeroed.
  const rodStart=8;
  const rod=box(CALIPER_BEAM_END-rodStart,3.25,1.25,chrome,(CALIPER_BEAM_END+rodStart)/2,1,-2.48,moving);
  rod.name='depthBlade';
  const lock=mesh(new THREE.CylinderGeometry(2.15,2.15,4,24),darkMetal,11,11.1,0,moving);
  mesh(new THREE.CylinderGeometry(3,3,2.2,24),chrome,11,13.4,0,moving);
  const thumb=mesh(new THREE.CylinderGeometry(4,4,5.5,32),darkMetal,Math.min(length-1,20),-20,0,moving);thumb.rotation.x=Math.PI/2;
  for(let i=0;i<20;i++){const a=i*TAU/20;const m=box(.8,1.1,5.2,metal,thumb.position.x+Math.cos(a)*3.9,thumb.position.y+Math.sin(a)*3.9,0,moving);m.rotation.z=a;}
  const word=canvasTexture(512,100,(ctx,w,h)=>{ctx.fillStyle='#233940';ctx.font='bold 53px sans-serif';ctx.textAlign='center';ctx.fillText('UKURLAB',w/2,65);});
  labelPlane(root,15,3,184,2,-3.05,word).rotation.y=Math.PI;
  const model={root,moving,rod,contacts:{outerFixed,outerMoving,innerFixed,innerMoving},center:new THREE.Vector3(99,-7,0),width:245,height:82,opening:0,part:'none',measurementMode:'outside',size:0,specimen:null,
    setValue(v){this.opening=mm(v);moving.position.x=this.opening;this.fit();},
    setMeasurementMode(mode){if(CALIPER_MODES[mode]){this.measurementMode=mode;this.fit();}},
    setSpecimen(part,size){
      if(this.specimen){root.remove(this.specimen);disposeGroup(this.specimen);this.specimen=null;}
      this.part=part;this.size=mm(size||0);
      if(part!=='none'&&this.size>0){this.specimen=caliperSpecimen(this.measurementMode,part,this.size);root.add(this.specimen);}
      this.fit();
    },
    fit(focus=false){
      const v=this.opening,s=this.size||0,depth=this.measurementMode==='depth',inside=this.measurementMode==='inside';
      let left=-17,right=CALIPER_BEAM_END+Math.max(v,depth&&this.specimen?s+5:0),top=30,bottom=-46;
      if(!inside&&!depth&&this.specimen&&this.part==='cylinder')bottom=Math.min(bottom,-29.5-s/2-3);
      if(inside&&this.specimen)top=Math.max(top,INNER_Y+s/2+7);
      if(focus){
        if(depth){left=CALIPER_BEAM_END-23;right=CALIPER_BEAM_END+Math.max(v,s)+10;top=22;bottom=-20;}
        else if(inside){left=-24;right=Math.max(v,s)+24;top=Math.max(38,INNER_Y+s/2+7);bottom=2;}
        else{left=-19;right=Math.max(v,s)+19;top=9;bottom=Math.min(-46,-29.5-(this.part==='cylinder'?s/2:8)-4);}
      }
      this.center.set((left+right)/2,(top+bottom)/2,0);this.width=right-left+7;this.height=top-bottom+7;
    }
  };
  return model;
}
function ringSector(radius,wall,start,end,depth,z,parent,x,y){
  const shape=new THREE.Shape();shape.absarc(0,0,radius+wall,start,end,false);
  // Connect to the reversed inner arc, then close the radial wall.
  shape.lineTo(Math.cos(end)*radius,Math.sin(end)*radius);shape.absarc(0,0,radius,end,start,true);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:40});
  const o=mesh(g,specimenMaterial,x,y,z,parent);return o;
}
function caliperSpecimen(mode,part,size){
  const group=new THREE.Group();group.name='workpiece_'+mode;
  if(mode==='outside'){
    if(part==='cylinder'){const o=mesh(new THREE.CylinderGeometry(size/2,size/2,8,64),specimenMaterial,size/2,-29.5,0,group);o.rotation.x=Math.PI/2;}
    else box(size,part==='plate'?7:Math.min(22,Math.max(9,size*.65)),8,specimenMaterial,size/2,-23,0,group);
  }else if(mode==='inside'){
    // Sectioned ring: intact back annulus behind the offset jaws plus two real opposing
    // arc contact surfaces at the working plane. This exposes the tips, not a solid disk.
    const r=size/2,wall=part==='ring'?3:part==='bushing'?4:5;
    const shape=new THREE.Shape();shape.absarc(0,0,r+wall,0,TAU,false);
    const hole=new THREE.Path();hole.absarc(0,0,r,0,TAU,true);shape.holes.push(hole);
    mesh(new THREE.ExtrudeGeometry(shape,{depth:1.8,bevelEnabled:false,curveSegments:48}),specimenMaterial,r,INNER_Y,-6.1,group);
    // Side arcs are tangent to x=0 and x=size at y=INNER_Y.
    ringSector(r,wall,-.15,.15,6.9,-4.3,group,r,INNER_Y);
    ringSector(r,wall,Math.PI-.15,Math.PI+.15,6.9,-4.3,group,r,INNER_Y);
  }else{
    const start=CALIPER_BEAM_END,wall=5;
    // Section of a blind bore: mouth at x=beam end and bottom at x=beam end+size.
    // Open channel is centred on the actual blade; beam shoulder seats on the mouth.
    box(size+wall,6,8,specimenMaterial,start+(size+wall)/2,8,-2.3,group);
    box(size+wall,6,8,specimenMaterial,start+(size+wall)/2,-6,-2.3,group);
    box(wall,8,8,specimenMaterial,start+size+wall/2,1,-2.3,group);
    box(size,8,1.8,specimenMaterial,start+size/2,1,-7.2,group);
  }
  return group;
}
function frameShape() {
  const s=new THREE.Shape();
  s.moveTo(-2,8);s.lineTo(-12,8);s.bezierCurveTo(-23,8,-30,-4,-29,-17);
  s.bezierCurveTo(-28,-37,-7,-44,15,-37);s.bezierCurveTo(31,-32,37,-18,37,-3);s.lineTo(37,8);s.lineTo(25,8);s.lineTo(25,-4);
  s.bezierCurveTo(25,-19,18,-26,6,-28);s.bezierCurveTo(-7,-30,-18,-26,-19,-14);s.bezierCurveTo(-20,-6,-15,-3,-11,-3);s.lineTo(-2,-3);s.closePath();
  return s;
}
function sleeveTexture(res) {
  return canvasTexture(1500,430,(ctx,w,h)=>{
    metalFace(ctx,w,h);const unit=w/29;const center=h*.48;
    ctx.strokeStyle='#243a40';ctx.fillStyle='#243a40';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(0,center);ctx.lineTo(w,center);ctx.stroke();
    ctx.font='bold 57px sans-serif';ctx.textAlign='center';
    for(let k=0;k<=26;k++){const x=(k+1)*unit;ctx.beginPath();ctx.moveTo(x,center);ctx.lineTo(x,center-90);ctx.stroke();if(k%5===0)ctx.fillText(String(k),x,center-106);if(k<26){ctx.beginPath();ctx.moveTo(x+unit/2,center);ctx.lineTo(x+unit/2,center+65);ctx.stroke();}}
    if(res===1){
      for(let k=1;k<=9;k++){const y=center+k*16;ctx.beginPath();ctx.moveTo(2,y);ctx.lineTo(w,y);ctx.lineWidth=1.2;ctx.stroke();}
      ctx.font='28px sans-serif';ctx.textAlign='right';ctx.fillText('0,001 mm',w-14,h-13);
    }
  });
}
function microModel(res) {
  const root=new THREE.Group(),moving=new THREE.Group(),drum=new THREE.Group();root.add(moving);moving.add(drum);
  const g=new THREE.ExtrudeGeometry(frameShape(),{depth:8,bevelEnabled:true,bevelSegments:4,bevelThickness:.8,bevelSize:.7,curveSegments:24,steps:1});g.translate(0,0,-4);mesh(g,paint,0,0,0,root);
  // Heat-insulating grip and anvil with contact face exactly at x=0.
  const grip=canvasTexture(768,256,(ctx,w,h)=>{ctx.fillStyle='#164e50';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#397879';ctx.lineWidth=5;for(let i=-200;i<w;i+=24){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+150,h);ctx.stroke();}ctx.fillStyle='#d7f3eb';ctx.font='bold 70px sans-serif';ctx.textAlign='center';ctx.fillText('UKURLAB',w/2,h*.5);ctx.font='44px sans-serif';ctx.fillText('0–25 mm',w/2,h*.77);});
  labelPlane(root,27,7,3,-32,4.85,grip);
  cylX(4,9,chrome,-4.5,0,0,root);
  cylX(5.7,8,darkMetal,28,0,0,root);
  // The fixed sleeve begins 1 mm before its zero graduation at x=29.
  cylX(5.7,29,chrome,42.5,0,0,root);
  labelPlane(root,29,7.5,42.5,0,5.76,sleeveTexture(res));
  cylX(3.4,30,chrome,15,0,0,moving);
  // Coordinate x=29 is the zero edge; opening translates the thimble.
  cylX(8,18,metal,38,0,0,drum);
  const bevel=mesh(new THREE.CylinderGeometry(8,5.7,3,64),chrome,30.5,0,0,drum);bevel.rotation.z=-Math.PI/2;
  cylX(8.35,8.5,darkMetal,43.5,0,0,drum);
  cylX(6,7,chrome,52,0,0,drum);
  cylX(6.5,5,darkMetal,56.5,0,0,drum);
  // Individual tick marks and labels around a 50-division rotating thimble.
  for(let i=0;i<50;i++){
    const a=i*TAU/50,r=8.035;const length=i%5===0?4.5:2.35;
    const tick=box(length,.12,.045,ink,32+length/2,Math.sin(a)*r,Math.cos(a)*r,drum);tick.rotation.x=-a;
    if(i%5===0){
      const tex=canvasTexture(150,88,(c,w,h)=>{c.fillStyle='#263a40';c.textAlign='center';c.font='bold 70px sans-serif';c.fillText(String(i),w/2,67);});
      const m=labelPlane(drum,3.3,1.7,38.2,Math.sin(a)*8.07,Math.cos(a)*8.07,tex);m.rotation.x=-a;
    }
  }
  for(let i=0;i<68;i++){
    const a=i*TAU/68;const m=box(8.6,.26,.4,chrome,43.6,Math.sin(a)*8.28,Math.cos(a)*8.28,drum);m.rotation.x=-a;
  }
  for(let i=0;i<36;i++){const a=i*TAU/36;const m=box(4.8,.3,.4,chrome,56.5,Math.sin(a)*6.45,Math.cos(a)*6.45,drum);m.rotation.x=-a;}
  return {root,moving,center:new THREE.Vector3(28,-10,0),width:126,height:68,setValue(v){moving.position.x=mm(v);drum.rotation.x=(v%500)/500*TAU;}};
}
function frontCylinder(radius,depth,mat,x,y,z,parent){
  const o=mesh(new THREE.CylinderGeometry(radius,radius,depth,72),mat,x,y,z,parent);o.rotation.x=Math.PI/2;return o;
}
function dynamicTexture(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;
  return {c,ctx:c.getContext('2d'),texture};
}
function dialModel(res){
  const root=new THREE.Group(),moving=new THREE.Group();root.add(moving);
  frontCylinder(29,9,darkMetal,0,13,0,root);frontCylinder(31.1,4,chrome,0,13,5,root);
  for(let i=0;i<64;i++){const a=i*TAU/64;const m=box(.8,1.4,3.7,darkMetal,31*Math.cos(a),13+31*Math.sin(a),5,root);m.rotation.z=a;}
  const face=dynamicTexture(1024,1024);labelPlane(root,60.5,60.5,0,13,7.2,face.texture);
  // Stem, plunger and ball contact. Rising plunger corresponds to positive displacement.
  mesh(new THREE.CylinderGeometry(5,5,17,48),chrome,0,-22,0,root);
  mesh(new THREE.CylinderGeometry(2,2,19,32),chrome,0,-37,0,moving);
  mesh(new THREE.SphereGeometry(2.5,24,16),chrome,0,-48,0,moving);
  mesh(new THREE.CylinderGeometry(3,3,12,32),darkMetal,0,49,0,root);
  // Magnetic stand and reference surface behind the indicator.
  box(75,6,34,black,3,-69,-7,root);
  mesh(new THREE.CylinderGeometry(3.7,3.7,100,36),metal,-35,-3,-10,root);
  cylX(3,35,darkMetal,-17.5,31,-9,root);
  const shaft=new THREE.Group();root.add(shaft);shaft.position.set(0,-58.5,0);
  cylX(8,31,specimenMaterial,0,0,0,shaft);
  // A stripe on the shaft makes rotation visible in the front view.
  box(22,.55,1.1,black,0,7.85,0,shaft);
  box(22,.7,1.1,chrome,0,0,7.85,shaft);
  return {root,moving,center:new THREE.Vector3(-3,-9,0),width:92,height:137,setValue(v){
    moving.position.y=mm(v);shaft.position.y=-58.5+mm(v);drawDialFace(face.ctx,1024,1024,v,res,false);face.texture.needsUpdate=true;
  },setAngle(degrees){shaft.rotation.x=degrees*Math.PI/180;}};
}
const rubber=new THREE.MeshStandardMaterial({color:0x293c40,roughness:.83,metalness:.08});
const yellow=new THREE.MeshStandardMaterial({color:0xd6a72e,roughness:.55,metalness:.12});
const redRubber=new THREE.MeshStandardMaterial({color:0xac252b,roughness:.6});
function roundedBody(w,h,depth,r,mat,parent){
  const a=-w/2,b=-h/2,s=new THREE.Shape();
  s.moveTo(a+r,b);s.lineTo(a+w-r,b);s.quadraticCurveTo(a+w,b,a+w,b+r);s.lineTo(a+w,b+h-r);s.quadraticCurveTo(a+w,b+h,a+w-r,b+h);s.lineTo(a+r,b+h);s.quadraticCurveTo(a,b+h,a,b+h-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:1.2,bevelThickness:1.2,bevelSegments:3,curveSegments:12});g.translate(0,0,-depth/2);return mesh(g,mat,0,0,0,parent);
}
function meterModel(tool){
  const root=new THREE.Group(),moving=new THREE.Group();root.add(moving);const digital=tool==='digital';
  const casing=roundedBody(78,129,11,8,digital?yellow:darkMetal,root);
  const front=roundedBody(71,121,3.5,6,rubber,root);front.position.z=5.7;
  const face=dynamicTexture(1024,digital?430:604);
  const screenHeight=digital?29:42;
  labelPlane(root,66,screenHeight,0,digital?35:33,8.9,face.texture);
  box(67,1.2,1,metal,0,digital?19:10.5,8.6,root);
  // Rotary selector and labelled function positions.
  const ring=canvasTexture(512,512,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.strokeStyle='#d3ddda';c.lineWidth=3;c.beginPath();c.arc(w/2,h/2,w*.30,0,TAU);c.stroke();
    const labels=digital?['V DC','V AC','mA','Ω','BEEP']:['V DC','V AC','mA','Ω'];
    c.font='bold 29px sans-serif';c.fillStyle='#e2e9e7';c.textAlign='center';c.textBaseline='middle';
    labels.forEach((str,i)=>{const a=-Math.PI/2+i*TAU/labels.length;c.fillText(str,w/2+Math.cos(a)*w*.41,h/2+Math.sin(a)*w*.41);});
  });
  labelPlane(root,65,55,0,-14,8.68,ring);
  const knob=new THREE.Group();knob.position.set(0,-14,10);root.add(knob);
  frontCylinder(14,5,darkMetal,0,0,0,knob);
  for(let i=0;i<32;i++){const a=i*TAU/32;const m=box(.74,1.5,4.9,rubber,14*Math.cos(a),14*Math.sin(a),0,knob);m.rotation.z=a;}
  box(3,10,2,chrome,0,7,3.4,knob);
  const jackLabels=canvasTexture(700,100,(c,w,h)=>{c.fillStyle='#f4f7f4';c.font='bold 44px sans-serif';c.textAlign='center';['mA','COM','VΩ'].forEach((a,i)=>c.fillText(a,w*(i+.5)/3,66));});
  labelPlane(root,66,8,0,-40,8.7,jackLabels);
  [-22,0,22].forEach((x,i)=>{frontCylinder(6,2,i===1?black:redRubber,x,-52,8.8,root);frontCylinder(3.4,2.5,black,x,-52,10.1,root);});
  // Probe leads follow the selected terminal; tips are illustrative virtual accessories.
  const cableGroups=new THREE.Group();root.add(cableGroups);
  function buildLeads(setup){
    for(const obj of [...cableGroups.children]){obj.geometry?.dispose();cableGroups.remove(obj);}
    const wire=(x,tipX,mat)=>{
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x,-52,12),new THREE.Vector3(x,-72,10),new THREE.Vector3(tipX,-72,7),new THREE.Vector3(tipX,-20,6)]);
      mesh(new THREE.TubeGeometry(curve,36,1.15,8,false),mat,0,0,0,cableGroups);
      mesh(new THREE.CylinderGeometry(3.2,3.7,27,24),mat,tipX,-5,6,cableGroups);
      mesh(new THREE.CylinderGeometry(.7,1.35,12,20),chrome,tipX,14,6,cableGroups);
    };
    wire(0,-51,black);wire(setup.jack==='ma'?-22:22,51,redRubber);
  }
  let leadJack=null;
  const model={root,moving,center:new THREE.Vector3(0,-7,0),width:120,height:151,setValue(){},setMeter(result,setup){
    if(digital)drawDigitalFace(face.ctx,face.c.width,face.c.height,result,setup);else drawAnalogFace(face.ctx,face.c.width,face.c.height,result,setup);
    face.texture.needsUpdate=true;
    const list=digital?['vdc','vac','idc','ohm','continuity']:['vdc','vac','idc','ohm'];
    knob.rotation.z=-Math.max(0,list.indexOf(setup.fn))*TAU/list.length;
    if(leadJack!==setup.jack){buildLeads(setup);leadJack=setup.jack;}
  }};
  const setup=defaultSetup(tool);model.setMeter(evaluateMeter(tool,DEFAULT_SCENARIOS.vdc,setup),setup);return model;
}
export function createInstrumentModel(tool,resolution){
  if(tool==='caliper')return caliperModel(resolution);
  if(tool==='micrometer')return microModel(resolution);
  if(tool==='dial')return dialModel(resolution);
  if(isMeter(tool))return meterModel(tool);
  throw new Error('Alat ukur tidak dikenal');
}
function disposeGroup(group) {
  if (!group) return;
  group.traverse(o=>{if(o.isMesh){o.geometry?.dispose();const m=o.material;if(m&&m.map){m.map.dispose();m.dispose();}}});
}
function makeEnvironment(renderer) {
  const scene=new THREE.Scene(); scene.background=new THREE.Color(0x899ba3);
  const mk=(x,y,z,sx,sy,c)=>{const p=mesh(new THREE.PlaneGeometry(sx,sy),new THREE.MeshBasicMaterial({color:c}),x,y,z,scene);p.lookAt(0,0,0);};
  mk(-80,90,120,160,115,0xffffff);mk(110,-20,22,90,100,0xd6f4ff);mk(10,-100,60,135,40,0xa4bdca);mk(-110,5,-60,90,150,0xf4fbff);
  const pmrem=new THREE.PMREMGenerator(renderer);const target=pmrem.fromScene(scene,.08);pmrem.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return target;
}
export class InstrumentView {
  constructor(host,onDrag) {
    this.host=host;this.onDrag=onDrag;this.mode='move';this.zoom=1;this.azimuth=0;this.elevation=.07;this.value=0;this.pointers=new Map();
    this.scene=new THREE.Scene();
    this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));this.renderer.setClearColor(0x000000,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.14;
    this.host.appendChild(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-hidden','true');
    this.renderer.domElement.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.renderer.domElement.hidden=true;
      const fallback=document.getElementById('sceneFallback');
      if(fallback){fallback.src='assets/preview/'+(this.tool==='caliper'?'caliper-'+(this.caliperMode||'outside'):this.tool)+'.webp';fallback.hidden=false;}
      document.getElementById('webglMessage')?.removeAttribute('hidden');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored',()=>{
      this.renderer.domElement.hidden=false;document.getElementById('sceneFallback')?.setAttribute('hidden','');
      document.getElementById('webglMessage')?.setAttribute('hidden','');this.resize();
    });
    this.camera=new THREE.OrthographicCamera(-100,100,60,-60,.1,1500);
    this.environment=makeEnvironment(this.renderer);this.scene.environment=this.environment.texture;this.scene.environmentIntensity=.85;
    this.scene.add(new THREE.HemisphereLight(0xdaefff,0x688087,2.1));
    const key=new THREE.DirectionalLight(0xf3fcff,2.9);key.position.set(-55,100,180);this.scene.add(key);
    const fill=new THREE.DirectionalLight(0xb3e6e4,1.35);fill.position.set(100,-100,30);this.scene.add(fill);
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(host);
    this.attachControls();
  }
  setTool(tool,resolution) {
    if(this.model){this.scene.remove(this.model.root);disposeGroup(this.model.root);}
    this.tool=tool;this.resolution=resolution;this.model=createInstrumentModel(tool,resolution);this.scene.add(this.model.root);this.specimen=null;this.part=null;this.focusCaliper=false;this.caliperMode=null;
    this.front();this.setValue(0);
  }
  setCaliperMode(mode){
    if(this.tool!=='caliper'||!this.model||this.caliperMode===mode)return;
    this.caliperMode=mode;this.part=null;this.model.setMeasurementMode(mode);this.front();
  }
  setPart(part,overrideSize=null) {
    if(!this.model||!['caliper','micrometer'].includes(this.tool))return;
    if(this.part===part&&this.partSizeOverride===overrideSize)return;
    if(this.tool==='caliper'){
      this.part=part;this.partSizeOverride=overrideSize;
      this.model.setSpecimen(part,caliperPartSize(part,this.resolution,overrideSize));
      this.resize();return;
    }
    if(this.specimen){this.model.root.remove(this.specimen);this.specimen.geometry.dispose();this.specimen=null;}
    this.part=part;this.partSizeOverride=overrideSize;
    if(part!=='none'){
      const s=mm(overrideSize??partSize(part,this.tool,this.resolution));const cal=this.tool==='caliper';const y=cal?-22:0;
      if(part==='cylinder'){this.specimen=mesh(new THREE.CylinderGeometry(s/2,s/2,cal?8:4,48),specimenMaterial,s/2,y,0,this.model.root);this.specimen.rotation.x=Math.PI/2;}
      else {this.specimen=box(s,part==='plate'?(cal?20:12):(cal?Math.min(21,Math.max(9,s*.65)):Math.min(12,Math.max(5,s*.7))),cal?8:5,specimenMaterial,s/2,y,0,this.model.root);}
    }
    this.render();
  }
  setValue(value){this.value=value;if(this.model){this.model.setValue(value);if(this.tool==='caliper')this.resize();else this.render();}}
  setMeter(result,setup){this.model?.setMeter?.(result,setup);this.render();}
  setAngle(angle){this.model?.setAngle?.(angle);this.render();}
  front(){this.azimuth=0;this.elevation=.045;this.zoom=1;this.focusCaliper=false;this.resize();}
  toggleFocusCaliper(){if(this.tool!=='caliper')return false;this.focusCaliper=!this.focusCaliper;this.azimuth=0;this.elevation=.045;this.zoom=1;this.resize();return this.focusCaliper;}
  setMode(mode){this.mode=mode;this.host.classList.toggle('orbit',mode==='orbit');}
  changeZoom(factor){this.zoom=THREE.MathUtils.clamp(this.zoom*factor,.7,4);this.resize();}
  resize(){
    if(!this.model)return;const {width,height}=this.host.getBoundingClientRect();if(width<=0||height<=0)return;
    if(this.tool==='caliper')this.model.fit(this.focusCaliper);
    const aspect=width/height,viewWidth=Math.max(this.model.width,this.model.height*aspect)*1.04/this.zoom,viewHeight=viewWidth/aspect;
    this.viewWidth=viewWidth;this.camera.left=-viewWidth/2;this.camera.right=viewWidth/2;this.camera.top=viewHeight/2;this.camera.bottom=-viewHeight/2;this.camera.updateProjectionMatrix();
    if(this.lastWidth!==width||this.lastHeight!==height){this.renderer.setSize(width,height,false);this.lastWidth=width;this.lastHeight=height;}this.render();
  }
  render(){
    if(!this.model)return;const c=this.model.center,dist=400;
    this.camera.position.set(c.x+Math.sin(this.azimuth)*Math.cos(this.elevation)*dist,c.y+Math.sin(this.elevation)*dist,c.z+Math.cos(this.azimuth)*Math.cos(this.elevation)*dist);
    this.camera.lookAt(c);this.renderer.render(this.scene,this.camera);
  }
  attachControls(){
    const h=this.host;
    h.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse')return;
      h.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});h.classList.add('dragging');
      if(this.pointers.size===1)this.dragStartValue=this.value;
      if(this.pointers.size===2){this.pinched=true;const [a,b]=this.pointers.values();this.lastDistance=Math.hypot(a.x-b.x,a.y-b.y);}
    });
    h.addEventListener('pointermove',e=>{
      const prev=this.pointers.get(e.pointerId);if(!prev)return;
      const dx=e.clientX-prev.x,dy=e.clientY-prev.y;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.pointers.size===2){const [a,b]=this.pointers.values();const dist=Math.hypot(a.x-b.x,a.y-b.y);if(this.lastDistance>0)this.changeZoom(dist/this.lastDistance);this.lastDistance=dist;return;}
      if(this.pinched)return;
      if(this.mode==='orbit'){this.azimuth-=dx*.009;this.elevation=THREE.MathUtils.clamp(this.elevation+dy*.008,-1.15,1.15);this.render();}
      else if(this.mode==='move'){const axis=this.tool==='dial'&&e.pointerType==='mouse'?-dy:dx;const delta=axis*this.viewWidth/Math.max(h.clientWidth,1)*1000;this.dragStartValue+=delta;this.onDrag(this.dragStartValue);}
    });
    const end=e=>{this.pointers.delete(e.pointerId);if(!this.pointers.size){this.pinched=false;h.classList.remove('dragging');}};
    h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
    h.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();this.changeZoom(e.deltaY<0?1.1:1/1.1);},{passive:false});
  }
}
