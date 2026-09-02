import './style.css';
import Matter from 'matter-js';

const Hands = window.Hands;
const Camera = window.Camera;
const drawConnectors = window.drawConnectors;
const drawLandmarks = window.drawLandmarks;
const HAND_CONNECTIONS = window.HAND_CONNECTIONS;

// --- Data Struktur Modul Pembelajaran ---
const learningModules = [
  {
    title: "Gaya Berat (w)",
    formula: "w = m ⋅ g",
    theory: "Gaya tarik bumi yang bekerja pada suatu benda bermassa. Selalu berarah ke pusat bumi.",
    instruction: "untuk menjatuhkan balok dari atas",
    getConclusion: () => `<p><strong>Kesimpulan:</strong> Gaya berat (w) selalu bekerja pada benda bermassa dan berarah vertikal ke bawah (ke pusat bumi). Besarnya dihitung dengan rumus <strong>w = m x g</strong>. Semakin besar massa benda, semakin besar gaya beratnya. Pada percobaan ini, balok dengan massa ${PHYS_M.toFixed(1)} kg memiliki gaya berat sebesar <strong>${PHYS_W.toFixed(1)} N</strong>.</p>`
  },
  {
    title: "Gaya Normal (N)",
    formula: "N = w (pada bidang datar)",
    theory: "Gaya sentuh yang bekerja tegak lurus terhadap bidang sentuh ketika dua benda bersentuhan.",
    instruction: "untuk mengangkat dan menjatuhkan balok ke lantai. Amati vektor N dan w.",
    getConclusion: () => `<p><strong>Kesimpulan:</strong> Gaya normal (N) adalah reaksi dari bidang sentuh terhadap benda. Pada bidang datar horizontal, besar gaya normal <strong>sama dengan</strong> gaya berat (N = w). Kedua gaya ini saling meniadakan sehingga resultan gaya vertikal (ΣFy = 0), artinya benda dalam keadaan <strong>setimbang</strong> secara vertikal. (N = ${PHYS_W.toFixed(1)} N).</p>`
  },
  {
    title: "Gaya Gesek (f)",
    formula: "f = μ ⋅ N",
    theory: "Gaya yang melawan arah gerak benda pada permukaan kasar.",
    instruction: "lalu geser balok ke kiri/kanan. Amati vektor gesek (f) melawan gerak.",
    getConclusion: () => `<p><strong>Kesimpulan:</strong> Gaya gesek kinetis (fk) muncul saat benda bergerak di atas permukaan kasar. Arahnya <strong>selalu berlawanan</strong> dengan arah gerak benda. Besar gaya gesek bergantung pada koefisien gesek (μ) dan gaya normal: <strong>fk = μ x N</strong>. Dengan μ = ${PHYS_MU.toFixed(2)} dan N = ${PHYS_W.toFixed(1)} N, gaya gesek = <strong>${(PHYS_MU * PHYS_W).toFixed(1)} N</strong>.</p>`
  },
  {
    title: "Gaya Tegangan Tali (T)",
    formula: "ΣF = T − w = m ⋅ a",
    theory: "Gaya pada tali yang tegang ketika digunakan untuk menarik atau menahan suatu benda.",
    instruction: "untuk menarik bandul ke samping. Lepaskan untuk mengayunkannya.",
    getConclusion: () => `<p><strong>Kesimpulan:</strong> Tegangan tali (T) bekerja sepanjang arah tali dan menjauhi benda yang digantung. Pada bandul diam, T = w = ${PHYS_W.toFixed(1)} N. Saat bandul berayun, tegangan tali <strong>berubah-ubah</strong> tergantung sudut (θ): T = w / cos(θ). Semakin besar sudut ayunan, semakin besar tegangan tali yang diperlukan.</p>`
  },
  {
    title: "Gaya Pegas (F)",
    formula: "F = −k ⋅ Δx",
    theory: "Gaya pemulih yang bekerja pada benda elastis ketika diregangkan atau ditekan.",
    instruction: "untuk meregangkan pegas. Lepaskan untuk melihat gaya pemulih.",
    getConclusion: () => `<p><strong>Kesimpulan:</strong> Gaya pegas (F) adalah gaya pemulih yang selalu berarah <strong>menuju posisi setimbang</strong>. Besarnya sebanding dengan simpangan (Δx) menurut Hukum Hooke: <strong>F = -k x Δx</strong>. Konstanta k yang Anda gunakan adalah ${PHYS_K.toFixed(1)} N/m. Semakin jauh pegas ditarik, semakin besar gaya pemulihnya.</p>`
  }
];

