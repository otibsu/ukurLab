// All readings are calculated with integer micrometres (1 mm = 1000 µm).
export const TOOLS = {
  caliper: { name:'Jangka sorong', capacity:150000, resolutions:[100,50,20], defaultResolution:50, defaultValue:24350 },
  micrometer: { name:'Mikrometer sekrup', capacity:25000, resolutions:[10,1], defaultResolution:10, defaultValue:7480 },
  dial: { name:'Dial indikator', capacity:10000, resolutions:[10,5,1], defaultResolution:10, defaultValue:2370 },
  analog: { name:'AVO meter analog' },
  digital: { name:'Multimeter digital' }
};
export const mm = n => n / 1000;
export const digits = resolution => resolution === 100 ? 1 : resolution < 10 ? 3 : 2;
export function format(n, resolution=1) {
  return mm(n).toFixed(digits(resolution)).replace('.', ',');
}
export function quantize(value,resolution,min=0,max=Infinity) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value/resolution)*resolution));
}
export function readCaliper(value,resolution) {
  const main = Math.floor(value/1000)*1000;
  const remainder=value-main;
  return {main,index:Math.round(remainder/resolution),extra:remainder,divisions:1000/resolution,total:value};
}
export function readMicrometer(value) {
  const main=Math.floor(value/500)*500;
  const extra=value-main;
  const thimble=Math.floor(extra/10);
  const vernier=extra%10;
  return {main,thimble,thimbleValue:thimble*10,vernier,vernierValue:vernier,total:value};
}
export function parseAnswer(input) {
  const s=String(input).trim().replace(',','.');
  if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(s)) return null;
  const result=Number(s);
  return Number.isFinite(result)?Math.round(result*1000):null;
}
export function randomReading(tool,resolution,previous=-1,random=Math.random) {
  const capacity=capacityFor(tool,resolution); const max=Math.floor(capacity/resolution);
  // Avoid a previous question and favour a non-zero fractional reading.
  let n=Math.floor(random()*(max-1))+1;
  if (n*resolution===previous) n=(n% (max-1))+1;
  return n*resolution;
}
export const PARTS = {
  none:{name:'Tanpa benda ukur'},
  block:{name:'Balok logam',caliper:32400,micrometer:12340},
  cylinder:{name:'Poros silinder',caliper:18760,micrometer:8750},
  plate:{name:'Pelat logam',caliper:3800,micrometer:2350}
};
export const partSize=(part,tool,res)=>part==='none'?0:quantize(PARTS[part][tool],res);

export const DIAL_CONFIG={10:{capacity:10000,turn:1000},5:{capacity:5000,turn:500},1:{capacity:1000,turn:100}};
export const capacityFor=(tool,res)=>tool==='dial'?DIAL_CONFIG[res].capacity:TOOLS[tool].capacity;
export function readDial(value,res){const {turn}=DIAL_CONFIG[res];const turns=Math.floor(value/turn);const index=Math.round((value-turns*turn)/res);return {turn,turns,index,remainder:index*res,total:value,fraction:index/100};}
export function shaftReading(base,span,angle,res){return quantize(base+span*(1-Math.cos(angle*Math.PI/180))/2,res,base,base+span);}
export function corrected(raw,zeroError){return raw-zeroError;}
export function withinTolerance(value,min,max){return value>=min&&value<=max;}
