import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CALIPER_LAYOUT,caliperScaleSpec,mainMarks,vernierMarks,matchMainMark} from '../js/caliper-scale.js';
import {readCaliper} from '../js/measurement.js';
import * as THREE from '../vendor/three.module.min.js';

test('All 12,003 positions have exact physical vernier coincidence at 0.1/0.05/0.02 mm',()=>{
  let count=0;
  const main=new Set(mainMarks().map(m=>m.x));
  for(const [res,span,n] of [[100,19000,10],[50,39000,20],[20,49000,50]]){
    const spec=caliperScaleSpec(res),marks=vernierMarks(res);
    assert.equal(spec.span,span);assert.equal(spec.divisions,n);
    assert.equal(marks.length,n+1);
    assert.deepEqual(marks.filter(m=>m.major).map(m=>m.label),Array.from({length:11},(_,i)=>String(i)));
    for(let v=0;v<=150000;v+=res){
      const match=matchMainMark(v,res),reading=readCaliper(v,res);
      assert.equal(match.index,reading.index);
      assert.ok(main.has(match.position));
      const hits=marks.slice(0,-1).filter(m=>main.has(v+m.x));
      assert.equal(hits.length,1);assert.equal(hits[0].index,match.index);
      assert.equal(reading.main+reading.index*res,v);count++;
    }
  }
  assert.equal(count,12003);
});
function mockCanvas(){
  const strokes=[],ctx={strokes,createLinearGradient(){return {addColorStop(){}};},fillRect(){},fillText(){},beginPath(){this.path=[];},moveTo(x,y){this.path.push([x,y]);},lineTo(x,y){this.path.push([x,y]);},stroke(){strokes.push(this.path);}};
  return {width:0,height:0,getContext(){return ctx;},strokes};
}
globalThis.document={createElement(){return mockCanvas();}};
const {createInstrumentModel}=await import('../js/model.js');
test('Actual texture strokes and 3D faces use the same physical graduation positions',()=>{
  for(const res of [100,50,20]){
    const model=createInstrumentModel('caliper',res);const {mainFace,vernierFace}=model;
    const v=18700+res;model.setValue(v);model.root.updateMatrixWorld(true);
    for(const [face,expected,offset] of [[mainFace,mainMarks(),0],[vernierFace,vernierMarks(res),v]]){
      const image=face.material.map.image,world=face.getWorldPosition(new THREE.Vector3()),width=face.geometry.parameters.width;
      const ticks=image.strokes.filter(p=>p.length===2&&p[0][0]===p[1][0]&&p[0][1]!==p[1][1]);
      assert.equal(ticks.length,expected.length);
      ticks.forEach((p,i)=>assert.ok(Math.abs(world.x-width/2+p[0][0]/image.width*width-(offset+expected[i].x)/1000)<1e-6));
    }
    assert.ok(Math.abs(mainFace.position.y-mainFace.geometry.parameters.height/2-CALIPER_LAYOUT.beamBottom/1000)<1e-6);
    assert.ok(Math.abs(vernierFace.position.y+vernierFace.geometry.parameters.height/2-CALIPER_LAYOUT.beamBottom/1000)<1e-6);
  }
});
test('No caliper jaw or carriage hides an engraved measurement tick from the frontal view',()=>{
  for(const res of [100,50,20]){
    const model=createInstrumentModel('caliper',res),ray=new THREE.Raycaster();
    for(const v of [0,20*res,150000]){
      model.setValue(v);model.root.updateMatrixWorld(true);
      for(const [face,marks,offset,y] of [
        [model.mainFace,mainMarks(),0,-6.3],
        [model.vernierFace,vernierMarks(res),v,-8.6]
      ]){
        for(const mark of marks){
          ray.set(new THREE.Vector3((offset+mark.x)/1000,y,20),new THREE.Vector3(0,0,-1));
          const hit=ray.intersectObject(model.root,true).find(i=>i.object.visible);
          assert.equal(hit?.object.name,face.name,`res=${res} value=${v} mark=${mark.x} ${face.name}`);
        }
      }
    }
  }
});
