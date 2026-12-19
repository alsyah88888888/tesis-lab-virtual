/**
 * Simulasi fisika Lab Virtual dalam satuan SI (meter, kg, detik, Newton).
 *
 * Tiga modul:
 *  0. Gaya Gesek     – balok diluncurkan di lantai kasar, diperlambat a = μ·g
 *  1. Tegangan Tali  – bandul sederhana, T = m·g·cosθ + m·v²/L
 *  2. Gaya Pegas     – sistem massa–pegas horizontal, F = −k·Δx
 *
 * Setiap kali siswa melepas benda, satu "percobaan" dimulai. Besaran yang
 * TERUKUR dari jalannya simulasi (jarak berhenti, periode, tegangan maksimum)
 * dibandingkan dengan nilai TEORI dari rumus, lalu dikirim lewat onTrial().
 */

export const G = 9.8;
const DT = 1 / 240; // langkah integrasi (s)
const MAX_LAUNCH_SPEED = 5; // m/s, batas kecepatan lempar balok
const MAX_PENDULUM_DEG = 60;
const SPRING_MAX_DX = 1.5; // m, batas elastis pegas

const COLORS = {
  w: '#EF4444',
  N: '#10B981',
  f: '#F59E0B',
  v: '#22D3EE',
  T: '#60A5FA',
  F: '#34D399'
};

