import './style.css';
import { LabSimulation, G } from './labPhysics.js';
import { GestureMLClassifier } from './gestureML.js';

const Hands = window.Hands;
const Camera = window.Camera;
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
      stage3: 'Tahap 3 (Mandiri): Luncurkan lagi dengan kecepatan yang mirip setelah μ diubah. Bandingkan jarak berhenti (d) di tabel. Mana yang lebih jauh?'
    },
    getConclusion: () => {
      const { mu, m } = labSim.params;
      const last = lastTrialOf(0);
      const fromData = last
        ? ` Pada percobaanmu ke-${last.no}, balok dilempar dengan v₀ = ${last.data.v0.toFixed(2)} m/s dan berhenti setelah <strong>${last.data.d.toFixed(2)} m</strong> (rumus d = v₀²/(2μg) memberi ${last.data.dTeori.toFixed(2)} m).`
        : '';
      return `<p><strong>Kesimpulan:</strong> Gaya gesek kinetis (f<sub>k</sub>) hanya muncul saat balok bergerak dan arahnya <strong>selalu berlawanan</strong> dengan arah gerak. Besarnya <strong>f<sub>k</sub> = μ &times; N</strong> = ${mu.toFixed(2)} &times; ${(m * G).toFixed(1)} N = <strong>${(mu * m * G).toFixed(1)} N</strong>.${fromData}</p>`;
    }
  },
  {
    id: 'tegangan_tali',
    title: 'Gaya Tegangan Tali (T)',
    formula: 'T = m⋅g⋅cosθ + m⋅v²/L',
    theory: 'Gaya tarik sepanjang tali. Saat berayun, tali menahan berat sekaligus "membelokkan" bandul.',
    instruction: 'untuk menarik bandul ke samping. Lepaskan dan perhatikan T saat bandul lewat titik terendah.',
    scaffolding: {
      stage1: 'Tahap 1 (Bantuan Penuh): Cubit bandul oranye, tarik ke samping (θ ≥ 15°), lalu lepaskan. Tunggu satu ayunan penuh.',
      stage2: 'Tahap 2 (Pemantik): Perhatikan panah biru T. Di titik terendah T lebih besar dari w, di titik terjauh lebih kecil. Kenapa?',
      stage3: 'Tahap 3 (Mandiri): Ubah massa (m), lalu ayunkan dari sudut yang sama. Apakah periodenya berubah? Bagaimana dengan T maks?'
    },
    getConclusion: () => {
      const { m } = labSim.params;
      const last = lastTrialOf(1);
      const fromData = last
        ? ` Pada percobaanmu ke-${last.no} (θ₀ = ${last.data.theta0Deg.toFixed(0)}°), T maksimum terukur <strong>${last.data.tMaxUkur.toFixed(1)} N</strong>, lebih besar dari w = ${last.data.w.toFixed(1)} N. Periodenya ${last.data.periodUkur.toFixed(2)} s dan tidak bergantung pada massa.`
        : '';
      return `<p><strong>Kesimpulan:</strong> Saat bandul berayun, <strong>T = m·g·cosθ + m·v²/L</strong>. Di titik terjauh (v = 0), T = m·g·cosθ <strong>lebih kecil</strong> dari w. Di titik terendah, v paling besar sehingga T <strong>paling besar</strong>: T<sub>maks</sub> = m·g(3 − 2cosθ₀). Dengan m = ${m.toFixed(1)} kg, berat w = ${(m * G).toFixed(1)} N.${fromData}</p>`;
    }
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
      stage3: 'Tahap 3 (Mandiri): Ubah konstanta pegas (k), lalu tarik dan lepas dari simpangan yang sama. Bandingkan periode getarannya di tabel.'
    },
    getConclusion: () => {
      const { k } = labSim.params;
      const last = lastTrialOf(2);
      const fromData = last
        ? ` Pada percobaanmu ke-${last.no} (k = ${last.data.k.toFixed(0)} N/m, Δx = ${Math.abs(last.data.x0).toFixed(2)} m), gaya pemulih maksimumnya ${last.data.fMax.toFixed(1)} N dan periode getarannya <strong>${last.data.periodUkur.toFixed(2)} s</strong>.`
        : '';
      return `<p><strong>Kesimpulan:</strong> Gaya pegas adalah gaya pemulih yang <strong>selalu berlawanan arah</strong> dengan simpangan (Δx): <strong>F = −k &times; Δx</strong>. Dengan k = ${k.toFixed(1)} N/m, makin jauh pegas ditarik, makin besar gaya yang menariknya kembali. Makin besar k, makin cepat getarannya.${fromData}</p>`;
    }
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
    text: '2. Sebuah bandul berayun bebas. Di posisi mana tegangan tali (T) paling besar?',
    options: [
      'Di titik terjauh, saat bandul sesaat berhenti',
      'Di titik terendah, saat kecepatan bandul paling besar',
      'Sama besar di semua posisi'
    ],
    answer: 1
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
let labSim = null; // simulasi fisika (labPhysics.js)
const trialsByModule = { 0: [], 1: [], 2: [] };

