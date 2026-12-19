import * as tf from '@tensorflow/tfjs';

/**
 * Ekstraksi 68 fitur numerik dari 21 titik kunci (landmarks) MediaPipe Hands:
 * - 63 nilai koordinat (x, y, z) yang dinormalisasi terhadap pergelangan tangan (titik 0)
 *   dan diskalakan terhadap ukuran telapak tangan (jarak titik 0 ke titik 9).
 * - 5 fitur geometris tambahan: jarak pinch (ibu jari-telunjuk) dan rasio ekstensi 4 jari.
 */
export function extractLandmarkFeatures(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;

  const wrist = landmarks[0];
  const midMcp = landmarks[9];
  const palmScale = Math.max(
    Math.hypot(midMcp.x - wrist.x, midMcp.y - wrist.y, (midMcp.z || 0) - (wrist.z || 0)),
    1e-4
  );

  const features = [];
  for (let i = 0; i < 21; i++) {
    const lm = landmarks[i];
    features.push((lm.x - wrist.x) / palmScale);
    features.push((lm.y - wrist.y) / palmScale);
    features.push(((lm.z || 0) - (wrist.z || 0)) / palmScale);
  }

  // Jarak pinch ternormalisasi (ujung ibu jari 4 ke ujung telunjuk 8)
  const pinchDist = Math.hypot(
    landmarks[4].x - landmarks[8].x,
    landmarks[4].y - landmarks[8].y
  ) / palmScale;
  features.push(pinchDist);

  // Rasio ekstensi 4 jari (tip vs PIP terhadap pergelangan tangan)
  const fingerPairs = [
    [8, 6],   // Telunjuk
    [12, 10], // Tengah
    [16, 14], // Manis
    [20, 18]  // Kelingking
  ];
  for (const [tip, pip] of fingerPairs) {
    const tipDist = Math.hypot(landmarks[tip].x - wrist.x, landmarks[tip].y - wrist.y);
    const pipDist = Math.hypot(landmarks[pip].x - wrist.x, landmarks[pip].y - wrist.y);
    features.push(tipDist / Math.max(pipDist, 1e-4));
  }

  return features;
}

/**
 * Membuat prototipe pose 21 titik tangan sintetis untuk pelatihan awal (baseline)
 * agar model TensorFlow.js langsung aktif sejak aplikasi dibuka.
 */
function buildSyntheticLandmarks(fingerStates, isPinch = false, noise = 0.02) {
  const rand = () => (Math.random() - 0.5) * 2 * noise;
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 }));

  // Pergelangan (0) & pangkal jari
  lm[0] = { x: 0.5 + rand(), y: 0.8 + rand(), z: 0 };
  const mcpX = [0.42, 0.46, 0.50, 0.54, 0.58];
  const mcpIndices = [1, 5, 9, 13, 17];
  for (let i = 0; i < 5; i++) {
    lm[mcpIndices[i]] = { x: mcpX[i] + rand(), y: 0.65 + rand(), z: rand() * 0.1 };
  }

  // Ibu jari (2,3,4)
  if (isPinch) {
    lm[2] = { x: 0.43 + rand(), y: 0.62 + rand(), z: 0 };
    lm[3] = { x: 0.45 + rand(), y: 0.56 + rand(), z: 0 };
    lm[4] = { x: 0.46 + rand() * 0.3, y: 0.51 + rand() * 0.3, z: 0 };
  } else if (fingerStates[0]) {
    lm[2] = { x: 0.39 + rand(), y: 0.60 + rand(), z: 0 };
    lm[3] = { x: 0.35 + rand(), y: 0.55 + rand(), z: 0 };
    lm[4] = { x: 0.32 + rand(), y: 0.50 + rand(), z: 0 };
  } else {
    lm[2] = { x: 0.43 + rand(), y: 0.64 + rand(), z: 0 };
    lm[3] = { x: 0.47 + rand(), y: 0.63 + rand(), z: 0 };
    lm[4] = { x: 0.50 + rand(), y: 0.64 + rand(), z: 0 };
  }

  // 4 jari lainnya
  const fingerBases = [5, 9, 13, 17];
  for (let f = 0; f < 4; f++) {
    const baseIdx = fingerBases[f];
    const bx = mcpX[f + 1];
    const open = fingerStates[f + 1];

    if (isPinch && f === 0) {
      // Telunjuk mendekati ibu jari saat pinch
      lm[baseIdx + 1] = { x: bx + rand(), y: 0.56 + rand(), z: 0 };
      lm[baseIdx + 2] = { x: 0.46 + rand(), y: 0.52 + rand(), z: 0 };
      lm[baseIdx + 3] = { x: 0.465 + rand() * 0.3, y: 0.51 + rand() * 0.3, z: 0 };
    } else if (open) {
      lm[baseIdx + 1] = { x: bx + rand(), y: 0.55 + rand(), z: 0 };
      lm[baseIdx + 2] = { x: bx + rand(), y: 0.47 + rand(), z: 0 };
      lm[baseIdx + 3] = { x: bx + rand(), y: 0.39 + rand(), z: 0 };
    } else {
      lm[baseIdx + 1] = { x: bx + rand(), y: 0.62 + rand(), z: 0.02 };
      lm[baseIdx + 2] = { x: bx + rand(), y: 0.68 + rand(), z: 0.04 };
      lm[baseIdx + 3] = { x: bx + rand(), y: 0.72 + rand(), z: 0.05 };
    }
  }

  return lm;
}

