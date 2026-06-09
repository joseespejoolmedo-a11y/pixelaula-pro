const els = {
  input: document.getElementById("videoInput"),
  video: document.getElementById("video"),
  canvas: document.getElementById("canvas"),
  viewer: document.getElementById("viewer"),
  scan: document.getElementById("scanBtn"),
  play: document.getElementById("playBtn"),
  pause: document.getElementById("pauseBtn"),
  prev: document.getElementById("prevFrameBtn"),
  next: document.getElementById("nextFrameBtn"),
  review: document.getElementById("reviewBtn"),
  seek: document.getElementById("seek"),
  current: document.getElementById("currentTime"),
  duration: document.getElementById("durationTime"),
  videoInfo: document.getElementById("videoInfo"),
  effect: document.getElementById("effect"),
  strength: document.getElementById("strength"),
  strengthLabel: document.getElementById("strengthLabel"),
  padding: document.getElementById("padding"),
  paddingLabel: document.getElementById("paddingLabel"),
  showBoxes: document.getElementById("showBoxes"),
  hideBoxesOnExport: document.getElementById("hideBoxesOnExport"),
  keepAudio: document.getElementById("keepAudio"),
  manual: document.getElementById("manualBtn"),
  undoMask: document.getElementById("undoMaskBtn"),
  clearMasks: document.getElementById("clearMasksBtn"),
  export: document.getElementById("exportBtn"),
  progress: document.getElementById("exportProgress"),
  download: document.getElementById("downloadLink"),
  status: document.getElementById("status"),
  facesCount: document.getElementById("facesCount"),
  manualCount: document.getElementById("manualCount"),
  quality: document.getElementById("qualityState"),
  manualOverlay: document.getElementById("manualOverlay"),
  installHelp: document.getElementById("installHelpBtn"),
  installDialog: document.getElementById("installDialog"),
  closeInstall: document.getElementById("closeInstallBtn")
};

const ctx = els.canvas.getContext("2d", { willReadFrequently:true });
let detector = null;
let objectUrl = null;
let detections = [];
let manualMasks = [];
let manualMode = false;
let drawing = false;
let start = null;
let rafId = null;
let detectTimer = null;
let exporting = false;
let exportHideBoxes = false;
let lastScanTime = 0;

function status(msg){ els.status.textContent = msg; }
function fmt(sec){
  if(!isFinite(sec)) return "00:00";
  const m = Math.floor(sec/60).toString().padStart(2,"0");
  const s = Math.floor(sec%60).toString().padStart(2,"0");
  return `${m}:${s}`;
}
function controls(on){
  [els.scan,els.play,els.pause,els.prev,els.next,els.review,els.seek,els.manual,els.undoMask,els.clearMasks,els.export]
    .forEach(x => x.disabled = !on);
}
function updateLabels(){
  const s = Number(els.strength.value);
  els.strengthLabel.textContent = s >= 28 ? "Muy fuerte" : s >= 18 ? "Fuerte" : "Medio";
  const p = Number(els.padding.value);
  els.paddingLabel.textContent = p >= 32 ? "Alto" : p >= 20 ? "Medio" : "Bajo";
}
els.strength.addEventListener("input", updateLabels);
els.padding.addEventListener("input", updateLabels);
updateLabels();

async function setupDetector(){
  if(detector) return;
  detector = new FaceDetection({
    locateFile: file => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
  });
  detector.setOptions({ model:"short", minDetectionConfidence:0.55 });
  detector.onResults(res => {
    detections = res.detections || [];
    els.facesCount.textContent = String(detections.length);
    els.quality.textContent = detections.length ? "Revisar" : "Sin caras";
  });
}

function resizeCanvas(){
  const w = els.video.videoWidth || 1280;
  const h = els.video.videoHeight || 720;
  if(els.canvas.width !== w || els.canvas.height !== h){
    els.canvas.width = w;
    els.canvas.height = h;
  }
}

function getBoxes(){
  const W = els.canvas.width, H = els.canvas.height;
  const pad = Number(els.padding.value) / 100;
  return detections.map(d => {
    const b = d.boundingBox;
    let w = b.width * W, h = b.height * H;
    let x = (b.xCenter * W) - w/2;
    let y = (b.yCenter * H) - h/2;
    x -= w * pad; y -= h * (pad + .08);
    w += w * pad * 2; h += h * (pad * 2 + .18);
    return clamp({x,y,w,h});
  });
}
function clamp(b){
  const W=els.canvas.width,H=els.canvas.height;
  const x=Math.max(0,b.x), y=Math.max(0,b.y);
  return {x,y,w:Math.max(0,Math.min(W-x,b.w)),h:Math.max(0,Math.min(H-y,b.h))};
}