// --- State Variables ---
let currentModuleIndex = 0;
let simulationEngine = null;
let simulationRender = null;
let simulationRunner = null;
let interactiveBlock = null;
let moduleConstraint = null; // Track constraint so we can reference it

let camera = null;
let hands = null;

// Gesture State
let stableFingerCount = 0;
let fingerCountFrames = 0;
const STABLE_FRAMES_REQUIRED = 45; // ~1.5 sec to switch

// Physics Constants (Virtual Lab Values - All adjustable!)
let PHYS_M = 5.0; // kg
const PHYS_G = 9.8; // m/s^2
let PHYS_W = PHYS_M * PHYS_G; // N
let PHYS_MU = 0.3; // coefficient of friction
let PHYS_K = 20.0; // spring constant N/m

// Pinch Drag State
let isPinching = false;
let lastPinchY = 0;
let isDraggingBlock = false;
let isAdjustingParam = false;
let paramAdjustFeedback = ''; // Text shown on screen during adjustment

// Interaction Tracking (for showing conclusion)
let interactionFrames = 0;
const INTERACTION_THRESHOLD = 60; // ~2 seconds of pinch interaction to unlock conclusion
let conclusionShown = false;
let conclusionPanel = null;

// --- DOM Elements ---
const matterContainer = document.getElementById('matter-container');
const btnStartCamera = document.getElementById('btn-start-camera');
const startOverlay = document.getElementById('start-overlay');
const videoElement = document.getElementById('input-video');
const canvasElement = document.getElementById('output-canvas');
const canvasCtx = canvasElement?.getContext('2d');

const modCounter = document.getElementById('module-counter');
const modTitle = document.getElementById('module-title');
const modFormula = document.getElementById('module-formula');
const modTheory = document.getElementById('module-theory');
const modInstruct = document.getElementById('interaction-instruction');

const camStatus = document.getElementById('cam-status');
const gestureIntent = document.getElementById('gesture-intent');
const paramInstruct = document.getElementById('param-instruction');
const physicsDataContainer = document.getElementById('physics-data-container');
const resetBtn = document.getElementById('ar-reset-btn');

// ML Diagnostic Elements
const mlStatus = document.getElementById('ml-status');
const mlConfidence = document.getElementById('ml-confidence');
const mlFps = document.getElementById('ml-fps');
let lastFrameTime = Date.now();
let fpsArray = [];

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
  conclusionPanel = document.getElementById('conclusion-panel');
  btnStartCamera.addEventListener('click', initCamera);
  renderCurrentModule();
  setTimeout(initPhysics, 100);
});

function renderCurrentModule() {
  const mod = learningModules[currentModuleIndex];
  modCounter.textContent = `Modul ${currentModuleIndex + 1}/${learningModules.length}`;
  modTitle.innerHTML = mod.title;
  modFormula.innerHTML = mod.formula;
  modTheory.innerHTML = mod.theory;
  modInstruct.innerHTML = `<strong>Pinch (Cubit)</strong> ${mod.instruction}`;
  
  // Set parameter limit instruction text based on module
  if (paramInstruct) {
    if (currentModuleIndex === 0 || currentModuleIndex === 1 || currentModuleIndex === 3) {
      paramInstruct.innerHTML = `<strong>Pinch ruang kosong & geser ↑↓</strong> untuk ubah Massa (Batas: 1.0 - 50.0 kg).`;
    } else if (currentModuleIndex === 2) {
      paramInstruct.innerHTML = `<strong>Pinch ruang kosong & geser ↑↓</strong> untuk ubah Koef. Gesek μ (Batas: 0.05 - 1.0).`;
    } else if (currentModuleIndex === 4) {
      paramInstruct.innerHTML = `<strong>Pinch ruang kosong & geser ↑↓</strong> untuk ubah Konstanta Pegas k (Batas: 5.0 - 100.0 N/m).`;
    }
  }
  
  // Preload conclusion text but keep hidden
  const conclusionText = document.getElementById('conclusion-text');
  if (conclusionText) {
    conclusionText.innerHTML = mod.getConclusion();
  }
  
  // Hide conclusion when switching modules (must practice again)
  interactionFrames = 0;
  conclusionShown = false;
  if (conclusionPanel) conclusionPanel.classList.add('hidden');
}