function rotateLandmarks(lm, angleRad, mirrorX = false) {
  const cx = lm[0].x;
  const cy = lm[0].y;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  return lm.map((p) => {
    const dx = (mirrorX ? -1 : 1) * (p.x - cx);
    const dy = p.y - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
      z: p.z || 0
    };
  });
}

export function generateBaselineDataset() {
  const samples = [];

  // Kelas 1: "tepat" (gestur kendali valid: 1, 2, 3 jari, kepal, pinch jari tertutup/terbuka, tangan terbuka)
  const validPoses = [
    { states: [0, 1, 0, 0, 0], pinch: false, tag: '1_jari' },
    { states: [0, 1, 1, 0, 0], pinch: false, tag: '2_jari' },
    { states: [0, 1, 1, 1, 0], pinch: false, tag: '3_jari' },
    { states: [0, 0, 0, 0, 0], pinch: false, tag: 'kepal_reset' },
    { states: [1, 1, 1, 1, 1], pinch: false, tag: 'tangan_terbuka' },
    { states: [1, 1, 0, 0, 0], pinch: true, tag: 'pinch_tutup' },
    { states: [1, 1, 1, 1, 1], pinch: true, tag: 'pinch_ok' } // Pinch dengan 3 jari lain terbuka (👌)
  ];

  for (const pose of validPoses) {
    for (let i = 0; i < 28; i++) {
      const base = buildSyntheticLandmarks(pose.states, pose.pinch, 0.02);
      const angle = (Math.random() - 0.5) * 1.4; // rotasi ±40 derajat agar tahan tangan miring
      const mirror = i % 2 === 1; // variasi tangan kiri & kanan
      const lm = rotateLandmarks(base, angle, mirror);
      samples.push({
        features: extractLandmarkFeatures(lm),
        label: 1,
        labelText: 'tepat',
        gestureTag: pose.tag,
        source: 'baseline'
      });
    }
  }

  // Kelas 0: "tidak_tepat" (pose ambigu, setengah tertekuk, atau noise acak)
  const invalidPoses = [
    [0, 0, 1, 0, 1],
    [0, 0, 0, 1, 0],
    [1, 0, 0, 1, 1],
    [0, 1, 0, 1, 0]
  ];
  for (const states of invalidPoses) {
    for (let i = 0; i < 15; i++) {
      const lm = buildSyntheticLandmarks(states, false, 0.04);
      samples.push({
        features: extractLandmarkFeatures(lm),
        label: 0,
        labelText: 'tidak_tepat',
        gestureTag: 'ambigu',
        source: 'baseline'
      });
    }
  }

  // Tambah noise tinggi / posisi tidak wajar sebagai tidak_tepat
  for (let i = 0; i < 60; i++) {
    const lm = buildSyntheticLandmarks([0, 1, 0, 0, 0], false, 0.14);
    samples.push({
      features: extractLandmarkFeatures(lm),
      label: 0,
      labelText: 'tidak_tepat',
      gestureTag: 'noise',
      source: 'baseline'
    });
  }

  return samples;
}

export const ML_CONFIDENCE_THRESHOLD = 0.75; // Batas minimum keyakinan ML (75%)