function mask(box){
  if(box.w<3||box.h<3) return;
  const mode = els.effect.value;
  const strength = Number(els.strength.value);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(box.x+box.w/2, box.y+box.h/2, box.w/2, box.h/2, 0, 0, Math.PI*2);
  ctx.clip();

  if(mode === "solid"){
    ctx.fillStyle = "#000";
    ctx.fillRect(box.x,box.y,box.w,box.h);
  } else if(mode === "blur"){
    ctx.filter = `blur(${Math.max(14,strength)}px)`;
    ctx.drawImage(els.canvas, box.x, box.y, box.w, box.h, box.x, box.y, box.w, box.h);
    ctx.filter = "none";
  } else {
    const sw = Math.max(2, Math.floor(box.w / strength));
    const sh = Math.max(2, Math.floor(box.h / strength));
    const off = document.createElement("canvas");
    off.width = sw; off.height = sh;
    const o = off.getContext("2d");
    o.imageSmoothingEnabled = false;
    o.drawImage(els.canvas, box.x, box.y, box.w, box.h, 0, 0, sw, sh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, sw, sh, box.x, box.y, box.w, box.h);
    ctx.imageSmoothingEnabled = true;
  }
  ctx.restore();
}

function drawBoxes(boxes, color){
  if(exportHideBoxes) return;
  if(!els.showBoxes.checked) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(4, els.canvas.width/260);
  boxes.forEach(b => ctx.strokeRect(b.x,b.y,b.w,b.h));
  ctx.restore();
}

function draw(){
  if(els.video.videoWidth){
    resizeCanvas();
    ctx.drawImage(els.video,0,0,els.canvas.width,els.canvas.height);
    const boxes = getBoxes();
    boxes.forEach(mask);
    manualMasks.forEach(mask);
    drawBoxes(boxes, "rgba(20,164,77,.95)");
    drawBoxes(manualMasks, "rgba(242,183,5,.95)");
    if(els.video.duration){
      els.seek.value = Math.round((els.video.currentTime/els.video.duration)*1000);
      els.current.textContent = fmt(els.video.currentTime);
      if(exporting){
        els.progress.hidden = false;
        els.progress.value = Math.round((els.video.currentTime/els.video.duration)*100);
      }
    }
  }
  rafId = requestAnimationFrame(draw);
}

async function scan(){
  await setupDetector();
  if(!els.video.videoWidth) return;
  try{
    await detector.send({image: els.video});
    lastScanTime = els.video.currentTime;
    status(`Fotograma analizado. Caras detectadas: ${detections.length}`);
  }catch(e){
    status("No se pudo analizar este fotograma. Prueba con otro momento del vídeo.");
    console.warn(e);
  }
}

function startAutoScan(){
  stopAutoScan();
  detectTimer = setInterval(async () => {
    if(!els.video.paused && !els.video.ended && detector){
      try { await detector.send({image:els.video}); } catch(e){}
    }
  }, 90);
}
function stopAutoScan(){
  if(detectTimer){ clearInterval(detectTimer); detectTimer = null; }
}