// --- Physics Simulation (Matter.js) ---
const { Engine, Render, Runner, Bodies, Composite, Constraint, Events, Body } = Matter;

function initPhysics() {
  simulationEngine = Engine.create();
  
  simulationRender = Render.create({
    element: matterContainer,
    engine: simulationEngine,
    options: {
      width: window.innerWidth,
      height: window.innerHeight,
      wireframes: false,
      background: 'transparent',
      pixelRatio: window.devicePixelRatio
    }
  });

  Render.run(simulationRender);
  simulationRunner = Runner.create();
  Runner.run(simulationRunner, simulationEngine);

  window.addEventListener('resize', () => {
    simulationRender.canvas.width = window.innerWidth;
    simulationRender.canvas.height = window.innerHeight;
    setupPhysicsModule(); 
  });

  // Custom Rendering for Vectors
  Events.on(simulationRender, 'afterRender', drawVectors);

  setupPhysicsModule();
}

function drawVectors() {
  const ctx = simulationRender.context;
  if (!interactiveBlock) return;
  
  const pos = interactiveBlock.position;
  const w = window.innerWidth;
  const h = window.innerHeight;
  
  // Recalculate PHYS_W in case mass changed
  PHYS_W = parseFloat((PHYS_M * PHYS_G).toFixed(1));
  
  // Helper to draw arrow with label
  const drawArrow = (x, y, dx, dy, color, label, valueText) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();
    
    // Arrowhead
    const angle = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx - 15 * Math.cos(angle - Math.PI/6), y + dy - 15 * Math.sin(angle - Math.PI/6));
    ctx.lineTo(x + dx - 15 * Math.cos(angle + Math.PI/6), y + dy - 15 * Math.sin(angle + Math.PI/6));
    ctx.lineTo(x + dx, y + dy);
    ctx.fillStyle = color;
    ctx.fill();
    
    // Label with background for readability
    const text = `${label} = ${valueText}`;
    ctx.font = "bold 14px Courier New";
    const textWidth = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x + dx + 6, y + dy - 6, textWidth + 8, 20);
    ctx.fillStyle = color;
    ctx.fillText(text, x + dx + 10, y + dy + 10);
    ctx.restore();
  };

  // Draw current mass info near the block
  ctx.save();
  ctx.font = "bold 13px Outfit";
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(pos.x - 35, pos.y - 12, 70, 24);
  ctx.fillStyle = '#FFF';
  ctx.textAlign = 'center';
  ctx.fillText(`m = ${PHYS_M.toFixed(1)} kg`, pos.x, pos.y + 5);
  ctx.restore();

  let htmlTelemetry = `
    <div class="phys-row"><span>Massa (m):</span> <strong>${PHYS_M.toFixed(1)} kg</strong></div>
    <div class="phys-row"><span>Gravitasi (g):</span> <strong>${PHYS_G} m/s&sup2;</strong></div>
    <div class="phys-row"><span>Gaya Berat (w):</span> <strong>${PHYS_W} N</strong></div>
  `;

  if (currentModuleIndex === 0) { // Gaya Berat
    drawArrow(pos.x, pos.y + 50, 0, 100, '#EF4444', 'w', `${PHYS_W} N`);
    // No extra telemetry needed, base telemetry covers it
    
  } else if (currentModuleIndex === 1) { // Gaya Normal
    drawArrow(pos.x - 10, pos.y + 50, 0, 80, '#EF4444', 'w', `${PHYS_W} N`);
    drawArrow(pos.x + 10, pos.y - 50, 0, -80, '#10B981', 'N', `${PHYS_W} N`);
    htmlTelemetry += `
      <div class="phys-row"><span>Gaya Normal (N):</span> <strong>${PHYS_W} N</strong></div>
      <div class="phys-row"><span>&Sigma;F<sub>y</sub> :</span> <strong>0 N (Seimbang)</strong></div>
    `;
    
  } else if (currentModuleIndex === 2) { // Gaya Gesek
    drawArrow(pos.x - 10, pos.y + 50, 0, 60, '#EF4444', 'w', `${PHYS_W} N`);
    drawArrow(pos.x + 10, pos.y - 50, 0, -60, '#10B981', 'N', `${PHYS_W} N`);
    
    const vx = interactiveBlock.velocity.x;
    const f_gesek = parseFloat((PHYS_MU * PHYS_W).toFixed(1));
    
    if (Math.abs(vx) > 0.3) {
      const direction = vx > 0 ? -1 : 1;
      drawArrow(pos.x, pos.y + 50, direction * 80, 0, '#F59E0B', 'f_k', `${f_gesek} N`);
    }
    
    htmlTelemetry += `
      <div class="phys-row"><span>Koef. Gesek (&mu;):</span> <strong>${PHYS_MU}</strong></div>
      <div class="phys-row"><span>Gaya Gesek (f):</span> <strong>${Math.abs(vx) > 0.3 ? f_gesek : 0} N</strong></div>
      <div class="phys-row"><span>Kecepatan (v):</span> <strong>${Math.abs(vx).toFixed(1)} m/s</strong></div>
    `;
    
  } else if (currentModuleIndex === 3) { // Tegangan Tali
    drawArrow(pos.x, pos.y + 30, 0, 80, '#EF4444', 'w', `${PHYS_W} N`);
    
    // Calculate T direction based on constraint anchor vs block position
    const anchorX = w / 2;
    const anchorY = 60;
    const ropeX = anchorX - pos.x;
    const ropeY = anchorY - pos.y;
    const ropeLen = Math.sqrt(ropeX * ropeX + ropeY * ropeY);
    
    if (ropeLen > 1) {
      // Normalize and scale for visual
      const normX = (ropeX / ropeLen) * 80;
      const normY = (ropeY / ropeLen) * 80;
      
      // T = w / cos(theta) for pendulum, simplified
      const cosTheta = Math.abs(ropeY) / ropeLen;
      const t_val = cosTheta > 0.01 ? parseFloat((PHYS_W / cosTheta).toFixed(1)) : PHYS_W;
      const t_display = Math.min(t_val, 999); // Cap for display
      
      drawArrow(pos.x, pos.y - 30, normX, normY, '#3B82F6', 'T', `${t_display} N`);
      
      const theta_deg = parseFloat((Math.acos(cosTheta) * 180 / Math.PI).toFixed(1));
      htmlTelemetry += `
        <div class="phys-row"><span>Sudut (&theta;):</span> <strong>${theta_deg}&deg;</strong></div>
        <div class="phys-row"><span>Tegangan Tali (T):</span> <strong>${t_display} N</strong></div>
      `;
    }
    
  } else if (currentModuleIndex === 4) { // Gaya Pegas
    const anchorX = w / 2;
    const anchorY = h / 2;
    const dx_pixels = pos.x - anchorX;
    const dy_pixels = pos.y - anchorY;
    const displacement = Math.sqrt(dx_pixels * dx_pixels + dy_pixels * dy_pixels);
    const dx_meters = parseFloat((displacement / 100).toFixed(2)); // 100px = 1m
    const f_spring = parseFloat((PHYS_K * dx_meters).toFixed(1));
    
    // Draw force arrow pointing back toward anchor
    if (displacement > 10) {
      const normX = -(dx_pixels / displacement) * Math.min(f_spring * 3, 120);
      const normY = -(dy_pixels / displacement) * Math.min(f_spring * 3, 120);
      drawArrow(pos.x, pos.y, normX, normY, '#10B981', 'F', `${f_spring} N`);
    }
    
    htmlTelemetry = `
      <div class="phys-row"><span>Konstanta (k):</span> <strong>${PHYS_K} N/m</strong></div>
      <div class="phys-row"><span>Simpangan (&Delta;x):</span> <strong>${dx_meters} m</strong></div>
      <div class="phys-row"><span>Gaya Pegas (F):</span> <strong>${f_spring} N</strong></div>
    `;
  }
  
  if (physicsDataContainer) {
    physicsDataContainer.innerHTML = htmlTelemetry;
  }
}

