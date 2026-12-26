import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CALIPER_MODES,caliperTravel,caliperPartSize,caliperQuestion,caliperStartingValue,CALIPER_CAPACITY} from '../js/caliper.js';
import {TOOLS,quantize,readCaliper} from '../js/measurement.js';
import * as THREE from '../vendor/three.module.min.js';
// Minimal canvas interface used by the 3D scale textures. Tests don't need WebGL or external libraries.
const ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient')return ()=>({addColorStop(){}});return ()=>{};},set(){return true;}});
globalThis.document={createElement(){return {width:0,height:0,getContext(){return ctx;}};}};
const {createInstrumentModel,CALIPER_BEAM_END,CALIPER_INSIDE_X,CALIPER_INSIDE_Y}=await import('../js/model.js');
test('Caliper specimen contact limits and all measuring modes at all resolutions',()=>{
  for(const res of TOOLS.caliper.resolutions)for(const [mode,def] of Object.entries(CALIPER_MODES)){
    assert.deepEqual(caliperTravel(mode,'none',res),{min:0,max:CALIPER_CAPACITY,contact:null});
    for(const part of def.parts.filter(p=>p!=='none')){
      const size=caliperPartSize(part,res),t=caliperTravel(mode,part,res);
      assert.equal(t.contact,size);assert.equal(size%res,0);
      if(mode==='outside'){assert.equal(t.min,size);assert.equal(quantize(-100,res,t.min,t.max),size);}
      else{assert.equal(t.max,size);assert.equal(quantize(999999,res,t.min,t.max),size);}
      const start=caliperStartingValue(mode,part,res);assert.ok(start>=t.min&&start<=t.max);assert.equal(start%res,0);
    }
  }
});
test('9,000 caliper questions use resolvable specimen sizes and correct contact limits',()=>{
  let count=0;
  for(const res of TOOLS.caliper.resolutions)for(const mode of Object.keys(CALIPER_MODES)){
    let last=-1;
    for(let i=0;i<1000;i++){
      const q=caliperQuestion(mode,res,['basic','intermediate','advanced'][i%3],last);
      assert.notEqual(q.value,last);last=q.value;assert.equal(q.value%res,0);
      const lim=caliperTravel(mode,q.part,res,q.size);
      assert.equal(q.value,lim.contact);assert.ok(q.value>=lim.min&&q.value<=lim.max);
      const reading=readCaliper(q.value,res);assert.equal(reading.main+reading.index*res,q.size);count++;
    }
  }
  assert.equal(count,9000);
});
test('Actual Three.js geometry translates outside/inside jaws and depth blade by identical distances',()=>{
  for(const res of TOOLS.caliper.resolutions){
    const model=createInstrumentModel('caliper',res);
    for(const v of [0,res,12400,18750,150000].map(v=>quantize(v,res,0,150000))){
      model.setValue(v);model.root.updateMatrixWorld(true);
      const {outerFixed,outerMoving,innerFixed,innerMoving}=model.contacts;
      const fixed=new THREE.Box3().setFromObject(outerFixed),moving=new THREE.Box3().setFromObject(outerMoving);
      assert.ok(Math.abs(fixed.max.x)<1e-6);
      assert.ok(Math.abs(moving.min.x-v/1000)<1e-5);
      // Inside tip vertices share a real offset and translate by exactly the reading.
      const tipX=o=>{const a=o.geometry.attributes.position;let found=[];for(let i=0;i<a.count;i++){if(Math.abs(a.getY(i)-CALIPER_INSIDE_Y)<1e-6&&Math.abs(a.getX(i)-CALIPER_INSIDE_X)<1e-6)found.push(o.localToWorld(new THREE.Vector3().fromBufferAttribute(a,i)).x);}assert.ok(found.length);return found[0];};
      assert.ok(Math.abs(tipX(innerFixed)-CALIPER_INSIDE_X)<1e-6);assert.ok(Math.abs(tipX(innerMoving)-CALIPER_INSIDE_X-v/1000)<1e-5);
      const rod=new THREE.Box3().setFromObject(model.rod);
      assert.ok(Math.abs(rod.max.x-(CALIPER_BEAM_END+v/1000))<1e-5);
      for(const mode of Object.keys(CALIPER_MODES)){model.setMeasurementMode(mode);model.fit();assert.ok(model.center.x+model.width/2>=rod.max.x);}
    }
  }
});
test('Three cutaway/workpiece geometries exist and depth bottom matches blade tip',()=>{
  const model=createInstrumentModel('caliper',50);
  for(const [mode,part,v] of [['outside','cylinder',18750],['outside','tube',24750],['inside','bushing',18750],['depth','blind',28750]]){
    model.setMeasurementMode(mode);model.setSpecimen(part,v);model.setValue(v);model.root.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(model.specimen);assert.ok(!bounds.isEmpty());
    if(mode==='outside'){assert.ok(Math.abs(bounds.min.x)<1e-5);assert.ok(Math.abs(bounds.max.x-v/1000)<1e-5);}
    if(mode==='depth'){const floor=new THREE.Box3().setFromObject(model.specimen.children[2]);assert.ok(Math.abs(floor.min.x-(CALIPER_BEAM_END+v/1000))<1e-5);}
  }
});