let camera = null;
let hands = null;
const gestureML = new GestureMLClassifier();

// Gesture & ML State
let stableFingerCount = 0;
let fingerCountFrames = 0;
const STABLE_FRAMES_REQUIRED = 40;
let latestLandmarks = null;
let latestMLResult = { label: 'tidak_tepat', confidence: 0, latencyMs: 0 };

// Deteksi cubitan: jarak ibu jari–telunjuk dibagi ukuran tangan,
// dengan histeresis supaya cubitan tidak "lepas sendiri" karena getaran.
const PINCH_ON_RATIO = 0.33;
const PINCH_OFF_RATIO = 0.5;
const OPEN_HAND_RATIO = 0.7; // jari baru dihitung bila tangan jelas terbuka
const PINCH_SMOOTHING = 0.55;

// Pinch & Scaffolding State
let isPinching = false;
let smoothPinch = null;
let lastPinchY = 0;
let isDraggingBlock = false;
let isAdjustingParam = false;
let paramAdjustFeedback = '';

let scaffoldingStage = 1; // 1: Bantuan Penuh, 2: Pemantik, 3: Mandiri + Kesimpulan
let activeMisconception = '';
let lastLogTime = 0;
let experimentStartTime = Date.now();
let lastAvgFps = 0;
let lastPhysicsSummary = '';

// Target percobaan nyata per modul (untuk naik tahap Scaffolding)
const GOAL_LIMITS = {
  MIN_LAUNCH_SPEED: 0.5, // m/s
  MIN_PENDULUM_DEG: 15,
  MIN_SPRING_DX: 0.3 // m
};