export class LabSimulation {
  constructor(container, { onTrial } = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.onTrial = onTrial || (() => {});

    this.params = { mu: 0.3, m: 5, k: 20 };
    this.moduleIndex = 0;
    this.trialNo = { 0: 0, 1: 0, 2: 0 };
    this.lastResult = null;
    this.hand = null;
    this.time = 0;

    this.resize();
    this.setModule(0);

    this._lastFrame = performance.now();
    this._acc = 0;
    const loop = (t) => {
      this._frame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- setup
  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.canvas.style.width = `${this.W}px`;
    this.canvas.style.height = `${this.H}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._layout();
  }

  _layout() {
    const { W, H } = this;
    this.blockSize = 0.8; // m
    if (this.moduleIndex === 0) {
      this.worldW = 12; // lebar lantai (m)
      this.ppm = W / this.worldW;
      this.floorY = H - 110;
    } else if (this.moduleIndex === 1) {
      this.L = 2.0; // panjang tali (m)
      const Lpx = Math.max(160, Math.min(H * 0.55, 380));
      this.ppm = Lpx / this.L;
      this.anchor = { x: W / 2, y: 120 };
      this.bobR = 0.16;
    } else {
      this.ppm = W / 10;
      this.trackY = H * 0.62;
      this.eqX = W / 2;
      this.springL0 = 2.5; // panjang pegas saat setimbang (m)
      this.wallX = this.eqX - (this.springL0 + this.blockSize / 2) * this.ppm;
    }
  }

  setModule(index) {
    this.moduleIndex = index;
    this.lastResult = null;
    this._layout();
    this.reset();
  }

  reset() {
    this.held = false;
    this.trial = null;
    this.handSamples = [];
    this.wallHit = false;
    if (this.moduleIndex === 0) {
      this.x = 2.0;
      this.v = 0;
    } else if (this.moduleIndex === 1) {
      this.theta = 0;
      this.omega = 0;
      this.tension = this.params.m * G;
    } else {
      this.x = 0;
      this.v = 0;
    }
  }

  isTrialRunning() {
    return !!this.trial;
  }

  setParam(name, value) {
    // Jangan izinkan perubahan parameter (massa, μ, k) saat percobaan sedang berlangsung
    if (this.trial) return false;
    this.params[name] = value;
    return true;
  }

  setHand(x, y, pinching) {
    this.hand = x == null ? null : { x, y, pinching };
  }

  // ------------------------------------------------------- posisi benda (px)
  objectScreenPos() {
    if (this.moduleIndex === 0) {
      const s = this.blockSize * this.ppm;
      return { x: this.x * this.ppm, y: this.floorY - s / 2, r: s / 2 };
    }
    if (this.moduleIndex === 1) {
      const Lpx = this.L * this.ppm;
      return {
        x: this.anchor.x + Math.sin(this.theta) * Lpx,
        y: this.anchor.y + Math.cos(this.theta) * Lpx,
        r: this.bobR * this.ppm
      };
    }
    const s = this.blockSize * this.ppm;
    return { x: this.eqX + this.x * this.ppm, y: this.trackY - s / 2, r: s / 2 };
  }

  isNearObject(px, py) {
    const o = this.objectScreenPos();
    return Math.hypot(px - o.x, py - o.y) < o.r + 60;
  }

  // --------------------------------------------------------- interaksi tangan
  grab(px, py, tMs) {
    if (!this.isNearObject(px, py)) return false;
    this.held = true;
    this.trial = null;
    this.wallHit = false;
    this.handSamples = [];
    this.drag(px, py, tMs);
    return true;
  }

  drag(px, py, tMs) {
    if (!this.held) return;
    if (this.moduleIndex === 0) {
      const half = this.blockSize / 2;
      this.x = clamp(px / this.ppm, half, this.worldW - half);
      this.handSamples.push({ t: tMs, x: this.x });
      this.handSamples = this.handSamples.filter((s) => tMs - s.t <= 200);
      this.v = this._handVelocity();
    } else if (this.moduleIndex === 1) {
      const maxRad = (MAX_PENDULUM_DEG * Math.PI) / 180;
      const dy = Math.max(py - this.anchor.y, 1);
      this.theta = clamp(Math.atan2(px - this.anchor.x, dy), -maxRad, maxRad);
      this.omega = 0;
      // Ditahan diam oleh tangan (gaya mendatar): T·cosθ = w
      this.tension = (this.params.m * G) / Math.cos(this.theta);
    } else {
      this.x = clamp((px - this.eqX) / this.ppm, -SPRING_MAX_DX, SPRING_MAX_DX);
      this.v = 0;
    }
  }

  _handVelocity() {
    const s = this.handSamples;
    if (s.length < 2) return 0;
    const last = s[s.length - 1];
    const recent = s.filter((p) => last.t - p.t <= 150);
    // Kalau frame kamera jarang (<2 sampel dalam 150 ms), pakai sampel sebelumnya
    const first = recent.length >= 2 ? recent[0] : s[s.length - 2];
    const dt = (last.t - first.t) / 1000;
    return dt > 0.01 ? (last.x - first.x) / dt : 0;
  }

  /** @param {{v0?: number}} [opts] v0 dipakai demo agar lemparannya selalu sama */
  release(opts = {}) {
    if (!this.held) return;
    this.held = false;
    const { mu, m, k } = this.params;
    const no = this.trialNo[this.moduleIndex] + 1;

    if (this.moduleIndex === 0) {
      const raw = opts.v0 ?? this._handVelocity();
      const v0 = clamp(raw, -MAX_LAUNCH_SPEED, MAX_LAUNCH_SPEED);
      this.v = Math.abs(v0) < 0.05 ? 0 : v0;
      if (this.v !== 0) {
        this.trial = { no, x0: this.x, v0: this.v, t0: this.time, mu, m, capped: Math.abs(raw) > MAX_LAUNCH_SPEED };
      }
    } else if (this.moduleIndex === 1) {
      const deg = (this.theta * 180) / Math.PI;
      if (Math.abs(deg) >= 2) {
        this.trial = { no, theta0: this.theta, t0: this.time, crossings: [], tMax: 0, m };
      }
    } else if (Math.abs(this.x) >= 0.05) {
      this.trial = { no, x0: this.x, t0: this.time, crossings: [], m, k };
    }
  }

  // -------------------------------------------------------------- integrasi
  _frame(t) {
    const dt = Math.min((t - this._lastFrame) / 1000, 0.05);
    this._lastFrame = t;
    this._acc += dt;
    while (this._acc >= DT) {
      this._step(DT);
      this._acc -= DT;
    }
    this._render();
  }

  _step(dt) {
    const tPrev = this.time;
    this.time += dt;
    if (this.held) return;

    if (this.moduleIndex === 0) this._stepFriction(dt, tPrev);
    else if (this.moduleIndex === 1) this._stepPendulum(dt, tPrev);
    else this._stepSpring(dt, tPrev);
  }

  _stepFriction(dt, tPrev) {
    if (this.v === 0) return;
    const a = -Math.sign(this.v) * this.params.mu * G;
    const vNew = this.v + a * dt;
    let stopped = false;
    let tEnd = this.time;
    if (Math.sign(vNew) !== Math.sign(this.v)) {
      // Balok berhenti di dalam langkah ini: hitung tepat kapan v = 0
      const tStop = -this.v / a;
      this.x += this.v * tStop + 0.5 * a * tStop * tStop;
      this.v = 0;
      tEnd = tPrev + tStop;
      stopped = true;
    } else {
      this.x += this.v * dt + 0.5 * a * dt * dt;
      this.v = vNew;
    }

    const half = this.blockSize / 2;
    if (this.x < half || this.x > this.worldW - half) {
      this.x = clamp(this.x, half, this.worldW - half);
      this.v = 0;
      this.wallHit = true;
      if (this.trial) this._finishFriction(tEnd, 'Menabrak dinding');
      return;
    }
    if (stopped && this.trial) this._finishFriction(tEnd, 'Berhenti');
  }

  _finishFriction(tEnd, status) {
    const tr = this.trial;
    this.trial = null;
    const { mu, m, v0, x0 } = tr;
    const d = Math.abs(this.x - x0);
    const tUkur = tEnd - tr.t0;
    const dTeori = (v0 * v0) / (2 * mu * G);
    const tTeori = Math.abs(v0) / (mu * G);
    const valid = status === 'Berhenti';
    this.trialNo[0] = tr.no;
    this.lastResult = { x0, x1: this.x, d, valid };
    this.onTrial({
      module: 0,
      no: tr.no,
      valid,
      status,
      data: { m, mu, v0: Math.abs(v0), d, tUkur, dTeori, tTeori, fk: mu * m * G },
      paramText: `μ=${mu.toFixed(2)}; v₀=${Math.abs(v0).toFixed(2)} m/s`,
      measuredText: valid ? `${d.toFixed(2)} m` : '—',
      theoryText: `${dTeori.toFixed(2)} m`,
      errorPct: valid ? pctErr(d, dTeori) : null,
      note: tr.capped ? `Kecepatan dibatasi ${MAX_LAUNCH_SPEED} m/s` : ''
    });
  }

  _stepPendulum(dt, tPrev) {
    const g = G / this.L;
    const f = (th, om) => [om, -g * Math.sin(th)];
    const th0 = this.theta;
    const om0 = this.omega;
    const k1 = f(th0, om0);
    const k2 = f(th0 + (dt / 2) * k1[0], om0 + (dt / 2) * k1[1]);
    const k3 = f(th0 + (dt / 2) * k2[0], om0 + (dt / 2) * k2[1]);
    const k4 = f(th0 + dt * k3[0], om0 + dt * k3[1]);
    this.theta = th0 + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    this.omega = om0 + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);

    const { m } = this.params;
    this.tension = m * G * Math.cos(this.theta) + m * this.L * this.omega * this.omega;

    const tr = this.trial;
    if (!tr) return;
    tr.tMax = Math.max(tr.tMax, this.tension);
    if (th0 !== 0 && Math.sign(th0) !== Math.sign(this.theta)) {
      tr.crossings.push(tPrev + (dt * th0) / (th0 - this.theta));
    }
    if (tr.crossings.length >= 3) {
      this.trial = null;
      const period = tr.crossings[2] - tr.crossings[0];
      const a0 = Math.abs(tr.theta0);
      const P0 = 2 * Math.PI * Math.sqrt(this.L / G);
      // Periode untuk simpangan besar (deret koreksi amplitudo)
      const pTeori = P0 * (1 + (a0 * a0) / 16 + (11 * a0 ** 4) / 3072);
      const tMaxTeori = tr.m * G * (3 - 2 * Math.cos(a0));
      const deg = (a0 * 180) / Math.PI;
      this.trialNo[1] = tr.no;
      this.lastResult = { period, tMax: tr.tMax };
      this.onTrial({
        module: 1,
        no: tr.no,
        valid: true,
        status: 'Satu ayunan penuh',
        data: { m: tr.m, L: this.L, theta0Deg: deg, periodUkur: period, periodTeori: pTeori, periodKecil: P0, tMaxUkur: tr.tMax, tMaxTeori, w: tr.m * G },
        paramText: `θ₀=${deg.toFixed(0)}°; m=${tr.m.toFixed(1)} kg`,
        measuredText: `${tr.tMax.toFixed(1)} N`,
        theoryText: `${tMaxTeori.toFixed(1)} N`,
        errorPct: pctErr(tr.tMax, tMaxTeori),
        note: `Periode ${period.toFixed(2)} s (teori ${pTeori.toFixed(2)} s)`
      });
    }
  }

  _stepSpring(dt, tPrev) {
    const { k, m } = this.params;
    const w2 = k / m;
    const f = (x, v) => [v, -w2 * x];
    const x0 = this.x;
    const v0 = this.v;
    const k1 = f(x0, v0);
    const k2 = f(x0 + (dt / 2) * k1[0], v0 + (dt / 2) * k1[1]);
    const k3 = f(x0 + (dt / 2) * k2[0], v0 + (dt / 2) * k2[1]);
    const k4 = f(x0 + dt * k3[0], v0 + dt * k3[1]);
    this.x = x0 + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    this.v = v0 + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);

    const tr = this.trial;
    if (!tr) return;
    if (x0 !== 0 && Math.sign(x0) !== Math.sign(this.x)) {
      tr.crossings.push(tPrev + (dt * x0) / (x0 - this.x));
    }
    if (tr.crossings.length >= 3) {
      this.trial = null;
      const period = tr.crossings[2] - tr.crossings[0];
      const pTeori = 2 * Math.PI * Math.sqrt(tr.m / tr.k);
      const fMax = tr.k * Math.abs(tr.x0);
      this.trialNo[2] = tr.no;
      this.lastResult = { period };
      this.onTrial({
        module: 2,
        no: tr.no,
        valid: true,
        status: 'Satu getaran penuh',
        data: { m: tr.m, k: tr.k, x0: tr.x0, fMax, periodUkur: period, periodTeori: pTeori },
        paramText: `k=${tr.k.toFixed(0)} N/m; Δx=${Math.abs(tr.x0).toFixed(2)} m`,
        measuredText: `${period.toFixed(2)} s`,
        theoryText: `${pTeori.toFixed(2)} s`,
        errorPct: pctErr(period, pTeori),
        note: `F maks = ${fMax.toFixed(1)} N`
      });
    }
  }

  // ------------------------------------------------------------ data panel
  getReadout() {
    const { mu, m, k } = this.params;
    if (this.moduleIndex === 0) {
      const moving = Math.abs(this.v) > 0.02;
      const rows = [
        ['Massa (m)', `${m.toFixed(1)} kg`],
        ['Gaya normal (N = m·g)', `${(m * G).toFixed(1)} N`],
        ['Koef. gesek (μ)', mu.toFixed(2)],
        ['Kecepatan (v)', `${Math.abs(this.v).toFixed(2)} m/s`],
        ['Gaya gesek (f<sub>k</sub>)', moving ? `${(mu * m * G).toFixed(1)} N` : '0 N (diam)'],
        ['Perlambatan (a)', moving && !this.held ? `${(mu * G).toFixed(2)} m/s²` : '—']
      ];
      if (this.trial) rows.push(['Jarak tempuh', `${Math.abs(this.x - this.trial.x0).toFixed(2)} m`]);
      return rows;
    }
    if (this.moduleIndex === 1) {
      const deg = (this.theta * 180) / Math.PI;
      return [
        ['Massa (m)', `${m.toFixed(1)} kg`],
        ['Berat (w = m·g)', `${(m * G).toFixed(1)} N`],
        ['Panjang tali (L)', `${this.L.toFixed(2)} m`],
        ['Sudut (θ)', `${deg.toFixed(1)}°`],
        ['Kecepatan (v)', `${Math.abs(this.omega * this.L).toFixed(2)} m/s`],
        ['Tegangan tali (T)', `${this.tension.toFixed(1)} N${this.held ? ' (ditahan)' : ''}`]
      ];
    }
    return [
      ['Konstanta pegas (k)', `${k.toFixed(1)} N/m`],
      ['Massa (m)', `${m.toFixed(1)} kg`],
      ['Simpangan (Δx)', `${this.x.toFixed(2)} m`],
      ['Gaya pegas (F = −k·Δx)', `${(-k * this.x).toFixed(1)} N`],
      ['Kecepatan (v)', `${Math.abs(this.v).toFixed(2)} m/s`]
    ];
  }

  getSummary() {
    const { mu, m, k } = this.params;
    if (this.moduleIndex === 0) return `Gesek: m=${m.toFixed(1)}kg, mu=${mu.toFixed(2)}, v=${this.v.toFixed(2)}m/s`;
    if (this.moduleIndex === 1)
      return `Tali: m=${m.toFixed(1)}kg, theta=${((this.theta * 180) / Math.PI).toFixed(1)}deg, T=${this.tension.toFixed(1)}N`;
    return `Pegas: k=${k.toFixed(1)}, dx=${this.x.toFixed(2)}m, F=${(-k * this.x).toFixed(1)}N`;
  }

  getHint() {
    if (this.moduleIndex === 0) {
      if (this.held) return 'Geser balok dengan cepat, lalu buka cubitan untuk meluncurkannya.';
      if (this.wallHit) return 'Balok menabrak dinding, jadi data tidak dihitung. Dorong lebih pelan atau perbesar μ.';
      return '';
    }
    if (this.moduleIndex === 1) {
      const deg = Math.abs((this.theta * 180) / Math.PI);
      if (this.held && deg >= MAX_PENDULUM_DEG - 0.5) return `Sudut maksimum ${MAX_PENDULUM_DEG}° tercapai.`;
      if (this.trial) return 'Tunggu satu ayunan penuh agar data tercatat.';
      return '';
    }
    if (this.held && Math.abs(this.x) >= SPRING_MAX_DX - 0.01) return `Batas elastis pegas (±${SPRING_MAX_DX} m) tercapai.`;
    if (this.trial) return 'Tunggu satu getaran penuh agar data tercatat.';
    return '';
  }

  // -------------------------------------------------------------- gambar
  _render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    if (this.moduleIndex === 0) this._renderFriction();
    else if (this.moduleIndex === 1) this._renderPendulum();
    else this._renderSpring();
    this._renderHand();
  }

  _renderHand() {
    if (!this.hand) return;
    const ctx = this.ctx;
    const near = this.isNearObject(this.hand.x, this.hand.y);
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.hand.x, this.hand.y, this.hand.pinching ? 9 : 14, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = this.hand.pinching ? '#FACC15' : near ? '#FDE68A' : 'rgba(255,255,255,0.7)';
    ctx.stroke();
    if (this.hand.pinching) {
      ctx.fillStyle = 'rgba(250,204,21,0.5)';
      ctx.fill();
    }
    ctx.restore();
  }

  _highlight(o) {
    const near = this.held || (this.hand && this.isNearObject(this.hand.x, this.hand.y));
    if (!near) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = this.held ? 'rgba(250,204,21,0.9)' : 'rgba(253,230,138,0.6)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderFriction() {
    const ctx = this.ctx;
    const { W, H, ppm, floorY } = this;
    const { mu, m } = this.params;

    // Lantai + tekstur kasar (makin rapat saat μ besar)
    ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
    ctx.fillRect(0, floorY, W, H - floorY);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1;
    const gap = Math.max(5, 22 - mu * 17);
    ctx.beginPath();
    for (let x = 0; x < W; x += gap) {
      ctx.moveTo(x, floorY + 6);
      ctx.lineTo(x + 5, floorY);
    }
    ctx.stroke();

    // Penggaris tiap 1 meter
    ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
    ctx.font = '12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i <= this.worldW; i++) {
      const x = i * ppm;
      ctx.fillRect(x - 0.5, floorY + 8, 1, i % 2 === 0 ? 14 : 8);
      if (i % 2 === 0) ctx.fillText(`${i} m`, x, floorY + 38);
    }

    // Jejak percobaan: titik lepas → posisi sekarang / hasil terakhir
    const mark = this.trial
      ? { x0: this.trial.x0, x1: this.x, live: true }
      : this.lastResult
        ? { x0: this.lastResult.x0, x1: this.lastResult.x1, live: false, valid: this.lastResult.valid }
        : null;
    if (mark) {
      const a = mark.x0 * ppm;
      const b = mark.x1 * ppm;
      const y = floorY + 58;
      ctx.save();
      ctx.strokeStyle = mark.live ? '#22D3EE' : mark.valid ? '#10B981' : '#F87171';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(a, floorY);
      ctx.lineTo(a, y);
      ctx.moveTo(b, floorY);
      ctx.lineTo(b, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(a, y);
      ctx.lineTo(b, y);
      ctx.stroke();
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`d = ${Math.abs(mark.x1 - mark.x0).toFixed(2)} m`, (a + b) / 2, y + 18);
      ctx.restore();
    }

    // Balok
    const s = this.blockSize * ppm;
    const o = this.objectScreenPos();
    this._highlight(o);
    ctx.fillStyle = '#3B82F6';
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 3;
    ctx.fillRect(o.x - s / 2, floorY - s, s, s);
    ctx.strokeRect(o.x - s / 2, floorY - s, s, s);
    label(ctx, `${m.toFixed(1)} kg`, o.x, o.y, '#fff');

    // Vektor gaya (panjang sebanding besar gaya, w = 70 px)
    const pxPerN = 70 / (m * G);
    arrow(ctx, o.x - 12, o.y, 0, 70, COLORS.w, `w = ${(m * G).toFixed(0)} N`);
    arrow(ctx, o.x + 12, o.y, 0, -70, COLORS.N, `N = ${(m * G).toFixed(0)} N`);
    const moving = Math.abs(this.v) > 0.02;
    if (moving) {
      const fk = mu * m * G;
      const len = Math.max(28, fk * pxPerN) * -Math.sign(this.v);
      arrow(ctx, o.x, floorY - 6, len, 0, COLORS.f, `f_k = ${fk.toFixed(1)} N`);
      const vLen = clamp(this.v * 35, -160, 160);
      arrow(ctx, o.x, floorY - s - 20, vLen, 0, COLORS.v, `v = ${Math.abs(this.v).toFixed(2)} m/s`);
    }
  }

  _renderPendulum() {
    const ctx = this.ctx;
    const { anchor, ppm } = this;
    const { m } = this.params;
    const Lpx = this.L * ppm;

    // Plafon
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(anchor.x - 120, anchor.y - 22, 240, 14);

    // Garis acuan & batas sudut
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(anchor.x, anchor.y + Lpx + 40);
    ctx.stroke();
    const maxRad = (MAX_PENDULUM_DEG * Math.PI) / 180;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, Lpx, Math.PI / 2 - maxRad, Math.PI / 2 + maxRad);
    ctx.stroke();
    ctx.restore();

    const o = this.objectScreenPos();

    // Tali
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(o.x, o.y);
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 6, 0, Math.PI * 2);
    ctx.fill();

    // Busur sudut θ
    if (Math.abs(this.theta) > 0.02) {
      ctx.save();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const start = Math.PI / 2;
      ctx.arc(anchor.x, anchor.y, 46, Math.min(start, start - this.theta), Math.max(start, start - this.theta));
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`θ = ${Math.abs((this.theta * 180) / Math.PI).toFixed(0)}°`, anchor.x + Math.sin(this.theta / 2) * 70, anchor.y + 64);
      ctx.restore();
    }

    // Bandul
    this._highlight(o);
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    label(ctx, `${m.toFixed(1)} kg`, o.x, o.y, '#111827');

    // Vektor: w = 70 px, T sebanding
    const pxPerN = 70 / (m * G);
    arrow(ctx, o.x, o.y + o.r, 0, 70, COLORS.w, `w = ${(m * G).toFixed(0)} N`);
    const dx = anchor.x - o.x;
    const dy = anchor.y - o.y;
    const len = Math.hypot(dx, dy) || 1;
    const tLen = clamp(this.tension * pxPerN, 20, 210);
    arrow(ctx, o.x, o.y, (dx / len) * tLen, (dy / len) * tLen, COLORS.T, `T = ${this.tension.toFixed(0)} N`);
  }

  _renderSpring() {
    const ctx = this.ctx;
    const { W, H, ppm, eqX, trackY, wallX } = this;
    const { k } = this.params;
    const s = this.blockSize * ppm;

    // Lantai licin & dinding
    ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
    ctx.fillRect(wallX, trackY, W - wallX - 40, 14);
    ctx.fillStyle = 'rgba(71, 85, 105, 0.95)';
    ctx.fillRect(wallX - 22, trackY - s - 50, 22, s + 64);

    // Penggaris Δx & batas elastis
    ctx.font = '12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let d = -2; d <= 2.001; d += 0.5) {
      const x = eqX + d * ppm;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
      ctx.fillRect(x - 0.5, trackY + 16, 1, Number.isInteger(d) ? 12 : 7);
      if (Number.isInteger(d)) ctx.fillText(`${d > 0 ? '+' : ''}${d} m`, x, trackY + 42);
    }
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.beginPath();
    ctx.moveTo(eqX, trackY - s - 40);
    ctx.lineTo(eqX, trackY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
    for (const sgn of [-1, 1]) {
      const x = eqX + sgn * SPRING_MAX_DX * ppm;
      ctx.beginPath();
      ctx.moveTo(x, trackY - s - 40);
      ctx.lineTo(x, trackY);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(203, 213, 225, 0.9)';
    ctx.fillText('setimbang', eqX, trackY - s - 48);
    ctx.fillStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.fillText('batas elastis', eqX + SPRING_MAX_DX * ppm, trackY - s - 48);

    // Pegas zig-zag dari dinding ke sisi kiri balok
    const o = this.objectScreenPos();
    const x1 = o.x - s / 2;
    const coils = 14;
    const amp = 13;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(wallX, o.y);
    const lead = 12;
    ctx.lineTo(wallX + lead, o.y);
    const span = x1 - wallX - 2 * lead;
    for (let i = 0; i < coils; i++) {
      const px = wallX + lead + ((i + 0.5) / coils) * span;
      ctx.lineTo(px, o.y + (i % 2 === 0 ? -amp : amp));
    }
    ctx.lineTo(x1 - lead, o.y);
    ctx.lineTo(x1, o.y);
    ctx.stroke();

    // Balok
    this._highlight(o);
    ctx.fillStyle = '#10B981';
    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 3;
    ctx.fillRect(o.x - s / 2, trackY - s, s, s);
    ctx.strokeRect(o.x - s / 2, trackY - s, s, s);
    label(ctx, `${this.params.m.toFixed(1)} kg`, o.x, o.y, '#fff');

    // Simpangan Δx
    if (Math.abs(this.x) > 0.01) {
      const y = trackY + 60;
      ctx.save();
      ctx.strokeStyle = '#FDE68A';
      ctx.fillStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(eqX, y);
      ctx.lineTo(o.x, y);
      ctx.stroke();
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Δx = ${this.x.toFixed(2)} m`, (eqX + o.x) / 2, y + 18);
      ctx.restore();
    }

