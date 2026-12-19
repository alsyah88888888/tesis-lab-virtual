import './style.css';
import { LabSimulation } from './labPhysics.js';
import { GestureMLClassifier } from './gestureML.js';
import { LESSONS, STEPS, fmt } from './lessons.js';

const Hands = window.Hands;
const Camera = window.Camera;
const HAND_CONNECTIONS = window.HAND_CONNECTIONS;

// ======================================================================
// Konstanta
// ======================================================================
const USER_KEY = 'labvirtual.user';
const SESSIONS_KEY = 'labvirtual.sessions';
const WEBHOOK_KEY = 'labvirtual.webhook';
// Tempel URL Web App Google Apps Script Anda di bawah ini agar data siswa otomatis masuk ke Google Sheets:
const SHEETS_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbyS55w492Lf8qZ_DHQmeFvVCz2cPKueA0PpAiZCk0nKc1AiLptLc6Z1muxHgCwHmUQR/exec';
const IS_RESEARCHER = new URLSearchParams(location.search).has('peneliti');
const CAMERA_STEPS = new Set(['carapakai', 'contoh', 'praktik']);
const DEFAULT_PARAMS = { mu: 0.3, m: 5, k: 20 };

// Deteksi cubitan: jarak ibu jari–telunjuk dibagi ukuran tangan,
// dengan histeresis supaya cubitan tidak "lepas sendiri" karena getaran.
const PINCH_ON_RATIO = 0.36;
const PINCH_OFF_RATIO = 0.52;
const PINCH_SMOOTHING = 0.6;
const FIST_FRAMES_REQUIRED = 20;
const HAND_LOSS_GRACE_FRAMES = 6; // Tahan ~200 ms saat tangan kabur sesaat akibat gerak cepat
const ML_REJECT_GRACE_FRAMES = 4; // Cegah kedipan penolakan ML 1-frame saat tangan miring
const PARAM_STEP_PX = 24; // Deadzone gerak vertikal per 1 langkah agar tidak meleset saat jari dibuka

const PARAM_CONFIG = {
  0: {
    key: 'mu',
    label: 'Koef. gesek (μ)',
    min: 0.05,
    max: 1.0,
    step: 0.05,
    format: (v) => v.toFixed(2),
    presets: [
      ['Es', 0.1],
      ['Kayu', 0.3],
      ['Beton', 0.5],
      ['Karet', 0.8]
    ]
  },
  1: {
    key: 'm',
    label: 'Massa (m)',
    min: 1,
    max: 50,
    step: 1,
    format: (v) => `${v.toFixed(0)} kg`,
    presets: [
      ['2 kg', 2],
      ['5 kg', 5],
      ['10 kg', 10],
      ['20 kg', 20]
    ]
  },
  2: {
    key: 'k',
    label: 'Konstanta (k)',
    min: 5,
    max: 100,
    step: 5,
    format: (v) => `${v.toFixed(0)} N/m`,
    presets: [
      ['10', 10],
      ['20', 20],
      ['40', 40],
      ['80', 80]
    ]
  }
};

// Syarat percobaan dianggap memenuhi misi
const GOAL = { minLaunchSpeed: 0.5, minPendulumDeg: 15, minSpringDx: 0.3 };

// ======================================================================
// State
// ======================================================================
let user = loadJSON(USER_KEY, null);
let lessonIdx = 0;
let stepIdx = 0;
let introSlide = 0;
let session = null;

let labSim = null;
const gestureML = new GestureMLClassifier();
let camera = null;
let hands = null;
let cameraState = 'off'; // off | loading | on | error

// Mode input tangan: 'off' (langkah bacaan), 'practice' (latihan & praktik), 'demo'
let inputMode = 'off';

// Status tangan
let latestLandmarks = null;
let latestMLResult = { label: 'tidak_tepat', confidence: 0, latencyMs: 0 };
let isPinching = false;
let isDraggingBlock = false;
let isAdjustingParam = false;
let paramChangedDuringPinch = false;
let paramLocked = false;
let smoothPinch = null;
let lastPinchY = 0;
let fistFrames = 0;
let handFrames = 0;
let missedHandFrames = 0;
let mlRejectFrames = 0;
let mlFrameCounter = 0;
let isSendingFrame = false;
let lastReadoutHTML = '';
let lastLogTime = 0;
let lastFrameTime = Date.now();
let fpsArray = [];
let lastAvgFps = 0;

// Langkah "Cara Pakai"
let checklist = null;
// Nilai slider "Coba sendiri" per modul agar bisa diterapkan ke Contoh
let calcValues = {};
// Langkah "Contoh"
let demo = { token: 0, phase: -1, result: null, waiting: null };
// Langkah "Praktik"
let missions = null;

// ======================================================================
// Elemen DOM
// ======================================================================
const $ = (id) => document.getElementById(id);
const arContainer = $('ar-container');
const matterContainer = $('matter-container');
const videoElement = $('input-video');
const canvasElement = $('output-canvas');
const canvasCtx = canvasElement.getContext('2d');

const screenHome = $('screen-home');
const screenLesson = $('screen-lesson');
const loginCard = $('login-card');
const modulePicker = $('module-picker');
const moduleCards = $('module-cards');
const scoreBoard = $('score-board');
const helloText = $('hello-text');

const lessonTitle = $('lesson-title');
const stepper = $('stepper');
const readingLayer = $('reading-layer');
const readingCard = $('reading-card');
const cameraPanel = $('camera-panel');
const dataPanel = $('data-panel');
const hintToast = $('hint-toast');
const gesturePill = $('gesture-pill');
const gestureIntent = $('gesture-intent');
const btnPrev = $('btn-prev');
const btnNext = $('btn-next');

// ======================================================================
// Inisialisasi
// ======================================================================
document.addEventListener('DOMContentLoaded', async () => {
  labSim = new LabSimulation(matterContainer, { onTrial: onTrialComplete });

  window.addEventListener('resize', () => {
    labSim.resize();
    canvasElement.width = window.innerWidth;
    canvasElement.height = window.innerHeight;
  });

  setupHome();
  setupLessonNav();
  setupResearcherPanel();
  renderLatexFormulas();
  showHome();
  setInterval(tick, 100);
  syncPendingSessions();

  try {
    const metrics = await gestureML.init();
    setText('ml-status', `TF.js Siap (Akurasi ${metrics.accuracy}%)`, '#10B981');
  } catch (err) {
    console.error('Gagal memuat TensorFlow.js:', err);
    setText('ml-status', 'Gagal Memuat TF.js', '#EF4444');
  }
});

// ======================================================================
// Beranda: akun sederhana + pilih materi
// ======================================================================
function setupHome() {
  $('btn-login').addEventListener('click', () => {
    const name = $('input-name').value.trim();
    const kelas = $('input-class').value.trim();
    if (!name) {
      $('input-name').focus();
      return;
    }
    user = { name, kelas };
    saveJSON(USER_KEY, user);
    showHome();
  });
  $('input-class').addEventListener('keydown', (e) => e.key === 'Enter' && $('btn-login').click());

  $('btn-logout').addEventListener('click', () => {
    user = null;
    localStorage.removeItem(USER_KEY);
    $('input-name').value = '';
    $('input-class').value = '';
    showHome();
  });

  moduleCards.addEventListener('click', (e) => {
    const card = e.target.closest('[data-lesson]');
    if (card) startLesson(Number(card.dataset.lesson));
  });
  scoreBoard?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-retry-lesson]');
    if (btn) startLesson(Number(btn.dataset.retryLesson));
  });
}

function showHome() {
  stopDemo();
  inputMode = 'off';
  arContainer.classList.add('hidden');
  screenLesson.classList.add('hidden');
  screenHome.classList.remove('hidden');

  if (!user) {
    loginCard.classList.remove('hidden');
    modulePicker.classList.add('hidden');
    return;
  }
  loginCard.classList.add('hidden');
  modulePicker.classList.remove('hidden');
  helloText.textContent = `Selamat datang, ${user.name.split(' ')[0]}`;

  const allSessions = loadJSON(SESSIONS_KEY, []);
  const mine = allSessions.filter((s) => s.nama === user.name && s.kelas === user.kelas);
  moduleCards.innerHTML = LESSONS.map((l, i) => {
    const done = mine.filter((s) => s.materi === l.title);
    const best = done.length ? Math.max(...done.map((s) => s.skorAkhir ?? 0)) : null;
    const status = done.length
      ? `<span class="badge done"><i class="ph ph-check-circle"></i> Selesai · kuis akhir ${best}/${l.quiz.length}</span>`
      : '<span class="badge">Belum dimulai</span>';
    return `
      <button class="module-card" data-lesson="${i}" style="--accent:${l.color}">
        <div class="mc-icon"><i class="ph ${l.icon}"></i></div>
        <div class="mc-num">Materi ${i + 1}</div>
        <h3>${l.title}</h3>
        <p>${l.tagline}</p>
        ${status}
        <span class="mc-go">${done.length ? 'Ulangi' : 'Mulai'} <i class="ph ph-arrow-right"></i></span>
      </button>`;
  }).join('');

  renderScoreBoard(allSessions, mine);
}

