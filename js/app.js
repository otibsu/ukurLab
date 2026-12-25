import {TOOLS,PARTS,format,mm,quantize,readCaliper,readMicrometer,parseAnswer,randomReading,partSize} from './measurement.js';
import {ScaleView} from './scale.js';
const $=id=>document.getElementById(id);
const state={tool:'caliper',res:50,value:24350,part:'none',mode:'learn',answered:false,question:1,scaleZoom:false};
const key='ukurlab.stats.v1';
let stats={correct:0,attempts:0};
try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&Number.isSafeInteger(saved.correct)&&Number.isSafeInteger(saved.attempts)&&saved.correct>=0&&saved.attempts>=saved.correct)stats=saved;}catch{}
const scale=new ScaleView($('scaleCanvas'),$('scaleScroll'));
let view=null, webglUnavailable=false;
const capacity=()=>TOOLS[state.tool].capacity;
const precisionLabel=()=>format(state.res,state.res);
const valueText=()=>format(state.value,state.res);
const isLearn=()=>state.mode==='learn';
function setValue(value,render=true){
  if(!isLearn()&&render)return;
  state.value=quantize(value,state.res,partSize(state.part,state.tool,state.res),capacity());
  if(render)update();
}
function update(){
  const learn=isLearn(),show=learn||state.answered;
  if(learn){
    $('measurement').textContent=valueText();$('stageValue').textContent=valueText();$('rangeInput').value=mm(state.value);
    const part=partSize(state.part,state.tool,state.res);
    $('contactStatus').textContent=state.part==='none'?(state.tool==='caliper'?'Jarak antara kedua rahang':'Jarak landasan dan spindle'):(state.value===part?'Benda terjepit tepat · siap dibaca':'Rapatkan alat hingga menyentuh benda');
    $('measurePartBtn').hidden=state.part==='none';
    $('minusFine').disabled=$('minusCoarse').disabled=state.value<=part;
    $('plusFine').disabled=$('plusCoarse').disabled=state.value>=capacity();
    $('mobileMinus').disabled=state.value<=part;$('mobilePlus').disabled=state.value>=capacity();
  }
  scale.set(state.tool,state.res,state.value,show);view?.setValue(state.value);view?.setPart(state.part);
  $('matchLegend').hidden=!show;
  renderReading(show);
}
function stepHTML(index,title,detail,result){return '<div class="reading-step"><span class="step-index">'+index+'</span><div class="step-text"><strong>'+title+'</strong><small>'+detail+'</small></div><span class="step-result">'+result+'</span></div>';}
function renderReading(show){
  if(state.tool==='caliper'){
    const r=readCaliper(state.value,state.res);
    $('readingSteps').innerHTML=stepHTML(1,'Skala utama',show?'Angka mm tepat di kiri nol nonius':'Angka mm terakhir sebelum nol nonius',show?String(mm(r.main))+' mm':'—')+
      stepHTML(2,'Skala nonius',show?'Garis ke-'+r.index+' berimpit × '+precisionLabel():'Cari garis nonius yang berimpit × resolusi',show?format(r.extra,state.res)+' mm':'—');
    $('formula').textContent=show?String(mm(r.main))+' + '+format(r.extra,state.res)+' = '+valueText()+' mm':'Skala utama + (indeks nonius × resolusi)';
  }else{
    const r=readMicrometer(state.value);
    $('readingSteps').innerHTML=stepHTML(1,'Skala utama',show?'Garis 1 mm / 0,5 mm terakhir yang terlihat':'Baca mm dan setengah mm yang terlihat',show?format(r.main,100)+' mm':'—')+
      stepHTML(2,'Skala putar',show?'Garis ke-'+r.thimble+' × 0,01 mm':'Baca garis pada/sebelum garis acuan',show?format(r.thimbleValue,10)+' mm':'—')+
      (state.res===1?stepHTML(3,'Skala nonius',show?'Garis ke-'+r.vernier+' berimpit × 0,001 mm':'Cari garis nonius yang berimpit',show?format(r.vernierValue,1)+' mm':'—'):'');
    $('formula').textContent=show?format(r.main,100)+' + '+format(r.thimbleValue,10)+(state.res===1?' + '+format(r.vernierValue,1):'')+' = '+valueText()+' mm':'Skala utama + skala putar'+(state.res===1?' + nonius':'');
  }
}
function updateStats(){
  $('correctCount').textContent=stats.correct;$('attemptCount').textContent=stats.attempts;$('accuracy').textContent=stats.attempts?Math.round(stats.correct/stats.attempts*100)+'%':'—';
}
function newQuestion(increment=true){
  if(increment)state.question++;
  state.value=randomReading(state.tool,state.res,state.value);state.answered=false;state.part='none';
  $('questionNumber').textContent=state.question;$('answerInput').value='';$('answerInput').disabled=false;$('checkBtn').disabled=false;
  $('feedback').hidden=true;$('feedback').className='feedback';$('feedback').textContent='';
  $('checkBtn').textContent='Periksa jawaban';update();
}
function configure(rebuild=true){
  const tool=TOOLS[state.tool],cal=state.tool==='caliper';
  $('stageTitle').textContent=tool.name;
  $('stageSubtitle').textContent='0–'+mm(tool.capacity)+' mm · '+(cal?'Nonius ':state.res===1?'Putar + nonius ':'Skala putar ')+precisionLabel()+' mm';
  $('stageMode').textContent=isLearn()?'Mode belajar':'Mode latihan';$('stageReading').hidden=!isLearn();$('mobileAdjust').hidden=!isLearn();
  $('precisionSelect').innerHTML='';
  for(const res of tool.resolutions){
    const o=document.createElement('option');o.value=res;o.textContent=format(res,res)+' mm'+(cal?' · Nonius '+(1000/res)+' garis':res===1?' · Dengan nonius':' · 50 divisi putar');
    $('precisionSelect').append(o);
  }
  $('precisionSelect').value=state.res;$('partSelect').value=state.part;
  $('rangeInput').max=mm(tool.capacity);$('rangeInput').min=mm(partSize(state.part,state.tool,state.res));$('rangeInput').step=mm(state.res);$('rangeMax').textContent=mm(tool.capacity)+' mm';
  $('measureLabel').textContent=cal?'Bukaan rahang':'Bukaan spindle';$('rangeLabel').textContent=cal?'Geser rahang':'Putar thimble (setel bukaan)';
  $('minusFine').textContent='−'+precisionLabel();$('plusFine').textContent='+'+precisionLabel();$('mobileMinusValue').textContent=$('mobilePlusValue').textContent=precisionLabel();
  const coarse=cal?1000:500;$('minusCoarse').textContent='−'+String(mm(coarse)).replace('.',',');$('plusCoarse').textContent='+'+String(mm(coarse)).replace('.',',');
  $('scaleSubtitle').textContent=cal?'Baca skala utama dan skala nonius.':state.res===1?'Baca skala utama, skala putar, dan nonius.':'Baca skala utama dan skala putar.';
  $('scaleLegend').children[1].lastChild.textContent=cal?'Skala nonius':state.res===1?'Skala putar / nonius':'Skala putar';
  $('toolDescription').textContent=cal?'Mengukur dimensi luar benda dengan rahang tetap dan rahang gerak. Model ini menggunakan skala metrik.':'Mengukur ketebalan atau diameter luar benda dengan spindle yang bergerak melalui ulir presisi.';
  for(const btn of document.querySelectorAll('[data-tool]')){const active=btn.dataset.tool===state.tool;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',active);}
  if(rebuild&&view){view.setTool(state.tool,state.res);view.setValue(state.value);view.setPart(state.part);}
  update();
}
function setMode(mode){
  if(mode===state.mode)return;
  state.mode=mode;state.answered=false;state.part='none';
  for(const b of document.querySelectorAll('[data-mode]')){let active=b.dataset.mode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);}
  $('learnControls').hidden=!isLearn();$('partField').hidden=!isLearn();$('quizControls').hidden=isLearn();$('moveBtn').disabled=!isLearn()||webglUnavailable;$('resetBtn').textContent=isLearn()?'Reset':'Ulang soal';
  if(mode==='quiz'){state.question=1;selectView('orbit');newQuestion(false);}else{state.value=quantize(TOOLS[state.tool].defaultValue,state.res,0,capacity());selectView('move');}
  configure(false);
}
function selectView(mode){
  if(mode==='move'&&!isLearn())return;
  const move=mode==='move';
  $('moveBtn').classList.toggle('selected',move);$('orbitBtn').classList.toggle('selected',!move);$('moveBtn').setAttribute('aria-pressed',move);$('orbitBtn').setAttribute('aria-pressed',!move);
  $('stageHint').textContent=move?(state.tool==='caliper'?'Geser model ke kiri atau kanan untuk menggerakkan rahang.':'Geser model untuk mengatur spindle; thimble berputar otomatis.'):'Seret untuk memutar sudut pandang. Cubit layar atau gunakan +/− untuk zoom.';
  if(!isLearn())$('stageHint').textContent='Bukaan alat terkunci untuk latihan. Putar atau zoom model untuk melihat skala.';
  view?.setMode(mode);
}
function changeInstrument(tool){
  if(state.tool===tool)return;state.tool=tool;state.res=TOOLS[tool].defaultResolution;state.part='none';
  if(isLearn()){state.value=TOOLS[tool].defaultValue;state.answered=false;}else newQuestion(true);
  configure();selectView(isLearn()?'move':'orbit');
}
function changeRes(res){
  if(!TOOLS[state.tool].resolutions.includes(res))return;state.res=res;
  if(isLearn())state.value=quantize(state.value,res,partSize(state.part,state.tool,res),capacity());else newQuestion(true);
  configure();
}
function adjustment(delta){if(isLearn())setValue(state.value+delta);}
function submitAnswer(e){
  e.preventDefault();if(isLearn()||state.answered)return;
  const ans=parseAnswer($('answerInput').value),feedback=$('feedback');
  if(ans===null||ans<0||ans>capacity()){
    feedback.hidden=false;feedback.className='feedback incorrect';feedback.textContent='Masukkan angka dalam mm, antara 0 dan '+mm(capacity())+' (contoh: 12,35).';return;
  }
  const correct=ans===state.value;state.answered=true;stats.attempts++;if(correct)stats.correct++;
  try{localStorage.setItem(key,JSON.stringify(stats));}catch{}
  feedback.hidden=false;feedback.className='feedback '+(correct?'correct':'incorrect');
  feedback.textContent=correct?'Benar! Hasil pengukuran '+valueText()+' mm.':'Belum tepat. Hasil pengukuran '+valueText()+' mm. Perhatikan penjumlahan skala di bawah.';
  $('answerInput').disabled=true;$('checkBtn').disabled=true;$('checkBtn').textContent='Jawaban tercatat';updateStats();update();
}
function toggleScale(){state.scaleZoom=!state.scaleZoom;scale.setZoom(state.scaleZoom);$('scaleZoomBtn').textContent=state.scaleZoom?'Perkecil':'Perbesar';$('scaleZoomBtn').setAttribute('aria-pressed',state.scaleZoom);}