export class GestureMLClassifier {
  constructor() {
    this.model = null;
    this.isReady = false;
    this.isTraining = false;
    this.baselineSamples = generateBaselineDataset();
    this.userDataset = [];         // Dataset gestur real-time dari percobaan nyata
    this.experimentLogs = [];      // Log interaksi & evaluasi individu
    this.liveObservations = [];    // Tabel data pengamatan fisika real-time
    this.lastMetrics = { loss: 0, accuracy: 0 };
    this.usingRealUserModel = false;
  }

  createModel() {
    const model = tf.sequential();
    model.add(tf.layers.dense({ units: 32, activation: 'relu', inputShape: [68] }));
    model.add(tf.layers.dropout({ rate: 0.15 }));
    model.add(tf.layers.dense({ units: 16, activation: 'relu' }));
    model.add(tf.layers.dense({ units: 2, activation: 'softmax' }));

    model.compile({
      optimizer: tf.train.adam(0.005),
      loss: 'categoricalCrossentropy',
      metrics: ['accuracy']
    });
    return model;
  }

  async init() {
    this.model = this.createModel();
    await this.trainOnSamples(this.baselineSamples, 18);
    this.isReady = true;
    return this.lastMetrics;
  }

  async trainOnSamples(samples, epochs = 20, onEpochEnd = null) {
    if (!samples || samples.length < 4) return null;
    this.isTraining = true;

    const xsData = samples.map((s) => s.features);
    const ysData = samples.map((s) => (s.label === 1 ? [0, 1] : [1, 0]));

    const xs = tf.tensor2d(xsData);
    const ys = tf.tensor2d(ysData);

    try {
      const history = await this.model.fit(xs, ys, {
        epochs,
        batchSize: 16,
        shuffle: true,
        callbacks: {
          onEpochEnd: (epoch, logs) => {
            this.lastMetrics = {
              loss: Number((logs.loss || 0).toFixed(4)),
              accuracy: Number(((logs.acc ?? logs.accuracy ?? 0) * 100).toFixed(1))
            };
            if (onEpochEnd) onEpochEnd(epoch + 1, epochs, this.lastMetrics);
          }
        }
      });
      return history;
    } finally {
      xs.dispose();
      ys.dispose();
      this.isTraining = false;
    }
  }

  /**
   * Melatih ulang model TensorFlow.js menggunakan dataset hasil percobaan pengguna
   * (digabung dengan baseline bila jumlah sampel pengguna masih sedikit).
   */
  async retrainFromUserDataset(onEpochEnd = null) {
    if (this.userDataset.length < 4) {
      return { ok: false, message: 'Minimal rekam 4 sampel percobaan real-time terlebih dahulu.' };
    }
    if (this.model) this.model.dispose();
    this.model = this.createModel();

    const hasTepat = this.userDataset.some((s) => s.label === 1);
    const hasTidakTepat = this.userDataset.some((s) => s.label === 0);

    // Jika kedua kelas sudah direkam real-time dan >= 12 sampel, latih 100% dari data pengguna
    let trainingSet;
    if (hasTepat && hasTidakTepat && this.userDataset.length >= 12) {
      trainingSet = this.userDataset;
      this.usingRealUserModel = true;
    } else {
      trainingSet = [...this.baselineSamples, ...this.userDataset, ...this.userDataset];
      this.usingRealUserModel = false;
    }

    await this.trainOnSamples(trainingSet, 25, onEpochEnd);
    this.isReady = true;
    return {
      ok: true,
      totalSamples: this.userDataset.length,
      pureRealTime: this.usingRealUserModel,
      metrics: this.lastMetrics
    };
  }

  /**
   * Prediksi real-time dari 21 titik kunci MediaPipe Hands.
   * Menegakkan ambang batas (threshold >= 75%) untuk label 'tepat'.
   */
  predict(landmarks) {
    if (!this.isReady || !this.model || this.isTraining) {
      return { label: 'tidak_tepat', confidence: 0, latencyMs: 0, rejectedByThreshold: false };
    }
    const features = extractLandmarkFeatures(landmarks);
    if (!features) return { label: 'tidak_tepat', confidence: 0, latencyMs: 0, rejectedByThreshold: false };

    const t0 = performance.now();
    const probs = tf.tidy(() => {
      const input = tf.tensor2d([features]);
      const out = this.model.predict(input);
      return out.dataSync();
    });
    const latencyMs = Number((performance.now() - t0).toFixed(2));

    const probTidakTepat = probs[0];
    const probTepat = probs[1];
    const meetsThreshold = probTepat >= ML_CONFIDENCE_THRESHOLD && probTepat >= probTidakTepat;
    const rejectedByThreshold = probTepat >= probTidakTepat && probTepat < ML_CONFIDENCE_THRESHOLD;

    return {
      label: meetsThreshold ? 'tepat' : 'tidak_tepat',
      confidence: Math.round((meetsThreshold ? probTepat : Math.max(probTidakTepat, probTepat)) * 100),
      probTepatPct: Math.round(probTepat * 100),
      probTepat,
      latencyMs,
      rejectedByThreshold,
      features
    };
  }