function renderScoreBoard(allSessions, mine) {
  if (!scoreBoard) return;
  if (!allSessions.length) {
    scoreBoard.classList.add('hidden');
    return;
  }
  scoreBoard.classList.remove('hidden');

  // Hitung rapor pribadi praktikan aktif
  let totalGot = 0;
  let totalMax = 0;
  let completedMods = 0;
  let lowestIdx = -1;
  let lowestPct = 101;
  const perMod = LESSONS.map((l, idx) => {
    const list = mine.filter((s) => s.materi === l.title);
    if (!list.length) return { idx, title: l.title, done: false, best: 0, max: l.quiz.length, pct: null };
    completedMods++;
    const best = Math.max(...list.map((s) => s.skorAkhir ?? 0));
    const pct = Math.round((best / l.quiz.length) * 100);
    totalGot += best;
    totalMax += l.quiz.length;
    if (pct < lowestPct) {
      lowestPct = pct;
      lowestIdx = idx;
    }
    return { idx, title: l.title, done: true, best, max: l.quiz.length, pct };
  });

  const avgScore = totalMax > 0 ? Math.round((totalGot / totalMax) * 100) : 0;
  const validTrials = mine.reduce((sum, s) => sum + (s.percobaan || []).filter((p) => p.valid).length, 0);
  const grade =
    completedMods === 0
      ? { code: '—', label: 'Belum ada nilai', cls: '' }
      : avgScore >= 85
        ? { code: 'A', label: 'Sangat Baik', cls: 'grade-a' }
        : avgScore >= 70
          ? { code: 'B', label: 'Baik', cls: 'grade-b' }
          : avgScore >= 55
            ? { code: 'C', label: 'Cukup', cls: 'grade-c' }
            : { code: 'D', label: 'Perlu Latihan', cls: 'grade-d' };

  let feedbackMsg = 'Mulai kerjakan salah satu modul di atas untuk melihat rapor dan rekomendasi belajarmu.';
  if (completedMods > 0 && completedMods < LESSONS.length) {
    const nextMod = perMod.find((m) => !m.done);
    feedbackMsg = `Kamu sudah menyelesaikan <b>${completedMods} dari ${LESSONS.length} modul</b> dengan skor sementara <b>${avgScore}/100</b>. Lanjutkan ke modul <b>${nextMod.title}</b> untuk melengkapi rapor praktikum.`;
  } else if (completedMods === LESSONS.length) {
    if (avgScore >= 85) {
      feedbackMsg = `Selamat, <b>${escapeHTML(user.name)}</b>! Seluruh modul tuntas dengan nilai sangat baik (<b>${avgScore}/100</b>). Pemahaman konsep Gaya Gesek, Tegangan Tali, dan Gaya Pegas sudah sangat kuat.`;
    } else {
      feedbackMsg = `Seluruh modul telah selesai dengan nilai akhir <b>${avgScore}/100</b>. Disarankan mengulang modul <b>${LESSONS[lowestIdx].title}</b> (${lowestPct}/100) untuk meningkatkan pemahaman konsep.`;
    }
  }

  // Hitung Papan Peringkat Praktikan (semua peserta di perangkat ini)
  const byPerson = new Map();
  for (const s of allSessions) {
    const key = `${s.nama}|||${s.kelas || ''}`;
    if (!byPerson.has(key)) byPerson.set(key, { nama: s.nama, kelas: s.kelas || '-', mods: {} });
    const entry = byPerson.get(key);
    const prev = entry.mods[s.materi] ?? -1;
    entry.mods[s.materi] = Math.max(prev, s.skorAkhir ?? 0);
  }
  const boardRows = [...byPerson.values()]
    .map((p) => {
      let got = 0;
      let mx = 0;
      let done = 0;
      for (const l of LESSONS) {
        if (p.mods[l.title] != null) {
          got += p.mods[l.title];
          mx += l.quiz.length;
          done++;
        }
      }
      const score = mx > 0 ? Math.round((got / mx) * 100) : 0;
      return { nama: p.nama, kelas: p.kelas, done, score };
    })
    .sort((a, b) => b.score - a.score || b.done - a.done)
    .slice(0, 8);

  const retryBtn =
    completedMods === LESSONS.length && lowestIdx >= 0 && lowestPct < 100
      ? `<button type="button" class="btn-ghost small" data-retry-lesson="${lowestIdx}"><i class="ph ph-arrow-counter-clockwise"></i> Perbaiki Nilai ${LESSONS[lowestIdx].title}</button>`
      : '';

  scoreBoard.innerHTML = `
    <div class="board-card">
      <div class="board-head">
        <h3><i class="ph ph-exam"></i> Rapor Hasil Praktikum</h3>
        <span class="grade-pill ${grade.cls}">${grade.code !== '—' ? `Predikat ${grade.code} · ${grade.label}` : grade.label}</span>
      </div>
      <div class="board-progress"><div style="width:${Math.round((completedMods / LESSONS.length) * 100)}%"></div></div>
      <div class="board-kpis">
        <div class="board-kpi"><span>Nilai Akhir</span><strong>${completedMods ? `${avgScore}/100` : '—'}</strong></div>
        <div class="board-kpi"><span>Modul Selesai</span><strong>${completedMods}/${LESSONS.length}</strong></div>
        <div class="board-kpi"><span>Percobaan Valid</span><strong>${validTrials}</strong></div>
      </div>
      <div class="board-feedback">${feedbackMsg}</div>
      ${retryBtn}
    </div>
    <div class="board-card">
      <div class="board-head">
        <h3><i class="ph ph-ranking"></i> Papan Skor Praktikan</h3>
        <span class="grade-pill">${boardRows.length} Praktikan</span>
      </div>
      <table class="leader-table">
        <thead>
          <tr><th>#</th><th>Nama</th><th>Kelas</th><th class="num">Modul</th><th class="num">Skor</th></tr>
        </thead>
        <tbody>
          ${boardRows
            .map((r, i) => {
              const isMe = r.nama === user.name && r.kelas === (user.kelas || '-');
              return `<tr class="${isMe ? 'me' : ''}"><td>${i + 1}</td><td>${escapeHTML(r.nama)}</td><td>${escapeHTML(r.kelas)}</td><td class="num">${r.done}/${LESSONS.length}</td><td class="num">${r.score}</td></tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>`;
}

// ======================================================================
// Alur pelajaran (7 langkah)
// ======================================================================
function startLesson(idx) {
  lessonIdx = idx;
  stepIdx = 0;
  introSlide = 0;
  const lesson = LESSONS[idx];
  session = {
    id: `${Date.now()}`,
    nama: user.name,
    kelas: user.kelas,
    materi: lesson.title,
    mulai: new Date().toISOString(),
    stepMs: {},
    stepEnteredAt: Date.now(),
    pre: { answers: [], submitted: false, score: null },
    post: { answers: [], submitted: false, score: null },
    finishPhase: 'post',
    trials: [],
    feedback: { ease: 0, visual: 0, helpful: 0, note: '', score: null, submitted: false },
    saved: false
  };
  Object.assign(labSim.params, DEFAULT_PARAMS);
  labSim.setModule(idx);

  screenHome.classList.add('hidden');
  screenLesson.classList.remove('hidden');
  lessonTitle.innerHTML = `<i class="ph ${lesson.icon}" style="color:${lesson.color}"></i> ${lesson.title}`;
  enterStep();
}

function goStep(next) {
  if (next < 0 || next >= STEPS.length) return;
  const now = Date.now();
  const id = STEPS[stepIdx].id;
  session.stepMs[id] = (session.stepMs[id] || 0) + (now - session.stepEnteredAt);
  session.stepEnteredAt = now;
  stopDemo();
  stepIdx = next;
  enterStep();
}

function enterStep() {
  const step = STEPS[stepIdx].id;
  const isCam = CAMERA_STEPS.has(step);

  stepper.innerHTML = STEPS.map(
    (s, i) =>
      `<li class="${i < stepIdx ? 'done' : i === stepIdx ? 'current' : ''}"><span class="dot">${i < stepIdx ? '<i class="ph ph-check"></i>' : i + 1}</span><span class="lbl">${s.label}</span></li>`
  ).join('');

  endPinch(true);
  arContainer.classList.toggle('hidden', !isCam);
  readingLayer.classList.toggle('hidden', isCam);
  cameraPanel.classList.toggle('hidden', !isCam);
  gesturePill.classList.toggle('hidden', !isCam || step === 'contoh');
  dataPanel.classList.add('hidden');
  hintToast.classList.add('hidden');
  screenLesson.classList.toggle('cam-mode', isCam);
  inputMode = 'off';
  labSim.setHand(null);

  if (step === 'kenalan') renderIntro();
  else if (step === 'rumus') renderFormula();
  else if (step === 'kuisawal') renderQuiz('pre');
  else if (step === 'selesai') {
    if (session.finishPhase === 'summary') renderSummary();
    else renderQuiz('post');
  } else if (step === 'carapakai') {
    arContainer.classList.remove('demo-backdrop');
    labSim.resize();
    labSim.setModule(lessonIdx);
    checklist = { hand: false, pinch: false, grab: false, fist: false };
    inputMode = 'practice';
    ensureCamera();
    renderGesturePractice();
  } else if (step === 'contoh') {
    labSim.resize();
    arContainer.classList.add('demo-backdrop');
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    renderDemoPanel();
    runDemo();
  } else if (step === 'praktik') {
    arContainer.classList.remove('demo-backdrop');
    labSim.resize();
    labSim.setModule(lessonIdx);
    labSim.trialNo[lessonIdx] = 0;
    session.trials = [];
    missions = { done: [false, false, false], firstParam: null };
    paramLocked = false;
    inputMode = 'practice';
    ensureCamera();
    renderPracticePanel();
    dataPanel.classList.remove('hidden');
    renderDataPanel(true);
  }
  updateNav();
}

function setupLessonNav() {
  btnNext.addEventListener('click', () => {
    const step = STEPS[stepIdx].id;
    const lesson = LESSONS[lessonIdx];
    if (step === 'kenalan' && introSlide < lesson.intro.length - 1) {
      introSlide++;
      renderIntro();
      return updateNav();
    }
    if (step === 'selesai') {
      if (session.finishPhase === 'post') {
        session.finishPhase = 'summary';
        renderSummary();
        return updateNav();
      }
      return showHome();
    }
    goStep(stepIdx + 1);
  });

  btnPrev.addEventListener('click', () => {
    const step = STEPS[stepIdx].id;
    if (step === 'kenalan' && introSlide > 0) {
      introSlide--;
      renderIntro();
      return updateNav();
    }
    if (step === 'selesai' && session.finishPhase === 'summary') {
      session.finishPhase = 'post';
      renderQuiz('post');
      return updateNav();
    }
    if (stepIdx === 1) introSlide = LESSONS[lessonIdx].intro.length - 1;
    goStep(stepIdx - 1);
  });

  $('btn-home').addEventListener('click', () => {
    const hasProgress = session && !session.saved && (session.trials.length > 0 || session.pre.submitted);
    if (hasProgress && !confirm('Keluar ke menu? Progres materi ini belum tersimpan.')) return;
    showHome();
  });

  // Delegasi klik di dalam kartu & panel
  readingCard.addEventListener('click', (e) => {
    if (e.target.closest('#btn-submit-quiz')) submitQuiz();
    const starBtn = e.target.closest('.star-btn');
    if (starBtn) onRatingPick(starBtn.dataset.aspect, Number(starBtn.dataset.val));
    if (e.target.closest('#btn-submit-rating')) submitRating();
  });
  readingCard.addEventListener('change', (e) => {
    if (e.target.matches('.quiz-opt input')) onQuizAnswer(e.target);
  });
  readingCard.addEventListener('input', (e) => {
    if (e.target.matches('.calc-box input[type=range]')) updateCalc();
  });
  cameraPanel.addEventListener('click', (e) => {
    if (e.target.closest('#btn-replay')) runDemo();
    if (e.target.closest('#btn-skip-practice')) {
      checklist = { hand: true, pinch: true, grab: true, fist: true };
      renderGesturePractice();
      updateNav();
    }
  });
  dataPanel.addEventListener('click', (e) => {
    const lockBtn = e.target.closest('#btn-param-lock');
    if (lockBtn) {
      paramLocked = !paramLocked;
      updateParamControlUI();
      showHint(paramLocked ? 'Nilai parameter dikunci (Stop). Gerakan cubit di ruang kosong tidak akan mengubah nilai.' : 'Kunci dibuka. Nilai parameter dapat diubah kembali.', 2800);
      return;
    }
    const stepBtn = e.target.closest('[data-param-delta]');
    if (stepBtn) {
      const cfg = PARAM_CONFIG[lessonIdx];
      applySnappedParam(labSim.params[cfg.key] + Number(stepBtn.dataset.paramDelta) * cfg.step, true);
      return;
    }
    const presetBtn = e.target.closest('[data-param-preset]');
    if (presetBtn) {
      applySnappedParam(Number(presetBtn.dataset.paramPreset), true);
    }
  });
}

function canGoNext() {
  const step = STEPS[stepIdx].id;
  if (IS_RESEARCHER && step !== 'selesai') return true; // peneliti boleh melompati langkah
  if (step === 'carapakai') return Object.values(checklist).every(Boolean);
  if (step === 'contoh') return !!demo.result;
  if (step === 'kuisawal') return session.pre.submitted;
  if (step === 'praktik') return missions.done.every(Boolean);
  if (step === 'selesai') return session.finishPhase === 'summary' || session.post.submitted;
  return true;
}

function updateNav() {
  const step = STEPS[stepIdx].id;
  btnPrev.classList.toggle('invisible', stepIdx === 0 && introSlide === 0);
  btnNext.disabled = !canGoNext();
  let label = 'Lanjut';
  if (step === 'praktik') label = 'Lanjut ke Kuis Akhir';
  if (step === 'kuisawal') label = 'Mulai Praktik';
  if (step === 'selesai') label = session.finishPhase === 'summary' ? 'Kembali ke Menu' : 'Lihat Hasil Belajarku';
  btnNext.innerHTML = `${label} <i class="ph ph-arrow-right"></i>`;
}

// ---------------------------------------------------------------- 1. Kenalan
function renderIntro() {
  const lesson = LESSONS[lessonIdx];
  const s = lesson.intro[introSlide];
  readingCard.className = 'card reading-card narrow';
  readingCard.innerHTML = `
    <div class="slide" style="--accent:${lesson.color}">
      <div class="slide-icon"><i class="ph ${s.icon}"></i></div>
      <div class="eyebrow">Kenalan · ${introSlide + 1} dari ${lesson.intro.length}</div>
      <h2>${s.title}</h2>
      <p class="slide-text">${s.text}</p>
      <div class="dots">${lesson.intro.map((_, i) => `<span class="${i === introSlide ? 'on' : ''}"></span>`).join('')}</div>
    </div>`;
  renderLatexFormulas(readingCard);
}

// ---------------------------------------------------------------- 3. Rumus
function renderFormula() {
  const lesson = LESSONS[lessonIdx];
  const f = lesson.formula;
  readingCard.className = 'card reading-card wide';
  readingCard.innerHTML = `
    <div class="eyebrow">Belajar Rumus</div>
    <h2>Rumus ${lesson.title}, langkah demi langkah</h2>
    <div class="formula-steps">
      ${f.parts
        .map(
          (p, i) => `
        <div class="fstep" style="--accent:${lesson.color}">
          <div class="fnum">${i + 1}</div>
          <h3>${p.title}</h3>
          <div class="feq">${p.eq}</div>
          <p>${p.text}</p>
        </div>`
        )
        .join('')}
    </div>
    <div class="formula-bottom">
      <div class="example-box">
        <h3><i class="ph ph-pencil-simple-line"></i> Contoh hitungan</h3>
        <p>${f.example}</p>
      </div>
      <div class="calc-box">
        <h3><i class="ph ph-sliders-horizontal"></i> Coba sendiri</h3>
        ${f.sliders
          .map((s) => {
            const saved = calcValues[lessonIdx]?.[s.key];
            const val = saved != null ? saved : s.value;
            return `
          <label class="slider-row">
            <span>${s.label}</span>
            <input type="range" data-key="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${val}" />
            <b data-val="${s.key}"></b>
          </label>`;
          })
          .join('')}
        <div class="calc-out" id="calc-out"></div>
      </div>
    </div>`;
  renderLatexFormulas(readingCard);
  updateCalc();
}

function updateCalc() {
  const f = LESSONS[lessonIdx].formula;
  const vals = {};
  for (const s of f.sliders) {
    const input = readingCard.querySelector(`input[data-key="${s.key}"]`);
    if (!input) continue;
    vals[s.key] = Number(input.value);
    const decimals = s.step < 0.1 ? 2 : s.step < 1 ? 1 : 0;
    const valEl = readingCard.querySelector(`[data-val="${s.key}"]`);
    if (valEl) valEl.textContent = `${fmt(vals[s.key], decimals)} ${s.unit}`.trim();
  }
  calcValues[lessonIdx] = vals;
  const outEl = $('calc-out');
  if (outEl) {
    outEl.innerHTML = f
      .compute(vals)
      .map(([k, v]) => `<div class="calc-row"><span>${k}</span><strong>${v}</strong></div>`)
      .join('');
    renderLatexFormulas(outEl);
  }
}

// ------------------------------------------------------- 5 & 7. Kuis
function renderQuiz(phase) {
  const lesson = LESSONS[lessonIdx];
  const st = session[phase];
  const isPost = phase === 'post';
  readingCard.className = 'card reading-card';

  const allAnswered = lesson.quiz.every((_, i) => st.answers[i] != null);
  let footer;
  if (!st.submitted) {
    footer = `<button id="btn-submit-quiz" class="btn-primary" ${allAnswered ? '' : 'disabled'}>Kirim Jawaban</button>`;
  } else if (!isPost) {
    footer = `<div class="quiz-result">Kamu menjawab benar <b>${st.score} dari ${lesson.quiz.length}</b> soal. Tidak apa-apa kalau belum semua benar. Setelah praktik, kamu akan mengerjakan soal yang sama lagi.</div>`;
  } else {
    const diff = st.score - (session.pre.score ?? 0);
    footer = `<div class="quiz-result">Kamu menjawab benar <b>${st.score} dari ${lesson.quiz.length}</b> soal${
      diff > 0 ? `, meningkat ${diff} soal dari kuis awal.` : '.'
    } Baca penjelasan di setiap soal, lalu tekan <b>Lihat Hasil Belajarku</b>.</div>`;
  }

  readingCard.innerHTML = `
    <div class="eyebrow">${isPost ? 'Kuis Akhir' : 'Kuis Awal'}</div>
    <h2>${isPost ? 'Sekarang, coba lagi soal yang sama' : 'Sebelum praktik, jawab 3 soal singkat ini'}</h2>
    <p class="muted">${
      isPost
        ? 'Gunakan apa yang kamu lihat sendiri di lab tadi.'
        : 'Jawab sesuai pemahamanmu sekarang. Skor ini tidak memengaruhi nilai, hanya untuk melihat perkembanganmu.'
    }</p>
    <div class="quiz-list">
      ${lesson.quiz
        .map((q, qi) => {
          const chosen = st.answers[qi];
          const reveal = st.submitted && isPost;
          return `
          <div class="quiz-q ${reveal ? (chosen === q.answer ? 'right' : 'wrong') : ''}">
            <p><b>${qi + 1}.</b> ${q.q}</p>
            ${q.options
              .map(
                (o, oi) => `
              <label class="quiz-opt ${reveal && oi === q.answer ? 'is-answer' : ''}">
                <input type="radio" name="q${qi}" value="${oi}" data-q="${qi}" ${chosen === oi ? 'checked' : ''} ${st.submitted ? 'disabled' : ''}/>
                <span>${o}</span>
              </label>`
              )
              .join('')}
            ${reveal ? `<div class="why"><i class="ph ph-lightbulb"></i> ${q.why}</div>` : ''}
          </div>`;
        })
        .join('')}
    </div>
    <div class="quiz-footer">${footer}</div>`;
  renderLatexFormulas(readingCard);
}

function quizPhase() {
  return STEPS[stepIdx].id === 'kuisawal' ? 'pre' : 'post';
}

function onQuizAnswer(input) {
  const st = session[quizPhase()];
  st.answers[Number(input.dataset.q)] = Number(input.value);
  const all = LESSONS[lessonIdx].quiz.every((_, i) => st.answers[i] != null);
  const btn = $('btn-submit-quiz');
  if (btn) btn.disabled = !all;
}

function submitQuiz() {
  const phase = quizPhase();
  const st = session[phase];
  const quiz = LESSONS[lessonIdx].quiz;
  st.score = quiz.reduce((n, q, i) => n + (st.answers[i] === q.answer ? 1 : 0), 0);
  st.submitted = true;
  gestureML.addExperimentLog({
    participantId: participantLabel(),
    moduleName: LESSONS[lessonIdx].title,
    scaffoldingStage: phase === 'pre' ? 'kuis-awal' : 'kuis-akhir',
    preTestScore: session.pre.score,
    postTestScore: session.post.score
  });
  // Begitu Kuis Akhir dikirim, langsung simpan & kirim ke Google Sheets tanpa menunggu klik Ringkasan
  if (phase === 'post' && !session.saved) {
    const totalMs = Object.values(session.stepMs).reduce((a, b) => a + b, 0) + (Date.now() - session.stepEnteredAt);
    saveSession(totalMs);
  }
  renderQuiz(phase);
  updateNav();
}

// ---------------------------------------------------------------- 7. Ringkasan
function renderSummary() {
  const lesson = LESSONS[lessonIdx];
  const valid = session.trials.filter((t) => t.valid);
  const totalMs = Object.values(session.stepMs).reduce((a, b) => a + b, 0) + (Date.now() - session.stepEnteredAt);
  const mm = Math.floor(totalMs / 60000);
  const ss = Math.round((totalMs % 60000) / 1000);
  const n = lesson.quiz.length;

  if (!session.saved) saveSession(totalMs);
  const reflect = lesson.reflect(session.trials);

  readingCard.className = 'card reading-card wide';
  readingCard.innerHTML = `
    <div class="finish-head" style="--accent:${lesson.color}">
      <i class="ph ph-trophy"></i>
      <div>
        <div class="eyebrow">Selesai</div>
        <h2>Hebat, ${escapeHTML(user.name.split(' ')[0])}! Materi ${lesson.title} sudah kamu tuntaskan.</h2>
      </div>
    </div>
    <div class="stat-grid">
      <div class="stat"><span>Kuis awal</span><strong>${session.pre.score ?? 0}/${n}</strong></div>
      <div class="stat"><span>Kuis akhir</span><strong>${session.post.score ?? 0}/${n}</strong></div>
      <div class="stat"><span>Percobaan berhasil</span><strong>${valid.length}</strong></div>
      <div class="stat"><span>Waktu belajar</span><strong>${mm}m ${ss}d</strong></div>
    </div>
    ${reflect ? `<div class="reflect"><i class="ph ph-chat-circle-text"></i><p><b>Dari percobaanmu sendiri:</b> ${reflect}</p></div>` : ''}
    <h3 class="table-title">Semua percobaanmu</h3>
    ${trialTable(session.trials, 99)}
    ${renderRatingBlock()}
    <p class="muted small" id="sync-status">${getWebhookUrl() ? 'Hasil tersimpan di perangkat dan dikirim ke Google Sheets.' : 'Hasil ini sudah tersimpan di perangkat ini.'}</p>`;
  renderLatexFormulas(readingCard);
}

function renderRatingBlock() {
  const fb = session.feedback || { ease: 0, visual: 0, helpful: 0, note: '', score: null, submitted: false };
  if (fb.submitted) {
    const cat = fb.score > 80 ? 'Sangat Baik' : fb.score >= 68 ? 'Baik' : fb.score >= 51 ? 'Cukup' : 'Perlu Perbaikan';
    return `
      <div class="rating-box">
        <div class="rating-done">
          <i class="ph ph-check-circle" style="font-size:1.4rem"></i>
          <span>Terima kasih! Penilaian Anda untuk aplikasi ini (Skor ${fb.score}/100 · ${cat}) telah tersimpan.</span>
        </div>
      </div>`;
  }
  const aspects = [
    ['ease', 'Kemudahan penggunaan kontrol gestur (1–5)'],
    ['visual', 'Kejelasan visualisasi vektor & data fisika (1–5)'],
    ['helpful', 'Manfaat aplikasi dalam memahami konsep gaya (1–5)']
  ];
  const ready = fb.ease > 0 && fb.visual > 0 && fb.helpful > 0;
  const liveScore = ready ? Math.round(((fb.ease + fb.visual + fb.helpful) / 15) * 100) : null;
  return `
    <div class="rating-box">
      <div class="rating-head">
        <h3>Penilaian Aplikasi (Skor Praktikan)</h3>
        <span class="rating-live-score">${liveScore != null ? `Skor: ${liveScore}/100` : 'Pilih 1–5'}</span>
      </div>
      <div class="rating-rows">
        ${aspects
          .map(
            ([key, label]) => `
          <div class="rating-row">
            <span>${label}</span>
            <div class="rating-stars">
              ${[1, 2, 3, 4, 5]
                .map((v) => `<button type="button" class="star-btn ${fb[key] === v ? 'on' : ''}" data-aspect="${key}" data-val="${v}">${v}</button>`)
                .join('')}
            </div>
          </div>`
          )
          .join('')}
      </div>
      <input type="text" id="input-rating-note" class="rating-note" placeholder="Saran atau kendala singkat (opsional)..." value="${escapeHTML(fb.note || '')}" />
      <button type="button" id="btn-submit-rating" class="btn-primary" ${ready ? '' : 'disabled'}>Kirim Penilaian Aplikasi</button>
    </div>`;
}

function onRatingPick(aspect, val) {
  if (!session?.feedback || session.feedback.submitted) return;
  const noteEl = $('input-rating-note');
  if (noteEl) session.feedback.note = noteEl.value;
  session.feedback[aspect] = val;
  renderSummary();
}

function submitRating() {
  const fb = session?.feedback;
  if (!fb || fb.submitted || !(fb.ease && fb.visual && fb.helpful)) return;
  const noteEl = $('input-rating-note');
  fb.note = noteEl ? noteEl.value.trim() : '';
  fb.score = Math.round(((fb.ease + fb.visual + fb.helpful) / 15) * 100);
  fb.submitted = true;

  // Perbarui sesi yang tersimpan & kirim ulang penilaian ke Google Sheets
  const all = loadJSON(SESSIONS_KEY, []);
  const rec = all.find((s) => s.id === session.id);
  if (rec) {
    rec.skorAplikasi = fb.score;
    rec.penilaian = { kemudahan: fb.ease, visual: fb.visual, manfaat: fb.helpful, catatan: fb.note };
    rec.synced = false;
    saveJSON(SESSIONS_KEY, all);
    syncPendingSessions();
  }
  renderSummary();
}

function getWebhookUrl() {
  return (SHEETS_WEBHOOK_URL || loadJSON(WEBHOOK_KEY, '') || '').trim();
}

function saveSession(totalMs) {
  const all = loadJSON(SESSIONS_KEY, []);
  const logs = gestureML.experimentLogs || [];
  const validLat = logs.map((l) => Number(l.latencyMs)).filter((v) => v > 0);
  const avgLatencyMs = validLat.length ? Number((validLat.reduce((a, b) => a + b, 0) / validLat.length).toFixed(2)) : null;

  all.push({
    id: session.id,
    nama: session.nama,
    kelas: session.kelas,
    materi: session.materi,
    mulai: session.mulai,
    selesai: new Date().toISOString(),
    durasiDetik: Math.round(totalMs / 1000),
    durasiLangkahDetik: Object.fromEntries(Object.entries(session.stepMs).map(([k, v]) => [k, Math.round(v / 1000)])),
    skorAwal: session.pre.score,
    skorAkhir: session.post.score,
    jawabanAwal: session.pre.answers,
    jawabanAkhir: session.post.answers,
    avgLatencyMs,
    avgFps: lastAvgFps || null,
    synced: false,
    percobaan: session.trials.map((t) => ({
      no: t.no,
      valid: t.valid,
      status: t.status,
      input: t.paramText,
      terukur: t.measuredText,
      teori: t.theoryText,
      selisihPersen: t.errorPct == null ? null : Number(t.errorPct.toFixed(2)),
      data: t.data
    }))
  });
  saveJSON(SESSIONS_KEY, all);
  session.saved = true;
  setText('session-count', String(all.length));
  syncPendingSessions();
}

async function syncPendingSessions(forceAll = false) {
  const url = getWebhookUrl();
  if (!url) return { ok: false, count: 0, error: 'URL Google Sheets kosong' };
  const all = loadJSON(SESSIONS_KEY, []);
  const pending = forceAll ? all : all.filter((s) => !s.synced);
  if (!pending.length) {
    setText('sync-status', 'Hasil tersimpan di perangkat dan sudah terkirim ke Google Sheets.');
    return { ok: true, count: 0 };
  }

  let sent = 0;
  let lastErr = null;
  for (const item of pending) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(item)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json().catch(() => ({ ok: true }));
      if (json.ok === false) throw new Error(json.error || 'Apps Script error');
      item.synced = true;
      sent++;
    } catch (err) {
      lastErr = String(err);
      console.warn('Gagal mengirim sesi ke Google Sheets:', err);
      setText('sync-status', `Tersimpan lokal. Gagal kirim ke Google Sheets (${lastErr}).`);
      break;
    }
  }
  if (sent > 0) {
    saveJSON(SESSIONS_KEY, all);
    setText('sync-status', `Hasil tersimpan di perangkat dan berhasil dikirim ke Google Sheets (${sent} sesi).`);
  }
  return { ok: !lastErr, count: sent, error: lastErr };
}

// ---------------------------------------------------------- 2. Cara Pakai
function renderGesturePractice() {
  const lesson = LESSONS[lessonIdx];
  const items = [
    ['hand', 'ph-hand', 'Tunjukkan telapak tanganmu ke kamera'],
    ['pinch', 'ph-hand-pinch', 'Rapatkan ibu jari dan telunjuk (gerakan <b>cubit</b>)'],
    ['grab', 'ph-hand-grabbing', lesson.gestureTask],
    ['fist', 'ph-hand-fist', 'Kepalkan tangan sebentar untuk mengembalikan benda ke tempatnya']
  ];
  const firstOpen = items.findIndex(([k]) => !checklist[k]);
  let status = '';
  if (cameraState === 'loading') status = '<div class="cam-status"><i class="ph ph-spinner"></i> Menyiapkan kamera, izinkan akses kamera jika diminta...</div>';
  if (cameraState === 'error')
    status = `<div class="cam-status error"><i class="ph ph-warning"></i> Kamera tidak bisa dibuka. Periksa izin kamera di browser, lalu muat ulang halaman.
      <button id="btn-skip-practice" class="btn-ghost small">Lewati latihan</button></div>`;

  cameraPanel.innerHTML = `
    <h3><i class="ph ph-hand-pinch"></i> Latihan gerakan tangan</h3>
    <p class="muted">Ikuti satu per satu. Tanda centang muncul kalau gerakanmu berhasil.</p>
    <ol class="checklist">
      ${items
        .map(
          ([k, icon, text], i) =>
            `<li class="${checklist[k] ? 'done' : i === firstOpen ? 'active' : ''}"><i class="ph ${checklist[k] ? 'ph-check-circle' : icon}"></i><span>${text}</span></li>`
        )
        .join('')}
    </ol>
    ${status}
    <p class="tip"><i class="ph ph-info"></i> Duduk sekitar 50 cm dari kamera dan pastikan ruangan cukup terang.</p>`;
}

function markChecklist(key) {
  if (STEPS[stepIdx].id !== 'carapakai' || !checklist || checklist[key]) return;
  checklist[key] = true;
  renderGesturePractice();
  updateNav();
  if (Object.values(checklist).every(Boolean)) showHint('Semua gerakan berhasil! Tekan Lanjut.', 4000);
}

// ---------------------------------------------------------------- 4. Contoh
function renderDemoPanel() {
  const lesson = LESSONS[lessonIdx];
  const r = demo.result;
  cameraPanel.innerHTML = `
    <div class="demo-badge">Mode Demonstrasi Otomatis (bukan kamera)</div>
    <h3><i class="ph ph-play-circle"></i> Contoh: begini cara melakukannya</h3>
    <ol class="demo-steps">
      ${lesson.demo.steps
        .map((s, i) => `<li class="${i < demo.phase ? 'done' : i === demo.phase ? 'active' : ''}"><span class="n">${i + 1}</span><span>${s}</span></li>`)
        .join('')}
    </ol>
    ${
      r
        ? `<div class="demo-result">
            <h4>Hasilnya tercatat di tabel seperti ini:</h4>
            ${trialTable([r], 1)}
            <p>${r.data && Object.keys(r.data).length ? lesson.demo.explain(r) : 'Demonstrasi selesai. Tekan <b>Putar ulang contoh</b> untuk menonton ulang, atau tekan <b>Lanjut</b>.'}</p>
          </div>`
        : demo.phase >= 3
          ? '<p class="muted">Tunggu sebentar sampai pengukuran selesai...</p>'
          : ''
    }
    <button id="btn-replay" class="btn-ghost small"><i class="ph ph-arrow-counter-clockwise"></i> Putar ulang contoh</button>`;
  renderLatexFormulas(cameraPanel);
}

function stopDemo() {
  demo.token++;
  if (demo.waiting) demo.waiting(null);
  demo.waiting = null;
}

async function runDemo() {
  stopDemo();
  const token = demo.token;
  const alive = () => token === demo.token;
  demo.phase = 0;
  demo.result = null;
  inputMode = 'demo';
  labSim.trialNo[lessonIdx] = 0;
  Object.assign(labSim.params, DEFAULT_PARAMS);
  const cv = calcValues[lessonIdx] || {};
  if (cv.m != null) labSim.params.m = cv.m;
  if (cv.mu != null) labSim.params.mu = cv.mu;
  if (cv.k != null) labSim.params.k = cv.k;
  labSim.setModule(lessonIdx);
  renderDemoPanel();
  updateNav();

  const setPhase = (p) => {
    demo.phase = p;
    renderDemoPanel();
  };
  const o = labSim.objectScreenPos();
  const start = { x: o.x - 260, y: o.y - 170 };

  await sleep(600);
  if (!alive()) return;
  await animateHand(start, o, 1000, false, false, alive);
  if (!alive()) return;

  setPhase(1);
  labSim.setHand(o.x, o.y, true);
  labSim.grab(o.x, o.y, performance.now());
  await sleep(700);
  if (!alive()) return;

  let end = o;
  let demoV0 = 3;
  if (lessonIdx === 0) {
    // Gunakan v0 dari slider "Coba sendiri", dibatasi agar tidak menabrak dinding
    const maxSafeV0 = Math.sqrt(2 * labSim.params.mu * 9.8 * 7.5);
    demoV0 = clamp(cv.v0 != null ? cv.v0 : 3, 0.8, Math.min(5, maxSafeV0));
    end = { x: o.x + 1.0 * labSim.ppm, y: o.y };
    await animateHand(o, end, 300, true, true, alive, 'linear');
  } else if (lessonIdx === 1) {
    // Gunakan sudut dari slider "Coba sendiri" (default 30°)
    const targetDeg = clamp(cv.th != null ? cv.th : 30, 10, 55);
    const targetRad = (targetDeg * Math.PI) / 180;
    const a = labSim.anchor;
    const Lpx = labSim.L * labSim.ppm;
    const t0 = performance.now();
    await new Promise((resolve) => {
      const frame = (t) => {
        if (!alive()) return resolve();
        const k = Math.min((t - t0) / 1200, 1);
        const th = targetRad * ease(k);
        end = { x: a.x + Math.sin(th) * Lpx, y: a.y + Math.cos(th) * Lpx };
        labSim.setHand(end.x, end.y, true);
        labSim.drag(end.x, end.y, t);
        if (k < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    await sleep(500);
  } else {
    // Gunakan simpangan dari slider "Coba sendiri" (default 0,8 m, hindari 0)
    const rawDx = cv.dx != null && Math.abs(cv.dx) >= 0.2 ? cv.dx : 0.8;
    const demoDx = clamp(rawDx, -1.4, 1.4);
    end = { x: o.x + demoDx * labSim.ppm, y: o.y };
    await animateHand(o, end, 1000, true, true, alive);
    await sleep(400);
  }
  if (!alive()) return;

  setPhase(2);
  const resultPromise = new Promise((resolve) => {
    demo.waiting = resolve;
    // Pengaman: jangan menunggu selamanya kalau pengukuran tidak selesai
    setTimeout(() => alive() && demo.waiting === resolve && resolve(null), 15000);
  });
  labSim.release(lessonIdx === 0 ? { v0: demoV0 } : {});
  await animateHand(end, { x: end.x + 120, y: end.y - 200 }, 700, false, false, alive);
  labSim.setHand(null);
  if (!alive()) return;

  setPhase(3);
  const result = await resultPromise;
  if (!alive()) return;
  if (!result) {
    // Jika tab sempat tidak aktif sehingga animasi tertunda, izinkan pengguna lanjut/putar ulang
    demo.phase = 4;
    demo.result = { no: 1, valid: true, status: 'Selesai', paramText: '—', measuredText: '—', theoryText: '—', errorPct: 0, data: {} };
    renderDemoPanel();
    updateNav();
    return;
  }
  demo.result = result;
  demo.phase = 4;
  renderDemoPanel();
  updateNav();
}

function animateHand(from, to, durMs, pinching, dragging, alive, mode = 'ease') {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (t) => {
      if (!alive()) return resolve();
      const k = Math.min((t - t0) / durMs, 1);
      const e = mode === 'linear' ? k : ease(k);
      const x = from.x + (to.x - from.x) * e;
      const y = from.y + (to.y - from.y) * e;
      labSim.setHand(x, y, pinching);
      if (dragging) labSim.drag(x, y, t);
      if (k < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

// ---------------------------------------------------------------- 6. Praktik
function renderPracticePanel() {
  const lesson = LESSONS[lessonIdx];
  const firstOpen = missions.done.findIndex((d) => !d);
  cameraPanel.innerHTML = `
    <h3><i class="ph ph-target"></i> Misi praktik</h3>
    <ol class="checklist">
      ${lesson.practice.missions
        .map(
          (m, i) =>
            `<li class="${missions.done[i] ? 'done' : i === firstOpen ? 'active' : ''}"><i class="ph ${missions.done[i] ? 'ph-check-circle' : 'ph-circle'}"></i><span>${m}</span></li>`
        )
        .join('')}
    </ol>
    <div class="help-list">
      ${lesson.practice.help.map(([icon, text]) => `<div><i class="ph ${icon}"></i><span>${text}</span></div>`).join('')}
    </div>
    ${cameraState === 'loading' ? '<div class="cam-status"><i class="ph ph-spinner"></i> Menyiapkan kamera...</div>' : ''}
    ${cameraState === 'error' ? '<div class="cam-status error"><i class="ph ph-warning"></i> Kamera tidak bisa dibuka. Periksa izin kamera di browser.</div>' : ''}`;
}

function renderDataPanel(full) {
  const rows = labSim
    .getReadout()
    .map(([k, v]) => `<div class="phys-row"><span>${k}</span><strong>${v}</strong></div>`)
    .join('');
  if (full) {
    lastReadoutHTML = rows;
    const cfg = PARAM_CONFIG[lessonIdx];
    dataPanel.innerHTML = `
      <h3><i class="ph ph-chart-line-up"></i> Data saat ini</h3>
      <div id="readout">${rows}</div>
      <div class="param-ctrl" id="param-ctrl">
        <div class="param-ctrl-head">
          <span>${cfg.label}</span>
          <strong id="param-ctrl-val">${cfg.format(labSim.params[cfg.key])}</strong>
        </div>
        <div class="param-bar"><div id="param-bar-fill"></div></div>
        <div class="param-bounds"><span>${cfg.format(cfg.min)}</span><span>${cfg.format(cfg.max)}</span></div>
        <div class="param-btn-row">
          <button type="button" class="btn-param" data-param-delta="-1" title="Kurangi">−</button>
          <button type="button" class="btn-param" data-param-delta="1" title="Tambah">+</button>
          <button type="button" class="btn-param btn-lock" id="btn-param-lock" title="Kunci nilai agar tidak berubah saat tangan bergerak">
            <i class="ph ph-lock-simple-open"></i> <span>Stop / Kunci</span>
          </button>
        </div>
        <div class="param-presets">
          ${cfg.presets
            .map(([lbl, val]) => `<button type="button" class="btn-preset" data-param-preset="${val}">${lbl} <b>${cfg.key === 'mu' ? val.toFixed(2) : val}</b></button>`)
            .join('')}
        </div>
      </div>
      <h3 class="table-title">Hasil percobaanmu</h3>
      <div id="trial-table">${trialTable(session.trials, 4)}</div>`;
    updateParamControlUI();
  } else if (rows !== lastReadoutHTML) {
    lastReadoutHTML = rows;
    const el = $('readout');
    if (el) el.innerHTML = rows;
    updateParamControlUI();
  }
}

function applySnappedParam(rawVal, fromButton = false) {
  if (labSim.isTrialRunning()) {
    if (fromButton) {
      showHint('Parameter terkunci selama uji coba berlangsung. Tunggu 1 ayunan/percobaan selesai atau kepalkan tangan untuk reset.', 3000);
    }
    return false;
  }
  const cfg = PARAM_CONFIG[lessonIdx];
  const snapped = Math.round(clamp(rawVal, cfg.min, cfg.max) / cfg.step) * cfg.step;
  const clean = Number(snapped.toFixed(4));
  const changed = Math.abs(clean - labSim.params[cfg.key]) > 1e-6;
  if (!labSim.setParam(cfg.key, clean)) return false;
  updateParamControlUI();
  if (changed && fromButton && missions && STEPS[stepIdx]?.id === 'praktik' && !missions.done[1]) {
    missions.done[1] = true;
    showHint(`Nilai ${LESSONS[lessonIdx].practice.param.name} diubah ke ${cfg.format(clean)}. Sekarang luncurkan/ayunkan lagi!`, 3500);
    renderPracticePanel();
    updateNav();
  }
  return changed;
}

function updateParamControlUI() {
  const cfg = PARAM_CONFIG[lessonIdx];
  if (!cfg) return;
  const val = labSim.params[cfg.key];
  const running = labSim.isTrialRunning();
  const valEl = $('param-ctrl-val');
  if (valEl) valEl.textContent = running ? `${cfg.format(val)} (uji aktif)` : cfg.format(val);
  const fillEl = $('param-bar-fill');
  if (fillEl) {
    const pct = clamp(((val - cfg.min) / (cfg.max - cfg.min)) * 100, 0, 100);
    fillEl.style.width = `${pct}%`;
  }
  const lockBtn = $('btn-param-lock');
  if (lockBtn) {
    lockBtn.classList.toggle('locked', paramLocked || running);
    lockBtn.disabled = running;
    lockBtn.innerHTML = running
      ? '<i class="ph ph-lock-simple"></i> <span>Uji Aktif</span>'
      : paramLocked
        ? '<i class="ph ph-lock-simple"></i> <span>Terkunci</span>'
        : '<i class="ph ph-lock-simple-open"></i> <span>Stop / Kunci</span>';
  }
  dataPanel.querySelectorAll('[data-param-delta], .btn-preset').forEach((b) => {
    b.disabled = running;
  });
  dataPanel.querySelectorAll('.btn-preset').forEach((b) => {
    b.classList.toggle('active', Math.abs(Number(b.dataset.paramPreset) - val) < 1e-4);
  });
}

function trialTable(trials, limit) {
  const heads = {
    0: ['#', 'μ ; v₀', 'd ukur', 'd teori', 'Selisih'],
    1: ['#', 'θ₀ ; m', 'T maks ukur', 'T maks teori', 'Selisih'],
    2: ['#', 'k ; Δx', 'Periode ukur', 'Periode teori', 'Selisih']
  }[lessonIdx];
  const list = trials.slice(-limit).reverse();
  const body = list.length
    ? list
        .map((r) => {
          const err = r.errorPct == null ? r.status : `${r.errorPct.toFixed(1)}%`;
          return `<tr class="${r.valid ? '' : 'obs-invalid'}" title="${[r.status, r.note].filter(Boolean).join(' · ')}"><td>${r.no}</td><td>${r.paramText}</td><td>${r.measuredText}</td><td>${r.theoryText}</td><td>${err}</td></tr>`;
        })
        .join('')
    : '<tr><td colspan="5" class="obs-empty">Belum ada percobaan. Cubit benda, lalu lepaskan.</td></tr>';
  return `<table class="obs-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

function trialMeetsGoal(t) {
  if (!t.valid) return false;
  const d = t.data;
  if (t.module === 0) return d.v0 >= GOAL.minLaunchSpeed;
  if (t.module === 1) return d.theta0Deg >= GOAL.minPendulumDeg;
  return Math.abs(d.x0) >= GOAL.minSpringDx;
}

function onTrialComplete(trial) {
  if (inputMode === 'demo') {
    if (demo.waiting) {
      demo.waiting(trial);
      demo.waiting = null;
    }
    return;
  }
  const step = STEPS[stepIdx]?.id;
  if (step !== 'praktik' || !session) return;

  session.trials.push(trial);
  gestureML.addLiveObservation({
    participantId: participantLabel(),
    moduleName: LESSONS[trial.module].title,
    elapsedSec: Number(((Date.now() - session.stepEnteredAt) / 1000).toFixed(1)),
    trialNo: trial.no,
    paramText: trial.paramText,
    measuredText: trial.measuredText,
    theoryText: trial.theoryText,
    errorPct: trial.errorPct == null ? '' : Number(trial.errorPct.toFixed(2)),
    limitStatus: trial.status,
    note: trial.note,
    data: trial.data
  });

  const p = LESSONS[lessonIdx].practice.param;
  if (trialMeetsGoal(trial)) {
    if (!missions.done[0]) {
      missions.done[0] = true;
      missions.firstParam = trial.data[p.key];
      showHint('Misi 1 selesai! Lihat hasilnya di tabel sebelah kanan.', 3500);
    } else if (missions.done[1] && !missions.done[2] && Math.abs(trial.data[p.key] - missions.firstParam) >= p.minDiff - 1e-9) {
      missions.done[2] = true;
      showHint('Semua misi selesai! Bandingkan baris-baris di tabel, lalu tekan Lanjut ke Kuis Akhir.', 6000);
    }
  }
  const el = $('trial-table');
  if (el) el.innerHTML = trialTable(session.trials, 4);
  updateParamControlUI();
  renderPracticePanel();
  updateNav();
}

// ======================================================================
// Pembaruan berkala (10x per detik)
// ======================================================================
let hintUntil = 0;
function tick() {
  const step = STEPS[stepIdx]?.id;
  const inPractice = !screenLesson.classList.contains('hidden') && step === 'praktik';
  if (inPractice) renderDataPanel(false);
  if (Date.now() > hintUntil) {
    const h = inPractice ? labSim.getHint() : '';
    hintToast.textContent = h;
    hintToast.classList.toggle('hidden', !h);
  }
}

function showHint(text, ms) {
  hintToast.textContent = text;
  hintToast.classList.remove('hidden');
  hintUntil = Date.now() + ms;
}

// ======================================================================
// Kamera & tangan (MediaPipe Hands + TensorFlow.js)
// ======================================================================
async function ensureCamera() {
  if (cameraState === 'on' || cameraState === 'loading') return;
  cameraState = 'loading';
  refreshCameraPanels();
  try {
    hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });
    hands.onResults(onResults);
    canvasElement.width = window.innerWidth;
    canvasElement.height = window.innerHeight;
    camera = new Camera(videoElement, {
      onFrame: async () => {
        // Hemat CPU/GPU: lewati inferensi MediaPipe saat di halaman bacaan/demo & cegah antrean frame menumpuk
        if (inputMode !== 'practice' || isSendingFrame || videoElement.readyState < 2) return;
        isSendingFrame = true;
        try {
          await hands.send({ image: videoElement });
        } finally {
          isSendingFrame = false;
        }
      },
      width: 640,
      height: 480
    });
    await camera.start();
    cameraState = 'on';
  } catch (err) {
    console.error(err);
    cameraState = 'error';
  }
  refreshCameraPanels();
}