function dialog(title,html){
  $('dialogTitle').textContent=title;$('dialogContent').innerHTML=html;
  if(typeof $('helpDialog').showModal==='function')$('helpDialog').showModal();else $('helpDialog').setAttribute('open','');
}
function showHelp(){dialog('Panduan penggunaan','<ol><li>Pilih <strong>Jangka sorong</strong> atau <strong>Mikrometer</strong>, lalu pilih resolusinya.</li><li>Mode <strong>Belajar</strong>: geser model atau slider. Gunakan tombol +/− untuk pengaturan halus. Pilih benda ukur dan rapatkan alat ke benda.</li><li>Perbesar skala untuk membaca garis-garis ukur. Garis berwarna hijau menuntun pembacaan; hasil dan perhitungannya ada pada panel Cara membaca.</li><li>Mode <strong>Latihan</strong>: baca skala yang ditampilkan tanpa hasil langsung. Ketik jawaban dalam mm, periksa, lalu lanjutkan ke soal berikutnya.</li><li>Gunakan <strong>Putar 3D</strong> untuk melihat model dari sudut berbeda, tombol +/− atau cubitan untuk zoom, dan Tampak depan untuk kembali. Pada komputer, tombol panah kiri/kanan saat fokus di model mengatur bukaan.</li><li>Tombol Layar penuh memperluas ruang praktik. Jika browser tidak mendukung layar penuh, tampilan fokus tetap tersedia.</li></ol><p>Resolusi adalah nilai skala terkecil yang dapat dibaca. Akurasi alat fisik juga dipengaruhi kalibrasi, gaya ukur, suhu, dan teknik penggunaan.</p>');}
function showParts(){
  if(state.tool==='caliper')dialog('Bagian jangka sorong','<ul><li><strong>Rahang tetap:</strong> acuan pengukuran dimensi luar.</li><li><strong>Rahang gerak:</strong> digeser sampai menyentuh benda.</li><li><strong>Rahang dalam:</strong> untuk diameter bagian dalam (ditampilkan pada model; latihan ini berfokus pada pengukuran luar).</li><li><strong>Skala utama:</strong> membaca milimeter utuh.</li><li><strong>Skala nonius:</strong> membaca pecahan milimeter. Ketelitian 0,1 mm = 10 divisi; 0,05 mm = 20; 0,02 mm = 50.</li><li><strong>Sekrup pengunci dan rol ibu jari:</strong> membantu menahan dan menggerakkan rahang.</li></ul><p>Periksa nol alat, letakkan benda tegak terhadap rahang, baca skala tanpa sudut pandang miring. Batang pengukur kedalaman tidak disimulasikan pada versi ini.</p>');
  else dialog('Bagian mikrometer sekrup','<ul><li><strong>Rangka (frame):</strong> menopang alat.</li><li><strong>Landasan (anvil):</strong> permukaan ukur tetap.</li><li><strong>Spindle:</strong> permukaan ukur yang bergerak.</li><li><strong>Sleeve:</strong> skala utama dalam mm dan 0,5 mm.</li><li><strong>Thimble:</strong> skala putar 50 divisi × 0,01 mm; satu putaran = 0,5 mm.</li><li><strong>Nonius mikrometer:</strong> 10 garis untuk pembacaan hingga 0,001 mm.</li><li><strong>Ratchet:</strong> membantu pengaturan gaya ukur pada alat fisik.</li></ul><p>Periksa titik nol, jepit benda dengan gaya ukur ringan, baca skala utama lalu skala putar. Untuk tipe nonius, tambahkan nilai garis nonius yang berimpit.</p>');
}
let fallbackFull=false;
function updateFullscreen(){const active=!!document.fullscreenElement||fallbackFull;document.body.classList.toggle('immersive',active);$('fullscreenBtn').setAttribute('aria-pressed',active);$('fullscreenBtn').setAttribute('aria-label',active?'Keluar layar penuh':'Layar penuh');$('fullscreenLabel').textContent=active?'Keluar':'Layar penuh';}
async function toggleFullscreen(){
  if(document.fullscreenElement){await document.exitFullscreen();return;}
  if(fallbackFull){fallbackFull=false;updateFullscreen();return;}
  if(document.documentElement.requestFullscreen){try{await document.documentElement.requestFullscreen();return;}catch{}}
  fallbackFull=true;updateFullscreen();notify('Mode fokus aktif. Tekan tombol layar penuh lagi untuk keluar.');
}
let toastTimer;
function notify(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3400);}

