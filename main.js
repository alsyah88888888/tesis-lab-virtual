import './style.css';
import Matter from 'matter-js';
import { GestureMLClassifier } from './gestureML.js';

const Hands = window.Hands;
const Camera = window.Camera;
const drawConnectors = window.drawConnectors;
const drawLandmarks = window.drawLandmarks;
const HAND_CONNECTIONS = window.HAND_CONNECTIONS;

// --- Data Struktur 3 Modul Pembelajaran Inti ---
const learningModules = [
  {
    id: 'gesek',
    title: 'Gaya Gesek (f)',
    formula: 'f_k = μ ⋅ N',
    theory: 'Gaya sentuh yang selalu melawan arah gerak benda pada permukaan kasar.',
    instruction: 'lalu geser balok ke kiri/kanan. Amati vektor gesek (f_k) melawan gerak.',
    scaffolding: {
      stage1: 'Tahap 1 (Bantuan Penuh): Cubit (pinch) balok lalu geser mendatar di atas lantai. Perhatikan panah oranye f_k muncul berlawanan arah gerak.',
      stage2: 'Tahap 2 (Pemantik): Coba ubah koefisien gesek (μ) dengan pinch di ruang kosong & geser ↑↓. Apa pengaruh μ terhadap besar f_k?',
      stage3: 'Tahap 3 (Mandiri): Eksplorasi hubungan antara massa, gaya normal (N), dan gaya gesek hingga balok berhenti.'
    },
    getConclusion: () =>
      `<p><strong>Kesimpulan:</strong> Gaya gesek kinetis (f<sub>k</sub>) muncul saat benda bergerak di permukaan kasar dan arahnya <strong>selalu berlawanan</strong> dengan arah gerak. Besarnya <strong>f<sub>k</sub> = μ &times; N</strong>. Dengan μ = ${PHYS_MU.toFixed(2)} dan N = ${PHYS_W.toFixed(1)} N, diperoleh f<sub>k</sub> = <strong>${(PHYS_MU * PHYS_W).toFixed(1)} N</strong>.</p>`
  },
  {
    id: 'tegangan_tali',
    title: 'Gaya Tegangan Tali (T)',
    formula: 'T = w / cos(θ)',
    theory: 'Gaya tarik yang bekerja sepanjang tali tegang untuk menahan atau mengayunkan benda.',
    instruction: 'untuk menarik bandul ke samping. Lepaskan untuk melihat ayunan dan tegangan tali.',
    scaffolding: {
      stage1: 'Tahap 1 (Bantuan Penuh): Cubit (pinch) bandul oranye, tarik ke kiri atau kanan membentuk sudut θ, lalu lepaskan.',
      stage2: 'Tahap 2 (Pemantik): Bandingkan nilai Tegangan Tali (T) saat sudut θ kecil vs besar. Mengapa T bertambah saat sudut membesar?',
      stage3: 'Tahap 3 (Mandiri): Ubah massa (m) di ruang kosong dan amati kesesuaian T terhadap gaya berat w.'
    },
    getConclusion: () =>
      `<p><strong>Kesimpulan:</strong> Tegangan tali (T) bekerja sepanjang arah tali menjauhi benda. Saat bandul diam vertikal (θ = 0&deg;), <strong>T = w = ${PHYS_W.toFixed(1)} N</strong>. Saat berayun pada sudut θ, besarnya <strong>T = w / cos(θ)</strong> sehingga makin besar sudut, makin besar tegangan talinya.</p>`
  },
  {
    id: 'pegas',
    title: 'Gaya Pegas (F)',
    formula: 'F = −k ⋅ Δx',
    theory: 'Gaya pemulih pada benda elastis yang berarah menuju posisi setimbang.',
    instruction: 'untuk meregangkan pegas dari titik setimbang. Lepaskan untuk mengamati gaya pemulih.',
    scaffolding: {
      stage1: 'Tahap 1 (Bantuan Penuh): Cubit (pinch) balok hijau dan tarik menjauhi titik pusat. Perhatikan tanda negatif pada F = −k·Δx.',
      stage2: 'Tahap 2 (Pemantik): Mengapa arah panah F selalu menunjuk kembali ke titik tengah meskipun balok ditarik ke kanan atau kiri?',
      stage3: 'Tahap 3 (Mandiri): Ubah konstanta pegas (k) di ruang kosong dan validasi nilai F terhadap simpangan Δx.'
    },
    getConclusion: () =>
      `<p><strong>Kesimpulan:</strong> Gaya pegas (F) adalah gaya pemulih yang <strong>selalu berlawanan arah</strong> dengan simpangan (Δx) menurut Hukum Hooke: <strong>F = −k &times; Δx</strong>. Dengan konstanta k = ${PHYS_K.toFixed(1)} N/m, semakin besar simpangan, semakin besar gaya pemulihnya.</p>`
  }
];