function refreshCameraPanels() {
  const step = STEPS[stepIdx]?.id;
  if (screenLesson.classList.contains('hidden')) return;
  if (step === 'carapakai') renderGesturePractice();
  if (step === 'praktik') renderPracticePanel();
}

function landmarkToScreen(lm) {
  // Video tampil dengan object-fit: cover & dicerminkan → hitung skala/potongannya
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
  canvasCtx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
  canvasCtx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS || []) {
    canvasCtx.moveTo(pts[a].rawX, pts[a].y);
    canvasCtx.lineTo(pts[b].rawX, pts[b].y);
  }
  canvasCtx.stroke();
  canvasCtx.fillStyle = 'rgba(248, 113, 113, 0.9)';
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
    fpsArray.push(1000 / delta);
    if (fpsArray.length > 10) fpsArray.shift();
    lastAvgFps = Math.round(fpsArray.reduce((a, b) => a + b) / fpsArray.length);
  }

  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  if (inputMode !== 'practice') return;
  const hasHand = results.multiHandLandmarks && results.multiHandLandmarks.length > 0;

  if (!hasHand) {
    missedHandFrames++;
    // Grace buffer: jangan langsung melepas benda jika tangan hanya hilang 1-5 frame akibat gerak cepat
    if (missedHandFrames < HAND_LOSS_GRACE_FRAMES) return;
    latestLandmarks = null;
    handFrames = 0;
    fistFrames = 0;
    mlRejectFrames = 0;
    if (isPinching) endPinch();
    smoothPinch = null;
    if (inputMode === 'practice') labSim.setHand(null);
    setIntent('Tangan belum terlihat — dekatkan ke kamera', '#F59E0B');
    setText('ml-class', 'Mencari Tangan...', '#F59E0B');
    setText('ml-confidence', '0%');
    return;
  }

  missedHandFrames = 0;
  const landmarks = results.multiHandLandmarks[0];
  latestLandmarks = landmarks;
  drawHand(landmarks);

  // Jalankan inferensi TF.js setiap 2 frame (~15 Hz) untuk mengurangi beban GPU tanpa menurunkan responsivitas
  mlFrameCounter++;
  if (mlFrameCounter % 2 === 1 || !latestMLResult.confidence) {
    latestMLResult = gestureML.predict(landmarks);
    updateResearcherML();
  }

  if (inputMode !== 'practice') return;

  handFrames++;
  if (handFrames > 8) markChecklist('hand');

  // Jumlah jari terangkat (untuk deteksi kepalan)
  let count = 0;
  if (landmarks[8].y < landmarks[6].y) count++;
  if (landmarks[12].y < landmarks[10].y) count++;
  if (landmarks[16].y < landmarks[14].y) count++;
  if (landmarks[20].y < landmarks[18].y) count++;

  const mlValid = !gestureML.isReady || latestMLResult.label === 'tepat';
  if (mlValid) mlRejectFrames = 0;
  else mlRejectFrames++;

  if (!mlValid && mlRejectFrames >= ML_REJECT_GRACE_FRAMES && !isPinching) {
    // Model ML hanya menyaring setelah penolakan konsisten; cubitan yang sedang berjalan tidak diputus.
    fistFrames = 0;
    labSim.setHand(null);
    setIntent(latestMLResult.rejectedByThreshold ? 'Arahkan telapak lebih jelas ke kamera' : 'Gerakan belum dikenali', '#F59E0B');
  } else if (count === 0 && !isPinching) {
    labSim.setHand(null);
    handleFist();
  } else {
    fistFrames = 0;
    handlePinch(landmarks, performance.now());
  }

  if (now - lastLogTime > 2000) {
    lastLogTime = now;
    gestureML.addExperimentLog({
      participantId: participantLabel(),
      moduleName: LESSONS[lessonIdx].title,
      scaffoldingStage: STEPS[stepIdx].id,
      gestureLabel: latestMLResult.label,
      gestureConfidence: latestMLResult.confidence,
      latencyMs: latestMLResult.latencyMs,
      fps: lastAvgFps,
      physicsSummary: labSim.getSummary(),
      misconception: labSim.getHint() || '-',
      preTestScore: session?.pre.score,
      postTestScore: session?.post.score
    });
    setText('dataset-count', `${gestureML.userDataset.length} sampel | ${gestureML.experimentLogs.length} log`);
  }
}

