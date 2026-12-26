import * as THREE from '../vendor/three.module.min.js';
import { mm, partSize, DIAL_CONFIG } from './measurement.js';
import {caliperPartSize,CALIPER_MODES} from './caliper.js?v=2.4.0';
import {CALIPER_LAYOUT,caliperScaleSpec,mainMarks,vernierMarks} from './caliper-scale.js?v=2.4.0';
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
// Satin stainless, ground measuring inserts, and brushed slide faces: distinct surfaces.
const calBody=new THREE.MeshStandardMaterial({color:0xb8c1c5,metalness:.72,roughness:.31});
const calEdge=new THREE.MeshStandardMaterial({color:0xdce2e3,metalness:.82,roughness:.2});
const calInsert=new THREE.MeshStandardMaterial({color:0x737e84,metalness:.72,roughness:.25});
const calCollar=new THREE.MeshStandardMaterial({color:0xa0adb3,metalness:.7,roughness:.32});
const calFastener=new THREE.MeshStandardMaterial({color:0x3b464b,metalness:.82,roughness:.25});
const beamL=mm(CALIPER_LAYOUT.beamStart),beamR=mm(CALIPER_LAYOUT.beamEnd);
const beamTop=mm(CALIPER_LAYOUT.beamTop),beamBottom=mm(CALIPER_LAYOUT.beamBottom);
const beamW=beamR-beamL,beamH=beamTop-beamBottom,beamY=(beamTop+beamBottom)/2;
const INNER_X=mm(CALIPER_LAYOUT.insideX),INNER_Y=mm(CALIPER_LAYOUT.insideY);
const mainZ=2.89,vernierZ=3.02;
function satinFace(ctx,w,h){
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#c7ced0');g.addColorStop(.13,'#e7ebec');g.addColorStop(.58,'#d6dfe0');g.addColorStop(1,'#bcc8cb');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  for(let y=2;y<h;y+=4){ctx.strokeStyle=y%12===2?'rgba(255,255,255,.19)':'rgba(55,70,74,.075)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
}
function caliperMainTexture() {
  return canvasTexture(4096,320,(ctx,w,h)=>{
    satinFace(ctx,w,h);const unit=w/beamW;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#26343a';ctx.fillStyle='#1b282c';
    for(const mark of mainMarks()){
      const x=(mm(mark.x)-beamL)*unit,len=mark.major?142:mark.half?102:67;
      ctx.lineWidth=mark.major?4.4:mark.half?3.2:2.3;ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x,h-len);ctx.stroke();
      if(mark.label!==null){ctx.font='600 53px Arial, sans-serif';ctx.fillText(mark.label,x,h-170);}
    }
    ctx.textAlign='left';ctx.font='bold 37px sans-serif';ctx.fillText('cm',unit*4,82);
    ctx.textAlign='right';ctx.font='500 35px sans-serif';ctx.fillText('0–150 mm',w-unit*7,70);
  });
}
function caliperVernierTexture(res,spec) {
  return canvasTexture(2048,410,(ctx,w,h)=>{
    satinFace(ctx,w,h);const scale=w/mm(spec.width),offset=-mm(spec.left);
    ctx.strokeStyle='#26343a';ctx.fillStyle='#202f34';ctx.textAlign='center';ctx.textBaseline='middle';
    for(const mark of vernierMarks(res)){
      const x=(offset+mm(mark.x))*scale;const lx=mark.major?172:107;
      ctx.lineWidth=mark.major?4.9:3.1;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,lx);ctx.stroke();
      if(mark.label!==null){ctx.font='600 88px Arial, sans-serif';ctx.fillText(mark.label,x,223);}
    }
    ctx.font='600 55px Arial, sans-serif';ctx.fillText(String(res/1000).replace('.',',')+' mm',w/2,337);
  });
}
// Contact coordinates remain exact, despite chamfers on the exterior faces.
export const CALIPER_BEAM_END=beamR;
export const CALIPER_INSIDE_X=INNER_X;
export const CALIPER_INSIDE_Y=INNER_Y;
function exactProfile(points,depth,mat,parent,z=0,name='',contactSide=null,bevelOverride=null){
  const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();
  const bevel=bevelOverride??(contactSide!==null ? .27 : 0);
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,steps:1});
  g.translate(0,0,-depth/2);
  if(contactSide!==null){const pos=g.attributes.position;for(let i=0;i<pos.count;i++){
    const x=pos.getX(i);pos.setX(i,contactSide==='fixed'?Math.min(0,x):Math.max(0,x));
  }pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();}
  const m=mesh(g,mat,0,0,z,parent);m.name=name;return m;
}
function bezierPoints(a,b,c,d,n=15){
  return Array.from({length:n},(_,i)=>{const t=(i+1)/n,u=1-t;return [u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]];});
}
function caliperScrew(parent,x,y,z,r=.9){
  const screw=mesh(new THREE.CylinderGeometry(r,r,.38,24),calFastener,x,y,z,parent);screw.rotation.x=Math.PI/2;
  const slot=box(r*1.35,.19,.08,calEdge,x,y,z+.23,parent);slot.rotation.z=.42;
}
function caliperModel(res) {
  const root=new THREE.Group(),moving=new THREE.Group();root.add(moving);
  const spec=caliperScaleSpec(res),sliderL=mm(spec.left),sliderR=mm(spec.right),sliderW=mm(spec.width),sliderX=(sliderL+sliderR)/2;
  const sliderBottom=mm(CALIPER_LAYOUT.vernierBottom),sliderH=beamBottom-sliderBottom;
  // Full-height steel ruler, grooved rear face, and front edges. Primary zero is x=0.
  box(beamW,beamH,5.2,calBody,(beamL+beamR)/2,beamY,.15,root).name='mainBeam';
  const mainFace=labelPlane(root,beamW,beamH,(beamL+beamR)/2,beamY,mainZ,caliperMainTexture());mainFace.name='mainScaleFace';
  box(beamW,.65,.32,calEdge,(beamL+beamR)/2,beamTop-.32,2.94,root);
  box(beamW,.28,.24,calFastener,(beamL+beamR)/2,beamBottom+.14,2.84,root);
  box(beamW,2.4,1.3,calCollar,(beamL+beamR)/2,beamTop-1.25,-2.35,root);
  box(beamW,2.4,1.3,calCollar,(beamL+beamR)/2,beamBottom+1.25,-2.35,root);
  // The lower jaws are long, tapered and flat on the measuring sides, with a small relief at the root.
  const fixed=[[-17.5,8.5],[0,8.5],[0,-8.4],[-.7,-9.5],[-.7,-12.2],[0,-12.6],[0,-43.5],[-5.8,-39.4],[-9.9,-29.5],[-15.1,-16],[-17.5,-8.2]];
  const slide=[[0,-7.5],[18.5,-7.5],[17.1,-13],[12.4,-27],[7.1,-39.4],[0,-43.5],[0,-12.6],[.7,-12.2],[.7,-9.5]];
  const outerFixed=exactProfile(fixed,5.15,calBody,root,0,'outsideFixedJaw','fixed');
  const outerMoving=exactProfile(slide,5.15,calBody,moving,-.6,'outsideMovingJaw','moving');
  // Ground inserts visually resemble the darkened contact faces of the reference tools.
  const fixedInsert=[[-5.1,-33.4],[0,-33.4],[0,-43.2],[-4.9,-39.7]];
  const movingInsert=[[0,-33.4],[4.9,-33.4],[4.9,-40.2],[0,-43.2]];
  exactProfile(fixedInsert,.15,calInsert,root,2.68,'fixedJawInsert');
  exactProfile(movingInsert,.15,calInsert,moving,2.08,'movingJawInsert');
  // The short internal jaws curve upward on opposite sides and meet at a common offset.
  // Unlike a crossed hook, the contact edges are at x=-7 and x=opening-7.
  const apex=[INNER_X+.35,29.2];
  const inner=[[-11.5,beamTop],[-11.5,12.1],[-7.9,12.1],[-7.25,15.2],[-6.62,22.3],[-6.82,24.2],[INNER_X,26],[-6.84,28.0],apex,
    ...bezierPoints(apex,[-1.4,26.0],[.7,17.0],[.15,beamTop],18)];
  const shortY=y=>beamTop+(y-beamTop)*.77;
  const innerFixed=exactProfile(inner.map(([x,y])=>[x,shortY(y)]),2.55,calBody,root,1.40,'insideFixedJaw');
  const innerMoving=exactProfile(inner.map(([x,y])=>[2*INNER_X-x,shortY(y)]),2.55,calBody,moving,-1.40,'insideMovingJaw');
  // Tie the moving inner jaw into the carriage. The two blades are staggered in thickness.
  exactProfile([[-14.2,beamTop],[-2.4,beamTop],[3,beamTop+2.1],[3,beamTop+.1],[-14.2,beamTop-.3]],2.4,calCollar,moving,-1.4,'innerJawBase');
  const innerInsert=[[-6.82,24.2],[INNER_X,26],[-6.84,28],apex,[-5.25,27.9],[-5.38,24.2]];
  exactProfile(innerInsert.map(([x,y])=>[x,shortY(y)]),.12,calInsert,root,2.73,'innerTipFixed');
  exactProfile(innerInsert.map(([x,y])=>[2*INNER_X-x,shortY(y)]),.12,calInsert,moving,-.07,'innerTipMoving');
  // The sliding carriage is a U-shaped wrap: upper rail, open reading window, lower nonius rail and rear plate.
  exactProfile([[sliderL,beamBottom],[sliderR-.5,beamBottom],[sliderR,beamBottom-.6],[sliderR,sliderBottom+.7],[sliderR-.8,sliderBottom],[sliderL,sliderBottom]],4.7,calCollar,moving,.52,'vernierSlider',null,.04);
  const vernierFace=labelPlane(moving,sliderW,sliderH,sliderX,(beamBottom+sliderBottom)/2,vernierZ,caliperVernierTexture(res,spec));vernierFace.name='vernierScaleFace';
  box(sliderW,.35,.28,calEdge,sliderX,sliderBottom+.2,3.01,moving);
  // The top rail is nearly flush with the main scale, so graduations remain uncovered.
  exactProfile([[sliderL,beamTop-.1],[sliderR,beamTop-.1],[sliderR,beamTop+4.45],[sliderR-.8,beamTop+5],[sliderL+.8,beamTop+5],[sliderL,beamTop+4.4]],5.9,calCollar,moving,-.35,'carriageTop',null,.17);
  box(sliderW-.6,.4,.24,calEdge,sliderX,beamTop+4.72,2.65,moving);
  box(sliderW,beamH+8,1.45,calCollar,sliderX,beamY,-3.6,moving);
  box(sliderW,2.0,5.0,calBody,sliderX,sliderBottom+.7,-.5,moving);
  // Retaining and adjustment screws, away from scale ticks.
  for(const x of [sliderL+3.1,sliderR-3.1])caliperScrew(moving,x,beamTop+2.25,2.76,.86);
  for(const x of [sliderL+1.2,sliderR-1.35])caliperScrew(moving,x,sliderBottom+1.45,3.12,.62);
  for(const y of [beamTop-3.2,beamBottom+3.2])caliperScrew(root,beamR-3.8,y,3.08,.94);
  // Rectangular retracting depth blade, flush to the beam-end reference when closed.
  const rodStart=sliderL+3.0,rodY=.5;
  const rod=box(beamR-rodStart,2.9,1.5,calEdge,(beamR+rodStart)/2,rodY,-2.47,moving);rod.name='depthBlade';
  // Locking screw is vertical, with a knurled head; the thumb wheel is partly recessed.
  const lockX=sliderX;
  mesh(new THREE.CylinderGeometry(1.75,1.75,3.3,24),calFastener,lockX,beamTop+5.5,0,moving);
  mesh(new THREE.CylinderGeometry(3.0,3.0,3.0,40),calInsert,lockX,beamTop+8.5,0,moving);
  for(let i=0;i<28;i++){const a=i*TAU/28;const ridge=box(.34,2.8,.37,calEdge,lockX+Math.cos(a)*2.98,beamTop+8.5,Math.sin(a)*2.98,moving);ridge.rotation.y=-a;}
  const thumbX=sliderR-5.6,thumbY=sliderBottom+.6,thumbR=4.5;
  const thumb=mesh(new THREE.CylinderGeometry(thumbR,thumbR,4.35,48),calInsert,thumbX,thumbY,-.82,moving);thumb.rotation.x=Math.PI/2;
  const thumbHub=mesh(new THREE.CylinderGeometry(2.95,2.95,.35,32),calBody,thumbX,thumbY,1.48,moving);thumbHub.rotation.x=Math.PI/2;
  for(let i=0;i<30;i++){const a=i*TAU/30;const ridge=box(.43,.7,4.0,calEdge,thumbX+Math.cos(a)*4.43,thumbY+Math.sin(a)*4.43,-.82,moving);ridge.rotation.z=a;}
  // Brand engraving on the rear, not on a measuring graduation.
  const word=canvasTexture(512,100,(ctx,w,h)=>{ctx.fillStyle='#263940';ctx.font='600 53px sans-serif';ctx.textAlign='center';ctx.fillText('UKURLAB',w/2,65);});
  labelPlane(root,18,3,185,2,-3.05,word).rotation.y=Math.PI;
  const guideMat=new THREE.MeshBasicMaterial({color:0x42c7b6,depthTest:true});guideMat.userData.modelOwned=true;
  const guides={
    outside:[box(.48,20,.10,guideMat,-.34,-25,2.93,root),box(.48,20,.10,guideMat,.34,-25,2.93,moving)],
    inside:[box(.52,2.15,.10,guideMat,INNER_X+.38,INNER_Y,2.78,root),box(.52,2.15,.10,guideMat,INNER_X-.38,INNER_Y,-.02,moving)],
    depth:[box(.52,12,.10,guideMat,beamR-.33,beamY,2.26,root),box(.52,2.9,.10,guideMat,beamR-.31,rodY,-1.65,moving)]
  };
  for(const o of Object.values(guides).flat()){o.name='learningGuide';o.visible=false;o.renderOrder=10;}
  const model={root,moving,rod,guides,mainFace,vernierFace,scaleSpec:spec,contacts:{outerFixed,outerMoving,innerFixed,innerMoving},center:new THREE.Vector3(99,-7,0),width:245,height:87,opening:0,part:'none',measurementMode:'outside',size:0,specimen:null,
    setValue(v){this.opening=mm(v);moving.position.x=this.opening;this.fit();},
    setMeasurementMode(mode){if(CALIPER_MODES[mode]){this.measurementMode=mode;this.fit();}},
    setGuides(show,contact){guideMat.color.setHex(contact?0x54dc97:0x44c9bb);for(const [mode,objects] of Object.entries(guides))for(const o of objects)o.visible=!!show&&mode===this.measurementMode;},
    setSpecimen(part,size){
      if(this.specimen){root.remove(this.specimen);disposeGroup(this.specimen);this.specimen=null;}
      this.part=part;this.size=mm(size||0);
      if(part!=='none'&&this.size>0){this.specimen=caliperSpecimen(this.measurementMode,part,this.size);root.add(this.specimen);}
      this.fit();
    },
    fit(focus=false){
      const v=this.opening,s=this.size||0,depth=this.measurementMode==='depth',inside=this.measurementMode==='inside',round=['cylinder','tube'].includes(this.part);
      let left=beamL-3,right=beamR+Math.max(v,depth&&this.specimen?s+5:0),top=33,bottom=-47;
      if(!inside&&!depth&&this.specimen&&round)bottom=Math.min(bottom,-29.5-s/2-3);
      if(inside&&this.specimen)top=Math.max(top,INNER_Y+s/2+7);
      if(focus){
        if(depth){left=beamR-24;right=beamR+Math.max(v,s)+10;top=20;bottom=-20;}
        else if(inside){left=beamL-5;right=Math.max(v+sliderR,s+INNER_X)+8;top=Math.max(38,INNER_Y+s/2+7);bottom=sliderBottom-4;}
        else{left=beamL-5;right=Math.max(v+sliderR,s)+8;top=beamTop+12;bottom=Math.min(-47,-29.5-(round?s/2:8)-4);}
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
    if(part==='cylinder'){const o=mesh(new THREE.CylinderGeometry(size/2,size/2,10,96),specimenMaterial,size/2,-29.5,0,group);o.rotation.x=Math.PI/2;}
    else if(part==='tube'){
      const r=size/2,shape=new THREE.Shape();shape.absarc(0,0,r,0,TAU,false);
      const hole=new THREE.Path();hole.absarc(0,0,r*.58,0,TAU,true);shape.holes.push(hole);
      const g=new THREE.ExtrudeGeometry(shape,{depth:12,bevelEnabled:false,curveSegments:48});g.translate(0,0,-6);
      mesh(g,specimenMaterial,r,-29.5,0,group);
    }else box(size,part==='plate'?7:Math.min(22,Math.max(9,size*.65)),8,specimenMaterial,size/2,-23,0,group);
  }else if(mode==='inside'){
    // Sectioned ring: intact back annulus behind the offset jaws plus two real opposing
    // arc contact surfaces at the working plane. This exposes the tips, not a solid disk.
    const r=size/2,wall=part==='ring'?3:part==='bushing'?4:5,centerX=INNER_X+r;
    const shape=new THREE.Shape();shape.absarc(0,0,r+wall,0,TAU,false);
    const hole=new THREE.Path();hole.absarc(0,0,r,0,TAU,true);shape.holes.push(hole);
    mesh(new THREE.ExtrudeGeometry(shape,{depth:1.8,bevelEnabled:false,curveSegments:48}),specimenMaterial,centerX,INNER_Y,-6.1,group);
    // Side arcs are tangent to x=INNER_X and x=INNER_X+size at y=INNER_Y.
    ringSector(r,wall,-.15,.15,6.9,-4.3,group,centerX,INNER_Y);
    ringSector(r,wall,Math.PI-.15,Math.PI+.15,6.9,-4.3,group,centerX,INNER_Y);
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
  const model=tool==='caliper'?caliperModel(resolution):tool==='micrometer'?microModel(resolution):tool==='dial'?dialModel(resolution):isMeter(tool)?meterModel(tool):null;
  if(!model)throw new Error('Alat ukur tidak dikenal');
  model.root.name='instrument:'+tool;model.root.userData.instrument=tool;return model;
}
function disposeGroup(group) {
  if(!group)return;
  const materials=new Set(),textures=new Set();
  group.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(!m)continue;if(m.map)textures.add(m.map);if(m.map||m.userData?.modelOwned)materials.add(m);
  }}});
  for(const t of textures)t.dispose();for(const m of materials)m.dispose();
}
function makeEnvironment(renderer) {
  const scene=new THREE.Scene(); scene.background=new THREE.Color(0x899ba3);
  const mk=(x,y,z,sx,sy,c)=>{const p=mesh(new THREE.PlaneGeometry(sx,sy),new THREE.MeshBasicMaterial({color:c}),x,y,z,scene);p.lookAt(0,0,0);};
  mk(-80,90,120,160,115,0xffffff);mk(110,-20,22,90,100,0xd6f4ff);mk(10,-100,60,135,40,0xa4bdca);mk(-110,5,-60,90,150,0xf4fbff);
  const pmrem=new THREE.PMREMGenerator(renderer);const target=pmrem.fromScene(scene,.08);pmrem.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});return target;
}
// One renderer, one instrument layer. All UI updates arrive as a complete snapshot.
export class InstrumentView {
  constructor(host,onDrag,{mount=host,renderer=null,environmentFactory=makeEnvironment,onAvailability=()=>{}}={}){
    this.host=host;this.mount=mount;this.onDrag=onDrag;this.onAvailability=onAvailability;
    this.mode='move';this.zoom=1;this.azimuth=0;this.elevation=.07;this.value=0;this.pointers=new Map();
    this.ready=false;this.contextLost=false;this.model=null;this.tool=null;this.focusCaliper=false;
    this.scene=new THREE.Scene();this.layer=new THREE.Group();this.layer.name='active-instrument-layer';this.scene.add(this.layer);
    this.renderer=renderer||new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
    this.abort=new AbortController();
    try{
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));this.renderer.setClearColor(0x000000,0);
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.04;
      this.camera=new THREE.OrthographicCamera(-100,100,60,-60,.1,1500);
      this.environment=environmentFactory(this.renderer);this.scene.environment=this.environment?.texture||null;this.scene.environmentIntensity=.9;
      this.scene.add(new THREE.HemisphereLight(0xdaefff,0x688087,2.0));
      const key=new THREE.DirectionalLight(0xf3fcff,2.9);key.position.set(-55,100,180);this.scene.add(key);
      const fill=new THREE.DirectionalLight(0xb3e6e4,1.35);fill.position.set(100,-100,30);this.scene.add(fill);
      this.canvas=this.renderer.domElement;this.canvas.hidden=true;this.canvas.setAttribute('aria-hidden','true');this.mount.appendChild(this.canvas);
      this.canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();this.contextLost=true;this.canvas.hidden=true;this.report(false,'context-lost');
      },{signal:this.abort.signal});
      this.canvas.addEventListener('webglcontextrestored',()=>{
        this.contextLost=false;
        if(!this.model&&this.snapshot)this.applySnapshot(this.snapshot);else this.resize();
      },{signal:this.abort.signal});
      this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(host);this.attachControls();
    }catch(error){this.dispose();throw error;}
  }
  report(ready,reason=''){
    const before=this.ready;this.ready=ready;
    if(this.canvas)this.canvas.hidden=!ready;
    if(before!==ready||this.reportedTool!==this.tool||this.reportedReason!==reason){
      this.reportedTool=this.tool;this.reportedReason=reason;this.onAvailability({ready,tool:this.tool,reason});
    }
  }
  clearModel({report=false}={}){
    // Clear pixels and every old root even if model construction or rendering previously threw.
    if(this.canvas)this.canvas.hidden=true;
    this.ready=false;
    const oldRoots=[...this.layer.children];this.layer.clear();
    for(const child of oldRoots)try{disposeGroup(child);}catch(error){console.warn('Pelepasan aset 3D:',error);}
    this.model=null;this.specimen=null;this.part=null;this.partSizeOverride=null;this.caliperMode=null;
    this.pointers.clear();this.pinched=false;this.host.classList.remove('dragging');
    try{if(!this.contextLost)this.renderer.clear(true,true,true);}catch{}
    if(report)this.report(false,'cleared');
  }
  setTool(tool,resolution){
    this.clearModel();this.tool=tool;this.resolution=resolution;
    this.focusCaliper=false;this.zoom=1;this.azimuth=.045;this.elevation=.095;
    this.model=createInstrumentModel(tool,resolution);
    this.layer.add(this.model.root);
  }
  setCaliperMode(mode){
    if(this.tool!=='caliper'||!this.model||this.caliperMode===mode)return;
    this.caliperMode=mode;this.part=null;this.model.setMeasurementMode(mode);
    // Start close to the relevant contact, especially for small screens. Full view remains one tap away.
    this.focusCaliper=mode!=='outside'||this.host.clientWidth<620;
    this.zoom=1;this.azimuth=this.focusCaliper?0:.045;this.elevation=this.focusCaliper ? .045 : .095;
  }
  setPart(part,overrideSize=null){
    if(!this.model||!['caliper','micrometer'].includes(this.tool))return;
    if(this.part===part&&this.partSizeOverride===overrideSize)return;
    if(this.tool==='caliper'){
      this.model.setSpecimen(part,caliperPartSize(part,this.resolution,overrideSize));
    }else{
      if(this.specimen){this.model.root.remove(this.specimen);this.specimen.geometry.dispose();this.specimen=null;}
      if(part!=='none'){
        const s=mm(overrideSize??partSize(part,this.tool,this.resolution));
        if(part==='cylinder'){this.specimen=mesh(new THREE.CylinderGeometry(s/2,s/2,4,48),specimenMaterial,s/2,0,0,this.model.root);this.specimen.rotation.x=Math.PI/2;}
        else this.specimen=box(s,part==='plate'?12:Math.min(12,Math.max(5,s*.7)),5,specimenMaterial,s/2,0,0,this.model.root);
      }
    }
    this.part=part;this.partSizeOverride=overrideSize;
  }
  applySnapshot(snapshot){
    this.snapshot=snapshot;
    const {tool,resolution,method,part='none',specimenSize=null,value=0,result,setup,angle=0,guides=false,touching=false}=snapshot;
    try{
      if(!this.model||this.tool!==tool||this.resolution!==resolution)this.setTool(tool,resolution);
      if(tool==='caliper')this.setCaliperMode(method);
      this.value=value;
      if(isMeter(tool))this.model.setMeter(result,setup);
      else{
        this.model.setValue(value);this.setPart(part,specimenSize);
        if(tool==='dial')this.model.setAngle(angle);
        if(tool==='caliper')this.model.setGuides(guides,touching);
      }
      if(this.contextLost){this.report(false,'context-lost');return false;}
      this.resize();return this.ready;
    }catch(error){
      this.clearModel();this.report(false,'model-error');console.warn('Model '+tool+' gagal diperbarui:',error);return false;
    }
  }
  front(){this.azimuth=0;this.elevation=0;this.zoom=1;this.focusCaliper=false;this.resize();}
  toggleFocusCaliper(){
    if(this.tool!=='caliper'||!this.model)return false;
    this.focusCaliper=!this.focusCaliper;this.azimuth=0;this.elevation=this.focusCaliper ? .045 : 0;this.zoom=1;this.resize();return this.focusCaliper;
  }
  setMode(mode){this.mode=mode;this.host.classList.toggle('orbit',mode==='orbit');}
  changeZoom(factor){this.zoom=THREE.MathUtils.clamp(this.zoom*factor,.7,4);this.resize();}
  resize(){
    if(!this.model||this.contextLost)return;
    const {width,height}=this.host.getBoundingClientRect();if(width<=0||height<=0){this.report(false,'not-visible');return;}
    try{
      if(this.tool==='caliper')this.model.fit(this.focusCaliper);
      const aspect=width/height,padding=this.tool==='caliper'&&this.focusCaliper?1.13:1.065,
        viewWidth=Math.max(this.model.width,this.model.height*aspect)*padding/this.zoom,viewHeight=viewWidth/aspect;
      this.viewWidth=viewWidth;this.camera.left=-viewWidth/2;this.camera.right=viewWidth/2;this.camera.top=viewHeight/2;this.camera.bottom=-viewHeight/2;this.camera.updateProjectionMatrix();
      if(this.lastWidth!==width||this.lastHeight!==height){this.renderer.setSize(width,height,false);this.lastWidth=width;this.lastHeight=height;}
      this.render();
    }catch(error){this.clearModel();this.report(false,'render-error');console.warn('Area 3D gagal:',error);}
  }
  render(){
    if(!this.model||this.contextLost)return;
    if(this.layer.children.length!==1||this.layer.children[0]!==this.model.root||this.model.root.userData.instrument!==this.tool){
      this.clearModel();this.report(false,'instrument-mismatch');return;
    }
    try{
      const c=this.model.center,dist=400;
      this.camera.position.set(c.x+Math.sin(this.azimuth)*Math.cos(this.elevation)*dist,c.y+Math.sin(this.elevation)*dist,c.z+Math.cos(this.azimuth)*Math.cos(this.elevation)*dist);
      this.camera.lookAt(c);this.renderer.render(this.scene,this.camera);this.report(true);
    }catch(error){this.clearModel();this.report(false,'render-error');console.warn('Render '+this.tool+' gagal:',error);}
  }
  dispose(){
    this.abort?.abort();this.resizeObserver?.disconnect();this.clearModel();
    this.environment?.dispose();this.renderer?.dispose();this.canvas?.remove();this.ready=false;
  }
  attachControls(){
    const h=this.host,opts={signal:this.abort.signal};
    h.addEventListener('pointerdown',e=>{
      if(!this.ready||(e.button!==0&&e.pointerType==='mouse'))return;
      h.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});h.classList.add('dragging');
      if(this.pointers.size===1)this.dragStartValue=this.value;
      if(this.pointers.size===2){this.pinched=true;const [a,b]=this.pointers.values();this.lastDistance=Math.hypot(a.x-b.x,a.y-b.y);}
    },opts);
    h.addEventListener('pointermove',e=>{
      if(!this.ready)return;
      const prev=this.pointers.get(e.pointerId);if(!prev)return;
      const dx=e.clientX-prev.x,dy=e.clientY-prev.y;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.pointers.size===2){const [a,b]=this.pointers.values();const dist=Math.hypot(a.x-b.x,a.y-b.y);if(this.lastDistance>0)this.changeZoom(dist/this.lastDistance);this.lastDistance=dist;return;}
      if(this.pinched)return;
      if(this.mode==='orbit'){this.azimuth-=dx*.009;this.elevation=THREE.MathUtils.clamp(this.elevation+dy*.008,-1.15,1.15);this.render();}
      else if(this.mode==='move'){const axis=this.tool==='dial'&&e.pointerType==='mouse'?-dy:dx;const delta=axis*this.viewWidth/Math.max(h.clientWidth,1)*1000;this.dragStartValue+=delta;this.onDrag(this.dragStartValue);}
    },opts);
    const end=e=>{this.pointers.delete(e.pointerId);if(!this.pointers.size){this.pinched=false;h.classList.remove('dragging');}};
    for(const event of ['pointerup','pointercancel','lostpointercapture'])h.addEventListener(event,end,opts);
    h.addEventListener('wheel',e=>{if(!this.ready||(!e.ctrlKey&&!e.metaKey))return;e.preventDefault();this.changeZoom(e.deltaY<0?1.1:1/1.1);},{passive:false,signal:this.abort.signal});
  }
}