// --- Soal Evaluasi Individu (Pre-Test & Post-Test) ---
const evaluationQuestions = [
  {
    id: 'q1',
    text: '1. Ketika balok bergerak ke kanan di atas permukaan kasar, ke mana arah gaya gesek kinetis (f_k)?',
    options: ['Ke kanan (searah gerak)', 'Ke kiri (berlawanan arah gerak)', 'Ke atas (tegak lurus bidang)'],
    answer: 1
  },
  {
    id: 'q2',
    text: '2. Pada bandul yang ditarik hingga membentuk sudut θ terhadap garis vertikal, bagaimana nilai tegangan tali (T) dibanding gaya berat (w)?',
    options: ['T lebih kecil dari w', 'T selalu sama dengan nol', 'T lebih besar dari w karena T = w / cos(θ)'],
    answer: 2
  },
  {
    id: 'q3',
    text: '3. Arti tanda negatif (−) pada rumus Hukum Hooke F = −k · Δx adalah...',
    options: [
      'Arah gaya pemulih berlawanan dengan arah simpangan',
      'Konstanta pegas selalu bernilai negatif',
      'Massa benda berkurang saat pegas ditarik'
    ],
    answer: 0
  }
];

// --- State Variables ---
let currentModuleIndex = 0;
let simulationEngine = null;
let simulationRender = null;
let simulationRunner = null;
let interactiveBlock = null;
let moduleConstraint = null;

let camera = null;
let hands = null;
const gestureML = new GestureMLClassifier();

// Gesture & ML State
let stableFingerCount = 0;
let fingerCountFrames = 0;
const STABLE_FRAMES_REQUIRED = 40;
let latestLandmarks = null;
let latestMLResult = { label: 'tidak_tepat', confidence: 0, latencyMs: 0 };

// Physics Constants
let PHYS_M = 5.0; // kg
const PHYS_G = 9.8; // m/s^2
let PHYS_W = parseFloat((PHYS_M * PHYS_G).toFixed(1));
let PHYS_MU = 0.3; // koefisien gesek
let PHYS_K = 20.0; // konstanta pegas N/m

// Pinch & Scaffolding State
let isPinching = false;
let lastPinchY = 0;
let lastDragX = 0;
let lastDragY = 0;
let dragVelX = 0;
let dragVelY = 0;
let isDraggingBlock = false;
let isAdjustingParam = false;
let paramAdjustFeedback = '';

let interactionFrames = 0;
let scaffoldingStage = 1; // 1: Bantuan Penuh, 2: Pemantik, 3: Mandiri + Kesimpulan
let activeMisconception = '';
let lastLogTime = 0;
let lastAvgFps = 0;
let lastPhysicsSummary = '';

// Evaluation State (Individu)
let participantId = 'Siswa-01';
let evalMode = 'pre';
let preTestScore = null;
let postTestScore = null;

// --- DOM Elements ---
const matterContainer = document.getElementById('matter-container');
const btnStartCamera = document.getElementById('btn-start-camera');
const startOverlay = document.getElementById('start-overlay');
const participantInput = document.getElementById('participant-id-input');
const participantBadge = document.getElementById('participant-badge');
const videoElement = document.getElementById('input-video');
const canvasElement = document.getElementById('output-canvas');
const canvasCtx = canvasElement?.getContext('2d');

const modCounter = document.getElementById('module-counter');
const modTitle = document.getElementById('module-title');
const modFormula = document.getElementById('module-formula');
const modTheory = document.getElementById('module-theory');
const modInstruct = document.getElementById('interaction-instruction');
const paramInstruct = document.getElementById('param-instruction');

const camStatus = document.getElementById('cam-status');
const gestureIntent = document.getElementById('gesture-intent');
const physicsDataContainer = document.getElementById('physics-data-container');

// ML & Dataset Elements
const mlStatus = document.getElementById('ml-status');
const mlClass = document.getElementById('ml-class');
const mlConfidence = document.getElementById('ml-confidence');
const mlFps = document.getElementById('ml-fps');
const datasetCountEl = document.getElementById('dataset-count');

// Scaffolding Elements
const scaffoldingStageBadge = document.getElementById('scaffolding-stage-badge');
const scaffoldingProgressBar = document.getElementById('scaffolding-progress-bar');
const scaffoldingGuideText = document.getElementById('scaffolding-guide-text');
const misconceptionAlert = document.getElementById('misconception-alert');
const conclusionTextEl = document.getElementById('conclusion-text');

// Evaluation Modal Elements
const evalModal = document.getElementById('eval-modal');
const btnOpenEval = document.getElementById('btn-open-eval');
const btnCloseEval = document.getElementById('btn-close-eval');
const btnModePre = document.getElementById('btn-mode-pre');
const btnModePost = document.getElementById('btn-mode-post');
const evalQuestionsContainer = document.getElementById('eval-questions-container');
const btnSubmitEval = document.getElementById('btn-submit-eval');
const evalScoreResult = document.getElementById('eval-score-result');

let lastFrameTime = Date.now();
let fpsArray = [];

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
  btnStartCamera.addEventListener('click', initCamera);
  participantInput?.addEventListener('input', () => {
    participantId = (participantInput.value || 'Siswa-01').trim() || 'Siswa-01';
    if (participantBadge) participantBadge.textContent = `Peserta: ${participantId}`;
  });
  setupResearcherButtons();
  setupEvaluationModal();
  renderCurrentModule();
  setTimeout(initPhysics, 100);

  // Inisialisasi & latih model awal TensorFlow.js di browser
  try {
    const metrics = await gestureML.init();
    if (mlStatus) {
      mlStatus.textContent = `TF.js Siap (Akurasi ${metrics.accuracy}%)`;
      mlStatus.style.color = '#10B981';
    }
  } catch (err) {
    console.error('Gagal memuat TensorFlow.js:', err);
    if (mlStatus) {
      mlStatus.textContent = 'Gagal Memuat TF.js';
      mlStatus.style.color = '#EF4444';
    }
  }
});