function handleFist() {
  fistFrames++;
  if (fistFrames < FIST_FRAMES_REQUIRED) {
    setIntent('Kepalan terdeteksi, tahan sebentar...', '#F87171');
    return;
  }
  if (fistFrames === FIST_FRAMES_REQUIRED) {
    labSim.reset();
    markChecklist('fist');
  }
  setIntent('✓ Benda dikembalikan ke posisi awal', '#10B981');
}

/** Deteksi & proses cubitan berdasarkan jarak ibu jari–telunjuk relatif ukuran tangan. */
function handlePinch(landmarks, tMs) {
  const thumb = landmarkToScreen(landmarks[4]);
  const index = landmarkToScreen(landmarks[8]);
  const wrist = landmarkToScreen(landmarks[0]);
  const middleBase = landmarkToScreen(landmarks[9]);
  const handSize = Math.max(Math.hypot(wrist.x - middleBase.x, wrist.y - middleBase.y), 1);
  const ratio = Math.hypot(thumb.x - index.x, thumb.y - index.y) / handSize;

  const px = (thumb.x + index.x) / 2;
  const py = (thumb.y + index.y) / 2;
  if (!smoothPinch) smoothPinch = { x: px, y: py };
  else {
    smoothPinch.x += PINCH_SMOOTHING * (px - smoothPinch.x);
    smoothPinch.y += PINCH_SMOOTHING * (py - smoothPinch.y);
  }

  const pinchNow = isPinching ? ratio < PINCH_OFF_RATIO : ratio < PINCH_ON_RATIO;
  labSim.setHand(smoothPinch.x, smoothPinch.y, pinchNow);

  if (pinchNow) {
    if (!isPinching) startPinch(smoothPinch.x, smoothPinch.y, tMs);
    continuePinch(smoothPinch.x, smoothPinch.y, tMs);
  } else if (isPinching) {
    endPinch();
  } else {
    setIntent(labSim.isNearObject(smoothPinch.x, smoothPinch.y) ? 'Siap! Cubit untuk memegang' : 'Tangan terbuka', '#10B981');
  }
}