    // Gaya pegas (1.4 px per N)
    const F = -k * this.x;
    if (Math.abs(F) > 0.5) {
      const len = Math.sign(F) * clamp(Math.abs(F) * 1.4, 24, 230);
      arrow(ctx, o.x, o.y - s / 2 - 22, len, 0, COLORS.F, `F = ${F.toFixed(1)} N`);
    }
  }
}

// ------------------------------------------------------------------ util
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function pctErr(measured, theory) {
  if (!theory) return 0;
  return Math.abs((measured - theory) / theory) * 100;
}

function label(ctx, text, x, y, color) {
  ctx.save();
  ctx.font = 'bold 13px Outfit, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function arrow(ctx, x, y, dx, dy, color, text) {
  if (Math.hypot(dx, dy) < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.stroke();
  const ang = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.moveTo(x + dx, y + dy);
  ctx.lineTo(x + dx - 14 * Math.cos(ang - Math.PI / 6), y + dy - 14 * Math.sin(ang - Math.PI / 6));
  ctx.lineTo(x + dx - 14 * Math.cos(ang + Math.PI / 6), y + dy - 14 * Math.sin(ang + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  if (text) {
    ctx.font = 'bold 13px "Courier New", monospace';
    const tw = ctx.measureText(text).width;
    let tx = x + dx + (dx >= 0 ? 8 : -tw - 18);
    let ty = y + dy + (Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 6 : -22) : -11);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(tx, ty, tw + 10, 22);
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, tx + 5, ty + 11);
  }
  ctx.restore();
}