function setupResearcherButtons() {
  const btnRecValid = document.getElementById('btn-rec-valid');
  const btnRecInvalid = document.getElementById('btn-rec-invalid');
  const btnRetrain = document.getElementById('btn-retrain-ml');
  const btnExportCsv = document.getElementById('btn-export-csv');
  const btnExportJson = document.getElementById('btn-export-json');

  const updateDatasetCounter = () => {
    if (datasetCountEl) {
      datasetCountEl.textContent = `${gestureML.userDataset.length} sampel | ${gestureML.experimentLogs.length} log`;
    }
  };

  btnRecValid?.addEventListener('click', () => {
    if (!latestLandmarks) return alert('Tangan belum terdeteksi kamera.');
    gestureML.addUserGestureSample(latestLandmarks, 'tepat', {
      participantId,
      moduleName: learningModules[currentModuleIndex].title,
      gestureTag: 'manual_tepat'
    });
    updateDatasetCounter();
  });

  btnRecInvalid?.addEventListener('click', () => {
    if (!latestLandmarks) return alert('Tangan belum terdeteksi kamera.');
    gestureML.addUserGestureSample(latestLandmarks, 'tidak_tepat', {
      participantId,
      moduleName: learningModules[currentModuleIndex].title,
      gestureTag: 'manual_tidak_tepat'
    });
    updateDatasetCounter();
  });

  btnRetrain?.addEventListener('click', async () => {
    if (gestureML.userDataset.length === 0) {
      return alert('Belum ada sampel percobaan. Gunakan tombol + Tepat / + Tdk Tepat atau lakukan interaksi kamera terlebih dahulu.');
    }
    btnRetrain.disabled = true;
    try {
      if (mlStatus) {
        mlStatus.textContent = 'Melatih Ulang TF.js...';
        mlStatus.style.color = '#F59E0B';
      }
      const res = await gestureML.retrainFromUserDataset((ep, total, m) => {
        if (mlStatus) mlStatus.textContent = `Epoch ${ep}/${total} (${m.accuracy}%)`;
      });
      if (res.ok && mlStatus) {
        mlStatus.textContent = `TF.js Terlatih (${res.metrics.accuracy}%)`;
        mlStatus.style.color = '#10B981';
      }
    } finally {
      btnRetrain.disabled = false;
    }
  });

  btnExportCsv?.addEventListener('click', () => {
    downloadFile(`dataset_gestur_${participantId}.csv`, gestureML.exportGestureDatasetCSV(), 'text/csv');
    downloadFile(`log_percobaan_${participantId}.csv`, gestureML.exportExperimentLogsCSV(), 'text/csv');
  });

  btnExportJson?.addEventListener('click', () => {
    downloadFile(`dataset_lengkap_${participantId}.json`, gestureML.exportAllDatasetsJSON(), 'application/json');
  });
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function setupEvaluationModal() {
  const renderQuestions = () => {
    if (!evalQuestionsContainer) return;
    evalQuestionsContainer.innerHTML = evaluationQuestions
      .map(
        (q) => `
      <div class="eval-q-item">
        <p>${q.text}</p>
        ${q.options
          .map(
            (opt, idx) => `
          <label class="eval-opt">
            <input type="radio" name="${q.id}" value="${idx}" />
            <span>${opt}</span>
          </label>
        `
          )
          .join('')}
      </div>
    `
      )
      .join('');
  };

  btnOpenEval?.addEventListener('click', () => {
    renderQuestions();
    evalModal?.classList.remove('hidden');
  });
  btnCloseEval?.addEventListener('click', () => evalModal?.classList.add('hidden'));

  btnModePre?.addEventListener('click', () => {
    evalMode = 'pre';
    btnModePre.classList.add('active');
    btnModePost?.classList.remove('active');
    if (evalScoreResult) evalScoreResult.textContent = preTestScore !== null ? `Skor Pre-Test: ${preTestScore}%` : '';
  });

  btnModePost?.addEventListener('click', () => {
    evalMode = 'post';
    btnModePost.classList.add('active');
    btnModePre?.classList.remove('active');
    if (evalScoreResult) evalScoreResult.textContent = postTestScore !== null ? `Skor Post-Test: ${postTestScore}%` : '';
  });

  btnSubmitEval?.addEventListener('click', () => {
    let correct = 0;
    evaluationQuestions.forEach((q) => {
      const checked = document.querySelector(`input[name="${q.id}"]:checked`);
      if (checked && Number(checked.value) === q.answer) correct++;
    });
    const score = Math.round((correct / evaluationQuestions.length) * 100);
    if (evalMode === 'pre') preTestScore = score;
    else postTestScore = score;

    if (evalScoreResult) {
      evalScoreResult.textContent = `Skor ${evalMode === 'pre' ? 'Pre-Test' : 'Post-Test'} (${participantId}): ${score}%`;
    }

    gestureML.addExperimentLog({
      participantId,
      moduleName: learningModules[currentModuleIndex].title,
      scaffoldingStage,
      gestureLabel: latestMLResult.label,
      gestureConfidence: latestMLResult.confidence,
      latencyMs: latestMLResult.latencyMs,
      fps: lastAvgFps,
      physicsSummary: lastPhysicsSummary,
      misconception: activeMisconception || '-',
      preTestScore,
      postTestScore
    });

    if (datasetCountEl) {
      datasetCountEl.textContent = `${gestureML.userDataset.length} sampel | ${gestureML.experimentLogs.length} log`;
    }
  });
}

function renderCurrentModule() {
  const mod = learningModules[currentModuleIndex];
  modCounter.textContent = `Modul ${currentModuleIndex + 1}/${learningModules.length}`;
  modTitle.innerHTML = mod.title;
  modFormula.innerHTML = mod.formula;
  modTheory.innerHTML = mod.theory;
  modInstruct.innerHTML = `<strong>Pinch (Cubit)</strong> ${mod.instruction}`;

  if (paramInstruct) {
    if (currentModuleIndex === 0) {
      paramInstruct.innerHTML = `<strong>Pinch ruang kosong &amp; geser &uarr;&darr;</strong> untuk ubah Koef. Gesek &mu; (0.05 - 1.0).`;
    } else if (currentModuleIndex === 1) {
      paramInstruct.innerHTML = `<strong>Pinch ruang kosong &amp; geser &uarr;&darr;</strong> untuk ubah Massa (1.0 - 50.0 kg).`;
    } else if (currentModuleIndex === 2) {
      paramInstruct.innerHTML = `<strong>Pinch ruang kosong &amp; geser &uarr;&darr;</strong> untuk ubah Konstanta Pegas k (5.0 - 100.0 N/m).`;
    }
  }

  // Reset scaffolding progression saat ganti modul
  interactionFrames = 0;
  scaffoldingStage = 1;
  activeMisconception = '';
  updateScaffoldingUI();
}

function updateScaffoldingUI() {
  const mod = learningModules[currentModuleIndex];
  if (!mod) return;

  if (scaffoldingStage === 1) {
    if (scaffoldingStageBadge) scaffoldingStageBadge.textContent = 'Scaffolding Tahap 1/3: Bantuan Penuh';
    if (scaffoldingProgressBar) scaffoldingProgressBar.style.width = '33%';
    if (scaffoldingGuideText) scaffoldingGuideText.textContent = mod.scaffolding.stage1;
    conclusionTextEl?.classList.add('hidden');
  } else if (scaffoldingStage === 2) {
    if (scaffoldingStageBadge) scaffoldingStageBadge.textContent = 'Scaffolding Tahap 2/3: Pemantik';
    if (scaffoldingProgressBar) scaffoldingProgressBar.style.width = '66%';
    if (scaffoldingGuideText) scaffoldingGuideText.textContent = mod.scaffolding.stage2;
    conclusionTextEl?.classList.add('hidden');
  } else {
    if (scaffoldingStageBadge) scaffoldingStageBadge.textContent = 'Scaffolding Tahap 3/3: Mandiri';
    if (scaffoldingProgressBar) scaffoldingProgressBar.style.width = '100%';
    if (scaffoldingGuideText) scaffoldingGuideText.textContent = mod.scaffolding.stage3;
    if (conclusionTextEl) {
      conclusionTextEl.innerHTML = mod.getConclusion();
      conclusionTextEl.classList.remove('hidden');
    }
  }

  if (misconceptionAlert) {
    if (activeMisconception) {
      misconceptionAlert.textContent = activeMisconception;
      misconceptionAlert.classList.remove('hidden');
    } else {
      misconceptionAlert.classList.add('hidden');
    }
  }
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
    if (canvasElement) {
      canvasElement.width = window.innerWidth;
      canvasElement.height = window.innerHeight;
    }
    setupPhysicsModule();
  });

  Events.on(simulationRender, 'afterRender', drawVectors);
  setupPhysicsModule();
}

