import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DIAL_CONFIG,readDial,capacityFor,shaftReading,corrected,withinTolerance,format,parseAnswer,randomReading} from '../js/measurement.js';
import {DEFAULT_SCENARIOS,defaultSetup,sourceFor,evaluateMeter,digitalResolution,makeMeterQuestion,ohmFraction,ohmAtFraction,meterAnswerCorrect,ranges} from '../js/meter.js';

test('Dial readings reconstruct every graduation and endpoint at all 3 resolutions',()=>{
  for(const [r,{capacity,turn}] of Object.entries(DIAL_CONFIG)){
    const res=Number(r);assert.equal(capacityFor('dial',res),capacity);
    for(let v=0;v<=capacity;v+=res){
      const d=readDial(v,res);
      assert.equal(d.turns*turn+d.index*res,v);
      assert.ok(d.index>=0&&d.index<100);assert.equal(parseAnswer(format(v,res)),v);
    }
  }
});
test('Runout uses quantized min and max; correction and inclusive tolerances',()=>{
  for(const r of [10,5,1]){
    assert.equal(shaftReading(20*r,12*r,0,r),20*r);
    assert.equal(shaftReading(20*r,12*r,180,r),32*r);
    assert.equal(shaftReading(20*r,12*r,360,r),20*r);
    assert.equal(corrected(12400,100),12300);assert.equal(corrected(12400,-100),12500);
  }
  assert.ok(withinTolerance(12300,12200,12300));assert.equal(withinTolerance(12301,12200,12300),false);
});
test('Analog linear and nonlinear readings',()=>{
  const s=defaultSetup('analog','vdc');
  let r=evaluateMeter('analog',sourceFor('vdc',5),s);assert.equal(r.ok,true);assert.equal(r.fraction,.5);assert.equal(r.division,.2);
  assert.ok(meterAnswerCorrect('analog',r,s,'5'));assert.equal(meterAnswerCorrect('analog',r,s,'5,4'),false);
  const sr=defaultSetup('analog','ohm');
  r=evaluateMeter('analog',sourceFor('ohm',200),sr);assert.equal(r.fraction,.5);assert.equal(r.value,200);
  for(const v of [0,1,2,5,10,20,50,100,500,1000]) assert.ok(Math.abs(ohmAtFraction(ohmFraction(v))-v)<1e-8);
  assert.equal(ohmAtFraction(0),Infinity);
  assert.equal(evaluateMeter('analog',sourceFor('ohm',Infinity),sr).fraction,0);
});
test('Digital ranges, signed DC, AC RMS, Ohm law, continuity',()=>{
  const s=defaultSetup('digital','vdc');
  let r=evaluateMeter('digital',sourceFor('vdc',12.345),s);assert.equal(r.text,'12,35');assert.ok(Math.abs(r.value-12.35)<1e-8);
  r=evaluateMeter('digital',sourceFor('vdc',12.345),{...s,reverse:true});assert.equal(r.text,'-12,35');
  assert.equal(digitalResolution(20,'vdc'),.01);
  r=evaluateMeter('digital',sourceFor('vdc',20),s);assert.equal(r.code,'overload');
  r=evaluateMeter('digital',sourceFor('vac',12),defaultSetup('digital','vac'));assert.equal(r.text,'12,00');
  const current=sourceFor('idc',50);assert.equal(current.source/current.load*1000,50);
  r=evaluateMeter('digital',current,defaultSetup('digital','idc'));assert.equal(r.text,'50,0');
  const cont=defaultSetup('digital','continuity');assert.ok(evaluateMeter('digital',sourceFor('continuity',30),cont).beep);
  assert.equal(evaluateMeter('digital',sourceFor('continuity',31),cont).beep,false);
  r=evaluateMeter('digital',sourceFor('continuity',Infinity),cont);assert.equal(r.code,'overload');assert.ok(meterAnswerCorrect('digital',r,cont,'OL'));
});
test('Unsafe and mismatched setups are blocked before scoring',()=>{
  const ohm=defaultSetup('digital','ohm'),current=defaultSetup('digital','idc');
  assert.equal(evaluateMeter('digital',DEFAULT_SCENARIOS.ohm,{...ohm,power:true}).code,'unsafe');
  assert.equal(evaluateMeter('digital',DEFAULT_SCENARIOS.idc,{...current,jack:'v'}).code,'jack');
  assert.equal(evaluateMeter('digital',DEFAULT_SCENARIOS.idc,{...current,connection:'parallel'}).code,'connection');
  assert.equal(evaluateMeter('analog',DEFAULT_SCENARIOS.ohm,{...defaultSetup('analog','ohm'),zeroed:false}).code,'zero');
  assert.equal(evaluateMeter('analog',DEFAULT_SCENARIOS.vdc,{...defaultSetup('analog','vdc'),reverse:true}).code,'polarity');
  assert.equal(evaluateMeter('digital',DEFAULT_SCENARIOS.vdc,{...defaultSetup('digital','vdc'),connection:'none'}).code,'disconnected');
});
test('Generated meter challenges are solvable with recommended setup',()=>{
  for(const tool of ['analog','digital'])for(const level of ['basic','intermediate','advanced'])for(let i=0;i<2000;i++){
    const q=makeMeterQuestion(tool,level);
    assert.ok(ranges(tool,q.expected.fn).includes(q.expected.range));
    assert.ok(!['vdc','vac'].includes(q.scenario.kind)||q.scenario.value<=24);
    const r=evaluateMeter(tool,q.scenario,q.expected);
    assert.ok(r.ok||(r.code==='overload'&&q.scenario.value===Infinity),JSON.stringify({tool,level,q,r}));
    if(r.ok)assert.ok(meterAnswerCorrect(tool,r,q.expected,String(r.value)));
    if(level==='advanced')assert.equal(q.setup.connection,'none');
  }
});
