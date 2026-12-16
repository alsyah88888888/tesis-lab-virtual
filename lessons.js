/**
 * Isi materi untuk setiap modul.
 * Urutan langkah: Kenalan → Cara Pakai → Rumus → Contoh → Kuis Awal → Praktik → Selesai
 *
 * Semua teks ditulis di sini supaya mudah direvisi tanpa menyentuh logika aplikasi.
 */

export const STEPS = [
  { id: 'kenalan', label: 'Kenalan', icon: 'ph-book-open-text' },
  { id: 'carapakai', label: 'Cara Pakai', icon: 'ph-hand-pinch' },
  { id: 'rumus', label: 'Rumus', icon: 'ph-function' },
  { id: 'contoh', label: 'Contoh', icon: 'ph-play-circle' },
  { id: 'kuisawal', label: 'Kuis Awal', icon: 'ph-exam' },
  { id: 'praktik', label: 'Praktik', icon: 'ph-flask' },
  { id: 'selesai', label: 'Selesai', icon: 'ph-flag-checkered' }
];

export const LESSONS = [
  // ===================================================================
  {
    id: 'gesek',
    title: 'Gaya Gesek',
    tagline: 'Kenapa benda yang meluncur lama-lama berhenti?',
    icon: 'ph-sneaker-move',
    color: '#3B82F6',
    objectName: 'balok biru',

    intro: [
      {
        icon: 'ph-sneaker-move',
        title: 'Kenapa kita tidak terpeleset?',
        text: 'Saat kamu berjalan, sol sepatu "mencengkeram" lantai. Cengkeraman inilah yang disebut <b>gaya gesek</b>. Coba ingat berjalan di lantai yang baru dipel: gesekannya kecil, jadi kita mudah tergelincir.'
      },
      {
        icon: 'ph-book',
        title: 'Gesekan selalu melawan gerak',
        text: 'Dorong sebuah buku di atas meja, lalu lepaskan. Buku itu melambat dan akhirnya berhenti. Yang menghentikannya adalah gaya gesek, dan arahnya <b>selalu berlawanan</b> dengan arah gerak buku.'
      },
      {
        icon: 'ph-snowflake',
        title: 'Kasar atau licin?',
        text: 'Kasar-licinnya permukaan ditulis dengan angka <b>μ</b> (dibaca "miu"). Es punya μ kecil, sekitar 0,05. Ban karet di aspal punya μ besar, sekitar 0,8. Makin besar μ, makin kuat gesekannya.'
      }
    ],

    gestureTask: 'Cubit balok biru, geser cepat ke samping, lalu lepaskan',

    formula: {
      parts: [
        {
          title: 'Gaya normal (N)',
          eq: 'N = m · g',
          text: 'Lantai menahan balok ke atas sebesar berat balok. m adalah massa (kg) dan g = 9,8 m/s².'
        },
        {
          title: 'Gaya gesek (f<sub>k</sub>)',
          eq: 'f<sub>k</sub> = μ · N',
          text: 'Makin kasar lantainya (μ besar) atau makin berat baloknya, makin besar gaya geseknya.'
        },
        {
          title: 'Jarak berhenti (d)',
          eq: 'd = v₀² / (2 · μ · g)',
          text: 'Gesekan membuat balok melambat sebesar a = μ · g. Kalau balok dilempar dengan kecepatan v₀, ia berhenti setelah menempuh jarak d. <b>Jarak inilah yang akan kamu ukur di lab.</b>'
        }
      ],
      example:
        'Balok 5 kg di lantai dengan μ = 0,3.<br>N = 5 × 9,8 = <b>49 N</b><br>f<sub>k</sub> = 0,3 × 49 = <b>14,7 N</b><br>Kalau dilempar dengan v₀ = 3 m/s: d = 3² / (2 × 0,3 × 9,8) = <b>1,53 m</b>',
      sliders: [
        { key: 'm', label: 'Massa m', min: 1, max: 20, step: 0.5, value: 5, unit: 'kg' },
        { key: 'mu', label: 'Koef. gesek μ', min: 0.05, max: 1, step: 0.05, value: 0.3, unit: '' },
        { key: 'v0', label: 'Kecepatan awal v<sub>0</sub>', min: 0.5, max: 5, step: 0.1, value: 3, unit: 'm/s' }
      ],
      compute: ({ m, mu, v0 }) => {
        const N = m * 9.8;
        return [
          ['N = m·g', `${fmt(N, 1)} N`],
          ['f<sub>k</sub> = μ·N', `${fmt(mu * N, 1)} N`],
          ['d = v₀²/(2μg)', `${fmt((v0 * v0) / (2 * mu * 9.8), 2)} m`]
        ];
      }
    },

    demo: {
      steps: [
        'Tangan mendekati balok biru.',
        'Ibu jari dan telunjuk dirapatkan: balok <b>dicubit</b> (dipegang).',
        'Tangan digeser cepat ke kanan, lalu cubitan <b>dilepas</b>. Balok meluncur.',
        'Panah oranye f<sub>k</sub> menunjuk ke kiri, berlawanan arah gerak. Balok melambat lalu berhenti.'
      ],
      explain: (r) =>
        `Balok dilepas dengan kecepatan <b>v₀ = ${fmt(r.data.v0, 2)} m/s</b> di lantai μ = ${fmt(r.data.mu, 2)}. Balok berhenti setelah <b>${fmt(r.data.d, 2)} m</b>. Rumus d = v₀²/(2μg) juga memberi ${fmt(r.data.dTeori, 2)} m. Hasil ukur dan teori cocok!`
    },

    quiz: [
      {
        q: 'Sebuah balok meluncur ke <b>kanan</b> di atas lantai kasar. Ke mana arah gaya geseknya?',
        options: ['Ke kanan', 'Ke kiri', 'Ke atas'],
        answer: 1,
        why: 'Gaya gesek selalu melawan arah gerak. Balok bergerak ke kanan, jadi gesekannya ke kiri.'
      },
      {
        q: 'Balok 2 kg meluncur di lantai dengan μ = 0,5 (g = 9,8 m/s²). Berapa gaya geseknya?',
        options: ['9,8 N', '19,6 N', '1 N'],
        answer: 0,
        why: 'N = 2 × 9,8 = 19,6 N, lalu f = 0,5 × 19,6 = 9,8 N.'
      },
      {
        q: 'Dua balok dilempar dengan kecepatan yang sama. Lantai A punya μ = 0,2, lantai B punya μ = 0,6. Balok mana yang berhenti <b>lebih jauh</b>?',
        options: ['Balok di lantai A', 'Balok di lantai B', 'Sama jauh'],
        answer: 0,
        why: 'd = v₀²/(2μg). μ kecil berarti d besar, jadi lantai yang lebih licin (A) membuat balok meluncur lebih jauh.'
      }
    ],

    practice: {
      param: { key: 'mu', name: 'koef. gesek μ', minDiff: 0.05 },
      help: [
        ['ph-hand-pinch', 'Cubit balok, geser cepat, lalu lepaskan'],
        ['ph-arrows-down-up', 'Cubit ruang kosong, lalu geser naik/turun untuk mengubah μ'],
        ['ph-hand-fist', 'Kepalkan tangan untuk mengembalikan balok']
      ],
      missions: [
        'Luncurkan balok sampai berhenti (v₀ ≥ 0,5 m/s)',
        'Ubah koefisien gesek μ',
        'Luncurkan lagi dengan μ yang baru, lalu bandingkan jarak berhentinya'
      ]
    },

    reflect: (trials) => {
      const ok = trials.filter((t) => t.valid);
      if (ok.length < 2) return '';
      const a = ok[0].data;
      const b = ok[ok.length - 1].data;
      return `Dengan μ = ${fmt(a.mu, 2)}, balok berhenti setelah ${fmt(a.d, 2)} m (v₀ = ${fmt(a.v0, 2)} m/s). Dengan μ = ${fmt(b.mu, 2)}, balok berhenti setelah ${fmt(b.d, 2)} m (v₀ = ${fmt(b.v0, 2)} m/s). Makin licin lantainya, makin jauh balok meluncur.`;
    }
  },

  // ===================================================================
  {
    id: 'tali',
    title: 'Tegangan Tali',
    tagline: 'Kapan tali ayunan bekerja paling keras?',
    icon: 'ph-anchor-simple',
    color: '#F59E0B',
    objectName: 'bandul oranye',

    intro: [
      {
        icon: 'ph-backpack',
        title: 'Tali yang menegang',
        text: 'Saat kamu menggantung tas di tali jemuran, tali itu menarik tas ke atas supaya tidak jatuh. Tarikan di sepanjang tali disebut <b>gaya tegangan tali (T)</b>.'
      },
      {
        icon: 'ph-tree',
        title: 'Benda yang berayun',
        text: 'Bandul jam, ayunan di taman, sampai wahana kora-kora bekerja dengan cara yang sama: benda berayun di ujung tali yang terus menegang.'
      },
      {
        icon: 'ph-arrow-fat-down',
        title: 'Kapan tali paling tegang?',
        text: 'Saat ayunan melewati titik paling bawah, badanmu terasa "ditekan" ke kursi. Di saat itulah tali bekerja paling keras. Nanti di lab kamu akan membuktikannya sendiri.'
      }
    ],

    gestureTask: 'Cubit bandul oranye, tarik ke samping, lalu lepaskan',

    formula: {
      parts: [
        {
          title: 'Berat (w)',
          eq: 'w = m · g',
          text: 'Saat bandul tergantung diam, tali cukup menahan beratnya saja, jadi T = w.'
        },
        {
          title: 'Saat berayun',
          eq: 'T = m·g·cosθ + m·v²/L',
          text: 'Bagian pertama menahan sebagian berat. Bagian kedua "membelokkan" bandul supaya tetap bergerak melingkar. L adalah panjang tali dan v adalah kecepatan bandul.'
        },
        {
          title: 'Dua titik penting',
          eq: 'T<sub>maks</sub> = m·g·(3 − 2·cosθ₀)',
          text: 'Di titik terjauh bandul sesaat diam (v = 0), jadi T = m·g·cosθ₀, <b>lebih kecil</b> dari w. Di titik terendah kecepatannya paling besar, jadi T <b>paling besar</b>. θ₀ adalah sudut awal saat bandul dilepas.'
        }
      ],
      example:
        'Bandul 5 kg dilepas dari sudut θ₀ = 30°.<br>w = 5 × 9,8 = <b>49 N</b><br>Di titik terjauh: T = 49 × cos30° = <b>42,4 N</b><br>Di titik terendah: T<sub>maks</sub> = 49 × (3 − 2 × 0,866) = <b>62,1 N</b>',
      sliders: [
        { key: 'm', label: 'Massa m', min: 1, max: 50, step: 1, value: 5, unit: 'kg' },
        { key: 'th', label: 'Sudut awal θ<sub>0</sub>', min: 5, max: 60, step: 1, value: 30, unit: '°' }
      ],
      compute: ({ m, th }) => {
        const w = m * 9.8;
        const c = Math.cos((th * Math.PI) / 180);
        return [
          ['w = m·g', `${fmt(w, 1)} N`],
          ['T di titik terjauh', `${fmt(w * c, 1)} N`],
          ['T<sub>maks</sub> di titik terendah', `${fmt(w * (3 - 2 * c), 1)} N`]
        ];
      }
    },

    demo: {
      steps: [
        'Tangan mendekati bandul oranye.',
        'Bandul <b>dicubit</b>, lalu ditarik ke samping sampai sudut 30°.',
        'Cubitan <b>dilepas</b>, dan bandul mulai berayun.',
        'Perhatikan panah biru T: paling panjang saat bandul lewat titik terendah.'
      ],
      explain: (r) =>
        `Bandul ${fmt(r.data.m, 1)} kg dilepas dari θ₀ = <b>${fmt(r.data.theta0Deg, 0)}°</b>. Tegangan tali paling besar yang terukur adalah <b>${fmt(r.data.tMaxUkur, 1)} N</b>, lebih besar dari beratnya (${fmt(r.data.w, 1)} N). Rumus T<sub>maks</sub> juga memberi ${fmt(r.data.tMaxTeori, 1)} N. Satu ayunan penuh butuh ${fmt(r.data.periodUkur, 2)} s.`
    },

    quiz: [
      {
        q: 'Sebuah bandul berayun bebas. Di posisi mana tegangan talinya <b>paling besar</b>?',
        options: ['Di titik terjauh, saat bandul sesaat berhenti', 'Di titik terendah, saat bandul paling cepat', 'Sama besar di semua posisi'],
        answer: 1,
        why: 'Di titik terendah, cosθ = 1 dan v paling besar, jadi kedua bagian rumus T sama-sama maksimum.'
      },
      {
        q: 'Bandul 2 kg tergantung <b>diam</b> (g = 9,8 m/s²). Berapa tegangan talinya?',
        options: ['19,6 N', '9,8 N', '0 N'],
        answer: 0,
        why: 'Saat diam, tali hanya menahan berat: T = w = 2 × 9,8 = 19,6 N.'
      },
      {
        q: 'Massa bandul dijadikan dua kali lipat, panjang tali tetap. Apa yang terjadi pada waktu satu ayunan (periode)?',
        options: ['Menjadi dua kali lebih lama', 'Tetap sama', 'Menjadi setengahnya'],
        answer: 1,
        why: 'Periode bandul P = 2π√(L/g) hanya bergantung pada panjang tali, bukan pada massa.'
      }
    ],

    practice: {
      param: { key: 'm', name: 'massa m', minDiff: 1 },
      help: [
        ['ph-hand-pinch', 'Cubit bandul, tarik ke samping, lalu lepaskan'],
        ['ph-arrows-down-up', 'Cubit ruang kosong, lalu geser naik/turun untuk mengubah massa'],
        ['ph-hand-fist', 'Kepalkan tangan untuk menghentikan bandul']
      ],
      missions: [
        'Ayunkan bandul dari sudut ≥ 15° (tunggu satu ayunan penuh)',
        'Ubah massa bandul (m)',
        'Ayunkan lagi dengan massa baru, lalu bandingkan periodenya'
      ]
    },

    reflect: (trials) => {
      const ok = trials.filter((t) => t.valid);
      if (ok.length < 2) return '';
      const a = ok[0].data;
      const b = ok[ok.length - 1].data;
      return `Dengan m = ${fmt(a.m, 1)} kg, periodenya ${fmt(a.periodUkur, 2)} s dan T maks = ${fmt(a.tMaxUkur, 1)} N. Dengan m = ${fmt(b.m, 1)} kg, periodenya ${fmt(b.periodUkur, 2)} s dan T maks = ${fmt(b.tMaxUkur, 1)} N. Massa mengubah tegangan tali, tetapi periodenya hampir tidak berubah.`;
    }
  },

  // ===================================================================
  {
    id: 'pegas',
    title: 'Gaya Pegas',
    tagline: 'Kenapa pegas selalu ingin kembali?',
    icon: 'ph-wave-sine',
    color: '#10B981',
    objectName: 'balok hijau',

    intro: [
      {
        icon: 'ph-arrows-in-line-horizontal',
        title: 'Benda yang ingin kembali',
        text: 'Tarik karet gelang lalu lepaskan, maka ia langsung kembali ke bentuk semula. Pegas juga begitu. Gaya yang menariknya kembali disebut <b>gaya pemulih</b>.'
      },
      {
        icon: 'ph-pen',
        title: 'Pegas di sekitar kita',
        text: 'Pegas ada di jok motor, kasur, timbangan badan, sampai pulpen yang bisa diklik. Semuanya memanfaatkan sifat pegas yang selalu ingin kembali ke posisi semula.'
      },
      {
        icon: 'ph-barbell',
        title: 'Keras atau lunak?',
        text: 'Pegas jok motor jauh lebih "keras" daripada pegas pulpen. Kekerasan pegas ditulis dengan <b>konstanta k</b> (satuan N/m). Makin besar k, makin sulit pegas ditarik.'
      }
    ],

    gestureTask: 'Cubit balok hijau, tarik menjauhi titik setimbang, lalu lepaskan',

    formula: {
      parts: [
        {
          title: 'Simpangan (Δx)',
          eq: 'Δx = posisi − posisi setimbang',
          text: 'Seberapa jauh pegas ditarik atau ditekan dari posisi diamnya. Ke kanan bernilai positif, ke kiri bernilai negatif.'
        },
        {
          title: 'Hukum Hooke',
          eq: 'F = −k · Δx',
          text: 'Tanda minus artinya gaya pegas <b>selalu berlawanan</b> dengan simpangan. Kalau ditarik ke kanan, pegas menarik ke kiri.'
        },
        {
          title: 'Getaran',
          eq: 'P = 2π √(m / k)',
          text: 'Saat dilepas, balok bergerak bolak-balik. Waktu satu getaran penuh disebut periode (P). Makin besar k, makin cepat getarannya.'
        }
      ],
      example:
        'Pegas k = 20 N/m ditarik sejauh Δx = 0,5 m.<br>F = −20 × 0,5 = <b>−10 N</b> (10 N ke arah kiri)<br>Dengan balok 5 kg: P = 2π√(5/20) = <b>3,14 s</b>',
      sliders: [
        { key: 'k', label: 'Konstanta k', min: 5, max: 100, step: 1, value: 20, unit: 'N/m' },
        { key: 'dx', label: 'Simpangan Δx', min: -1.5, max: 1.5, step: 0.1, value: 0.5, unit: 'm' },
        { key: 'm', label: 'Massa m', min: 1, max: 20, step: 0.5, value: 5, unit: 'kg' }
      ],
      compute: ({ k, dx, m }) => [
        ['F = −k·Δx', `${fmt(-k * dx, 1)} N`],
        ['Arah gaya', dx > 0 ? '← ke kiri' : dx < 0 ? 'ke kanan →' : '—'],
        ['P = 2π√(m/k)', `${fmt(2 * Math.PI * Math.sqrt(m / k), 2)} s`]
      ]
    },

    demo: {
      steps: [
        'Tangan mendekati balok hijau.',
        'Balok <b>dicubit</b>, lalu ditarik ke kanan sejauh 0,8 m.',
        'Cubitan <b>dilepas</b>, dan balok mulai bergetar bolak-balik.',
        'Panah hijau F selalu menunjuk ke titik setimbang, berlawanan dengan arah simpangan.'
      ],
      explain: (r) =>
        `Pegas k = ${fmt(r.data.k, 0)} N/m ditarik <b>${fmt(Math.abs(r.data.x0), 2)} m</b>, jadi gaya pemulih terbesarnya ${fmt(r.data.fMax, 1)} N. Satu getaran penuh terukur <b>${fmt(r.data.periodUkur, 2)} s</b>, dan rumus P = 2π√(m/k) juga memberi ${fmt(r.data.periodTeori, 2)} s.`
    },

    quiz: [
      {
        q: 'Apa arti tanda minus (−) pada rumus F = −k · Δx?',
        options: ['Arah gaya pegas berlawanan dengan arah simpangan', 'Konstanta pegas selalu negatif', 'Massa benda berkurang saat pegas ditarik'],
        answer: 0,
        why: 'Tanda minus menunjukkan gaya pemulih selalu mengarah kembali ke titik setimbang.'
      },
      {
        q: 'Pegas dengan k = 50 N/m ditarik sejauh 0,2 m. Berapa besar gaya pemulihnya?',
        options: ['10 N', '250 N', '0,4 N'],
        answer: 0,
        why: 'F = k × Δx = 50 × 0,2 = 10 N (arahnya berlawanan dengan tarikan).'
      },
      {
        q: 'Pegas diganti dengan pegas yang lebih keras (k lebih besar), massanya tetap. Getarannya menjadi...',
        options: ['Lebih cepat (periode lebih kecil)', 'Lebih lambat (periode lebih besar)', 'Tidak berubah'],
        answer: 0,
        why: 'P = 2π√(m/k). k besar membuat P kecil, jadi getarannya lebih cepat.'
      }
    ],

    practice: {
      param: { key: 'k', name: 'konstanta k', minDiff: 5 },
      help: [
        ['ph-hand-pinch', 'Cubit balok, tarik ke kiri atau kanan, lalu lepaskan'],
        ['ph-arrows-down-up', 'Cubit ruang kosong, lalu geser naik/turun untuk mengubah k'],
        ['ph-hand-fist', 'Kepalkan tangan untuk menghentikan getaran']
      ],
      missions: [
        'Tarik pegas sejauh ≥ 0,3 m lalu lepaskan (tunggu satu getaran)',
        'Ubah konstanta pegas (k)',
        'Getarkan lagi dengan k yang baru, lalu bandingkan periodenya'
      ]
    },

    reflect: (trials) => {
      const ok = trials.filter((t) => t.valid);
      if (ok.length < 2) return '';
      const a = ok[0].data;
      const b = ok[ok.length - 1].data;
      return `Dengan k = ${fmt(a.k, 0)} N/m, satu getaran butuh ${fmt(a.periodUkur, 2)} s. Dengan k = ${fmt(b.k, 0)} N/m, butuh ${fmt(b.periodUkur, 2)} s. Pegas yang lebih keras bergetar lebih cepat.`;
    }
  }
];

export function fmt(n, d) {
  return Number(n)
    .toFixed(d)
    .replace('.', ',');
}
