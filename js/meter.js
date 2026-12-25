// Generic, ideal educational AVO and 1999-count DMM. Virtual circuits only.
// Values use V, mA, Ω; no hazardous voltage sources are simulated.
export const FUNCTIONS={
  vdc:{label:'Tegangan DC (V⎓)',short:'V DC',unit:'V',jack:'v',connection:'parallel'},
  vac:{label:'Tegangan AC (V~ RMS)',short:'V AC',unit:'V',jack:'v',connection:'parallel'},
  idc:{label:'Arus DC (mA⎓)',short:'mA DC',unit:'mA',jack:'ma',connection:'series'},
  ohm:{label:'Hambatan (Ω)',short:'Ω',unit:'Ω',jack:'v',connection:'parallel'},
  continuity:{label:'Kontinuitas',short:'BEEP',unit:'Ω',jack:'v',connection:'parallel'}
};
export const ANALOG_RANGES={vdc:[2.5,10,50],vac:[10,50],idc:[10,50,250],ohm:[1,10,100,1000]};
export const DIGITAL_RANGES={vdc:[2,20,200],vac:[2,20,200],idc:[20,200],ohm:[200,2000,20000,200000],continuity:[200]};
export const OHM_MARKS=[0,1,2,3,5,10,20,30,50,100,200,500,1000,Infinity];
export const DEFAULT_SCENARIOS={
  vdc:{kind:'vdc',label:'Baterai DC',value:5,source:5,load:1000,powered:true},
  vac:{kind:'vac',label:'Trafo virtual AC sinus',value:12,source:12,load:1000,powered:true},
  idc:{kind:'idc',label:'Rangkaian beban DC',value:50,source:12,load:240,powered:true},
  ohm:{kind:'ohm',label:'Resistor lepas',value:100,source:0,load:100,powered:false},
  continuity:{kind:'continuity',label:'Uji kabel',value:2,source:0,load:2,powered:false}
};
export const isMeter=tool=>tool==='analog'||tool==='digital';
export const ranges=(tool,fn)=>(tool==='analog'?ANALOG_RANGES:DIGITAL_RANGES)[fn]||[];
export const unitOf=fn=>FUNCTIONS[fn]?.unit||'';
export const formatNumber=(x,places=3)=>Number.isFinite(x)?Number(x.toFixed(places)).toLocaleString('id-ID',{useGrouping:false,maximumFractionDigits:places}):'∞';
export function rangeLabel(tool,fn,range){
  if(tool==='analog'&&fn==='ohm')return '×'+range;
  return range>=1000&&unitOf(fn)==='Ω'?formatNumber(range/1000)+' kΩ':formatNumber(range)+' '+unitOf(fn);
}
export function defaultSetup(tool,fn='vdc'){
  if(!ranges(tool,fn).length)fn='vdc';
  const s=DEFAULT_SCENARIOS[fn];
  return {fn,range:tool==='analog'?(fn==='ohm'?10:fn==='idc'?250:fn==='vdc'?10:50):(fn==='ohm'?200:fn==='idc'?200:fn==='continuity'?200:20),jack:FUNCTIONS[fn].jack,connection:FUNCTIONS[fn].connection,power:s.powered,reverse:false,zeroed:true};
}
export function sourceFor(fn,value){
  if(fn==='idc')return {kind:fn,label:'Beban DC virtual',value,source:12,load:12000/value,powered:true};
  if(fn==='vdc')return {kind:fn,label:'Sumber DC virtual',value,source:value,load:1000,powered:true};
  if(fn==='vac')return {kind:fn,label:'Sumber sinusoidal virtual (RMS)',value,source:value,load:1000,powered:true};
  if(fn==='continuity')return {kind:fn,label:'Kabel / sakelar lepas',value,source:0,load:value,powered:false};
  return {kind:'ohm',label:'Resistor lepas',value,source:0,load:value,powered:false};
}
export const ohmFraction=r=>r===Infinity?0:20/(20+Math.max(0,r));
export const ohmAtFraction=f=>f<=0?Infinity:20*(1/f-1);
export function digitalResolution(range,fn){
  return fn==='continuity'?0.1:range/2000;
}
function rounded(x,step){return Math.sign(x)*Math.round(Math.abs(x)/step+1e-10)*step;}
function digitalText(x,step) {
  const dp=Math.max(0,Math.ceil(-Math.log10(step)-1e-9));
  return x.toFixed(dp).replace('.',',');
}
const blocked=(code,message,unit='')=>({ok:false,code,message,unit,fraction:0,text:code==='overload'?'OL':'—',value:null});
export function evaluateMeter(tool,scenario,setup) {
  const {fn,range,jack,connection,power,reverse,zeroed}=setup;
  const unit=unitOf(fn);
  if(!ranges(tool,fn).includes(range))return blocked('range','Pilih batas ukur yang tersedia.',unit);
  if(connection==='none')return blocked('disconnected','Probe belum terhubung.',unit);
  if((fn==='ohm'||fn==='continuity')&&power)return blocked('unsafe','Pengukuran Ω/kontinuitas diblokir: rangkaian virtual masih bercatu.',unit);
  if(jack!==FUNCTIONS[fn].jack)return blocked('jack','Terminal probe merah tidak cocok dengan fungsi.',unit);
  if(connection!==FUNCTIONS[fn].connection)return blocked('connection',fn==='idc'?'Arus harus diukur seri dengan beban.':'Gunakan sambungan pada kedua titik ukur (paralel).',unit);
  if(fn!==scenario.kind)return blocked('function','Fungsi meter tidak sesuai dengan tugas rangkaian.',unit);
  if(tool==='analog'&&fn==='ohm'&&!zeroed)return blocked('zero','Nolkan skala Ω dengan prosedur kalibrasi virtual.',unit);
  let value=(!power&&['vdc','vac','idc'].includes(fn))?0:scenario.value;
  if(reverse&&(fn==='vdc'||fn==='idc'))value=-value;
  if(tool==='analog'){
    if(fn==='ohm'){
      const f=ohmFraction(value/range);
      return {ok:true,code:'ok',value,unit,fraction:f,text:formatNumber(value),message:'Baca skala Ω dari kanan ke kiri, lalu kalikan faktor.'};
    }
    if(value<0)return blocked('polarity','Polaritas DC terbalik pada meter analog.',unit);
    if(value>range)return {...blocked('overload','Batas ukur terlampaui. Pilih batas lebih tinggi.',unit),fraction:1};
    const fraction=value/range;
    return {ok:true,code:'ok',value,unit,fraction,text:formatNumber(value),division:range/50,message:'Baca skala linear 0–50, lalu konversi ke batas ukur.'};
  }
  const step=digitalResolution(range,fn);
  if(!Number.isFinite(value)||Math.abs(value)>range-step+1e-10)return blocked('overload','OL: di luar rentang atau rangkaian terbuka.',unit);
  const display=rounded(value,step);
  if(Math.abs(display)>range-step+1e-10)return blocked('overload','OL: di luar rentang atau rangkaian terbuka.',unit);
  return {ok:true,code:'ok',value:display,actual:value,unit,fraction:Math.min(1,Math.abs(display)/range),resolution:step,text:digitalText(display,step),
    beep:fn==='continuity'&&display<=30,
    message:fn==='continuity'?(display<=30?'Kontinuitas: terhubung (≤30 Ω pada model ini).':'Kontinuitas: resistansi tinggi (>30 Ω).'):'Pembacaan digital pada batas ukur aktif.'};
}
export function makeMeterQuestion(tool,level,random=Math.random) {
  const pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))];
  const kinds=tool==='analog'?['vdc','vac','idc','ohm']:['vdc','vac','idc','ohm','continuity'];
  const fn=pick(kinds);const setup=defaultSetup(tool,fn);
  let value;
  if(fn==='ohm'){
    if(tool==='analog'){setup.range=pick([1,10,100]);value=pick([2,5,10,20,50,100,200])*setup.range;}
    else {setup.range=pick([200,2000,20000]);value=pick([12,20,47,82,100,150,180])*setup.range/200;}
  }else if(fn==='continuity'){value=pick([0,2,8,15,47,100,Infinity]);}
  else if(tool==='analog'){
    setup.range=fn==='idc'?pick([10,50,250]):fn==='vac'?pick([10,50]):pick([2.5,10,50]);
    // virtual voltage capped at 24 V, virtual current at 180 mA.
    const limit=fn==='idc'?180:24;
    const maxTick=Math.min(48,Math.floor(limit/setup.range*50));
    value=pick(Array.from({length:Math.max(1,maxTick-1)},(_,i)=>i+2))*setup.range/50;
  }else{
    setup.range=fn==='idc'?pick([20,200]):pick([2,20,200]);
    const limit=fn==='idc'?180:24;
    const step=digitalResolution(setup.range,fn);
    const ticks=Math.floor(Math.min(limit,setup.range-step)/step);
    value=pick([Math.max(1,Math.floor(ticks*.23)),Math.max(1,Math.floor(ticks*.42)),Math.max(1,Math.floor(ticks*.78))])*step;
  }
  const scenario=sourceFor(fn,value);
  setup.power=scenario.powered;
  // Advanced task starts disconnected and with neutral setup; learners choose safe configuration.
  const advanced=level==='advanced';
  const initial=advanced?{...defaultSetup(tool,'vdc'),connection:'none',power:scenario.powered,zeroed:tool!=='analog'}:{...setup};
  return {scenario,setup:initial,expected:setup,advanced};
}
export function meterAnswerCorrect(tool,result,setup,input){
  if(result.code==='overload')return /^ol$/i.test(String(input).trim());
  if(!result.ok)return false;
  const raw=String(input).trim().replace(',','.');
  if(!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw))return false;
  const n=Number(raw);if(!Number.isFinite(n))return false;
  if(tool==='digital')return Math.abs(n-result.value)<Math.max(1e-8,result.resolution/100);
  if(setup.fn==='ohm'){
    // For this educational analogue scale, accept a needle reading within half of 1/50 of its sweep.
    if(n<0)return false;
    return Math.abs(ohmFraction(n/setup.range)-result.fraction)<=0.01000001;
  }
  return Math.abs(n-result.value)<=result.division/2+1e-8;
}
