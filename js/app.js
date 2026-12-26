import {TOOLS,PARTS,mm,format,quantize,readCaliper,readMicrometer,readDial,capacityFor,parseAnswer,randomReading,partSize,shaftReading,corrected,withinTolerance} from './measurement.js';
import {ScaleView} from './scale.js?v=2.4.0';
import {CALIPER_MODES,CALIPER_PARTS,caliperTravel,caliperQuestion,caliperStartingValue} from './caliper.js?v=2.4.0';
import {previewPath,visualKind} from './visual.js?v=2.4.0';
import {FUNCTIONS,isMeter,ranges,rangeLabel,defaultSetup,DEFAULT_SCENARIOS,sourceFor,evaluateMeter,makeMeterQuestion,meterAnswerCorrect,formatNumber,unitOf} from './meter.js';
import {drawCircuit} from './faces.js';

const $=id=>document.getElementById(id);
const state={tool:'caliper',caliperMode:'outside',res:50,value:24350,part:'none',specimenSize:null,mode:'learn',level:'basic',question:1,answered:false,case:null,reference:0,angle:0,scaleZoom:false,scaleVisible:true,scenario:null,setup:null};
let stats={correct:0,attempts:0,byTool:{}};
try{
  const prior=JSON.parse(localStorage.getItem('ukurlab.stats.v2')||localStorage.getItem('ukurlab.stats.v1')||'null');
  if(prior&&Number.isSafeInteger(prior.correct)&&Number.isSafeInteger(prior.attempts)&&prior.correct>=0&&prior.attempts>=prior.correct)stats={...stats,...prior,byTool:prior.byTool||{}};
}catch{}
const scale=new ScaleView($('scaleCanvas'),$('scaleScroll'));
let view=null,visualBooting=true,viewMode='move',fallbackFull=false,previewRequested=null,previewGeneration=0;
const learn=()=>state.mode==='learn';
const electrical=()=>isMeter(state.tool);
const dial=()=>state.tool==='dial';
const advanced=()=>state.level==='advanced';
const cap=()=>capacityFor(state.tool,state.res);
const resolutionText=()=>format(state.res,state.res);
const fmt=v=>format(v,state.res);
const mmText=v=>fmt(v)+' mm';
const levelName={basic:'Dasar',intermediate:'Terampil',advanced:'Mahir'};
const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
const signFmt=n=>(n>=0?'+':'−')+fmt(Math.abs(n));
const runout=()=>dial()&&state.case?.kind==='runout';
const caliper=()=>state.tool==='caliper';
const calMode=()=>CALIPER_MODES[state.caliperMode];
const travel=()=>caliper()?caliperTravel(state.caliperMode,state.part,state.res,state.specimenSize):
  {min:state.tool==='micrometer'?(state.specimenSize??partSize(state.part,state.tool,state.res)):0,max:cap(),contact:state.tool==='micrometer'&&state.part!=='none'?(state.specimenSize??partSize(state.part,state.tool,state.res)):null};
const mechanicalMin=()=>travel().min,mechanicalMax=()=>travel().max;
const syncFocus=()=>{const on=caliper()&&!!view?.ready&&!!view?.focusCaliper;$('focusCaliperBtn').setAttribute('aria-pressed',String(on));$('focusCaliperBtn').classList.toggle('active',on);$('focusCaliperBtn').textContent=on?'Alat utuh':'Fokus ukur';};
function clearPreview(){
  ++previewGeneration;previewRequested=null;
  const img=$('sceneFallback');img.hidden=true;img.onload=null;img.onerror=null;img.removeAttribute('src');
}
function loadPreview(){
  const path=previewPath(state.tool,state.caliperMode);if(!path||previewRequested===path)return;
  clearPreview();previewRequested=path;const token=previewGeneration,img=$('sceneFallback');
  const current=()=>token===previewGeneration&&previewRequested===path&&visualKind(visualBooting,state.tool,view)==='fallback';
  const loaded=()=>{if(current()&&(!img.currentSrc||img.currentSrc===new URL(path,document.baseURI).href))img.hidden=false;};
  img.onload=loaded;img.onerror=()=>{if(current()){img.hidden=true;$('webglMessage').textContent='Pratinjau tidak tersedia. Diagram skala dan kontrol tetap aktif.';}};
  img.alt='Ilustrasi statis '+TOOLS[state.tool].name+(caliper()?' — '+calMode().label:'');img.src=path;
  if(img.complete&&img.naturalWidth>0)loaded();
}
function prepareVisualSwitch(){
  $('sceneCanvas').hidden=true;clearPreview();$('webglMessage').hidden=true;$('loadingScene').hidden=false;$('stageHint').hidden=true;
}
function syncVisualStatus(){
  const kind=visualKind(visualBooting,state.tool,view),live=kind==='live';
  $('scene').dataset.visual=kind;$('sceneCanvas').hidden=!live;
  $('loadingScene').hidden=kind!=='loading';$('webglMessage').hidden=kind!=='fallback';$('stageHint').hidden=!live;
  if(kind==='fallback'){
    if(previewRequested!==previewPath(state.tool,state.caliperMode))$('webglMessage').textContent='Pratinjau statis alat aktif. Skala dan kontrol tetap aktif.';
    loadPreview();
  }else if(previewRequested!==null)clearPreview();
  $('moveBtn').disabled=!live||electrical()||!learn()||runout();
  for(const id of ['orbitBtn','frontBtn','zoomIn','zoomOut','focusCaliperBtn'])$(id).disabled=!live;
  syncFocus();
}
function syncInstrument(touching=false){
  if(view){
    view.applySnapshot({tool:state.tool,resolution:state.res,method:caliper()?state.caliperMode:null,
      part:state.part,specimenSize:state.specimenSize,value:state.value,result:state.result,setup:state.setup,
      angle:runout()?state.angle:0,guides:caliper()&&learn(),touching});
  }
  syncVisualStatus();
}