function setupPhysicsModule() {
  // Completely clear the world
  Matter.World.clear(simulationEngine.world);
  simulationEngine.world.gravity.y = 1; // Default gravity
  interactiveBlock = null;
  moduleConstraint = null;
  
  const w = window.innerWidth;
  const h = window.innerHeight;
  const thickness = 60;

  const floorStyle = { isStatic: true, render: { fillStyle: 'rgba(30, 41, 59, 0.8)' } };
  const wallStyle = { isStatic: true, render: { visible: false } };
  
  // Common walls to prevent objects from leaving screen
  const walls = [
    Bodies.rectangle(w / 2, h + thickness / 2, w * 2, thickness, wallStyle), // bottom catch
    Bodies.rectangle(-thickness / 2, h / 2, thickness, h * 2, wallStyle),     // left
    Bodies.rectangle(w + thickness / 2, h / 2, thickness, h * 2, wallStyle),  // right
  ];

  if (currentModuleIndex === 0) { // ======= GAYA BERAT =======
    const floor = Bodies.rectangle(w / 2, h - 60, w, thickness, floorStyle);
    interactiveBlock = Bodies.rectangle(w / 2, 200, 100, 100, {
      restitution: 0.3,
      friction: 0.8,
      render: { fillStyle: '#3B82F6', strokeStyle: '#2563EB', lineWidth: 3 }
    });
    Composite.add(simulationEngine.world, [...walls, floor, interactiveBlock]);
    
  } else if (currentModuleIndex === 1) { // ======= GAYA NORMAL =======
    const floor = Bodies.rectangle(w / 2, h - 60, w, thickness, floorStyle);
    interactiveBlock = Bodies.rectangle(w / 2, h - 160, 100, 100, {
      friction: 0.8,
      restitution: 0.1,
      render: { fillStyle: '#3B82F6', strokeStyle: '#2563EB', lineWidth: 3 }
    });
    Composite.add(simulationEngine.world, [...walls, floor, interactiveBlock]);
    
  } else if (currentModuleIndex === 2) { // ======= GAYA GESEK =======
    const floor = Bodies.rectangle(w / 2, h - 60, w, thickness, floorStyle);
    interactiveBlock = Bodies.rectangle(w / 2, h - 160, 100, 100, {
      friction: 0.5,
      frictionAir: 0.02,
      restitution: 0.1,
      render: { fillStyle: '#3B82F6', strokeStyle: '#2563EB', lineWidth: 3 }
    });
    Composite.add(simulationEngine.world, [...walls, floor, interactiveBlock]);
    
  } else if (currentModuleIndex === 3) { // ======= TEGANGAN TALI =======
    const anchorX = w / 2;
    const anchorY = 60;
    const ropeLength = Math.min(h * 0.4, 300);
    
    // Anchor point (visual dot)
    const anchorDot = Bodies.circle(anchorX, anchorY, 10, {
      isStatic: true,
      render: { fillStyle: '#F8FAFC' }
    });
    
    interactiveBlock = Bodies.rectangle(anchorX + 100, anchorY + ropeLength, 70, 70, {
      density: 0.005,
      frictionAir: 0.002,
      restitution: 0.1,
      render: { fillStyle: '#F59E0B', strokeStyle: '#D97706', lineWidth: 3 }
    });
    
    moduleConstraint = Constraint.create({
      pointA: { x: anchorX, y: anchorY },
      bodyB: interactiveBlock,
      stiffness: 1,
      length: ropeLength,
      render: { strokeStyle: '#F8FAFC', lineWidth: 3 }
    });
    
    Composite.add(simulationEngine.world, [...walls, anchorDot, interactiveBlock, moduleConstraint]);
    
  } else if (currentModuleIndex === 4) { // ======= GAYA PEGAS =======
    simulationEngine.world.gravity.y = 0; // Zero gravity for spring demo
    
    const anchorX = w / 2;
    const anchorY = h / 2;
    
    // Anchor point (visual dot)
    const anchorDot = Bodies.circle(anchorX, anchorY, 10, {
      isStatic: true,
      render: { fillStyle: '#F8FAFC' }
    });
    
    interactiveBlock = Bodies.rectangle(anchorX + 200, anchorY, 100, 100, {
      frictionAir: 0.02,
      restitution: 0.5,
      render: { fillStyle: '#10B981', strokeStyle: '#059669', lineWidth: 3 }
    });
    
    moduleConstraint = Constraint.create({
      pointA: { x: anchorX, y: anchorY },
      bodyB: interactiveBlock,
      stiffness: 0.01,
      damping: 0.005,
      render: { type: 'spring', strokeStyle: '#F8FAFC', lineWidth: 3 }
    });
    
    Composite.add(simulationEngine.world, [...walls, anchorDot, interactiveBlock, moduleConstraint]);
  }
}