function drawVectors() {
  const ctx = simulationRender.context;
  if (!interactiveBlock) return;

  const pos = interactiveBlock.position;
  const w = window.innerWidth;
  const h = window.innerHeight;

  PHYS_W = parseFloat((PHYS_M * PHYS_G).toFixed(1));

  const drawArrow = (x, y, dx, dy, color, label, valueText) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();

    const angle = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx - 14 * Math.cos(angle - Math.PI / 6), y + dy - 14 * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x + dx - 14 * Math.cos(angle + Math.PI / 6), y + dy - 14 * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    const text = `${label} = ${valueText}`;
    ctx.font = 'bold 14px Courier New';
    const textWidth = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x + dx + 6, y + dy - 8, textWidth + 10, 22);
    ctx.fillStyle = color;
    ctx.fillText(text, x + dx + 10, y + dy + 8);
    ctx.restore();
  };

  // Info massa di tengah balok
  ctx.save();
  ctx.font = 'bold 13px Outfit';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(pos.x - 38, pos.y - 12, 76, 24);
  ctx.fillStyle = '#FFF';
  ctx.textAlign = 'center';
  ctx.fillText(`m = ${PHYS_M.toFixed(1)} kg`, pos.x, pos.y + 5);
  ctx.restore();

  let htmlTelemetry = `
    <div class="phys-row"><span>Massa (m):</span> <strong>${PHYS_M.toFixed(1)} kg</strong></div>
    <div class="phys-row"><span>Gaya Berat (w):</span> <strong>${PHYS_W} N</strong></div>
  `;

  const prevMisconception = activeMisconception;

  if (currentModuleIndex === 0) {
    // ======= MODUL 1: GAYA GESEK =======
    drawArrow(pos.x - 10, pos.y + 50, 0, 60, '#EF4444', 'w', `${PHYS_W} N`);
    drawArrow(pos.x + 10, pos.y - 50, 0, -60, '#10B981', 'N', `${PHYS_W} N`);

    const vx = interactiveBlock.velocity.x;
    const isMoving = Math.abs(vx) > 0.3;
    const f_gesek = isMoving ? parseFloat((PHYS_MU * PHYS_W).toFixed(1)) : 0;

    if (isMoving) {
      const direction = vx > 0 ? -1 : 1;
      drawArrow(pos.x, pos.y + 50, direction * 85, 0, '#F59E0B', 'f_k', `${f_gesek} N`);
      activeMisconception = '';
    } else if (isDraggingBlock) {
      activeMisconception = 'Pemantik: Ayunkan/geser balok ke kiri atau kanan lalu lepaskan di atas lantai agar meluncur dan f_k muncul.';
    } else {
      activeMisconception = '';
    }

    htmlTelemetry += `
      <div class="phys-row"><span>Koef. Gesek (&mu;):</span> <strong>${PHYS_MU.toFixed(2)}</strong></div>
      <div class="phys-row"><span>Gaya Gesek (f<sub>k</sub>):</span> <strong>${f_gesek} N</strong></div>
      <div class="phys-row"><span>Validasi Rumus:</span> <strong>${isMoving ? 'f_k = μ·N (Aktif)' : 'v = 0 (Diam)'}</strong></div>
    `;
    lastPhysicsSummary = `Gesek: m=${PHYS_M.toFixed(1)}kg, mu=${PHYS_MU.toFixed(2)}, fk=${f_gesek}N`;
  } else if (currentModuleIndex === 1) {
    // ======= MODUL 2: TEGANGAN TALI =======
    drawArrow(pos.x, pos.y + 30, 0, 75, '#EF4444', 'w', `${PHYS_W} N`);

    const anchorX = w / 2;
    const anchorY = 60;
    const ropeX = anchorX - pos.x;
    const ropeY = anchorY - pos.y;
    const ropeLen = Math.hypot(ropeX, ropeY);

    if (ropeLen > 1) {
      const normX = (ropeX / ropeLen) * 80;
      const normY = (ropeY / ropeLen) * 80;
      const cosTheta = Math.max(Math.abs(ropeY) / ropeLen, 0.05);
      const t_val = Math.min(parseFloat((PHYS_W / cosTheta).toFixed(1)), 999);
      const theta_deg = parseFloat(((Math.acos(Math.min(cosTheta, 1)) * 180) / Math.PI).toFixed(1));

      drawArrow(pos.x, pos.y - 30, normX, normY, '#3B82F6', 'T', `${t_val} N`);

      if (theta_deg < 3 && scaffoldingStage >= 2) {
        activeMisconception = 'Pemantik: Tarik bandul lebih ke samping agar θ > 10° untuk melihat kenaikan tegangan tali T > w.';
      } else {
        activeMisconception = '';
      }

      htmlTelemetry += `
        <div class="phys-row"><span>Sudut (&theta;):</span> <strong>${theta_deg}&deg;</strong></div>
        <div class="phys-row"><span>Tegangan Tali (T):</span> <strong>${t_val} N</strong></div>
        <div class="phys-row"><span>Validasi Rumus:</span> <strong>${t_val >= PHYS_W ? 'T ≥ w (Valid)' : 'Cek Sudut'}</strong></div>
      `;
      lastPhysicsSummary = `Tali: m=${PHYS_M.toFixed(1)}kg, theta=${theta_deg}deg, T=${t_val}N`;
    }
  } else if (currentModuleIndex === 2) {
    // ======= MODUL 3: GAYA PEGAS (F = -k * Δx) =======
    const anchorX = w / 2;
    const anchorY = h / 2;
    const dx_pixels = pos.x - anchorX;
    const dy_pixels = pos.y - anchorY;
    const displacement = Math.hypot(dx_pixels, dy_pixels);
    const signedDx = parseFloat((dx_pixels / 100).toFixed(2)); // 100px = 1m (bertanda)
    const radialDx = parseFloat((displacement / 100).toFixed(2));
    const f_signed = parseFloat((-PHYS_K * signedDx).toFixed(1));
    const f_mag = parseFloat((PHYS_K * radialDx).toFixed(1));

    if (displacement > 10) {
      const normX = -(dx_pixels / displacement) * Math.min(f_mag * 3, 120);
      const normY = -(dy_pixels / displacement) * Math.min(f_mag * 3, 120);
      drawArrow(pos.x, pos.y, normX, normY, '#10B981', 'F', `${f_signed} N`);
    }

    if (radialDx < 0.15 && scaffoldingStage >= 2) {
      activeMisconception = 'Pemantik: Tarik balok menjauhi pusat setimbang (Δx > 0.2 m) untuk mengamati gaya pemulih F = −k·Δx.';
    } else {
      activeMisconception = '';
    }

    htmlTelemetry = `
      <div class="phys-row"><span>Konstanta (k):</span> <strong>${PHYS_K.toFixed(1)} N/m</strong></div>
      <div class="phys-row"><span>Simpangan (&Delta;x):</span> <strong>${signedDx} m</strong></div>
      <div class="phys-row"><span>Gaya Pegas (F):</span> <strong>${f_signed} N</strong></div>
      <div class="phys-row"><span>Validasi Hooke:</span> <strong>F berlawanan &Delta;x</strong></div>
    `;
    lastPhysicsSummary = `Pegas: k=${PHYS_K.toFixed(1)}, dx=${signedDx}m, F=${f_signed}N`;
  }

  if (activeMisconception !== prevMisconception) {
    updateScaffoldingUI();
  }

  if (physicsDataContainer) {
    physicsDataContainer.innerHTML = htmlTelemetry;
  }
}