function startPinch(x, y, tMs) {
  isPinching = true;
  paramChangedDuringPinch = false;
  markChecklist('pinch');
  if (labSim.grab(x, y, tMs)) {
    isDraggingBlock = true;
  } else {
    isAdjustingParam = true;
    lastPinchY = y;
  }
}

function continuePinch(x, y, tMs) {
  if (isDraggingBlock) {
    labSim.drag(x, y, tMs);
    setIntent(`Memegang ${LESSONS[lessonIdx].objectName}`, '#FACC15');
    return;
  }
  if (!isAdjustingParam) return;
  if (STEPS[stepIdx].id !== 'praktik') {
    setIntent('Cubitan terdeteksi', '#A78BFA');
    return;
  }

  if (labSim.isTrialRunning()) {
    setIntent('Uji coba sedang berlangsung — parameter terkunci otomatis', '#F59E0B');
    return;
  }
  if (paramLocked) {
    setIntent('Nilai dikunci (Stop) — cubit benda untuk praktik', '#6EE7B7');
    return;
  }

  const deltaY = lastPinchY - y;
  const cfg = PARAM_CONFIG[lessonIdx];
  // Deadzone + snapping per kelipatan rapi (mis. μ ±0,05 tiap 24 px) agar tidak meleset saat jari dibuka
  if (Math.abs(deltaY) >= PARAM_STEP_PX) {
    const steps = Math.trunc(deltaY / PARAM_STEP_PX);
    if (applySnappedParam(labSim.params[cfg.key] + steps * cfg.step, false)) {
      paramChangedDuringPinch = true;
    }
    lastPinchY -= steps * PARAM_STEP_PX;
  }
  const cur = labSim.params[cfg.key];
  setIntent(`Ubah ${cfg.label} ↕ ${cfg.format(cur)} (${cfg.format(cfg.min)}–${cfg.format(cfg.max)})`, '#A78BFA');
}