// --- Computer Vision & ML (MediaPipe) ---
async function initCamera() {
  btnStartCamera.innerHTML = 'Memuat AI...';
  btnStartCamera.disabled = true;

  try {
    hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });
    hands.setOptions({ maxNumHands: 1, modelComplexity: 1, minDetectionConfidence: 0.7, minTrackingConfidence: 0.6 });
    hands.onResults(onResults);

    canvasElement.width = window.innerWidth;
    canvasElement.height = window.innerHeight;

    camera = new Camera(videoElement, {
      onFrame: async () => { await hands.send({ image: videoElement }); },
      width: window.innerWidth, height: window.innerHeight
    });

    await camera.start();
    startOverlay.classList.add('hidden');
    camStatus.textContent = 'Aktif';
  } catch (error) {
    console.error(error);
    alert('Gagal mengakses kamera!');
    btnStartCamera.textContent = 'Coba Lagi';
    btnStartCamera.disabled = false;
  }
}

function onResults(results) {
  // Calculate FPS
  const now = Date.now();
  const delta = now - lastFrameTime;
  lastFrameTime = now;
  if (delta > 0) {
    const fps = 1000 / delta;
    fpsArray.push(fps);
    if (fpsArray.length > 10) fpsArray.shift();
    const avgFps = Math.round(fpsArray.reduce((a, b) => a + b) / fpsArray.length);
    if (mlFps) mlFps.textContent = `${avgFps} FPS`;
  }

  if (!canvasCtx) return;
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  
  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    // Update ML Status
    if (mlStatus) {
      mlStatus.textContent = `Deteksi ${results.multiHandLandmarks.length} Tangan`;
      mlStatus.style.color = '#10B981';
    }
    if (mlConfidence && results.multiHandedness && results.multiHandedness[0]) {
      const conf = Math.round(results.multiHandedness[0].score * 100);
      mlConfidence.textContent = `${conf}%`;
    }

    // Only use the first hand
    const landmarks = results.multiHandLandmarks[0];
    
    if (drawConnectors && drawLandmarks && HAND_CONNECTIONS) {
      drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#00FF00', lineWidth: 3 });
      drawLandmarks(canvasCtx, landmarks, { color: '#FF0000', lineWidth: 1, radius: 4 });
    }
    
    // Detect pinch FIRST to set isPinching flag
    detectPinch(landmarks);
    
    // Only count fingers when NOT pinching
    if (!isPinching) {
      detectFingerCount(landmarks);
    } else {
      fingerCountFrames = 0;
      stableFingerCount = 0;
    }
    
  } else {
    gestureIntent.textContent = 'Tidak Ada';
    fingerCountFrames = 0;
    stableFingerCount = 0;
    isPinching = false;
    isDraggingBlock = false;
    
    if (mlStatus) {
      mlStatus.textContent = 'Mencari Tangan...';
      mlStatus.style.color = '#F59E0B';
    }
    if (mlConfidence) mlConfidence.textContent = '0%';
  }
  canvasCtx.restore();
}

