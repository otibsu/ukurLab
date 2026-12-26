// Shared caliper exercise data and contact constraints. Dimensions are integer µm.
import {PARTS,partSize,quantize,TOOLS} from './measurement.js';
export const CALIPER_CAPACITY=TOOLS.caliper.capacity;
export const CALIPER_MODES={
  outside:{label:'Diameter luar',short:'Luar',reading:'Bukaan rahang',action:'Rapatkan rahang',contact:'Rahang luar menyentuh benda',instruction:'Tempatkan benda di antara rahang besar. Rapatkan perlahan hingga kedua bidang ukur menyentuh.',defaultPart:'cylinder',parts:['none','cylinder','tube','block','plate']},
  inside:{label:'Diameter dalam',short:'Dalam',reading:'Bukaan rahang dalam',action:'Rentangkan rahang',contact:'Rahang dalam menyentuh dinding',instruction:'Masukkan rahang kecil ke lubang. Rentangkan hingga kedua ujung menyentuh dinding dalam.',defaultPart:'ring',parts:['none','ring','bushing','bore']},
  depth:{label:'Kedalaman',short:'Kedalaman',reading:'Panjang batang kedalaman',action:'Sentuhkan ke dasar',contact:'Batang menyentuh dasar lubang',instruction:'Tempelkan ujung batang utama pada muka lubang. Geser batang kedalaman hingga menyentuh dasar.',defaultPart:'recess',parts:['none','recess','blind','deep']},
};
export const CALIPER_PARTS={
  ...PARTS,
  tube:{name:'Pipa / bushing (diameter luar)',size:24740},
  ring:{name:'Cincin logam (potongan)',size:12340},bushing:{name:'Bushing (potongan)',size:18760},bore:{name:'Lubang silinder (potongan)',size:23580},
  recess:{name:'Alur cekung (potongan)',size:15350},blind:{name:'Lubang buntu (potongan)',size:28740},deep:{name:'Kantung dalam (potongan)',size:52360},
};
export function caliperPartSize(part,res,override=null){
  if(part==='none')return 0;
  if(override!==null)return quantize(override,res,0,CALIPER_CAPACITY);
  const p=CALIPER_PARTS[part];if(!p)return 0;
  return p.size!==undefined?quantize(p.size,res):partSize(part,'caliper',res);
}
export function caliperTravel(mode,part,res,override=null){
  const size=caliperPartSize(part,res,override);
  if(!CALIPER_MODES[mode]?.parts.includes(part)||part==='none')return {min:0,max:CALIPER_CAPACITY,contact:null};
  return mode==='outside'?{min:size,max:CALIPER_CAPACITY,contact:size}:{min:0,max:size,contact:size};
}
export function caliperQuestion(mode,res,level,previous=-1,random=Math.random){
  const choices=CALIPER_MODES[mode].parts.filter(p=>p!=='none');
  const part=level==='basic'?CALIPER_MODES[mode].defaultPart:choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
  // Keep virtual objects compatible with the real jaw length and visible cutaway.
  const bounds=mode==='inside'?[8000,26000]:mode==='depth'?[6000,60000]:['cylinder','tube'].includes(part)?[5000,36000]:[5000,120000];
  const lo=Math.ceil(bounds[0]/res),hi=Math.floor(bounds[1]/res);
  let n=lo+Math.min(hi-lo,Math.floor(random()*(hi-lo+1)));
  if(n*res===previous)n=n===hi?lo:n+1;
  return {part,size:n*res,value:n*res};
}
export function caliperStartingValue(mode,part,res){
  const {min,max,contact}=caliperTravel(mode,part,res);
  if(contact===null)return quantize(TOOLS.caliper.defaultValue,res,min,max);
  return mode==='outside'?quantize(contact+6000,res,min,max):quantize(contact*.4,res,min,max);
}
