import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TOOLS,readCaliper,readMicrometer,quantize,format,parseAnswer,randomReading,partSize,capacityFor} from '../js/measurement.js';
test('Reading decomposition for every caliper graduation and capacity',()=>{
  for(const res of TOOLS.caliper.resolutions)for(let v=0;v<=150000;v+=res){
    const r=readCaliper(v,res);assert.equal(r.main+r.index*res,v);assert.ok(r.index>=0&&r.index<r.divisions);
    assert.equal(parseAnswer(format(v,res)),v);
  }
});
test('Every micrometer graduation including 25 mm',()=>{
  for(const res of TOOLS.micrometer.resolutions)for(let v=0;v<=25000;v+=res){
    const r=readMicrometer(v);assert.equal(r.main+r.thimbleValue+r.vernierValue,v);assert.ok(r.thimble>=0&&r.thimble<50);assert.ok(r.vernier>=0&&r.vernier<10);assert.equal(parseAnswer(format(v,res)),v);
  }
});
test('Examples, endpoints and constraints',()=>{
  assert.deepEqual(readCaliper(12340,20),{main:12000,index:17,extra:340,divisions:50,total:12340});
  assert.deepEqual(readMicrometer(7483),{main:7000,thimble:48,thimbleValue:480,vernier:3,vernierValue:3,total:7483});
  assert.equal(quantize(150050,50,0,150000),150000);assert.equal(quantize(-5,50),0);assert.equal(quantize(1200,50,2000),2000);
  assert.equal(partSize('block','caliper',50),32400);assert.equal(partSize('cylinder','micrometer',1),8750);
  for(const bad of ['12,34,5','abc','2e3','-4','1.2345','Infinity',''])assert.equal(parseAnswer(bad),null);
});
test('Random quiz values never leave the allowed resolvable interval',()=>{
  for(const [tool,{resolutions}] of Object.entries(TOOLS))for(const res of resolutions||[]){
    const capacity=capacityFor(tool,res);
    let prev=0;
    for(let i=0;i<1000;i++){const v=randomReading(tool,res,prev);assert.ok(v>0&&v<capacity);assert.equal(v%res,0);assert.notEqual(v,prev);prev=v;}
  }
});