function detectFingerCount(landmarks) {
  let count = 0;
  
  // Index finger (8 tip vs 6 PIP joint)
  if (landmarks[8].y < landmarks[6].y) count++;
  // Middle finger (12 tip vs 10 PIP)
  if (landmarks[12].y < landmarks[10].y) count++;
  // Ring finger (16 tip vs 14 PIP)
  if (landmarks[16].y < landmarks[14].y) count++;
  // Pinky finger (20 tip vs 18 PIP)
  if (landmarks[20].y < landmarks[18].y) count++;
  
  // We use 1-4 fingers (no thumb) to select modules 1-4
  // 4 fingers + thumb (open palm) = module 5
  if (count === 4) {
    // Check if thumb is also extended
    const isThumbOut = Math.abs(landmarks[4].x - landmarks[17].x) > Math.abs(landmarks[3].x - landmarks[17].x) + 0.02;
    if (isThumbOut) count = 5;
  }
  
  // Display current detected count
  if (count >= 1 && count <= 5) {
    gestureIntent.textContent = `${count} Jari Terdeteksi`;
    gestureIntent.style.color = '#60A5FA';
  }
  
  if (count >= 1 && count <= 5) {
    if (count === stableFingerCount) {
      fingerCountFrames++;
      if (fingerCountFrames === STABLE_FRAMES_REQUIRED) {
        const targetIndex = count - 1;
        if (currentModuleIndex !== targetIndex) {
          currentModuleIndex = targetIndex;
          renderCurrentModule();
          setupPhysicsModule();
          
          gestureIntent.textContent = `✓ Modul ${count} Aktif`;
          gestureIntent.style.color = '#10B981';
        }
        // Don't reset frames - keep it locked until they change pose
      }
    } else {
      stableFingerCount = count;
      fingerCountFrames = 0;
    }
  } else {
    // 0 fingers or fist - do nothing, just reset
    fingerCountFrames = 0;
    stableFingerCount = 0;
  }
}