let moduleGoals = {
  0: { actionDone: false, paramChanged: false, actionText: 'Luncurkan balok sampai berhenti (v₀ ≥ 0.5 m/s)', paramText: 'Ubah koef. gesek (μ)' },
  1: { actionDone: false, paramChanged: false, actionText: 'Ayunkan bandul (θ ≥ 15°) satu ayunan penuh', paramText: 'Ubah massa (m)' },
  2: { actionDone: false, paramChanged: false, actionText: 'Tarik pegas (|Δx| ≥ 0.3 m) lalu lepas', paramText: 'Ubah konstanta (k)' }
};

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
const liveObsBody = document.getElementById('live-obs-body');
const obsHead = document.getElementById('live-obs-head');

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
const scaffoldingTargetsEl = document.getElementById('scaffolding-targets');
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
  initLab();
  renderCurrentModule();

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
        mlStatus.textContent = res.pureRealTime
          ? `TF.js 100% Real-Time (${res.metrics.accuracy}%)`
          : `TF.js Terlatih (${res.metrics.accuracy}%)`;
        mlStatus.style.color = '#10B981';
      }
    } finally {
      btnRetrain.disabled = false;
    }
  });

  btnExportCsv?.addEventListener('click', () => {
    downloadFile(`dataset_gestur_${participantId}.csv`, gestureML.exportGestureDatasetCSV(), 'text/csv');
    downloadFile(`log_percobaan_${participantId}.csv`, gestureML.exportExperimentLogsCSV(), 'text/csv');
    downloadFile(`data_pengamatan_realtime_${participantId}.csv`, gestureML.exportObservationsCSV(), 'text/csv');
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

  // Reset scaffolding progression & target percobaan saat ganti modul
  scaffoldingStage = 1;
  activeMisconception = '';
  experimentStartTime = Date.now();
  if (labSim && labSim.moduleIndex !== currentModuleIndex) labSim.setModule(currentModuleIndex);
  renderObsTable();
  if (moduleGoals[currentModuleIndex]) {
    moduleGoals[currentModuleIndex].actionDone = false;
    moduleGoals[currentModuleIndex].paramChanged = false;
  }
  updateScaffoldingUI();
}

function evaluateGoalStage() {
  const g = moduleGoals[currentModuleIndex];
  if (!g) return;
  const nextStage = g.actionDone && g.paramChanged ? 3 : g.actionDone ? 2 : 1;
  if (nextStage !== scaffoldingStage) {
    scaffoldingStage = nextStage;
    updateScaffoldingUI();
  }
}

const OBS_HEADERS = {
  0: ['#', 'μ ; v₀', 'd ukur', 'd teori', 'Selisih'],
  1: ['#', 'θ₀ ; m', 'T maks ukur', 'T maks teori', 'Selisih'],
  2: ['#', 'k ; Δx', 'Periode ukur', 'Periode teori', 'Selisih']
};

function lastTrialOf(moduleIndex) {
  const list = trialsByModule[moduleIndex].filter((t) => t.valid);
  return list[list.length - 1] || null;
}

function renderObsTable() {
  if (obsHead) {
    obsHead.innerHTML = `<tr>${OBS_HEADERS[currentModuleIndex].map((h) => `<th>${h}</th>`).join('')}</tr>`;
  }
  if (!liveObsBody) return;
  const recent = trialsByModule[currentModuleIndex].slice(-5).reverse();
  if (recent.length === 0) {
    liveObsBody.innerHTML = '<tr><td colspan="5" class="obs-empty">Belum ada percobaan. Cubit benda, lalu lepaskan.</td></tr>';
    return;
  }
  liveObsBody.innerHTML = recent
    .map((r) => {
      const err = r.errorPct == null ? r.status : `${r.errorPct.toFixed(1)}%`;
      const title = [r.status, r.note].filter(Boolean).join(' · ');
      return `<tr title="${title}" class="${r.valid ? '' : 'obs-invalid'}"><td>${r.no}</td><td>${r.paramText}</td><td>${r.measuredText}</td><td>${r.theoryText}</td><td>${err}</td></tr>`;
    })
    .join('');
}

function onTrialComplete(trial) {
  trialsByModule[trial.module].push(trial);
  const elapsedSec = Number(((Date.now() - experimentStartTime) / 1000).toFixed(1));
  gestureML.addLiveObservation({
    participantId,
    moduleName: learningModules[trial.module].title,
    elapsedSec,
    trialNo: trial.no,
    paramText: trial.paramText,
    measuredText: trial.measuredText,
    theoryText: trial.theoryText,
    errorPct: trial.errorPct == null ? '' : Number(trial.errorPct.toFixed(2)),
    limitStatus: trial.status,
    note: trial.note,
    data: trial.data
  });

  const goal = moduleGoals[trial.module];
  if (trial.valid && goal && !goal.actionDone) {
    const d = trial.data;
    const ok =
      (trial.module === 0 && d.v0 >= GOAL_LIMITS.MIN_LAUNCH_SPEED) ||
      (trial.module === 1 && d.theta0Deg >= GOAL_LIMITS.MIN_PENDULUM_DEG) ||
      (trial.module === 2 && Math.abs(d.x0) >= GOAL_LIMITS.MIN_SPRING_DX);
    if (ok) goal.actionDone = true;
  }
  if (trial.module === currentModuleIndex) {
    renderObsTable();
    evaluateGoalStage();
    updateScaffoldingUI();
  }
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

  if (scaffoldingTargetsEl && moduleGoals[currentModuleIndex]) {
    const g = moduleGoals[currentModuleIndex];
    scaffoldingTargetsEl.innerHTML = `
      <div class="target-item ${g.actionDone ? 'done' : ''}">${g.actionDone ? '✓' : '○'} Target 1: ${g.actionText}</div>
      <div class="target-item ${g.paramChanged ? 'done' : ''}">${g.paramChanged ? '✓' : '○'} Target 2: ${g.paramText}</div>
    `;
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

// --- Simulasi Fisika (labPhysics.js, satuan SI) ---
function initLab() {
  labSim = new LabSimulation(matterContainer, { onTrial: onTrialComplete });
  labSim.setModule(currentModuleIndex);

  window.addEventListener('resize', () => {
    labSim.resize();
    if (canvasElement) {
      canvasElement.width = window.innerWidth;
      canvasElement.height = window.innerHeight;
    }
  });

  // Perbarui panel data ±10x per detik (cukup halus, tidak membebani DOM)
  setInterval(updateTelemetry, 100);
}

function updateTelemetry() {
  if (!labSim) return;
  if (physicsDataContainer) {
    physicsDataContainer.innerHTML = labSim
      .getReadout()
      .map(([k, v]) => `<div class="phys-row"><span>${k}:</span> <strong>${v}</strong></div>`)
      .join('');
  }
  lastPhysicsSummary = labSim.getSummary();

  const hint = labSim.getHint();
  if (hint !== activeMisconception) {
    activeMisconception = hint;
    updateScaffoldingUI();
  }
}

function resetExperiment() {
  labSim?.reset();
}

// --- Computer Vision & ML (MediaPipe Hands + TensorFlow.js) ---
async function initCamera() {
  participantId = (participantInput?.value || 'Siswa-01').trim() || 'Siswa-01';
  if (participantBadge) participantBadge.textContent = `Peserta: ${participantId}`;

  btnStartCamera.innerHTML = 'Menyiapkan kamera...';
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
      width: 1280,
      height: 720
    });

    await camera.start();
    startOverlay.classList.add('hidden');
    camStatus.textContent = 'Aktif';
    experimentStartTime = Date.now();
  } catch (error) {
    console.error(error);
    alert('Gagal mengakses kamera!');
    btnStartCamera.textContent = 'Coba Lagi';
    btnStartCamera.disabled = false;
  }
}