function endPinch(silent = false) {
  if (isDraggingBlock) {
    labSim.release();
    markChecklist('grab');
  }
  if (isAdjustingParam && paramChangedDuringPinch && missions && STEPS[stepIdx]?.id === 'praktik' && !missions.done[1]) {
    missions.done[1] = true;
    showHint(`Nilai ${LESSONS[lessonIdx].practice.param.name} sudah diubah. Sekarang coba lagi!`, 3500);
    renderPracticePanel();
    updateNav();
  }
  if (!silent) setIntent('Tangan terbuka', '#10B981');
  isPinching = false;
  isDraggingBlock = false;
  isAdjustingParam = false;
  paramChangedDuringPinch = false;
}

function setIntent(text, color) {
  gestureIntent.textContent = text;
  gestureIntent.style.color = color;
}

// ======================================================================
// Panel peneliti (?peneliti)
// ======================================================================
function setupResearcherPanel() {
  if (!IS_RESEARCHER) return;
  const panel = $('researcher-panel');
  panel.classList.remove('hidden');
  $('researcher-toggle').addEventListener('click', () => panel.classList.toggle('collapsed'));
  setText('session-count', String(loadJSON(SESSIONS_KEY, []).length));

  const record = (label) => {
    if (!latestLandmarks) return alert('Tangan belum terdeteksi kamera.');
    gestureML.addUserGestureSample(latestLandmarks, label, {
      participantId: participantLabel(),
      moduleName: LESSONS[lessonIdx].title,
      gestureTag: `manual_${label}`
    });
    setText('dataset-count', `${gestureML.userDataset.length} sampel | ${gestureML.experimentLogs.length} log`);
  };
  $('btn-rec-valid').addEventListener('click', () => record('tepat'));
  $('btn-rec-invalid').addEventListener('click', () => record('tidak_tepat'));

  $('btn-retrain-ml').addEventListener('click', async (e) => {
    if (gestureML.userDataset.length === 0) return alert('Belum ada sampel gestur. Gunakan tombol + Tepat / + Tdk Tepat.');
    e.target.disabled = true;
    try {
      setText('ml-status', 'Melatih ulang...', '#F59E0B');
      const res = await gestureML.retrainFromUserDataset((ep, total, m) => setText('ml-status', `Epoch ${ep}/${total} (${m.accuracy}%)`));
      if (res.ok) setText('ml-status', `TF.js Terlatih (${res.metrics.accuracy}%)`, '#10B981');
      else alert(res.message);
    } finally {
      e.target.disabled = false;
    }
  });

  const tag = () => (user ? user.name.replace(/\s+/g, '_') : 'anonim');
  $('btn-export-csv').addEventListener('click', () => {
    downloadFile(`dataset_gestur_${tag()}.csv`, gestureML.exportGestureDatasetCSV(), 'text/csv');
    downloadFile(`log_interaksi_${tag()}.csv`, gestureML.exportExperimentLogsCSV(), 'text/csv');
    downloadFile(`percobaan_${tag()}.csv`, gestureML.exportObservationsCSV(), 'text/csv');
  });
  $('btn-export-json').addEventListener('click', () => {
    downloadFile(`dataset_lengkap_${tag()}.json`, gestureML.exportAllDatasetsJSON(), 'application/json');
  });
  $('btn-export-sessions').addEventListener('click', exportAllSessions);
  $('btn-sync-sheets')?.addEventListener('click', async (e) => {
    const all = loadJSON(SESSIONS_KEY, []);
    if (!all.length) return alert('Belum ada sesi tersimpan di perangkat ini.');
    e.target.disabled = true;
    try {
      const res = await syncPendingSessions(true);
      if (res.ok) alert(`Berhasil mengirim ${res.count} sesi ke Google Sheets!`);
      else alert(`Gagal mengirim ke Google Sheets: ${res.error}`);
    } finally {
      e.target.disabled = false;
    }
  });
  $('btn-open-sheets')?.addEventListener('click', () => {
    const url = getWebhookUrl();
    if (!url) return alert('URL Google Sheets belum dikonfigurasi.');
    window.open(url, '_blank', 'noopener');
  });
}