function setupPhysicsModule() {
  Matter.World.clear(simulationEngine.world);
  simulationEngine.world.gravity.y = 1;
  interactiveBlock = null;
  moduleConstraint = null;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const thickness = 60;

  const floorStyle = { isStatic: true, render: { fillStyle: 'rgba(30, 41, 59, 0.8)' } };
  const wallStyle = { isStatic: true, render: { visible: false } };

  const walls = [
    Bodies.rectangle(w / 2, h + thickness / 2, w * 2, thickness, wallStyle),
    Bodies.rectangle(-thickness / 2, h / 2, thickness, h * 2, wallStyle),
    Bodies.rectangle(w + thickness / 2, h / 2, thickness, h * 2, wallStyle)
  ];

  if (currentModuleIndex === 0) {
    // ======= MODUL 1: GAYA GESEK =======
    const floor = Bodies.rectangle(w / 2, h - 60, w, thickness, floorStyle);
    interactiveBlock = Bodies.rectangle(w / 2, h - 160, 100, 100, {
      friction: PHYS_MU,
      frictionAir: 0.02,
      restitution: 0.1,
      render: { fillStyle: '#3B82F6', strokeStyle: '#2563EB', lineWidth: 3 }
    });
    Body.setMass(interactiveBlock, PHYS_M);
    Composite.add(simulationEngine.world, [...walls, floor, interactiveBlock]);
  } else if (currentModuleIndex === 1) {
    // ======= MODUL 2: TEGANGAN TALI =======
    const anchorX = w / 2;
    const anchorY = 60;
    const ropeLength = Math.min(h * 0.4, 300);

    const anchorDot = Bodies.circle(anchorX, anchorY, 10, {
      isStatic: true,
      render: { fillStyle: '#F8FAFC' }
    });

    interactiveBlock = Bodies.rectangle(anchorX + 100, anchorY + ropeLength, 70, 70, {
      frictionAir: 0.002,
      restitution: 0.1,
      render: { fillStyle: '#F59E0B', strokeStyle: '#D97706', lineWidth: 3 }
    });
    Body.setMass(interactiveBlock, PHYS_M);

    moduleConstraint = Constraint.create({
      pointA: { x: anchorX, y: anchorY },
      bodyB: interactiveBlock,
      stiffness: 1,
      length: ropeLength,
      render: { strokeStyle: '#F8FAFC', lineWidth: 3 }
    });

    Composite.add(simulationEngine.world, [...walls, anchorDot, interactiveBlock, moduleConstraint]);
  } else if (currentModuleIndex === 2) {
    // ======= MODUL 3: GAYA PEGAS =======
    simulationEngine.world.gravity.y = 0;

    const anchorX = w / 2;
    const anchorY = h / 2;

    const anchorDot = Bodies.circle(anchorX, anchorY, 10, {
      isStatic: true,
      render: { fillStyle: '#F8FAFC' }
    });

    interactiveBlock = Bodies.rectangle(anchorX + 180, anchorY, 96, 96, {
      frictionAir: 0.02,
      restitution: 0.5,
      render: { fillStyle: '#10B981', strokeStyle: '#059669', lineWidth: 3 }
    });
    Body.setMass(interactiveBlock, PHYS_M);

    moduleConstraint = Constraint.create({
      pointA: { x: anchorX, y: anchorY },
      bodyB: interactiveBlock,
      stiffness: Math.min(0.25, PHYS_K / 400),
      damping: 0.01,
      render: { type: 'spring', strokeStyle: '#F8FAFC', lineWidth: 3 }
    });

    Composite.add(simulationEngine.world, [...walls, anchorDot, interactiveBlock, moduleConstraint]);
  }
}

