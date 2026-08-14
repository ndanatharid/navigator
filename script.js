const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const startBtn = document.getElementById("startBtn");
const recordBtn = document.getElementById("recordBtn");
const clearBtn = document.getElementById("clearBtn");
const flipBtn = document.getElementById("flipBtn");

const statusText = document.getElementById("statusText");
const statusDot = document.getElementById("statusDot");
const cameraMessage = document.getElementById("cameraMessage");
const recordTime = document.getElementById("recordTime");

let camera = null;
let stream = null;
let cameraStarted = false;
let recording = false;
let facingMode = "user";
let selectedEffect = "neon";
let trail = [];
let particles = [];
let mediaRecorder = null;
let recordedChunks = [];
let recordStart = 0;
let recordTimer = null;

// Inisialisasi MediaPipe Hands
const hands = new Hands({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.65,
  minTrackingConfidence: 0.65
});

hands.onResults(onResults);

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function onResults(results) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (facingMode === "user") {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  const videoRatio = results.image.width / results.image.height;
  const canvasRatio = width / height;
  let drawWidth, drawHeight, offsetX, offsetY;

  if (videoRatio > canvasRatio) {
    drawHeight = height;
    drawWidth = height * videoRatio;
    offsetX = (width - drawWidth) / 2;
    offsetY = 0;
  } else {
    drawWidth = width;
    drawHeight = width / videoRatio;
    offsetX = 0;
    offsetY = (height - drawHeight) / 2;
  }

  ctx.drawImage(results.image, offsetX, offsetY, drawWidth, drawHeight);
  ctx.restore();

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    const hand = results.multiHandLandmarks[0];
    const finger = hand[8]; // Ujung telunjuk

    let x = finger.x * width;
    let y = finger.y * height;

    if (facingMode === "user") {
      x = width - x;
    }

    addTrail(x, y);
    drawTrackingPoint(x, y);
  }

  drawTrail();
  drawParticles();
}

function addTrail(x, y) {
  trail.push({ x, y, life: 1 });
  if (trail.length > 45) trail.shift();

  if (selectedEffect === "particle" || selectedEffect === "fire") {
    for (let i = 0; i < 2; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - .5) * 2,
        vy: (Math.random() - .5) * 2,
        life: 1,
        size: Math.random() * 4 + 2
      });
    }
  }
}

function drawTrackingPoint(x, y) {
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 28);
  glow.addColorStop(0, "rgba(0,255,179,.8)");
  glow.addColorStop(1, "rgba(0,255,179,0)");

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrail() {
  if (trail.length < 2) return;
  ctx.save();

  if (selectedEffect === "neon") {
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#00ffb3";
    ctx.strokeStyle = "#00ffb3";
    ctx.beginPath();
    trail.forEach((p, index) => {
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  } else if (selectedEffect === "rainbow") {
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowBlur = 14;
    for (let i = 1; i < trail.length; i++) {
      const p1 = trail[i - 1];
      const p2 = trail[i];
      const hue = (i / trail.length) * 300 + performance.now() / 10;
      ctx.strokeStyle = `hsl(${hue % 360},100%,60%)`;
      ctx.shadowColor = `hsl(${hue % 360},100%,60%)`;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  } else if (selectedEffect === "line") {
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "white";
    ctx.beginPath();
    trail.forEach((p, index) => {
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  } else if (selectedEffect === "fire") {
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.shadowBlur = 25;
    ctx.shadowColor = "#ff4500";
    ctx.strokeStyle = "#ff6a00";
    ctx.beginPath();
    trail.forEach((p, index) => {
      if (index === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }

  ctx.restore();

  trail.forEach(p => { p.life -= .025; });
  trail = trail.filter(p => p.life > 0);
}

function drawParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= .035;

    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.shadowBlur = 15;
    if (selectedEffect === "fire") {
      ctx.fillStyle = "#ff6a00";
      ctx.shadowColor = "#ff4500";
    } else {
      ctx.fillStyle = "#00ffb3";
      ctx.shadowColor = "#00ffb3";
    }

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

async function startCamera() {
  try {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: facingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 60 }
      },
      audio: true
    });

    video.srcObject = stream;
    await video.play();
    cameraStarted = true;

    cameraMessage.style.display = "none";
    statusText.textContent = "HAND TRACKING ON";
    statusDot.classList.add("active");
    startBtn.textContent = "KAMERA AKTIF";

    if (camera) {
      camera.stop();
    }

    camera = new Camera(video, {
      onFrame: async () => {
        await hands.send({ image: video });
      },
      width: 1280,
      height: 720
    });

    camera.start();

  } catch (error) {
    console.error(error);
    alert("Kamera tidak dapat diakses. Pastikan Anda memberikan izin kamera dan menjalankan aplikasi melalui Localhost atau HTTPS.");
  }
}

startBtn.addEventListener("click", startCamera);

flipBtn.addEventListener("click", async () => {
  if (!cameraStarted) return;
  facingMode = facingMode === "user" ? "environment" : "user";
  await startCamera();
});

clearBtn.addEventListener("click", () => {
  trail = [];
  particles = [];
});

document.querySelectorAll(".effect").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".effect").forEach(btn => btn.classList.remove("active"));
    button.classList.add("active");
    selectedEffect = button.dataset.effect;
  });
});

recordBtn.addEventListener("click", () => {
  if (!cameraStarted) {
    alert("Nyalakan kamera terlebih dahulu.");
    return;
  }
  if (!recording) {
    startRecording();
  } else {
    stopRecording();
  }
});

function startRecording() {
  recordedChunks = [];
  const canvasStream = canvas.captureStream(30);

  if (stream) {
    stream.getAudioTracks().forEach(track => {
      canvasStream.addTrack(track);
    });
  }

  let mimeType = "video/webm;codecs=vp9";
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = "video/webm";
  }

  mediaRecorder = new MediaRecorder(canvasStream, { mimeType });

  mediaRecorder.ondataavailable = event => {
    if (event.data.size > 0) {
      recordedChunks.push(event.data);
    }
  };

  mediaRecorder.onstop = saveRecording;
  mediaRecorder.start();

  recording = true;
  recordBtn.classList.add("recording");
  recordTime.style.display = "block";
  recordStart = Date.now();
  recordTimer = setInterval(updateRecordTime, 1000);
}

function stopRecording() {
  if (!mediaRecorder) return;
  mediaRecorder.stop();
  recording = false;
  recordBtn.classList.remove("recording");
  recordTime.style.display = "none";
  clearInterval(recordTimer);
}

function updateRecordTime() {
  const seconds = Math.floor((Date.now() - recordStart) / 1000);
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const sec = (seconds % 60).toString().padStart(2, "0");
  recordTime.textContent = `● REC ${minutes}:${sec}`;
}

function saveRecording() {
  const blob = new Blob(recordedChunks, { type: "video/webm" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `motion-${Date.now()}.webm`;
  a.click();
  URL.revokeObjectURL(url);
}

