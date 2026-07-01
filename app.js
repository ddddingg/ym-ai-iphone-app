const $ = (q, root=document) => root.querySelector(q);
const $$ = (q, root=document) => [...root.querySelectorAll(q)];
const screens = $$('.screen');
const title = $('#screenTitle');
const tabs = $$('.tab');
const openers = $$('[data-open]');
const toast = $('#toast');
const mpStatus = $('#mpStatus');
const settingMP = $('#settingMP');
const photoInput = $('#photoInput');
const cameraStage = $('#cameraStage');
const uploadedImage = $('#uploadedImage');
const cameraVideo = $('#cameraVideo');
const meshCanvas = $('#meshCanvas');
const miniCanvas = $('#miniCanvas');
const cameraBtn = $('#cameraBtn');
const analyzeBtn = $('#analyzeBtn');
const compareStage = $('#compareStage');
const beforeImg = $('#beforeImg');
const afterImg = $('#afterImg');
const compareSlider = $('#compareSlider');
const afterLayer = $('#afterLayer');
const splitLine = $('#splitLine');
const intensity = $('#intensity');
const intensityText = $('#intensityText');
const projectScroll = $('#projectScroll');
const selectedProject = $('#selectedProject');
const planProject = $('#planProject');
const planPrice = $('#planPrice');
const patientList = $('#patientList');
const addPatient = $('#addPatient');
const copyReport = $('#copyReport');
const exportReport = $('#exportReport');
const saveDraft = $('#saveDraft');

const state = {
  mpMode:'checking', faceMesh:null, cameraStream:null, processing:false, raf:null,
  lastImage:null, landmarks:null, selectedProject:'超声炮 · 轮廓紧致', selectedPrice:'¥ 8,800 - 12,800',
  patients: loadPatients(), activePatientId:null
};
state.activePatientId = state.patients[0]?.id || null;

function loadPatients(){
  const fallback = [
    {id:'p1',name:'王女士',age:38,issue:'法令纹 / 下颌线 / 泪沟',time:'14:30',status:'待方案'},
    {id:'p2',name:'李女士',age:32,issue:'苹果肌 / 轮廓提升',time:'16:00',status:'复诊'},
    {id:'p3',name:'陈女士',age:45,issue:'眼周 / 皮肤松弛',time:'明日',status:'待采集'}
  ];
  try { return JSON.parse(localStorage.getItem('yc_patients_v21')) || fallback; } catch { return fallback; }
}
function savePatients(){ localStorage.setItem('yc_patients_v21', JSON.stringify(state.patients)); }
function activePatient(){ return state.patients.find(p=>p.id===state.activePatientId) || state.patients[0]; }
function showToast(msg){ toast.textContent = msg; toast.classList.add('show'); setTimeout(()=>toast.classList.remove('show'), 1800); }

function openScreen(id){
  screens.forEach(s => s.classList.toggle('active', s.id === id));
  const active = document.getElementById(id);
  title.textContent = active?.dataset.title || '颜策 AI';
  tabs.forEach(t => t.classList.toggle('active', t.dataset.open === id));
  if(id === 'capture') setTimeout(()=>drawCurrentMesh(meshCanvas), 60);
  if(id === 'analysis') setTimeout(()=>{ renderObservations(); drawCurrentMesh(miniCanvas, true); }, 60);
}
openers.forEach(btn => btn.addEventListener('click', () => openScreen(btn.dataset.open)));