// --- Computer Vision & ML (MediaPipe Hands + TensorFlow.js) ---
async function initCamera() {
  participantId = (participantInput?.value || 'Siswa-01').trim() || 'Siswa-01';
  if (participantBadge) participantBadge.textContent = `Peserta: ${participantId}`;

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
      onFrame: async () => {
        await hands.send({ image: videoElement });
      },
      width: window.innerWidth,
      height: window.innerHeight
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
  const now = Date.now();
  const delta = now - lastFrameTime;
  lastFrameTime = now;
  if (delta > 0) {
    const fps = 1000 / delta;
    fpsArray.push(fps);
    if (fpsArray.length > 10) fpsArray.shift();
    lastAvgFps = Math.round(fpsArray.reduce((a, b) => a + b) / fpsArray.length);
  }

  if (!canvasCtx) return;
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    const landmarks = results.multiHandLandmarks[0];
    latestLandmarks = landmarks;

    // Inferensi TensorFlow.js berbasis 21 titik kunci MediaPipe
    latestMLResult = gestureML.predict(landmarks);

    if (mlClass) {
      mlClass.textContent = latestMLResult.label === 'tepat' ? 'Gestur Tepat' : 'Gestur Tidak Tepat';
      mlClass.style.color = latestMLResult.label === 'tepat' ? '#10B981' : '#EF4444';
    }
    if (mlConfidence) mlConfidence.textContent = `${latestMLResult.confidence}%`;
    if (mlFps) mlFps.textContent = `${latestMLResult.latencyMs} ms | ${lastAvgFps} FPS`;

    if (drawConnectors && drawLandmarks && HAND_CONNECTIONS) {
      drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#00FF00', lineWidth: 3 });
      drawLandmarks(canvasCtx, landmarks, { color: '#FF0000', lineWidth: 1, radius: 4 });
    }

    // Hitung jumlah jari untuk pemilihan 3 modul & reset
    let count = 0;
    if (landmarks[8].y < landmarks[6].y) count++;
    if (landmarks[12].y < landmarks[10].y) count++;
    if (landmarks[16].y < landmarks[14].y) count++;
    if (landmarks[20].y < landmarks[18].y) count++;

    if (count === 4) {
      const isThumbOut = Math.abs(landmarks[4].x - landmarks[17].x) > Math.abs(landmarks[3].x - landmarks[17].x) + 0.02;
      if (isThumbOut) count = 5;
    }

    if (count === 0) {
      isPinching = false;
      isDraggingBlock = false;
      isAdjustingParam = false;
      detectFingerCount(count);
    } else {
      detectPinch(landmarks);
      if (!isPinching) {
        detectFingerCount(count);
      } else {
        fingerCountFrames = 0;
        stableFingerCount = 0;
      }
    }

    // Rekam log percobaan otomatis tiap 2 detik saat interaksi berlangsung
    if (now - lastLogTime > 2000 && (isPinching || count >= 0)) {
      lastLogTime = now;
      gestureML.addExperimentLog({
        participantId,
        moduleName: learningModules[currentModuleIndex].title,
        scaffoldingStage,
        gestureLabel: latestMLResult.label,
        gestureConfidence: latestMLResult.confidence,
        latencyMs: latestMLResult.latencyMs,
        fps: lastAvgFps,
        physicsSummary: lastPhysicsSummary,
        misconception: activeMisconception || '-',
        preTestScore,
        postTestScore
      });
      if (datasetCountEl) {
        datasetCountEl.textContent = `${gestureML.userDataset.length} sampel | ${gestureML.experimentLogs.length} log`;
      }
    }
  } else {
    latestLandmarks = null;
    gestureIntent.textContent = 'Tidak Ada';
    fingerCountFrames = 0;
    stableFingerCount = 0;
    isPinching = false;
    isDraggingBlock = false;
    if (mlClass) {
      mlClass.textContent = 'Mencari Tangan...';
      mlClass.style.color = '#F59E0B';
    }
    if (mlConfidence) mlConfidence.textContent = '0%';
  }

  canvasCtx.restore();
}