function updateResearcherML() {
  if (!IS_RESEARCHER) return;
  const r = latestMLResult;
  if (r.label === 'tepat') setText('ml-class', 'Gestur Tepat (Valid)', '#10B981');
  else if (r.rejectedByThreshold) setText('ml-class', 'Ditolak (< 75%)', '#F59E0B');
  else setText('ml-class', 'Gestur Tidak Tepat', '#EF4444');
  setText('ml-confidence', `${r.confidence}%`);
  setText('ml-fps', `${r.latencyMs} ms | ${lastAvgFps} FPS`);
}

function exportAllSessions() {
  const all = loadJSON(SESSIONS_KEY, []);
  if (!all.length) return alert('Belum ada sesi yang tersimpan di perangkat ini.');
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const stepIds = STEPS.map((s) => s.id);

  const sesi = [
    ['id', 'nama', 'kelas', 'materi', 'mulai', 'selesai', 'durasiDetik', 'skorAwal', 'skorAkhir', 'skorAplikasi', 'jumlahPercobaan', 'percobaanValid', ...stepIds.map((s) => `detik_${s}`)].join(','),
    ...all.map((s) =>
      [
        s.id, q(s.nama), q(s.kelas), q(s.materi), s.mulai, s.selesai, s.durasiDetik, s.skorAwal ?? '', s.skorAkhir ?? '', s.skorAplikasi ?? '',
        s.percobaan.length, s.percobaan.filter((p) => p.valid).length,
        ...stepIds.map((id) => s.durasiLangkahDetik?.[id] ?? '')
      ].join(',')
    )
  ].join('\n');

  const percobaan = [
    ['sesiId', 'nama', 'kelas', 'materi', 'no', 'valid', 'status', 'input', 'terukur', 'teori', 'selisihPersen', 'dataJSON'].join(','),
    ...all.flatMap((s) =>
      s.percobaan.map((p) =>
        [s.id, q(s.nama), q(s.kelas), q(s.materi), p.no, p.valid, q(p.status), q(p.input), q(p.terukur), q(p.teori), p.selisihPersen ?? '', q(JSON.stringify(p.data))].join(',')
      )
    )
  ].join('\n');

  downloadFile('semua_sesi.csv', sesi, 'text/csv');
  downloadFile('semua_percobaan.csv', percobaan, 'text/csv');
}

// ======================================================================
// Util
// ======================================================================
function participantLabel() {
  return user ? `${user.name}${user.kelas ? ` (${user.kelas})` : ''}` : 'anonim';
}

function setText(id, text, color) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  if (color) el.style.color = color;
}

function loadJSON(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function downloadFile(filename, content, mimeType) {
  // BOM agar Excel membaca karakter μ, θ, Δ dengan benar
  const blob = new Blob(['﻿' + content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function ease(k) {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

function renderLatexFormulas(root = document) {
  if (!window.katex || !root) return;
  root.querySelectorAll('[data-tex]').forEach((el) => {
    const isBlock = el.classList.contains('math-block');
    window.katex.render(el.dataset.tex, el, { throwOnError: false, displayMode: isBlock });
  });
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