function optionList(el,items,selected){
  el.replaceChildren();
  for(const [value,title] of items){const o=document.createElement('option');o.value=String(value);o.textContent=title;el.append(o);}
  el.value=String(selected);
}
function stageValue(text,unit){$('stageValue').textContent=text+' ';const sm=document.createElement('small');sm.textContent=unit;$('stageValue').append(sm);}
function showToast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>$('toast').hidden=true,2500);}
function renderStats(){
  const record=stats.byTool[state.tool+':'+state.level]||{correct:0,attempts:0};
  $('scoreText').textContent=record.correct+' / '+record.attempts+' benar';
  $('scoreText').title='Total semua latihan: '+stats.correct+' / '+stats.attempts+' benar';
}
function saveAttempt(ok) {
  stats.attempts++;if(ok)stats.correct++;
  const key=state.tool+':'+state.level, record=stats.byTool[key]||{correct:0,attempts:0};
  record.attempts++;if(ok)record.correct++;stats.byTool[key]=record;
  try{localStorage.setItem('ukurlab.stats.v2',JSON.stringify(stats));localStorage.setItem('ukurlab.stats.v1',JSON.stringify({correct:stats.correct,attempts:stats.attempts}));}catch{}
  renderStats();
}
function resetAnswer(){
  state.answered=false;$('answerInput').value='';$('answerInput').disabled=false;$('verdictSelect').value='';$('verdictSelect').disabled=false;$('checkBtn').disabled=false;$('feedback').hidden=true;$('feedback').className='feedback';$('feedback').textContent='';$('checkBtn').textContent='Periksa';$('quizNumber').textContent='LATIHAN '+state.question;
}
function setView(mode){
  if(mode==='move'&&(!learn()||electrical()||runout()))mode='orbit';
  viewMode=mode;view?.setMode(mode);
  for(const [id,on] of [['moveBtn',mode==='move'],['orbitBtn',mode==='orbit']]){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));}
  $('stageHint').textContent=mode==='move'?(dial()?'Geser model untuk mengatur plunger, atau gunakan slider.':caliper()?state.caliperMode==='depth'?'Geser slider untuk memanjangkan batang kedalaman.':'Geser rahang ke kiri/kanan, atau gunakan pengatur bukaan.':'Geser untuk mengatur spindle, atau gunakan slider.'):'Seret untuk memutar alat. Gunakan +/− atau Ctrl + gulir untuk zoom.';
  if(learn()&&caliper()&&mode==='move')$('stageHint').textContent+=' · Penanda toska: bidang ukur.';
  if(!learn()&&!runout()&&!electrical())$('stageHint').textContent='Bukaan alat terkunci pada soal. Perbesar skala untuk membaca.';
}
function currentToolDefault(){
  if(electrical())return 0;
  return quantize(TOOLS[state.tool].defaultValue,state.res,0,cap());
}
function createToleranceCase(raw,quiz){
  const r=state.res;
  const e=(quiz?pick([-3,-2,-1,1,2,3]):2)*r;
  const trueVal=corrected(raw,e),outside=quiz&&Math.random()<.5;
  const center=outside?trueVal+pick([-1,1])*r*6:trueVal;
  const min=Math.max(0,center-r*3),max=Math.min(cap(),center+r*3);
  return {kind:'tolerance',error:e,min,max};
}
function createRunoutCase(quiz){
  const r=state.res,capacity=cap(),span=(quiz?pick([4,6,8,12,16,20]):12)*r;
  const base=quantize(capacity*.28,r,0,capacity-span);
  return {kind:'runout',base,span,limit:10*r};
}
function createMeterCase(scenario,quiz){
  if(!advanced())return null;
  if(scenario.kind==='continuity')return {kind:'electrical',continuity:true,limit:30};
  const trueVal=scenario.value;
  const delta=Math.max(trueVal*.10,scenario.kind==='ohm'?2:scenario.kind==='idc'?1:.15);
  const center=quiz&&Math.random()<.5?trueVal+delta*3:trueVal;
  return {kind:'electrical',min:Math.max(0,Math.round((center-delta)*100)/100),max:Math.round((center+delta)*100)/100};
}
function learningSetup(){
  state.answered=false;state.case=null;state.angle=0;state.reference=0;state.part='none';state.specimenSize=null;
  if(electrical()){
    state.scenario={...DEFAULT_SCENARIOS.vdc};state.setup=defaultSetup(state.tool,'vdc');state.case=createMeterCase(state.scenario,false);
  }else{
    state.value=currentToolDefault();
    if(caliper()){
      state.part=calMode().defaultPart;
      state.value=advanced()?travel().contact:caliperStartingValue(state.caliperMode,state.part,state.res);
    }else if(state.level==='intermediate'&&!dial()){state.part='block';state.value=Math.max(state.value,partSize(state.part,state.tool,state.res)+5*state.res);}
    if(advanced()){
      if(dial()){state.case=createRunoutCase(false);state.value=state.case.base;}
      else state.case=createToleranceCase(state.value,false);
    }
  }
}
function newQuestion(increment=true,render=true){
  if(increment)state.question++;
  state.part='none';state.specimenSize=null;state.case=null;state.reference=0;state.angle=0;
  if(electrical()){
    const q=makeMeterQuestion(state.tool,state.level);state.scenario=q.scenario;state.setup=q.setup;state.case=createMeterCase(q.scenario,true);
  }else if(dial()&&advanced()){
    state.case=createRunoutCase(true);state.value=state.case.base;
  }else if(caliper()){
    const q=caliperQuestion(state.caliperMode,state.res,state.level,state.value);
    state.part=q.part;state.specimenSize=q.size;state.value=q.value;
    if(advanced())state.case=createToleranceCase(state.value,true);
  }else{
    const r=state.res,c=cap();
    state.value=randomReading(state.tool,r,state.value);
    // Intermediate mechanical questions are actual virtual specimens of varying sizes.
    if(state.level==='intermediate'&&!dial()){
      state.value=quantize(state.value,r,state.tool==='caliper'?5000:2000,state.tool==='caliper'?120000:23000);
      state.part=pick(['block','cylinder','plate']);state.specimenSize=state.value;
    }
    // Tolerance tasks must remain valid after a signed zero correction.
    if(advanced()){
      state.value=quantize(state.value,r,8*r,c-8*r);
      state.case=createToleranceCase(state.value,true);
    }
  }
  resetAnswer();if(render)configure(false);
}
function changeTool(tool){
  if(!TOOLS[tool]||state.tool===tool){closeMenu();return;}
  prepareVisualSwitch();state.tool=tool;state.res=TOOLS[tool].defaultResolution||0;state.question=1;state.result=null;state.scenario=null;state.setup=null;
  if(state.scaleZoom){state.scaleZoom=false;scale.setZoom(false);$('scaleZoomBtn').textContent='Perbesar';$('scaleZoomBtn').setAttribute('aria-pressed','false');}
  $('scaleScroll').scrollLeft=0;
  if(learn())learningSetup();else newQuestion(false,false);
  configure(true);closeMenu();
}
function changeCaliperMode(mode){
  if(!caliper()||!CALIPER_MODES[mode]||mode===state.caliperMode)return;
  prepareVisualSwitch();state.caliperMode=mode;state.question=1;
  if(learn()){learningSetup();configure(false);}else newQuestion(false);
}
function changeMode(mode){
  if(mode===state.mode)return;
  state.mode=mode;state.question=1;
  if(learn())learningSetup();else newQuestion(false,false);
  configure(false);closeMenu();
}
function changeLevel(level){
  if(!levelName[level]||state.level===level)return;
  state.level=level;state.question=1;
  if(learn())learningSetup();else newQuestion(false,false);
  configure(false);
}
function changeRes(res){
  if(!TOOLS[state.tool].resolutions?.includes(res)||res===state.res)return;
  state.res=res;
  if(learn()){
    state.reference=0;
    if(advanced())learningSetup();
    else state.value=quantize(state.value,res,mechanicalMin(),mechanicalMax());
  }else newQuestion(false,false);
  configure(true);
}
function setValue(v){
  if(!learn()||electrical()||runout())return;
  state.value=quantize(v,state.res,mechanicalMin(),mechanicalMax());update();
}
function changeAngle(a){
  if(!runout())return;
  state.angle=Math.max(0,Math.min(360,Math.round(a/5)*5));
  state.value=shaftReading(state.case.base,state.case.span,state.angle,state.res);
  update();
}
function resetInstrument(){
  if(!learn()){newQuestion(true);return;}
  if(runout()){changeAngle(0);return;}
  if(advanced()){learningSetup();configure(false);return;}state.part='none';state.specimenSize=null;state.reference=0;state.value=0;configure(false);
}
function scenarioValues(kind){
  const list={vdc:[0,1.5,3,5,9,12,24],vac:[0,1,3,6,12,24],idc:[2,5,10,20,50,100,150],ohm:[0,2,5,10,20,47,50,100,220,470,1000,2200,4700,10000,Infinity],continuity:[0,2,8,15,30,47,100,Infinity]};
  return list[kind]||[];
}
function syncMeterMenu(){
  const s=state.setup,sc=state.scenario;
  if(!s||!sc)return;
  const fnKeys=Object.keys(FUNCTIONS).filter(fn=>ranges(state.tool,fn).length);
  optionList($('scenarioSelect'),fnKeys.map(fn=>[fn,DEFAULT_SCENARIOS[fn].label]),sc.kind);
  const vals=[...new Set([...scenarioValues(sc.kind),sc.value])].sort((a,b)=>a-b);
  optionList($('sourceSelect'),vals.map(v=>[v,Number.isFinite(v)?formatNumber(v)+' '+unitOf(sc.kind):'Rangkaian terbuka']),sc.value);
  optionList($('functionSelect'),fnKeys.map(fn=>[fn,FUNCTIONS[fn].label]),s.fn);
  optionList($('meterRangeSelect'),ranges(state.tool,s.fn).map(r=>[r,rangeLabel(state.tool,s.fn,r)]),s.range);
  $('jackSelect').value=s.jack;$('connectionSelect').value=s.connection;$('powerToggle').checked=s.power;$('reverseToggle').checked=s.reverse;
  $('scenarioField').hidden=!learn();$('ohmZeroBtn').hidden=state.tool!=='analog'||s.fn!=='ohm';
  $('ohmZeroBtn').textContent=s.zeroed?'Kalibrasi ulang 0 Ω':'Kalibrasi 0 Ω (probe singkat)';
  // An answered question stays immutable; choose Next to practise again.
  for(const id of ['functionSelect','meterRangeSelect','jackSelect','connectionSelect','powerToggle','reverseToggle','ohmZeroBtn'])$(id).disabled=!learn()&&state.answered;
}
function changeScenario(kind){
  if(!learn()||!ranges(state.tool,kind).length)return;
  state.scenario={...DEFAULT_SCENARIOS[kind]};state.setup=defaultSetup(state.tool,kind);state.case=createMeterCase(state.scenario,false);configure(false);
}
function changeSource(value){
  if(!learn()||!electrical())return;
  state.scenario=sourceFor(state.scenario.kind,value);state.case=createMeterCase(state.scenario,false);syncMeterMenu();update();
}
function changeConfiguration(key,value){
  if(!electrical()||(!learn()&&state.answered))return;
  const s=state.setup;
  if(key==='fn'){
    if(!ranges(state.tool,value).length)return;
    s.fn=value;s.range=defaultSetup(state.tool,value).range;
    if(state.tool==='analog'&&value==='ohm')s.zeroed=false;
  }else if(key==='range'){
    if(!ranges(state.tool,s.fn).includes(value))return;
    s.range=value;if(state.tool==='analog'&&s.fn==='ohm')s.zeroed=false;
  }else s[key]=value;
  if(key==='fn'||key==='range'||key==='jack'||key==='connection')syncMeterMenu();
  update();
}
function configure(rebuild=true){
  const t=state.tool,tool=TOOLS[t],meter=electrical(),isD=dial();
  $('headerTool').textContent=$('stageTitle').textContent=tool.name;
  $('headerMode').textContent=$('stageModeLabel').textContent=(learn()?'Belajar':'Latihan')+' · '+levelName[state.level];
  $('workspace').dataset.orientation=(meter||isD)?'portrait':'wide';$('workspace').dataset.instrument=t;$('scene').dataset.instrument=t;
  $('stageSubtitle').textContent=meter?(t==='analog'?'Jarum analog · skala linear dan Ω':'Digital 1999 count · pembacaan sesuai rentang'):'0–'+mm(cap())+' mm · Resolusi '+resolutionText()+' mm';
  $('scaleSubtitle').textContent=t==='caliper'?'Skala utama dan nonius':t==='micrometer'?'Skala utama dan putar'+(state.res===1?' + nonius':''):isD?'Jarum utama dan penghitung putaran':t==='analog'?'Skala V / mA dan Ω':'Layar digital';
  $('caliperControls').hidden=!caliper();$('focusCaliperBtn').hidden=!caliper();
  $('caliperInstruction').textContent=caliper()?calMode().instruction:'';
  $('quickPart').hidden=!caliper()||!learn()||advanced();
  if(caliper())optionList($('quickPartSelect'),calMode().parts.map(k=>[k,CALIPER_PARTS[k].name]),state.part);else $('quickPartSelect').replaceChildren();
  for(const b of document.querySelectorAll('button[data-caliper-mode]')){const on=caliper()&&b.dataset.caliperMode===state.caliperMode;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
  $('stageReading').hidden=!learn();$('learnPanel').hidden=!learn();$('quizPanel').hidden=learn();
  $('stageValueBtn').disabled=!learn()||meter||runout();
  $('stageValueBtn').title=$('stageValueBtn').disabled?'Hasil pembacaan':'Atur nilai ukur secara tepat';
  $('stageValueBtn').setAttribute('aria-label',$('stageValueBtn').title);
  $('mechanicalControls').hidden=meter||(!learn()&&!runout());$('meterDock').hidden=!meter;$('meterCircuit').hidden=!meter;
  $('sliderGroup').hidden=runout();$('runoutControls').hidden=!runout();
  $('resetBtn').hidden=!learn();$('resetBtn').textContent=caliper()&&!advanced()?'Nolkan':'Reset';$('settingsBtn').hidden=!learn()&&runout();
  $('moveBtn').hidden=meter||!learn()||runout();
  $('mechanicalSettings').hidden=meter;$('meterSettings').hidden=!meter;$('dialRefInfo').hidden=!isD||!learn();
  $('partField').hidden=meter||isD||!learn()||advanced();$('levelSelect').value=state.level;
  $('zeroBtn').hidden=!isD||!learn()||runout();$('measurePartBtn').hidden=meter||isD||state.part==='none'||!learn();
  if(!meter){
    optionList($('precisionSelect'),tool.resolutions.map(r=>[r,format(r,r)+' mm'+(isD?' · 0–'+mm(capacityFor(t,r))+' mm':'')]),state.res);
    const partKeys=caliper()?calMode().parts:Object.keys(PARTS);
    optionList($('partSelect'),partKeys.map(key=>[key,(caliper()?CALIPER_PARTS:PARTS)[key].name]),state.part);
    $('rangeInput').min=String(mm(mechanicalMin()));$('rangeInput').max=String(mm(mechanicalMax()));$('rangeInput').step=String(mm(state.res));
    $('rangeMin').textContent=mmText(mechanicalMin());$('rangeMax').textContent=mmText(mechanicalMax());
    $('rangeLabel').textContent=isD?'Posisi plunger':caliper()?calMode().reading:'Bukaan spindle';
    $('answerUnit').textContent='mm';$('answerInput').inputMode='decimal';
  }else{
    syncMeterMenu();$('answerUnit').textContent=unitOf(state.scenario.kind);$('answerInput').inputMode=['ohm','continuity'].includes(state.scenario.kind)?'text':'decimal';
  }
  for(const b of document.querySelectorAll('button[data-tool]')){const on=b.dataset.tool===t;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
  for(const b of document.querySelectorAll('button[data-mode]')){const on=b.dataset.mode===state.mode;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
  $('verdictField').hidden=!advanced();$('verdictSelect').required=advanced();
  setView(learn()&&!meter&&!runout()?'move':'orbit');
  renderCase();renderStats();update();
}
function renderCase(){
  const c=state.case;
  $('caseBox').hidden=!c&&!electrical();
  $('caseLabel').textContent=advanced()?'STUDI KASUS KERJA':'RANGKAIAN VIRTUAL';
  if(electrical()){
    const s=state.scenario;let title='Ukur '+FUNCTIONS[s.kind].label.toLowerCase(),desc='Gunakan fungsi, batas ukur, terminal, dan sambungan yang sesuai.';
    if(advanced()){
      title=s.kind==='continuity'?'Inspeksi kontinuitas kabel':'Inspeksi '+FUNCTIONS[s.kind].label.toLowerCase();
      desc=c.continuity?'Kabel dianggap normal jika hambatan ≤30 Ω. Masukkan angka atau OL, kemudian nilai kondisi.':'Standar virtual: '+formatNumber(c.min,3)+'–'+formatNumber(c.max,3)+' '+unitOf(s.kind)+'. Ukur lalu tentukan lulus/tidak.';
    }else if(learn())desc='Pilih nilai sumber/benda, ubah pengaturan meter, dan amati jarum atau layar.';
    $('caseTitle').textContent=title;$('caseText').textContent=desc;
    $('quizPrompt').textContent=advanced()?'Catat hasil dan putuskan kondisi':'Berapakah pembacaan multimeter?';
    $('quizHint').textContent=advanced()?'Atur multimeter melalui Pengaturan meter. Sebelum penilaian, pastikan konfigurasi benar.':'Baca skala pada rentang aktif; gunakan OL jika rangkaian terbuka.';
  }else if(c?.kind==='tolerance'){
    $('caseTitle').textContent=caliper()?'Inspeksi '+calMode().label.toLowerCase():'Inspeksi dimensi komponen';
    $('caseText').textContent='Hasil pemeriksaan nol: '+signFmt(c.error)+' mm. Batas toleransi '+fmt(c.min)+'–'+fmt(c.max)+' mm. Koreksi pembacaan dan tentukan keputusan inspeksi.';
    $('quizPrompt').textContent='Berapa ukuran setelah koreksi nol?';$('quizHint').textContent='Nilai terkoreksi = pembacaan skala − kesalahan nol.';
  }else if(c?.kind==='runout'){
    $('caseTitle').textContent='Pemeriksaan runout poros';
    $('caseText').textContent='Batas total runout (TIR) '+mmText(c.limit)+'. Putar poros virtual dari 0° hingga 360°, baca posisi minimum dan maksimum, lalu nilai toleransi.';
    $('quizPrompt').textContent='Berapa total runout (TIR)?';$('quizHint').textContent='TIR adalah selisih pembacaan maksimum dan minimum dalam satu putaran.';
  }else{
    $('quizPrompt').textContent=caliper()?'Berapa '+calMode().label.toLowerCase()+' '+(CALIPER_PARTS[state.part]?.name||'benda').toLowerCase()+'?':state.level==='intermediate'&&!dial()?'Berapakah ukuran benda '+(PARTS[state.part]?.name||'virtual').toLowerCase()+'?':'Berapakah hasil pembacaan?';$('quizHint').textContent=state.level==='basic'?(dial()?'Baca penghitung putaran dan garis jarum utama.':'Jumlahkan skala utama dengan pecahan skala.'):'Baca alat tanpa petunjuk garis dan catat hasil dalam mm.';
  }
}
function steps(items){
  $('readingSteps').innerHTML=items.map(([name,value,desc])=>'<div class="read-step"><small>'+name+'</small><strong>'+value+'</strong><span>'+desc+'</span></div>').join('');
}
function renderMechanicalLearning(){
  const v=state.value,r=state.res,c=state.case;
  let items=[],formula='';
  if(state.tool==='caliper'){
    const d=readCaliper(v,r);items=[['Skala utama',mm(d.main)+' mm','Garis mm utuh di kiri nol nonius (angka utama dalam cm)'],['Nonius',format(d.extra,r)+' mm','Garis ke-'+d.index+' × '+resolutionText()+' mm']];
    formula=mm(d.main)+' + '+format(d.extra,r)+' = '+mmText(v);
    const {contact}=travel();if(contact!==null)items.unshift([calMode().label,v===contact?'Kontak tepat':'Belum kontak',v===contact?calMode().contact:calMode().instruction]);
  }else if(state.tool==='micrometer'){
    const d=readMicrometer(v);items=[['Skala utama',format(d.main,100)+' mm','Milimeter dan setengah milimeter'],['Skala putar',format(d.thimbleValue,10)+' mm','Garis '+d.thimble+' × 0,01 mm']];
    if(r===1)items.push(['Nonius',format(d.vernierValue,1)+' mm','Garis '+d.vernier+' × 0,001 mm']);
    formula=format(d.main,100)+' + '+format(d.thimbleValue,10)+(r===1?' + '+format(d.vernierValue,1):'')+' = '+mmText(v);
  }else{
    const d=readDial(v,r);
    items=[['Putaran utuh',String(d.turns),'1 putaran = '+format(d.turn,r)+' mm'],['Indeks jarum',String(d.index),d.index+' × '+resolutionText()+' mm']];
    formula=d.turns+' × '+format(d.turn,r)+' + '+format(d.remainder,r)+' = '+mmText(v);
    if(state.reference!==0)items.push(['Simpangan dari acuan',signFmt(v-state.reference)+' mm','Pembacaan minus acuan '+mmText(state.reference)]);
  }
  if(c?.kind==='tolerance'){
    const actual=corrected(v,c.error),ok=withinTolerance(actual,c.min,c.max);
    items.push(['Koreksi nol',mmText(actual),mmText(v)+' − ('+signFmt(c.error)+' mm)'],['Keputusan inspeksi',ok?'Lulus':'Tidak lulus','Batas '+fmt(c.min)+'–'+fmt(c.max)+' mm']);
  }else if(c?.kind==='runout'){
    items.push(['TIR',mmText(c.span),'Maks '+mmText(c.base+c.span)+' − min '+mmText(c.base)],['Keputusan',c.span<=c.limit?'Lulus':'Tidak lulus','Batas '+mmText(c.limit)]);
  }
  $('formula').textContent=formula;steps(items);
}
function renderMeterLearning(result){
  const s=state.setup,sc=state.scenario;
  let items=[['Fungsi & rentang',FUNCTIONS[s.fn].short+' · '+rangeLabel(state.tool,s.fn,s.range),'Probe merah '+(s.jack==='v'?'VΩ':'mA')+', hitam COM']];
  if(!result.ok){$('formula').textContent=result.message;items.push(['Status',result.text,result.message]);}
  else if(state.tool==='analog'){
    if(s.fn==='ohm'){$('formula').textContent='Skala Ω × faktor pengali = '+formatNumber(result.value)+' Ω';items.push(['Skala Ω',formatNumber(result.value/s.range)+' Ω','Kalikan ×'+s.range]);}
    else{$('formula').textContent=formatNumber(result.fraction*50)+' / 50 × '+formatNumber(s.range)+' = '+formatNumber(result.value)+' '+result.unit;items.push(['Indeks skala 0–50',formatNumber(result.fraction*50),'1 garis = '+formatNumber(result.division)+' '+result.unit]);}
  }else{
    $('formula').textContent=result.text+' '+result.unit+' · Resolusi '+formatNumber(result.resolution,6)+' '+result.unit;
    items.push(['Pembacaan',result.text+' '+result.unit,result.message]);
  }
  if(sc.kind==='idc'&&result.ok&&s.power)items.push(['Hukum Ohm','I = '+formatNumber(sc.source/sc.load*1000)+' mA',formatNumber(sc.source)+' V / '+formatNumber(sc.load,3)+' Ω × 1000']);
  if(sc.kind==='vac')items.push(['AC sinus','Nilai RMS','Puncak sinus = √2 × RMS pada sumber ideal']);
  if(state.case&&result.ok){const pass=meterVerdict(result);items.push(['Keputusan',pass?'Normal / lulus':'Tidak normal','Bandingkan dengan standar virtual']);}
  steps(items);
}
function meterVerdict(result){
  const c=state.case;if(!c)return true;
  if(c.continuity)return result.ok&&result.value<=c.limit;
  return result.ok&&withinTolerance(result.value,c.min,c.max);
}
function updateCircuit(){
  const c=$('circuitCanvas'),parent=$('meterCircuit'),w=Math.max(260,Math.round(parent.clientWidth)),h=160,dpr=Math.min(window.devicePixelRatio||1,2);
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}
  c.style.height=h+'px';const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);drawCircuit(ctx,w,h,state.scenario,state.setup,learn()||state.answered);
}
function update(){
  const show=learn()||state.answered;
  $('contactStatus').hidden=true;
  if(electrical()){
    const result=evaluateMeter(state.tool,state.scenario,state.setup);state.result=result;
    $('readingLabel').textContent='Pembacaan';if(learn())stageValue(result.text,result.unit);
    $('meterTask').textContent=state.scenario.label;
    $('meterStatus').textContent=result.ok?('Terhubung · '+FUNCTIONS[state.setup.fn].short+' · '+rangeLabel(state.tool,state.setup.fn,state.setup.range)):(result.code==='overload'?'OL · '+result.message:result.message);
    $('meterStatus').dataset.status=result.ok?'ok':'error';
    $('scaleFoot').textContent=state.tool==='analog'?('Skala 0–50 / skala Ω · batas '+rangeLabel(state.tool,state.setup.fn,state.setup.range)):'Batas ukur '+rangeLabel(state.tool,state.setup.fn,state.setup.range)+(result.beep?' · BEEP: terhubung':'');
    scale.set(state.tool,0,0,show,{result,setup:state.setup});syncInstrument();updateCircuit();
    if(learn())renderMeterLearning(result);
  }else{
    $('readingLabel').textContent=dial()?'Pembacaan':caliper()?calMode().label:'Bukaan';if(learn())stageValue(fmt(state.value),'mm');
    $('rangeInput').value=String(mm(state.value));$('minusFine').disabled=state.value<=mechanicalMin();$('plusFine').disabled=state.value>=mechanicalMax();
    const {contact}=travel(),touching=contact!==null&&state.value===contact;
    $('measurePartBtn').textContent=touching?'Kontak tepat':caliper()?calMode().action:'Rapatkan benda';
    $('measurePartBtn').disabled=touching;
    if(caliper()&&learn()&&contact!==null){const status=$('contactStatus');status.hidden=false;status.dataset.contact=String(touching);status.textContent=touching?calMode().contact+' — baca skala.':'Belum kontak · '+calMode().action+'.';}
    $('angleValue').textContent=state.angle+'°';$('shaftAngle').value=String(state.angle);
    $('scaleFoot').textContent=state.tool==='caliper'?(show?'Angka utama dalam cm; tiap garis kecil 1 mm. Garis hijau menandai pasangan yang berimpit.':'Angka utama dalam cm; tiap garis kecil 1 mm. Hitung garis nonius yang berimpit.'):(show?'Garis hijau menandai indeks pembacaan.':'Baca langsung dari skala. Geser pembesaran bila garis belum terlihat.');
    scale.set(state.tool,state.res,state.value,show);syncInstrument(touching);
    if(learn())renderMechanicalLearning();
  }
  syncScaleOverflow();
}
function reportFeedback(ok,message,count=true){
  $('feedback').hidden=false;$('feedback').className='feedback'+(ok?'':' incorrect');$('feedback').textContent=message;
  if(!count)return;
  state.answered=true;$('answerInput').disabled=true;$('verdictSelect').disabled=true;$('checkBtn').disabled=true;$('checkBtn').textContent='Selesai';saveAttempt(ok);
  if(electrical())syncMeterMenu();
  update();
}
function checkAnswer(e){
  e.preventDefault();if(learn()||state.answered)return;
  const input=$('answerInput').value,verdict=$('verdictSelect').value;
  if(advanced()&&!verdict){reportFeedback(false,'Pilih keputusan inspeksi terlebih dahulu.',false);return;}
  let correctAnswer=false,expectedVerdict=true,explain='';
  if(electrical()){
    const sc=state.scenario,s=state.setup,result=evaluateMeter(state.tool,sc,s);
    const validOpen=result.code==='overload'&&sc.value===Infinity&&(sc.kind==='ohm'||sc.kind==='continuity');
    if(!result.ok&&!validOpen){reportFeedback(false,'Pengukuran belum valid. '+result.message+' Perbaiki konfigurasi meter.',false);return;}
    if(['vdc','vac','idc'].includes(sc.kind)&&(!s.power||(s.reverse&&sc.kind!=='vac'))){reportFeedback(false,'Untuk soal ini aktifkan catu virtual dan gunakan polaritas DC yang tepat.',false);return;}
    if(!/^ol$/i.test(input.trim())&&!/^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(input.trim())){reportFeedback(false,'Masukkan angka pembacaan atau OL untuk rangkaian terbuka.',false);return;}
    correctAnswer=meterAnswerCorrect(state.tool,result,s,input);
    expectedVerdict=validOpen?false:meterVerdict(result);
    explain='Pembacaan '+(result.ok?(state.tool==='analog'?formatNumber(result.value):result.text)+' '+result.unit:'OL (terbuka)')+'. '+(state.tool==='analog'?'Baca skala dan faktor batas ukur.':'Gunakan resolusi pada rentang yang dipilih.');
  }else{
    // Decimal input supports signed results where appropriate.
    const raw=input.trim(),neg=raw.startsWith('-'),parsed=parseAnswer(neg?raw.slice(1):raw),ans=parsed===null?null:(neg?-parsed:parsed);
    if(ans===null){reportFeedback(false,'Masukkan angka dalam mm, misalnya 12,35.',false);return;}
    let expected=state.value;
    if(state.case?.kind==='tolerance'){expected=corrected(state.value,state.case.error);expectedVerdict=withinTolerance(expected,state.case.min,state.case.max);explain='Pembacaan '+mmText(state.value)+' − ('+signFmt(state.case.error)+' mm) = '+mmText(expected)+'.';}
    else if(runout()){expected=state.case.span;expectedVerdict=expected<=state.case.limit;explain='TIR = maksimum '+mmText(state.case.base+state.case.span)+' − minimum '+mmText(state.case.base)+' = '+mmText(expected)+'.';}
    else if(dial()){const d=readDial(state.value,state.res);explain=d.turns+' putaran × '+format(d.turn,state.res)+' + indeks '+d.index+' × '+resolutionText()+' = '+mmText(expected)+'.';}
    else if(state.tool==='caliper'){const d=readCaliper(state.value,state.res);explain='Skala utama '+mm(d.main)+' mm + nonius '+format(d.extra,state.res)+' mm = '+mmText(expected)+'.';}
    else{const d=readMicrometer(state.value);explain='Skala utama '+format(d.main,100)+' + putar '+format(d.thimbleValue,10)+(state.res===1?' + nonius '+format(d.vernierValue,1):'')+' = '+mmText(expected)+'.';}
    correctAnswer=ans===expected;
  }
  const pass=!advanced()||verdict===(expectedVerdict?'pass':'fail'),ok=correctAnswer&&pass;
  const text=(ok?'Benar! ':correctAnswer?'Hasil ukur benar, keputusan belum tepat. ':'Belum tepat. ')+explain+(advanced()?' Keputusan yang tepat: '+(expectedVerdict?'lulus / normal.':'tidak lulus / tidak normal.'):'');
  reportFeedback(ok,text);
}
function syncScaleOverflow(){
  const panel=$('scaleScroll');$('scaleOverflow').hidden=!state.scaleVisible||panel.scrollWidth<=panel.clientWidth+2;
}
function toggleScale(){
  state.scaleVisible=!state.scaleVisible;$('scalePanel').hidden=!state.scaleVisible;$('workspace').classList.toggle('scale-hidden',!state.scaleVisible);$('scaleToggleBtn').setAttribute('aria-pressed',String(state.scaleVisible));
  $('scaleToggleBtn').title=state.scaleVisible?'Sembunyikan pembesaran skala':'Tampilkan pembesaran skala';
  $('scaleToggleBtn').setAttribute('aria-label',$('scaleToggleBtn').title);
  if(state.scaleVisible){scale.draw();if(electrical())updateCircuit();}syncScaleOverflow();
}
function toggleScaleZoom(){state.scaleZoom=!state.scaleZoom;scale.setZoom(state.scaleZoom);$('scaleZoomBtn').textContent=state.scaleZoom?'Perkecil':'Perbesar';$('scaleZoomBtn').setAttribute('aria-pressed',String(state.scaleZoom));syncScaleOverflow();}
function setMenuExpanded(on){for(const id of ['menuBtn','toolMenuBtn','stageModeBtn'])$(id).setAttribute('aria-expanded',String(on));}
function openMenu(target='toolSection'){
  const d=$('menuDialog');if(!d.open){if(d.showModal)d.showModal();else d.setAttribute('open','');}
  setMenuExpanded(true);requestAnimationFrame(()=>$(target)?.scrollIntoView({block:'start'}));
}
function closeMenu(){const d=$('menuDialog');if(d.open){if(d.close)d.close();else d.removeAttribute('open');}setMenuExpanded(false);}
function openExactValue(){
  if(!learn()||electrical()||runout())return;
  const d=$('valueDialog');$('exactValue').value=fmt(state.value);$('exactError').hidden=true;
  $('exactRange').textContent='Rentang '+fmt(mechanicalMin())+'–'+fmt(mechanicalMax())+' mm · resolusi '+resolutionText()+' mm.';
  if(d.showModal)d.showModal();else d.setAttribute('open','');
  requestAnimationFrame(()=>{$('exactValue').focus?.();$('exactValue').select?.();});
}
function closeExactValue(){const d=$('valueDialog');if(d.open){if(d.close)d.close();else d.removeAttribute('open');}}
function submitExactValue(e){
  e.preventDefault();if(!learn()||electrical()||runout()){closeExactValue();return;}
  const val=parseAnswer($('exactValue').value),err=$('exactError');
  if(val===null||val<mechanicalMin()||val>mechanicalMax()){
    err.textContent='Masukkan nilai antara '+fmt(mechanicalMin())+' dan '+fmt(mechanicalMax())+' mm.';err.hidden=false;return;
  }
  if(val%state.res!==0){err.textContent='Nilai harus mengikuti kelipatan resolusi '+resolutionText()+' mm.';err.hidden=false;return;}
  closeExactValue();setValue(val);
}
function openHelp(title,html){closeMenu();$('dialogTitle').textContent=title;$('dialogContent').innerHTML=html;const d=$('helpDialog');if(d.showModal)d.showModal();else d.setAttribute('open','');}
function closeHelp(){const d=$('helpDialog');if(d.close)d.close();else d.removeAttribute('open');}
function help(){
  openHelp('Panduan UkurLab 3D','<ol><li>Buka menu ☰, pilih alat ukur dan resolusi/rentang.</li><li><strong>Dasar:</strong> kenali alat dan gunakan penuntun pembacaan pada mode Belajar.</li><li><strong>Terampil:</strong> ukur benda virtual atau rangkaian, lalu coba mode Latihan tanpa angka jawaban otomatis.</li><li><strong>Mahir:</strong> lakukan inspeksi toleransi, koreksi nol, runout, atau diagnosis rangkaian virtual.</li><li>Gunakan Atur alat atau slider untuk mengatur posisi. Pada mode Belajar, ketuk angka hasil ukur untuk memasukkan nilai mekanik tepat sesuai resolusi. Putar 3D untuk sudut pandang, dan Skala untuk menampilkan atau menyembunyikan pembesaran.</li><li>Mode Layar penuh memperbesar ruang praktik. Semua latihan dicatat secara lokal pada browser.</li></ol><p>Resolusi bukan jaminan akurasi alat nyata. Simulasi memakai model ideal dan tidak menggantikan praktik kalibrasi, pengawasan guru, SOP bengkel, atau kompetensi K3.</p>');
}
function lesson(){
  const t=state.tool;
  if(t==='caliper')openHelp('Jangka sorong','<h3>Bagian utama</h3><p>Rahang luar tetap dan gerak, rahang dalam kecil, batang kedalaman, skala utama, nonius, sekrup pengunci, dan roda penggerak.</p><h3>Tiga cara ukur</h3><ol><li><strong>Diameter luar:</strong> jepit poros atau benda dengan rahang besar hingga kedua bidang kontak menyentuh.</li><li><strong>Diameter dalam:</strong> masukkan rahang kecil ke lubang, rentangkan sampai ujung menyentuh dinding pada diameter. Benda ditampilkan sebagai potongan cincin.</li><li><strong>Kedalaman:</strong> tempelkan ujung badan jangka sorong pada muka lubang, geser batang kedalaman sampai dasar. Lubang ditampilkan terpotong agar kontak terlihat.</li></ol><h3>Pembacaan</h3><ol><li>Catat garis mm utuh di kiri nol nonius. Angka utama tercetak dalam cm (angka 1 = 10 mm).</li><li>Temukan garis nonius yang berimpit dengan garis utama. Angka 0–10 pada nonius menunjukkan sepersepuluh mm; gunakan indeks garis, bukan angka cetaknya.</li><li>Kalikan indeks garis dengan resolusi dan jumlahkan.</li></ol><p>Periksa kesalahan nol; hasil terkoreksi = pembacaan − kesalahan nol. Berlatih inspeksi toleransi pada tingkat Mahir.</p>');
  else if(t==='micrometer')openHelp('Mikrometer sekrup','<h3>Bagian utama</h3><p>Rangka, landasan, spindle, sleeve, thimble, ratchet. 50 garis putar per 0,5 mm.</p><h3>Pembacaan</h3><ol><li>Catat mm utuh dan tanda 0,5 mm yang terlihat.</li><li>Tambahkan indeks putar × 0,01 mm.</li><li>Untuk mikrometer nonius, tambahkan indeks nonius × 0,001 mm.</li></ol><p>Gunakan gaya ukur ringan dan periksa titik nol. Tingkat Mahir menilai dimensi terkoreksi terhadap batas toleransi.</p>');
  else if(t==='dial')openHelp('Dial indikator','<h3>Bagian utama</h3><p>Jarum utama, penghitung putaran, bezel, stem, plunger, kontak, dudukan.</p><p>Dalam model ini satu putaran berisi 100 garis. Pembacaan = putaran utuh × (100 × resolusi) + indeks jarum × resolusi.</p><p>Set acuan nol menyimpan pembacaan referensi untuk pengukuran relatif. Pada tingkat Mahir, putar poros virtual dan cari selisih maksimum–minimum (TIR).</p><p><a href="https://dev.pim.mitutoyo.com/products/small-tool-instruments-and-data-management/indicators/dial-indicators/metric-standard-type-series-2/" target="_blank" rel="noopener noreferrer">Referensi karakteristik dial indikator Mitutoyo</a>. Konfigurasi 0,001 mm pada simulator merupakan dial pendidikan generik.</p>');
  else openHelp(t==='analog'?'AVO meter analog':'Multimeter digital','<p>Latihan ini menggunakan rangkaian virtual tegangan rendah, bukan praktik pada listrik jaringan.</p><ul><li>Tegangan: fungsi V dan sambungan paralel pada titik ukur.</li><li>Arus DC: fungsi mA, terminal merah mA, sambungan seri.</li><li>Hambatan dan kontinuitas hanya diuji pada rangkaian tanpa catu. Probe hitam pada COM.</li><li>Analog Ω: nolkan virtual dan baca skala nonlinier dari kanan ke kiri. Kalikan dengan faktor.</li><li>Digital: batas ukur menentukan resolusi; OL berarti di luar rentang atau hambatan terbuka.</li></ul><p>Gunakan SOP, alat dengan kategori pengukuran yang sesuai, serta pengawasan instruktur pada praktik fisik. Model tidak mensimulasikan proteksi, sekring, impedansi, atau bahaya listrik nyata.</p><p>Referensi: <a href="https://www.fluke.com/en-id/learn/blog/electrical/what-is-continuity" target="_blank" rel="noopener noreferrer">Kontinuitas</a> · <a href="https://www.fluke.com/en/learn/blog/safety/multimeter-guide" target="_blank" rel="noopener noreferrer">Keselamatan multimeter</a>.</p>');
}
function syncFullscreen(){const on=!!document.fullscreenElement||fallbackFull;document.body.classList.toggle('immersive',on);$('fullscreenBtn').setAttribute('aria-pressed',String(on));$('fullscreenBtn').setAttribute('aria-label',on?'Keluar layar penuh':'Layar penuh');$('fullscreenLabel').textContent=on?'Keluar':'Layar penuh';}
async function fullscreen(){
  if(document.fullscreenElement){try{await document.exitFullscreen();}catch{}return;}
  if(fallbackFull){fallbackFull=false;syncFullscreen();return;}
  if(document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();return;}catch{}}
  fallbackFull=true;syncFullscreen();showToast('Mode fokus aktif. Tekan layar penuh lagi untuk keluar.');
}
const press=(id,fn)=>$(id).addEventListener('click',fn);
const change=(id,fn)=>$(id).addEventListener('change',e=>fn(e.target.value,e.target));
press('menuBtn',()=>openMenu());press('toolMenuBtn',()=>openMenu('toolSection'));press('stageModeBtn',()=>openMenu('modeSection'));press('closeMenu',closeMenu);press('applyBtn',closeMenu);press('settingsBtn',()=>openMenu('mechanicalSettings'));press('meterSetupBtn',()=>openMenu('meterSettings'));
press('stageValueBtn',openExactValue);press('closeValue',closeExactValue);press('cancelValue',closeExactValue);$('valueForm').addEventListener('submit',submitExactValue);$('valueDialog').addEventListener('click',e=>{if(e.target===$('valueDialog'))closeExactValue();});
$('menuDialog').addEventListener('close',()=>setMenuExpanded(false));$('menuDialog').addEventListener('click',e=>{if(e.target===$('menuDialog'))closeMenu();});
for(const b of document.querySelectorAll('button[data-tool]'))b.addEventListener('click',()=>changeTool(b.dataset.tool));
for(const b of document.querySelectorAll('button[data-caliper-mode]'))b.addEventListener('click',()=>changeCaliperMode(b.dataset.caliperMode));
for(const b of document.querySelectorAll('button[data-mode]'))b.addEventListener('click',()=>changeMode(b.dataset.mode));
change('levelSelect',changeLevel);change('precisionSelect',v=>changeRes(Number(v)));
function changePart(v){if(!learn()||dial()||electrical()||(caliper()?!calMode().parts.includes(v):!PARTS[v]))return;state.part=v;state.specimenSize=null;state.value=caliper()?caliperStartingValue(state.caliperMode,v,state.res):Math.max(state.value,mechanicalMin());configure(false);}
change('partSelect',changePart);change('quickPartSelect',changePart);
$('rangeInput').addEventListener('input',e=>setValue(Number(e.target.value)*1000));
press('minusFine',()=>setValue(state.value-state.res));press('plusFine',()=>setValue(state.value+state.res));
press('measurePartBtn',()=>{const v=travel().contact;if(v!==null)setValue(v);});press('resetBtn',resetInstrument);press('zeroBtn',()=>{state.reference=state.value;showToast('Acuan nol disimpan: '+mmText(state.reference));update();});
$('shaftAngle').addEventListener('input',e=>changeAngle(Number(e.target.value)));press('shaftPrev',()=>changeAngle(state.angle-5));press('shaftNext',()=>changeAngle(state.angle+5));
change('scenarioSelect',changeScenario);change('sourceSelect',v=>changeSource(Number(v)));
change('functionSelect',v=>changeConfiguration('fn',v));change('meterRangeSelect',v=>changeConfiguration('range',Number(v)));change('jackSelect',v=>changeConfiguration('jack',v));change('connectionSelect',v=>changeConfiguration('connection',v));change('powerToggle',(_,el)=>changeConfiguration('power',el.checked));change('reverseToggle',(_,el)=>changeConfiguration('reverse',el.checked));
press('ohmZeroBtn',()=>{if(state.setup?.fn==='ohm'&&!state.setup.power&&state.setup.jack==='v'){state.setup.zeroed=true;syncMeterMenu();update();showToast('Kalibrasi nol Ω virtual selesai.');}else showToast('Matikan catu virtual dan gunakan terminal VΩ sebelum kalibrasi.');});
press('moveBtn',()=>setView('move'));press('orbitBtn',()=>setView('orbit'));press('frontBtn',()=>{view?.front();syncFocus();});press('focusCaliperBtn',()=>{view?.toggleFocusCaliper();syncFocus();});press('zoomOut',()=>view?.changeZoom(1/1.2));press('zoomIn',()=>view?.changeZoom(1.2));press('scaleToggleBtn',toggleScale);press('scaleZoomBtn',toggleScaleZoom);
press('nextBtn',()=>newQuestion(true));$('answerForm').addEventListener('submit',checkAnswer);
press('helpBtn',help);press('lessonBtn',lesson);press('closeDialog',closeHelp);$('helpDialog').addEventListener('click',e=>{if(e.target===$('helpDialog'))closeHelp();});
press('fullscreenBtn',fullscreen);document.addEventListener('fullscreenchange',syncFullscreen);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fallbackFull&&!$('menuDialog').open&&!$('helpDialog').open&&!$('valueDialog').open){fallbackFull=false;syncFullscreen();}});
$('scene').addEventListener('keydown',e=>{if(learn()&&!electrical()&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const d=['ArrowRight','ArrowUp'].includes(e.key)?1:-1;if(runout())changeAngle(state.angle+d*5);else setValue(state.value+d*state.res*(e.shiftKey?10:1));}});
new ResizeObserver(()=>{if(electrical()&&state.scenario&&!$('scalePanel').hidden)updateCircuit();}).observe($('meterCircuit'));
const overflowObserver=new ResizeObserver(syncScaleOverflow);overflowObserver.observe($('scaleScroll'));overflowObserver.observe($('scaleCanvas'));

learningSetup();configure(false);
try{
  const {InstrumentView}=await import('./model.js?v=2.4.0');
  view=new InstrumentView($('scene'),v=>setValue(v),{mount:$('sceneCanvas'),onAvailability:({tool})=>{if(tool===state.tool)syncVisualStatus();}});
  visualBooting=false;configure(true);
}catch(error){view?.dispose?.();view=null;visualBooting=false;console.warn('Model WebGL tidak tersedia:',error);syncVisualStatus();}