function renderPatients(){
  patientList.innerHTML = state.patients.map((p,i)=>`<article class="patient-row ${p.id===state.activePatientId?'active-row':''}" data-patient="${p.id}"><div class="patient-photo ${i===1?'p2':i===2?'p3':''}"></div><div><b>${p.name}</b><span>${p.age}岁 · ${p.issue}</span></div><em>${p.status}</em></article>`).join('');
  $('#todayCount').textContent = state.patients.length;
  $('#readyCount').textContent = state.patients.filter(p=>p.status.includes('方案')).length || 1;
  updateReportPatient();
}
patientList.addEventListener('click', e=>{
  const row = e.target.closest('[data-patient]'); if(!row) return;
  state.activePatientId = row.dataset.patient; renderPatients(); showToast('已切换患者档案');
});
addPatient.addEventListener('click', ()=>{
  const n = state.patients.length + 1;
  const p = {id:'p'+Date.now(), name:`新患者${n}`, age:36, issue:'待填写主诉 / 初诊咨询', time:'待约', status:'待采集'};
  state.patients.unshift(p); state.activePatientId = p.id; savePatients(); renderPatients(); showToast('已新建本地患者档案');
});

async function initMediaPipe(){
  setMPStatus('checking');
  await new Promise(r=>setTimeout(r, 500));
  if(!window.FaceMesh){ setMPStatus('fallback'); return; }
  try{
    state.faceMesh = new FaceMesh({ locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}` });
    state.faceMesh.setOptions({ maxNumFaces:1, refineLandmarks:true, minDetectionConfidence:.55, minTrackingConfidence:.55 });
    state.faceMesh.onResults(onMPResults);
    setMPStatus('ready');
  }catch(err){ console.warn(err); setMPStatus('fallback'); }
}
function setMPStatus(mode){
  state.mpMode = mode; mpStatus.classList.remove('ready','fallback');
  if(mode==='ready'){ mpStatus.textContent='FaceMesh 已接入'; mpStatus.classList.add('ready'); settingMP.textContent='可用'; }
  else if(mode==='fallback'){ mpStatus.textContent='演示点位'; mpStatus.classList.add('fallback'); settingMP.textContent='演示兜底'; }
  else { mpStatus.textContent='算法检测中'; settingMP.textContent='检测中'; }
}
function onMPResults(results){
  if(results.multiFaceLandmarks && results.multiFaceLandmarks[0]){
    state.landmarks = results.multiFaceLandmarks[0].map(p=>({x:p.x,y:p.y,z:p.z||0}));
    updateMetrics(true); drawCurrentMesh(meshCanvas); drawCurrentMesh(miniCanvas, true);
  } else { fallbackAnalyze('未检测到完整面部，已使用演示点位'); }
  state.processing = false;
}
function fallbackLandmarks(){
  const pts=[]; const cx=.5, cy=.46, rx=.255, ry=.31;
  for(let r=.18;r<=1.02;r+=.12){
    const count=Math.round(18+r*26);
    for(let i=0;i<count;i++){
      const a=Math.PI*2*i/count;
      const x=cx+Math.cos(a)*rx*r*(.94+Math.pow(Math.abs(Math.cos(a)),1.8)*.03);
      const y=cy+Math.sin(a)*ry*r*(1.06-Math.pow(Math.abs(Math.cos(a)),1.8)*.03);
      if(y>cy-ry*.9&&y<cy+ry*.96) pts.push({x,y,z:0});
    }
  }
  const f=[[.405,.425],[.448,.418],[.552,.418],[.595,.425],[.5,.49],[.482,.55],[.518,.55],[.44,.64],[.5,.67],[.56,.64]];
  f.forEach(([x,y])=>pts.push({x,y,z:0,feature:true}));
  return pts;
}
function fallbackAnalyze(msg='已使用离线演示点位'){
  state.landmarks = fallbackLandmarks(); updateMetrics(false); drawCurrentMesh(meshCanvas); drawCurrentMesh(miniCanvas,true); showToast(msg);
}
function updateMetrics(real){
  const q = real ? 94 : 89;
  $('#meshQuality').textContent = `${q}% · ${real ? '真实识别点位' : '演示点位可用于路演'}`;
  $('#qualityNumber').textContent = q;
  $('#qualityRing').style.background = `conic-gradient(var(--ok) 0 ${q}%,#e5e7eb ${q}% 100%)`;
  $('#mSym').textContent = real ? '86' : '82'; $('#mJaw').textContent = real ? '72' : '68'; $('#mTired').textContent = real ? '61' : '64';
  $('#wf2').classList.add('on');
}
function canvasRect(canvas){
  const rect = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(10, Math.round(rect.width*dpr)); canvas.height = Math.max(10, Math.round(rect.height*dpr));
  return {w:canvas.width,h:canvas.height,dpr};
}
function drawCurrentMesh(canvas, mini=false){
  if(!canvas) return; const {w,h}=canvasRect(canvas); const ctx=canvas.getContext('2d'); ctx.clearRect(0,0,w,h);
  const pts = state.landmarks || fallbackLandmarks();
  const scaleY = mini ? .94 : 1; const offsetY = mini ? h*.03 : 0;
  ctx.lineWidth = Math.max(1, w/430); ctx.strokeStyle = mini ? 'rgba(255,255,255,.28)' : 'rgba(16,168,117,.34)'; ctx.fillStyle = mini ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.92)';
  const p2 = pts.map(p=>[p.x*w, p.y*h*scaleY+offsetY, p.feature]);
  const lines = [[10,20],[18,34],[26,46],[38,58],[50,70],[64,88],[80,103],[96,118],[120,140],[145,165],[170,190]];
  lines.forEach(([a,b])=>{ if(p2[a]&&p2[b]){ctx.beginPath();ctx.moveTo(p2[a][0],p2[a][1]);ctx.lineTo(p2[b][0],p2[b][1]);ctx.stroke();} });
  p2.forEach((p,i)=>{ ctx.beginPath(); ctx.arc(p[0],p[1], p[2]?3.4:2.05,0,Math.PI*2); ctx.fill(); });
}
async function analyzeCurrentImage(){
  $('#wf1').classList.add('on');
  if(state.mpMode==='ready' && state.faceMesh){
    try{
      state.processing = true;
      const src = cameraStage.classList.contains('has-video') ? cameraVideo : uploadedImage;
      await state.faceMesh.send({image:src});
    }catch(err){ console.warn(err); fallbackAnalyze('真实识别不可用，已切换演示点位'); }
  } else fallbackAnalyze();
}

photoInput.addEventListener('change', e=>{
  const file = e.target.files && e.target.files[0]; if(!file) return;
  stopCamera(); const url = URL.createObjectURL(file); state.lastImage = url;
  uploadedImage.src = url; beforeImg.src = url; afterImg.src = url;
  cameraStage.classList.add('has-image'); compareStage.classList.add('has-image');
  $('#alignTip').textContent = '照片已加载，正在识别点位';
  uploadedImage.onload = () => analyzeCurrentImage();
  $('#wf1').classList.add('on'); setTimeout(()=>openScreen('analysis'), 700);
});

cameraBtn.addEventListener('click', async ()=>{
  if(state.cameraStream){ stopCamera(); return; }
  try{
    const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user', width:{ideal:720}, height:{ideal:960}}, audio:false});
    state.cameraStream = stream; cameraVideo.srcObject = stream; await cameraVideo.play();
    cameraStage.classList.add('has-video'); cameraStage.classList.remove('has-image'); cameraBtn.textContent='关闭相机'; $('#alignTip').textContent='相机已打开，自动跟踪中';
    loopCameraAnalyze();
  }catch(err){ console.warn(err); fallbackAnalyze('相机权限不可用，已进入演示识别'); }
});
function stopCamera(){
  if(state.raf) cancelAnimationFrame(state.raf);
  if(state.cameraStream) state.cameraStream.getTracks().forEach(t=>t.stop());
  state.cameraStream=null; state.raf=null; cameraBtn.textContent='打开相机'; cameraStage.classList.remove('has-video');
}
let lastFrame = 0;
function loopCameraAnalyze(t=0){
  if(!state.cameraStream) return;
  if(t-lastFrame>650 && !state.processing){ lastFrame=t; analyzeCurrentImage(); }
  state.raf = requestAnimationFrame(loopCameraAnalyze);
}
analyzeBtn.addEventListener('click', analyzeCurrentImage);

function setCompare(v){ afterLayer.style.width=`${v}%`; splitLine.style.left=`${v}%`; }
compareSlider.addEventListener('input', e => setCompare(e.target.value)); setCompare(compareSlider.value);
intensity.addEventListener('input', e=>{
  const val=+e.target.value; intensityText.textContent=`${val}%`; $('#wf3').classList.add('on');
  const lift=1+(val-50)/500; afterLayer.style.filter=`saturate(${1.05+val/650}) contrast(${1.02+val/1100}) brightness(${1.02+val/1500})`; afterLayer.style.transform=`scale(${lift}) translateY(${-(val-50)/180}px)`; afterLayer.style.transformOrigin='50% 35%';
});
projectScroll.addEventListener('click', e=>{
  const chip=e.target.closest('.chip'); if(!chip) return;
  $$('.chip',projectScroll).forEach(c=>c.classList.remove('active')); chip.classList.add('active');
  state.selectedProject=chip.dataset.project; state.selectedPrice=chip.dataset.price;
  selectedProject.textContent=state.selectedProject; planProject.textContent=state.selectedProject; planPrice.textContent=state.selectedPrice;
  $('#reportMainProject').textContent = state.selectedProject + ' 组合方案'; $('#reportPrice').textContent = state.selectedPrice;
});
function renderObservations(){
  const list = [
    ['轮廓线', '下颌缘清晰度偏弱，优先沟通紧致提升，视觉收益更直接。'],
    ['凹陷纹路', '泪沟和法令纹建议轻量补充，避免一次性过量造成僵硬感。'],
    ['成交表达', '使用“精神、自然、年轻感”替代“变脸、重塑五官”等高风险表达。']
  ];
  $('#observationList').innerHTML = list.map((x,i)=>`<article class="obs"><strong>0${i+1}</strong><div><b>${x[0]}</b><span>${x[1]}</span></div></article>`).join('');
}
function updateReportPatient(){
  const p=activePatient(); if(!p) return; $('#reportPatient').textContent = `${p.name} · ${p.age}岁`; }
copyReport.addEventListener('click', async()=>{
  const text=$('#scriptText').value.trim(); try{ await navigator.clipboard.writeText(text); copyReport.textContent='已复制'; showToast('话术已复制'); }catch{ showToast('复制失败，可手动选择文本'); }
  setTimeout(()=>copyReport.textContent='复制', 1200);
});
saveDraft.addEventListener('click',()=>{ $('#wf4').classList.add('on'); showToast('方案草稿已保存到本机'); });
exportReport.addEventListener('click',()=>{
  $('#wf4').classList.add('on');
  const p=activePatient(); const html = `<!doctype html><meta charset="utf-8"><title>颜策AI咨询报告</title><style>body{font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',Arial;padding:28px;line-height:1.7;color:#111827}h1{letter-spacing:-.04em}.card{border:1px solid #eee;border-radius:18px;padding:18px;margin:14px 0}small{color:#777}</style><h1>自然抗衰咨询报告</h1><small>${new Date().toLocaleString()}</small><div class="card"><b>患者</b><p>${p.name} · ${p.age}岁 · ${p.issue}</p></div><div class="card"><b>首推方案</b><h2>${state.selectedProject}</h2><p>${$('#reportMainCopy').textContent}</p><strong>${state.selectedPrice}</strong></div><div class="card"><b>沟通话术</b><p>${$('#scriptText').value}</p></div><p>免责声明：本报告仅作咨询沟通与视觉演示，最终治疗方案需由执业医生面诊后确认。</p>`;
  const blob = new Blob([html], {type:'text/html;charset=utf-8'}); const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='yc-ai-consult-report.html'; a.click(); URL.revokeObjectURL(a.href); showToast('报告已导出，可打印为 PDF');
});

window.addEventListener('resize', ()=>{ drawCurrentMesh(meshCanvas); drawCurrentMesh(miniCanvas,true); });
if('serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{})); }
renderPatients(); renderObservations(); fallbackAnalyze('演示点位已准备'); initMediaPipe();