function detectFingerCount(count) {
  if (count >= 1 && count <= 3) {
    gestureIntent.textContent = `${count} Jari Terdeteksi`;
    gestureIntent.style.color = '#60A5FA';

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
      }
    } else {
      stableFingerCount = count;
      fingerCountFrames = 0;
    }
  } else if (count === 0) {
    gestureIntent.textContent = 'Mengepalkan Tangan (Reset)';
    gestureIntent.style.color = '#EF4444';

    if (stableFingerCount === 0) {
      fingerCountFrames++;
      if (fingerCountFrames === STABLE_FRAMES_REQUIRED) {
        setupPhysicsModule();
        gestureIntent.textContent = '✓ Modul Di-reset';
        gestureIntent.style.color = '#10B981';
        fingerCountFrames = -30;
      }
    } else {
      stableFingerCount = 0;
      fingerCountFrames = 0;
    }
  } else {
    gestureIntent.textContent = 'Gunakan 1–3 Jari / Kepal / Pinch';
    gestureIntent.style.color = '#F59E0B';
    fingerCountFrames = 0;
    stableFingerCount = -1;
  }
}

function detectPinch(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const distance = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);

  if (distance < 0.06) {
    isPinching = true;

    const pinchX = (1 - thumbTip.x) * window.innerWidth;
    const pinchY = thumbTip.y * window.innerHeight;

    if (!isDraggingBlock && !isAdjustingParam) {
      if (interactiveBlock) {
        const bx = interactiveBlock.position.x;
        const by = interactiveBlock.position.y;
        if (Math.abs(pinchX - bx) < 150 && Math.abs(pinchY - by) < 150) {
          isDraggingBlock = true;
          lastDragX = pinchX;
          lastDragY = pinchY;
          dragVelX = 0;
          dragVelY = 0;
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
      gestureIntent.textContent = 'Menggeser Objek (Pinch)';
      gestureIntent.style.color = '#F59E0B';
      // Hitung kecepatan dorong agar balok bisa meluncur saat dilepas (khususnya Gaya Gesek)
      dragVelX = Math.max(-25, Math.min(25, (pinchX - lastDragX) * 0.45));
      dragVelY = Math.max(-20, Math.min(20, (pinchY - lastDragY) * 0.45));
      lastDragX = pinchX;
      lastDragY = pinchY;

      let targetX = Math.max(60, Math.min(window.innerWidth - 60, pinchX));
      let targetY = Math.max(60, Math.min(window.innerHeight - 60, pinchY));

      if (currentModuleIndex === 0) {
        // Gaya Gesek: jaga balok tetap di atas permukaan lantai
        targetY = Math.min(targetY, window.innerHeight - 140);
      } else if (currentModuleIndex === 1 && moduleConstraint) {
        // Gaya Tegangan Tali: jaga jarak bandul tetap sepanjang tali (ropeLength) agar tidak memantul liar
        const anchorX = window.innerWidth / 2;
        const anchorY = 60;
        const ropeLength = moduleConstraint.length;
        const dx = targetX - anchorX;
        const dy = Math.max(20, targetY - anchorY);
        const dist = Math.hypot(dx, dy) || 1;
        targetX = anchorX + (dx / dist) * ropeLength;
        targetY = anchorY + (dy / dist) * ropeLength;
      }

      Body.setPosition(interactiveBlock, { x: targetX, y: targetY });
      Body.setVelocity(interactiveBlock, { x: 0, y: 0 });
    } else if (isAdjustingParam) {
      const deltaY = lastPinchY - pinchY;
      if (Math.abs(deltaY) > 3) {
        const step = deltaY * 0.01;
        if (currentModuleIndex === 0) {
          PHYS_MU = Math.max(0.05, Math.min(1.0, PHYS_MU + step * 0.5));
          if (interactiveBlock) interactiveBlock.friction = PHYS_MU;
          paramAdjustFeedback = `Koef. Gesek: ${PHYS_MU.toFixed(2)}`;
          gestureIntent.textContent = `Ubah μ: ${PHYS_MU.toFixed(2)}`;
        } else if (currentModuleIndex === 1) {
          PHYS_M = Math.max(1, Math.min(50, PHYS_M + step * 2));
          PHYS_W = parseFloat((PHYS_M * PHYS_G).toFixed(1));
          if (interactiveBlock) Body.setMass(interactiveBlock, PHYS_M);
          paramAdjustFeedback = `Massa: ${PHYS_M.toFixed(1)} kg`;
          gestureIntent.textContent = `Ubah Massa: ${PHYS_M.toFixed(1)} kg`;
        } else if (currentModuleIndex === 2) {
          PHYS_K = Math.max(5, Math.min(100, PHYS_K + step * 5));
          if (moduleConstraint) moduleConstraint.stiffness = Math.min(0.25, PHYS_K / 400);
          paramAdjustFeedback = `Konstanta k: ${PHYS_K.toFixed(1)} N/m`;
          gestureIntent.textContent = `Ubah k: ${PHYS_K.toFixed(1)} N/m`;
        }
        gestureIntent.style.color = '#A78BFA';
        lastPinchY = pinchY;
      } else {
        gestureIntent.textContent = 'Mengatur Parameter ↕';
        gestureIntent.style.color = '#A78BFA';
      }
    }

    // Progres Scaffolding Digital (Tahap 1 -> 2 -> 3) berdasarkan interaksi nyata
    interactionFrames++;
    const nextStage = interactionFrames >= 120 ? 3 : interactionFrames >= 50 ? 2 : 1;
    if (nextStage !== scaffoldingStage) {
      scaffoldingStage = nextStage;
      updateScaffoldingUI();
    } else if (activeMisconception) {
      updateScaffoldingUI();
    }
  } else {
    if (isPinching) {
      if (isAdjustingParam && paramAdjustFeedback) {
        let lockedText = '';
        if (currentModuleIndex === 0) {
          lockedText = `✓ TERKUNCI — μ = ${PHYS_MU.toFixed(2)} → f_k = ${(PHYS_MU * PHYS_W).toFixed(1)} N`;
        } else if (currentModuleIndex === 1) {
          lockedText = `✓ TERKUNCI — Massa = ${PHYS_M.toFixed(1)} kg → w = ${PHYS_W} N`;
        } else if (currentModuleIndex === 2) {
          lockedText = `✓ TERKUNCI — k = ${PHYS_K.toFixed(1)} N/m`;
        }
        gestureIntent.textContent = lockedText;
        gestureIntent.style.color = '#10B981';

        setTimeout(() => {
          if (gestureIntent.textContent === lockedText) {
            gestureIntent.textContent = 'Tangan Terbuka';
            gestureIntent.style.color = '#10B981';
          }
        }, 3000);

        if (scaffoldingStage === 3 && conclusionTextEl) {
          conclusionTextEl.innerHTML = learningModules[currentModuleIndex].getConclusion();
        }
      } else {
        gestureIntent.textContent = 'Tangan Terbuka';
        gestureIntent.style.color = '#10B981';
      }

      if (isDraggingBlock && interactiveBlock && currentModuleIndex === 0) {
        // Berikan momentum horizontal saat balok dilepas di Modul Gaya Gesek
        Body.setVelocity(interactiveBlock, { x: dragVelX, y: Math.max(0, dragVelY * 0.2) });
      }
      isPinching = false;
      isDraggingBlock = false;
      isAdjustingParam = false;
      paramAdjustFeedback = '';
      dragVelX = 0;
      dragVelY = 0;
    } else {
      gestureIntent.textContent = 'Tangan Terbuka';
      gestureIntent.style.color = '#10B981';
    }
  }
}