/**
 * Ubah titik landmark (0..1 terhadap frame kamera) ke piksel layar.
 * Video ditampilkan dengan object-fit: cover (sebagian frame terpotong) dan
 * dicerminkan, jadi perlu dihitung skala & potongannya agar posisi jari
 * tepat berada di atas benda yang terlihat.
 *  - rawX : koordinat untuk kanvas landmark (kanvasnya ikut dicerminkan CSS)
 *  - x    : koordinat layar sebenarnya (untuk simulasi fisika)
 */
function landmarkToScreen(lm) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const vw = videoElement.videoWidth || W;
  const vh = videoElement.videoHeight || H;
  const scale = Math.max(W / vw, H / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const rawX = lm.x * dw + (W - dw) / 2;
  const y = lm.y * dh + (H - dh) / 2;
  return { rawX, x: W - rawX, y };
}

function drawHand(landmarks) {
  const pts = landmarks.map(landmarkToScreen);
  canvasCtx.lineWidth = 3;
  canvasCtx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
  canvasCtx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS || []) {
    canvasCtx.moveTo(pts[a].rawX, pts[a].y);
    canvasCtx.lineTo(pts[b].rawX, pts[b].y);
  }
  canvasCtx.stroke();
  canvasCtx.fillStyle = 'rgba(248, 113, 113, 0.95)';
  for (const p of pts) {
    canvasCtx.beginPath();
    canvasCtx.arc(p.rawX, p.y, 4, 0, Math.PI * 2);
    canvasCtx.fill();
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

    // Inferensi TensorFlow.js berbasis 21 titik kunci MediaPipe (dengan ambang batas >= 75%)
    latestMLResult = gestureML.predict(landmarks);

    if (mlClass) {
      if (latestMLResult.label === 'tepat') {
        mlClass.textContent = 'Gestur Tepat (Valid)';
        mlClass.style.color = '#10B981';
      } else if (latestMLResult.rejectedByThreshold) {
        mlClass.textContent = 'Ditolak (< 75%)';
        mlClass.style.color = '#F59E0B';
      } else {
        mlClass.textContent = 'Gestur Tidak Tepat';
        mlClass.style.color = '#EF4444';
      }
    }
    if (mlConfidence) mlConfidence.textContent = `${latestMLResult.confidence}%`;
    if (mlFps) mlFps.textContent = `${latestMLResult.latencyMs} ms | ${lastAvgFps} FPS`;

    drawHand(landmarks);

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

    const mlValid = !gestureML.isReady || latestMLResult.label === 'tepat';

    if (!mlValid && !isPinching) {
      // ML hanya menyaring awal interaksi; cubitan yang sedang berjalan tidak diputus
      // (memutus di tengah jalan membuat benda "jatuh" tiba-tiba).
      fingerCountFrames = 0;
      labSim?.setHand(null);
      gestureIntent.textContent = latestMLResult.rejectedByThreshold
        ? `Gestur Ragu (${latestMLResult.probTepatPct}% < 75%)`
        : `Gestur Tidak Tepat (${latestMLResult.confidence}%)`;
      gestureIntent.style.color = latestMLResult.rejectedByThreshold ? '#F59E0B' : '#EF4444';
    } else if (count === 0 && !isPinching) {
      labSim?.setHand(null);
      detectFingerCount(count);
    } else {
      const ratio = handlePinch(landmarks, performance.now());
      if (!isPinching && ratio > OPEN_HAND_RATIO) {
        detectFingerCount(count);
      } else {
        fingerCountFrames = 0;
        stableFingerCount = -1;
      }
    }

    // Rekam log percobaan otomatis tiap 2 detik saat tangan terdeteksi
    if (now - lastLogTime > 2000) {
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
    if (isPinching) endPinch();
    smoothPinch = null;
    labSim?.setHand(null);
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
        resetExperiment();
        gestureIntent.textContent = '✓ Percobaan Di-reset';
        gestureIntent.style.color = '#10B981';
        fingerCountFrames = -30;
      }
    } else {
      stableFingerCount = 0;
      fingerCountFrames = 0;
    }
  } else {
    gestureIntent.textContent = 'Gunakan 1–3 Jari / Kepal / Cubit';
    gestureIntent.style.color = '#F59E0B';
    fingerCountFrames = 0;
    stableFingerCount = -1;
  }
}