for(const b of document.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>changeInstrument(b.dataset.tool));
for(const b of document.querySelectorAll('[data-mode]'))b.addEventListener('click',()=>setMode(b.dataset.mode));
$('precisionSelect').addEventListener('change',e=>changeRes(Number(e.target.value)));
$('partSelect').addEventListener('change',e=>{state.part=e.target.value;const p=partSize(state.part,state.tool,state.res);state.value=Math.max(state.value,p);configure(false);});
$('rangeInput').addEventListener('input',e=>setValue(Number(e.target.value)*1000));
$('mobileMinus').addEventListener('click',()=>adjustment(-state.res));$('mobilePlus').addEventListener('click',()=>adjustment(state.res));
$('minusFine').addEventListener('click',()=>adjustment(-state.res));$('plusFine').addEventListener('click',()=>adjustment(state.res));
$('minusCoarse').addEventListener('click',()=>adjustment(state.tool==='caliper'?-1000:-500));$('plusCoarse').addEventListener('click',()=>adjustment(state.tool==='caliper'?1000:500));
$('measurePartBtn').addEventListener('click',()=>setValue(partSize(state.part,state.tool,state.res)));
$('resetBtn').addEventListener('click',()=>{if(!isLearn()){newQuestion();return;}state.part='none';state.value=0;configure(false);view?.front();});
$('answerForm').addEventListener('submit',submitAnswer);$('nextBtn').addEventListener('click',()=>newQuestion());
$('moveBtn').addEventListener('click',()=>selectView('move'));$('orbitBtn').addEventListener('click',()=>selectView('orbit'));
$('frontBtn').addEventListener('click',()=>view?.front());$('zoomIn').addEventListener('click',()=>view?.changeZoom(1.2));$('zoomOut').addEventListener('click',()=>view?.changeZoom(1/1.2));
$('scaleZoomBtn').addEventListener('click',toggleScale);
$('scene').addEventListener('keydown',e=>{if(isLearn()&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();adjustment((e.key==='ArrowRight'?1:-1)*(e.shiftKey?1000:state.res));}});
$('helpBtn').addEventListener('click',showHelp);$('partsBtn').addEventListener('click',showParts);
$('closeDialog').addEventListener('click',()=>{if($('helpDialog').close)$('helpDialog').close();else $('helpDialog').removeAttribute('open');});
$('helpDialog').addEventListener('click',e=>{if(e.target===$('helpDialog'))$('helpDialog').close?.();});
$('fullscreenBtn').addEventListener('click',toggleFullscreen);document.addEventListener('fullscreenchange',updateFullscreen);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&fallbackFull){fallbackFull=false;updateFullscreen();}});

configure(false);updateStats();selectView('move');
// The scale and tests remain usable even when WebGL is unsupported.
try{
  const {InstrumentView}=await import('./model.js');
  view=new InstrumentView($('scene'),v=>setValue(v));view.setTool(state.tool,state.res);view.setValue(state.value);view.setPart(state.part);selectView(isLearn()?'move':'orbit');
}catch(error){
  webglUnavailable=true;console.warn('Model 3D tidak dapat dimuat:',error);$('webglMessage').hidden=false;for(const id of ['moveBtn','orbitBtn','frontBtn','zoomIn','zoomOut'])$(id).disabled=true;
}
$('loadingScene').hidden=true;