  addUserGestureSample(landmarks, labelText, meta = {}) {
    const features = extractLandmarkFeatures(landmarks);
    if (!features) return false;
    this.userDataset.push({
      timestamp: new Date().toISOString(),
      participantId: meta.participantId || 'anonim',
      moduleName: meta.moduleName || '-',
      gestureTag: meta.gestureTag || 'percobaan',
      label: labelText === 'tepat' ? 1 : 0,
      labelText,
      features,
      source: 'user_experiment'
    });
    return true;
  }

  addExperimentLog(entry) {
    this.experimentLogs.push({
      timestamp: new Date().toISOString(),
      ...entry
    });
  }

  addLiveObservation(obs) {
    this.liveObservations.push({
      timestamp: new Date().toISOString(),
      ...obs
    });
    if (this.liveObservations.length > 500) {
      this.liveObservations.shift();
    }
  }

  exportObservationsCSV() {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'timestamp', 'participantId', 'moduleName', 'elapsedSec', 'trialNo',
      'input', 'terukur', 'teori', 'selisihPersen', 'status', 'catatan', 'dataJSON'
    ].join(',');
    const rows = this.liveObservations.map((o) =>
      [
        o.timestamp,
        q(o.participantId || '-'),
        q(o.moduleName || '-'),
        o.elapsedSec ?? 0,
        o.trialNo ?? '',
        q(o.paramText),
        q(o.measuredText),
        q(o.theoryText),
        o.errorPct ?? '',
        q(o.limitStatus),
        q(o.note),
        q(JSON.stringify(o.data || {}))
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }

  exportAllDatasetsJSON() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        modelInfo: {
          framework: 'TensorFlow.js',
          featureCount: 68,
          classes: ['tidak_tepat', 'tepat'],
          lastMetrics: this.lastMetrics
        },
        gestureDatasetCount: this.userDataset.length,
        experimentLogCount: this.experimentLogs.length,
        liveObservationCount: this.liveObservations.length,
        gestureDataset: this.userDataset,
        experimentLogs: this.experimentLogs,
        liveObservations: this.liveObservations
      },
      null,
      2
    );
  }

  exportGestureDatasetCSV() {
    const featureHeaders = Array.from({ length: 68 }, (_, i) => `f${i}`);
    const header = ['timestamp', 'participantId', 'moduleName', 'gestureTag', 'labelText', ...featureHeaders].join(',');
    const rows = this.userDataset.map((row) =>
      [
        row.timestamp,
        `"${row.participantId}"`,
        `"${row.moduleName}"`,
        `"${row.gestureTag}"`,
        row.labelText,
        ...row.features.map((v) => v.toFixed(5))
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }

  exportExperimentLogsCSV() {
    const header = [
      'timestamp',
      'participantId',
      'moduleName',
      'scaffoldingStage',
      'gestureLabel',
      'gestureConfidence',
      'latencyMs',
      'fps',
      'physicsSummary',
      'misconception',
      'preTestScore',
      'postTestScore'
    ].join(',');
    const rows = this.experimentLogs.map((r) =>
      [
        r.timestamp,
        `"${r.participantId || '-'}"`,
        `"${r.moduleName || '-'}"`,
        r.scaffoldingStage ?? 1,
        r.gestureLabel || '-',
        r.gestureConfidence ?? 0,
        r.latencyMs ?? 0,
        r.fps ?? 0,
        `"${(r.physicsSummary || '').replace(/"/g, '""')}"`,
        `"${(r.misconception || '-').replace(/"/g, '""')}"`,
        r.preTestScore ?? '',
        r.postTestScore ?? ''
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }
}