/**
 * Deteksi & proses cubitan. Mengembalikan rasio jarak ibu jari–telunjuk
 * terhadap ukuran tangan (kecil = mencubit, besar = terbuka).
 */
function handlePinch(landmarks, tMs) {
  const thumb = landmarkToScreen(landmarks[4]);
  const index = landmarkToScreen(landmarks[8]);
  const wrist = landmarkToScreen(landmarks[0]);
  const middleBase = landmarkToScreen(landmarks[9]);
  const handSize = Math.max(Math.hypot(wrist.x - middleBase.x, wrist.y - middleBase.y), 1);
  const ratio = Math.hypot(thumb.x - index.x, thumb.y - index.y) / handSize;

  // Titik cubit = tengah antara ujung ibu jari & telunjuk, dihaluskan (EMA)
  const px = (thumb.x + index.x) / 2;
  const py = (thumb.y + index.y) / 2;
  if (!smoothPinch) smoothPinch = { x: px, y: py };
  else {
    smoothPinch.x += PINCH_SMOOTHING * (px - smoothPinch.x);
    smoothPinch.y += PINCH_SMOOTHING * (py - smoothPinch.y);
  }

  const pinchNow = isPinching ? ratio < PINCH_OFF_RATIO : ratio < PINCH_ON_RATIO;
  labSim?.setHand(smoothPinch.x, smoothPinch.y, pinchNow);

  if (pinchNow) {
    if (!isPinching) startPinch(smoothPinch.x, smoothPinch.y, tMs);
    continuePinch(smoothPinch.x, smoothPinch.y, tMs);
  } else if (isPinching) {
    endPinch();
  } else {
    gestureIntent.textContent = 'Tangan Terbuka';
    gestureIntent.style.color = '#10B981';
  }
  return ratio;
}