els.input.addEventListener("change", async () => {
  const file = els.input.files?.[0];
  if(!file) return;
  if(objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  els.video.src = objectUrl;
  els.video.load();
  detections = [];
  manualMasks = [];
  els.download.hidden = true;
  els.progress.hidden = true;

  els.video.onloadedmetadata = async () => {
    resizeCanvas();
    controls(true);
    els.duration.textContent = fmt(els.video.duration);
    els.videoInfo.innerHTML = `
      <strong>${file.name}</strong><br>
      Duración: ${fmt(els.video.duration)} · Resolución: ${els.video.videoWidth}×${els.video.videoHeight}<br>
      Tamaño aproximado: ${(file.size/1024/1024).toFixed(1)} MB
    `;
    status("Vídeo cargado. Pulsa “Analizar fotograma” y revisa el resultado.");
    await setupDetector();
    await scan();
  };
});

els.scan.addEventListener("click", scan);
els.review.addEventListener("click", scan);

els.play.addEventListener("click", async () => {
  await setupDetector();
  await els.video.play();
  startAutoScan();
  status("Reproduciendo con anonimización en tiempo real.");
});
els.pause.addEventListener("click", () => {
  els.video.pause();
  stopAutoScan();
  status("Pausado. Puedes añadir máscaras manuales.");
});
els.prev.addEventListener("click", async () => {
  els.video.pause();
  els.video.currentTime = Math.max(0, els.video.currentTime - 1/25);
});
els.next.addEventListener("click", async () => {
  els.video.pause();
  els.video.currentTime = Math.min(els.video.duration || 0, els.video.currentTime + 1/25);
});
els.seek.addEventListener("input", () => {
  if(!els.video.duration) return;
  els.video.currentTime = (Number(els.seek.value)/1000)*els.video.duration;
});
els.video.addEventListener("seeked", () => scan());

function point(ev){
  const rect = els.canvas.getBoundingClientRect();
  const p = ev.touches ? ev.touches[0] : ev;
  return {
    x:(p.clientX-rect.left)*(els.canvas.width/rect.width),
    y:(p.clientY-rect.top)*(els.canvas.height/rect.height)
  };
}
function down(ev){
  if(!manualMode) return;
  ev.preventDefault();
  drawing = true;
  start = point(ev);
}
function move(ev){
  if(!manualMode || !drawing) return;
  ev.preventDefault();
  const p = point(ev);
  const x=Math.min(start.x,p.x), y=Math.min(start.y,p.y);
  const w=Math.abs(start.x-p.x), h=Math.abs(start.y-p.y);
  ctx.save();
  ctx.strokeStyle="rgba(242,183,5,.98)";
  ctx.lineWidth=8;
  ctx.strokeRect(x,y,w,h);
  ctx.restore();
}
function up(ev){
  if(!manualMode || !drawing) return;
  ev.preventDefault();
  drawing = false;
  const p = point(ev.changedTouches ? ev.changedTouches[0] : ev);
  const x=Math.min(start.x,p.x), y=Math.min(start.y,p.y);
  const w=Math.abs(start.x-p.x), h=Math.abs(start.y-p.y);
  if(w>25 && h>25){
    manualMasks.push(clamp({x,y,w,h}));
    els.manualCount.textContent = String(manualMasks.length);
    status("Máscara manual añadida. Reproduce unos segundos para comprobar.");
  }
  manualMode=false;
  els.manualOverlay.hidden = true;
  els.manual.textContent = "＋ Añadir máscara";
}
["mousedown","touchstart"].forEach(e => els.canvas.addEventListener(e, down, {passive:false}));
["mousemove","touchmove"].forEach(e => els.canvas.addEventListener(e, move, {passive:false}));
["mouseup","mouseleave","touchend"].forEach(e => els.canvas.addEventListener(e, up, {passive:false}));

els.manual.addEventListener("click", () => {
  manualMode = !manualMode;
  els.manualOverlay.hidden = !manualMode;
  els.manual.textContent = manualMode ? "Dibuja en el vídeo" : "＋ Añadir máscara";
  status(manualMode ? "Dibuja con dedo o Apple Pencil una zona sobre la cara." : "Modo manual desactivado.");
});
els.undoMask.addEventListener("click", () => {
  manualMasks.pop();
  els.manualCount.textContent = String(manualMasks.length);
  status("Última máscara manual eliminada.");
});
els.clearMasks.addEventListener("click", () => {
  manualMasks = [];
  els.manualCount.textContent = "0";
  status("Máscaras manuales limpiadas.");
});

async function exportVideo(){
  if(!els.video.src) return;
  await setupDetector();

  exporting = true;
  exportHideBoxes = els.hideBoxesOnExport.checked;
  els.progress.hidden = false;
  els.progress.value = 0;
  els.download.hidden = true;
  status("Exportando. Mantén PixelAula abierto y no bloquees el iPad.");

  const mimeOptions = [
    "video/mp4;codecs=h264",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm"
  ];
  const mimeType = mimeOptions.find(t => MediaRecorder.isTypeSupported(t)) || "";
  let stream;
  try{
    stream = els.canvas.captureStream(25);
  }catch(e){
    exporting = false;
    exportHideBoxes = false;
    status("Tu navegador no permite capturar el lienzo de vídeo. Prueba Safari actualizado o Chrome.");
    return;
  }

  if(els.keepAudio.checked && els.video.captureStream){
    try{
      const videoStream = els.video.captureStream();
      videoStream.getAudioTracks().forEach(track => stream.addTrack(track));
    }catch(e){ console.warn("Audio no añadido", e); }
  }

  let recorder;
  try{
    recorder = new MediaRecorder(stream, mimeType ? {mimeType} : undefined);
  }catch(e){
    exporting = false;
    exportHideBoxes = false;
    status("No se pudo iniciar la exportación. Prueba exportar sin sonido o usar otro navegador.");
    return;
  }

  const chunks = [];
  recorder.ondataavailable = ev => {
    if(ev.data && ev.data.size) chunks.push(ev.data);
  };
  recorder.onstop = () => {
    const isMp4 = mimeType.includes("mp4");
    const type = isMp4 ? "video/mp4" : "video/webm";
    const ext = isMp4 ? "mp4" : "webm";
    const blob = new Blob(chunks, {type});
    const url = URL.createObjectURL(blob);
    els.download.href = url;
    els.download.download = `pixelaula-video-anonimizado.${ext}`;
    els.download.hidden = false;
    exporting = false;
    exportHideBoxes = false;
    els.progress.value = 100;
    status(`Exportación terminada. Pulsa “Descargar resultado”. Formato: ${ext.toUpperCase()}`);
  };

  els.video.pause();
  els.video.currentTime = 0;
  await new Promise(resolve => {
    const done = () => { els.video.removeEventListener("seeked", done); resolve(); };
    els.video.addEventListener("seeked", done);
  });

  recorder.start(1000);
  await els.video.play();
  startAutoScan();

  const endHandler = () => {
    stopAutoScan();
    if(recorder.state !== "inactive") recorder.stop();
    els.video.removeEventListener("ended", endHandler);
  };
  els.video.addEventListener("ended", endHandler);
}

els.export.addEventListener("click", exportVideo);

els.installHelp.addEventListener("click", () => els.installDialog.showModal());
els.closeInstall.addEventListener("click", () => els.installDialog.close());

if("serviceWorker" in navigator){
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(console.warn);
  });
}

draw();