function detectPinch(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const dx = thumbTip.x - indexTip.x;
  const dy = thumbTip.y - indexTip.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  
  if (distance < 0.06) {
    isPinching = true;
    
    // Convert normalized coords to screen coords (mirrored)
    const pinchX = (1 - thumbTip.x) * window.innerWidth; 
    const pinchY = thumbTip.y * window.innerHeight;
    
    // Check if pinch is over reset button
    if (resetBtn) {
      const rect = resetBtn.getBoundingClientRect();
      if (pinchX >= rect.left && pinchX <= rect.right && pinchY >= rect.top && pinchY <= rect.bottom) {
        if (!isPinching) {
          isPinching = true;
          resetBtn.classList.add('active');
          gestureIntent.textContent = 'Merestart Modul...';
          gestureIntent.style.color = '#EF4444';
          setTimeout(() => {
            initPhysics();
            if (resetBtn) resetBtn.classList.remove('active');
          }, 300);
        }
        return; // Skip other pinch logic
      }
    }

    // First pinch frame: determine if dragging block or adjusting parameter
    if (!isDraggingBlock && !isAdjustingParam) {
      if (interactiveBlock) {
        const bx = interactiveBlock.position.x;
        const by = interactiveBlock.position.y;
        if (Math.abs(pinchX - bx) < 150 && Math.abs(pinchY - by) < 150) {
          isDraggingBlock = true;
        } else {
          isAdjustingParam = true;
          lastPinchY = pinchY;
        }
      } else {
        isAdjustingParam = true;
        lastPinchY = pinchY;
      }
    }

    if (isDraggingBlock && interactiveBlock) {
      // === MODE 1: Move the block ===
      gestureIntent.textContent = 'Menggeser Balok';
      gestureIntent.style.color = '#F59E0B';
      Body.setPosition(interactiveBlock, { x: pinchX, y: pinchY });
      Body.setVelocity(interactiveBlock, { x: 0, y: 0 });
      
    } else if (isAdjustingParam) {
      // === MODE 2: Adjust parameter based on current module ===
      const deltaY = lastPinchY - pinchY; // positive = hand moves up = increase
      
      if (Math.abs(deltaY) > 3) {
        const step = deltaY * 0.01;
        
        if (currentModuleIndex === 0 || currentModuleIndex === 1) {
          // Gaya Berat / Normal: adjust Mass
          PHYS_M = Math.max(1, Math.min(50, PHYS_M + step * 2));
          PHYS_W = parseFloat((PHYS_M * PHYS_G).toFixed(1));
          paramAdjustFeedback = `Massa: ${PHYS_M.toFixed(1)} kg`;
          gestureIntent.textContent = `Ubah Massa (1-50 kg): ${PHYS_M.toFixed(1)} kg`;
        } else if (currentModuleIndex === 2) {
          // Gaya Gesek: adjust friction coefficient
          PHYS_MU = Math.max(0.05, Math.min(1.0, PHYS_MU + step * 0.5));
          if (interactiveBlock) interactiveBlock.friction = PHYS_MU;
          paramAdjustFeedback = `Koef. Gesek: ${PHYS_MU.toFixed(2)}`;
          gestureIntent.textContent = `Ubah μ (0.05-1.0): ${PHYS_MU.toFixed(2)}`;
        } else if (currentModuleIndex === 3) {
          // Tegangan Tali: adjust mass
          PHYS_M = Math.max(1, Math.min(50, PHYS_M + step * 2));
          PHYS_W = parseFloat((PHYS_M * PHYS_G).toFixed(1));
          paramAdjustFeedback = `Massa: ${PHYS_M.toFixed(1)} kg`;
          gestureIntent.textContent = `Ubah Massa (1-50 kg): ${PHYS_M.toFixed(1)} kg`;
        } else if (currentModuleIndex === 4) {
          // Gaya Pegas: adjust spring constant
          PHYS_K = Math.max(5, Math.min(100, PHYS_K + step * 5));
          if (moduleConstraint) moduleConstraint.stiffness = PHYS_K / 1000;
          paramAdjustFeedback = `Konstanta k: ${PHYS_K.toFixed(1)} N/m`;
          gestureIntent.textContent = `Ubah k (5-100 N/m): ${PHYS_K.toFixed(1)} N/m`;
        }
        
        gestureIntent.style.color = '#A78BFA'; // Purple for parameter mode
        lastPinchY = pinchY;
      } else {
        gestureIntent.textContent = 'Mengatur Parameter \u2195';
        gestureIntent.style.color = '#A78BFA';
      }
    } else {
      gestureIntent.textContent = 'Mencubit (Pinch)';
      gestureIntent.style.color = '#F59E0B';
    }
    
    // Track ANY pinch interaction for conclusion unlock
    if (!conclusionShown) {
      interactionFrames++;
      if (interactionFrames >= INTERACTION_THRESHOLD) {
        conclusionShown = true;
        if (conclusionPanel) {
          conclusionPanel.classList.remove('hidden');
        }
      }
    }
  } else {
    // Released pinch
    if (resetBtn) resetBtn.classList.remove('active');
    
    if (isPinching) {
      // If we were adjusting a parameter, show LOCKED feedback
      if (isAdjustingParam && paramAdjustFeedback) {
        let lockedText = '';
        if (currentModuleIndex === 0 || currentModuleIndex === 1 || currentModuleIndex === 3) {
          lockedText = `✓ TERKUNCI — Massa = ${PHYS_M.toFixed(1)} kg → w = ${PHYS_W} N`;
        } else if (currentModuleIndex === 2) {
          lockedText = `✓ TERKUNCI — μ = ${PHYS_MU.toFixed(2)} → f = ${(PHYS_MU * PHYS_W).toFixed(1)} N`;
        } else if (currentModuleIndex === 4) {
          lockedText = `✓ TERKUNCI — k = ${PHYS_K.toFixed(1)} N/m`;
        }
        gestureIntent.textContent = lockedText;
        gestureIntent.style.color = '#10B981';
        
        // Clear the locked message after 3 seconds
        setTimeout(() => {
          if (gestureIntent.textContent === lockedText) {
            gestureIntent.textContent = 'Tangan Terbuka';
            gestureIntent.style.color = '#10B981';
          }
        }, 3000);
        
        // Update conclusion text with new parameters
        const conclusionText = document.getElementById('conclusion-text');
        if (conclusionText) {
          conclusionText.innerHTML = learningModules[currentModuleIndex].getConclusion();
        }
      } else {
        gestureIntent.textContent = 'Tangan Terbuka';
        gestureIntent.style.color = '#10B981';
      }
      
      isPinching = false;
      isDraggingBlock = false;
      isAdjustingParam = false;
      paramAdjustFeedback = '';
    } else {
      gestureIntent.textContent = 'Tangan Terbuka';
      gestureIntent.style.color = '#10B981';
    }
  }
}