function startPinch(x, y, tMs) {
  isPinching = true;
  if (labSim && labSim.grab(x, y, tMs)) {
    isDraggingBlock = true;
  } else {
    isAdjustingParam = true;
    lastPinchY = y;
  }
}

function continuePinch(x, y, tMs) {
  if (isDraggingBlock) {
    labSim.drag(x, y, tMs);
    gestureIntent.textContent = 'Memegang Benda (Cubit)';
    gestureIntent.style.color = '#F59E0B';
    return;
  }
  if (!isAdjustingParam || !labSim) return;

  const deltaY = lastPinchY - y;
  if (Math.abs(deltaY) <= 3) {
    gestureIntent.textContent = 'Mengatur Parameter ↕';
    gestureIntent.style.color = '#A78BFA';
    return;
  }
  const step = deltaY * 0.01;
  const p = labSim.params;
  if (currentModuleIndex === 0) {
    labSim.setParam('mu', Math.max(0.05, Math.min(1.0, p.mu + step * 0.5)));
    paramAdjustFeedback = `Koef. Gesek: ${labSim.params.mu.toFixed(2)}`;
    gestureIntent.textContent = `Ubah μ: ${labSim.params.mu.toFixed(2)}`;
    moduleGoals[0].paramChanged = true;
  } else if (currentModuleIndex === 1) {
    labSim.setParam('m', Math.max(1, Math.min(50, p.m + step * 2)));
    paramAdjustFeedback = `Massa: ${labSim.params.m.toFixed(1)} kg`;
    gestureIntent.textContent = `Ubah Massa: ${labSim.params.m.toFixed(1)} kg`;
    moduleGoals[1].paramChanged = true;
  } else if (currentModuleIndex === 2) {
    labSim.setParam('k', Math.max(5, Math.min(100, p.k + step * 5)));
    paramAdjustFeedback = `Konstanta k: ${labSim.params.k.toFixed(1)} N/m`;
    gestureIntent.textContent = `Ubah k: ${labSim.params.k.toFixed(1)} N/m`;
    moduleGoals[2].paramChanged = true;
  }
  evaluateGoalStage();
  updateScaffoldingUI();
  gestureIntent.style.color = '#A78BFA';
  lastPinchY = y;
}

function endPinch() {
  if (isDraggingBlock) labSim?.release();

  if (isAdjustingParam && paramAdjustFeedback && labSim) {
    const { mu, m, k } = labSim.params;
    let lockedText = '';
    if (currentModuleIndex === 0) lockedText = `✓ TERKUNCI — μ = ${mu.toFixed(2)} → f_k = ${(mu * m * G).toFixed(1)} N`;
    else if (currentModuleIndex === 1) lockedText = `✓ TERKUNCI — m = ${m.toFixed(1)} kg → w = ${(m * G).toFixed(1)} N`;
    else lockedText = `✓ TERKUNCI — k = ${k.toFixed(1)} N/m`;
    gestureIntent.textContent = lockedText;
    gestureIntent.style.color = '#10B981';
    setTimeout(() => {
      if (gestureIntent.textContent === lockedText) gestureIntent.textContent = 'Tangan Terbuka';
    }, 3000);
    if (scaffoldingStage === 3 && conclusionTextEl) {
      conclusionTextEl.innerHTML = learningModules[currentModuleIndex].getConclusion();
    }
  } else {
    gestureIntent.textContent = 'Tangan Terbuka';
    gestureIntent.style.color = '#10B981';
  }

  isPinching = false;
  isDraggingBlock = false;
  isAdjustingParam = false;
  paramAdjustFeedback = '';
}
