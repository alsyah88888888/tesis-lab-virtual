/**
 * Isi materi untuk setiap modul.
 * Urutan langkah: Kenalan → Cara Pakai → Rumus → Contoh → Kuis Awal → Praktik → Selesai
 *
 * Semua rumus fisika memakai helper tex(...) agar dirender rapi oleh KaTeX.
 */

export const tex = (expr) => `<span class="math-inline" data-tex="${expr.replace(/"/g, '&quot;')}"></span>`;
export const texBlock = (expr) => `<span class="math-block" data-tex="${expr.replace(/"/g, '&quot;')}"></span>`;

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
        text: 'Saat berjalan, sol sepatu mencengkeram lantai. Gaya hambat antara dua permukaan yang bersentuhan inilah yang disebut <b>gaya gesek</b>. Pada lantai yang licin, gaya geseknya kecil sehingga kita mudah tergelincir.'
      },
      {
        icon: 'ph-book',
        title: 'Gesekan selalu melawan gerak',
        text: 'Dorong sebuah buku di atas meja, lalu lepaskan. Buku tersebut melambat hingga akhirnya berhenti. Yang menghentikannya adalah gaya gesek kinetis, dan arahnya <b>selalu berlawanan</b> dengan arah gerak benda.'
      },
      {
        icon: 'ph-snowflake',
        title: 'Kasar atau licin?',
        text: `Tingkat kekasaran permukaan dinyatakan dengan koefisien gesek kinetis ${tex('\\mu_k')}. Permukaan es memiliki ${tex('\\mu_k \\approx 0{,}05')}, sedangkan karet di aspal memiliki ${tex('\\mu_k \\approx 0{,}80')}. Semakin besar ${tex('\\mu_k')}, semakin kuat gaya geseknya.`
      }
    ],

    gestureTask: 'Cubit balok biru, geser cepat ke samping, lalu lepaskan',

    formula: {
      parts: [
        {
          title: 'Gaya normal (N)',
          eq: texBlock('N = m \\cdot g'),
          text: `Lantai menahan balok ke atas sebesar berat balok, dengan ${tex('m')} massa benda (${tex('\\text{kg}')}) dan ${tex('g = 9{,}8\\,\\text{m/s}^2')}.`
        },
        {
          title: 'Gaya gesek kinetis',
          eq: texBlock('f_k = \\mu_k \\cdot N'),
          text: `Semakin kasar permukaan (${tex('\\mu_k')} besar) atau semakin besar gaya normal ${tex('N')}, semakin besar pula gaya gesek kinetisnya.`
        },
        {
          title: 'Jarak berhenti (d)',
          eq: texBlock('d = \\frac{v_0^2}{2 \\cdot \\mu_k \\cdot g}'),
          text: `Gesekan memperlambat balok sebesar ${tex('a = -\\mu_k \\cdot g')}. Jika balok meluncur dengan kecepatan awal ${tex('v_0')}, benda berhenti setelah menempuh jarak ${tex('d')}.`
        }
      ],
      example: `Balok ${tex('m = 5\\,\\text{kg}')} di lantai dengan ${tex('\\mu_k = 0{,}30')} dan ${tex('v_0 = 3\\,\\text{m/s}')}:<br>
        ${tex('N = 5 \\times 9{,}8 = 49{,}0\\,\\text{N}')}<br>
        ${tex('f_k = 0{,}30 \\times 49{,}0 = 14{,}7\\,\\text{N}')}<br>
        ${tex('d = \\frac{3^2}{2 \\times 0{,}30 \\times 9{,}8} = 1{,}53\\,\\text{m}')}`,
      sliders: [
        { key: 'm', label: `Massa ${tex('m')}`, min: 1, max: 20, step: 0.5, value: 5, unit: 'kg' },
        { key: 'mu', label: `Koef. gesek ${tex('\\mu_k')}`, min: 0.05, max: 1, step: 0.05, value: 0.3, unit: '' },
        { key: 'v0', label: `Kecepatan awal ${tex('v_0')}`, min: 0.5, max: 5, step: 0.1, value: 3, unit: 'm/s' }
      ],
      compute: ({ m, mu, v0 }) => {
        const N = m * 9.8;
        return [
          [tex('N = m \\cdot g'), `${fmt(N, 1)} N`],
          [tex('f_k = \\mu_k \\cdot N'), `${fmt(mu * N, 1)} N`],
          [tex('d = \\frac{v_0^2}{2\\mu_k g}'), `${fmt((v0 * v0) / (2 * mu * 9.8), 2)} m`]
        ];
      }
    },

    demo: {
      steps: [
        'Tangan mendekati balok biru.',
        'Ibu jari dan telunjuk dirapatkan: balok <b>dicubit</b> (dipegang).',
        'Tangan digeser cepat ke kanan, lalu cubitan <b>dilepas</b>. Balok meluncur.',
        `Panah oranye ${tex('f_k')} menunjuk ke kiri, berlawanan arah gerak. Balok melambat lalu berhenti.`
      ],
      explain: (r) =>
        `Balok dilepas dengan ${tex(`v_0 = ${fmt(r.data.v0, 2)}\\,\\text{m/s}`)} pada lantai ${tex(`\\mu_k = ${fmt(r.data.mu, 2)}`)}, dan berhenti setelah <b>${fmt(r.data.d, 2)} m</b>.<span class="demo-eq-line">${tex(`d = \\frac{v_0^2}{2\\mu_k g} = ${fmt(r.data.dTeori, 2)}\\,\\text{m}`)}</span>Hasil pengukuran simulasi sesuai dengan perhitungan teori.`
    },

    quiz: [
      {
        q: 'Sebuah balok meluncur ke <b>kanan</b> di atas lantai kasar. Ke mana arah gaya geseknya?',
        options: ['Ke kanan', 'Ke kiri', 'Ke atas'],
        answer: 1,
        why: 'Gaya gesek selalu melawan arah gerak. Balok bergerak ke kanan, jadi gaya geseknya mengarah ke kiri.'
      },
      {
        q: `Balok ${tex('2\\,\\text{kg}')} meluncur di lantai dengan ${tex('\\mu_k = 0{,}5')} (${tex('g = 9{,}8\\,\\text{m/s}^2')}). Berapa besar gaya geseknya?`,
        options: ['9,8 N', '19,6 N', '1 N'],
        answer: 0,
        why: `${tex('N = 2 \\times 9{,}8 = 19{,}6\\,\\text{N}')}, sehingga ${tex('f_k = 0{,}5 \\times 19{,}6 = 9{,}8\\,\\text{N}')}.`
      },
      {
        q: `Dua balok dilempar dengan kecepatan yang sama. Lantai A memiliki ${tex('\\mu_k = 0{,}2')}, lantai B memiliki ${tex('\\mu_k = 0{,}6')}. Balok mana yang berhenti <b>lebih jauh</b>?`,
        options: ['Balok di lantai A', 'Balok di lantai B', 'Sama jauh'],
        answer: 0,
        why: `Dari ${tex('d = \\frac{v_0^2}{2\\mu_k g}')}, nilai ${tex('\\mu_k')} yang lebih kecil menghasilkan jarak ${tex('d')} yang lebih besar, sehingga balok di lantai A meluncur lebih jauh.`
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
      return `Dengan ${tex(`\\mu_k = ${fmt(a.mu, 2)}`)}, balok berhenti setelah ${fmt(a.d, 2)} m (${tex(`v_0 = ${fmt(a.v0, 2)}\\,\\text{m/s}`)}). Dengan ${tex(`\\mu_k = ${fmt(b.mu, 2)}`)}, balok berhenti setelah ${fmt(b.d, 2)} m (${tex(`v_0 = ${fmt(b.v0, 2)}\\,\\text{m/s}`)}). Semakin licin permukaan, semakin jauh balok meluncur.`;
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
        text: `Saat sebuah beban digantung pada tali, tali menahan beban ke atas agar tidak jatuh. Gaya tarikan di sepanjang tali disebut <b>gaya tegangan tali</b> (${tex('T')}).`
      },
      {
        icon: 'ph-tree',
        title: 'Benda yang berayun',
        text: 'Bandul jam, ayunan, hingga wahana ayun bekerja dengan prinsip yang sama: beban bergerak pada lintasan busur lingkaran di ujung tali yang terus menegang.'
      },
      {
        icon: 'ph-arrow-fat-down',
        title: 'Kapan tali paling tegang?',
        text: 'Saat ayunan melintasi titik terendah, kecepatannya mencapai nilai maksimum sehingga tali menanggung berat sekaligus gaya sentripetal terbesar.'
      }
    ],

    gestureTask: 'Cubit bandul oranye, tarik ke samping, lalu lepaskan',

    formula: {
      parts: [
        {
          title: 'Berat benda (w)',
          eq: texBlock('w = m \\cdot g'),
          text: `Saat bandul tergantung diam di titik setimbang, tali hanya menahan berat benda sehingga ${tex('T = w')}.`
        },
        {
          title: 'Saat berayun',
          eq: texBlock('T = m \\cdot g \\cdot \\cos\\theta + \\frac{m \\cdot v^2}{L}'),
          text: `Suku pertama menahan komponen berat, sedangkan suku kedua menyediakan gaya sentripetal dengan panjang tali ${tex('L')} dan kelajuan ${tex('v')}.`
        },
        {
          title: 'Tegangan maksimum',
          eq: texBlock('T_{\\text{maks}} = m \\cdot g \\cdot (3 - 2\\cos\\theta_0)'),
          text: `Di titik terjauh (${tex('v = 0')}), ${tex('T = m g \\cos\\theta_0 < w')}. Di titik terendah, tegangan mencapai nilai maksimum ${tex('T_{\\text{maks}}')}.`
        }
      ],
      example: `Bandul ${tex('m = 5\\,\\text{kg}')} dilepas dari sudut ${tex('\\theta_0 = 30^\\circ')}:<br>
        ${tex('w = 5 \\times 9{,}8 = 49{,}0\\,\\text{N}')}<br>
        Titik terjauh: ${tex('T = 49{,}0 \\times \\cos 30^\\circ = 42{,}4\\,\\text{N}')}<br>
        Titik terendah: ${tex('T_{\\text{maks}} = 49{,}0 \\times (3 - 2\\cos 30^\\circ) = 62{,}1\\,\\text{N}')}`,
      sliders: [
        { key: 'm', label: `Massa ${tex('m')}`, min: 1, max: 50, step: 1, value: 5, unit: 'kg' },
        { key: 'th', label: `Sudut awal ${tex('\\theta_0')}`, min: 5, max: 60, step: 1, value: 30, unit: '°' }
      ],
      compute: ({ m, th }) => {
        const w = m * 9.8;
        const c = Math.cos((th * Math.PI) / 180);
        return [
          [tex('w = m \\cdot g'), `${fmt(w, 1)} N`],
          [`${tex('T')} di titik terjauh`, `${fmt(w * c, 1)} N`],
          [`${tex('T_{\\text{maks}}')} di titik terendah`, `${fmt(w * (3 - 2 * c), 1)} N`]
        ];
      }
    },

    demo: {
      steps: [
        'Tangan mendekati bandul oranye.',
        'Bandul <b>dicubit</b>, lalu ditarik ke samping hingga sudut awal.',
        'Cubitan <b>dilepas</b>, dan bandul mulai berayun.',
        `Perhatikan panah biru ${tex('T')}: paling panjang saat bandul melewati titik terendah.`
      ],
      explain: (r) =>
        `Bandul ${tex(`m = ${fmt(r.data.m, 1)}\\,\\text{kg}`)} dilepas dari ${tex(`\\theta_0 = ${fmt(r.data.theta0Deg, 0)}^\\circ`)}, dengan tegangan maksimum terukur <b>${fmt(r.data.tMaxUkur, 1)} N</b> (berat ${fmt(r.data.w, 1)} N) dan periode ${fmt(r.data.periodUkur, 2)} s.<span class="demo-eq-line">${tex(`T_{\\text{maks}} = m g (3 - 2\\cos\\theta_0) = ${fmt(r.data.tMaxTeori, 1)}\\,\\text{N}`)}</span>`
    },

    quiz: [
      {
        q: 'Sebuah bandul berayun bebas. Di posisi mana tegangan talinya <b>paling besar</b>?',
        options: ['Di titik terjauh, saat bandul sesaat berhenti', 'Di titik terendah, saat bandul paling cepat', 'Sama besar di semua posisi'],
        answer: 1,
        why: `Di titik terendah, ${tex('\\cos\\theta = 1')} dan kelajuan ${tex('v')} maksimum, sehingga kedua suku pada ${tex('T = mg\\cos\\theta + \\frac{mv^2}{L}')} bernilai maksimum.`
      },
      {
        q: `Bandul ${tex('2\\,\\text{kg}')} tergantung <b>diam</b> (${tex('g = 9{,}8\\,\\text{m/s}^2')}). Berapa tegangan talinya?`,
        options: ['19,6 N', '9,8 N', '0 N'],
        answer: 0,
        why: `Saat diam, tali hanya menahan berat benda: ${tex('T = w = 2 \\times 9{,}8 = 19{,}6\\,\\text{N}')}.`
      },
      {
        q: 'Massa bandul dijadikan dua kali lipat, panjang tali tetap. Apa yang terjadi pada waktu satu ayunan (periode)?',
        options: ['Menjadi dua kali lebih lama', 'Tetap sama', 'Menjadi setengahnya'],
        answer: 1,
        why: `Periode bandul ${tex('T = 2\\pi\\sqrt{\\frac{L}{g}}')} hanya bergantung pada panjang tali ${tex('L')} dan gravitasi ${tex('g')}, tidak bergantung pada massa.`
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
      return `Dengan ${tex(`m = ${fmt(a.m, 1)}\\,\\text{kg}`)}, periodenya ${fmt(a.periodUkur, 2)} s dan ${tex(`T_{\\text{maks}} = ${fmt(a.tMaxUkur, 1)}\\,\\text{N}`)}. Dengan ${tex(`m = ${fmt(b.m, 1)}\\,\\text{kg}`)}, periodenya ${fmt(b.periodUkur, 2)} s dan ${tex(`T_{\\text{maks}} = ${fmt(b.tMaxUkur, 1)}\\,\\text{N}`)}. Massa mengubah tegangan tali, tetapi periode hampir tetap.`;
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
        text: 'Ketika pegas ditarik atau ditekan lalu dilepaskan, pegas selalu berusaha kembali ke posisi setimbangnya. Gaya ini disebut <b>gaya pemulih</b>.'
      },
      {
        icon: 'ph-pen',
        title: 'Pegas di sekitar kita',
        text: 'Suspensi kendaraan, neraca pegas, kasur pegas, hingga mekanisme pulpen semuanya memanfaatkan elastisitas pegas sesuai Hukum Hooke.'
      },
      {
        icon: 'ph-barbell',
        title: 'Keras atau lunak?',
        text: `Tingkat kekakuan pegas dinyatakan dengan <b>konstanta pegas</b> ${tex('k')} (${tex('\\text{N/m}')}). Semakin besar nilai ${tex('k')}, semakin besar gaya yang dibutuhkan untuk meregangkannya.`
      }
    ],

    gestureTask: 'Cubit balok hijau, tarik menjauhi titik setimbang, lalu lepaskan',

    formula: {
      parts: [
        {
          title: 'Simpangan pegas',
          eq: texBlock('\\Delta x = x - x_0'),
          text: `Jarak pergeseran benda dari titik setimbang ${tex('x_0')}. Ke kanan bernilai positif (${tex('\\Delta x > 0')}), ke kiri bernilai negatif (${tex('\\Delta x < 0')}).`
        },
        {
          title: 'Hukum Hooke',
          eq: texBlock('F = -k \\cdot \\Delta x'),
          text: 'Tanda negatif menunjukkan arah gaya pemulih <b>selalu berlawanan</b> dengan arah simpangan.'
        },
        {
          title: 'Periode getaran',
          eq: texBlock('T = 2\\pi\\sqrt{\\frac{m}{k}}'),
          text: `Waktu yang diperlukan untuk satu getaran penuh. Semakin besar konstanta ${tex('k')}, semakin singkat periode getarannya.`
        }
      ],
      example: `Pegas ${tex('k = 20\\,\\text{N/m}')} dan ${tex('m = 5\\,\\text{kg}')} ditarik sejauh ${tex('\\Delta x = 0{,}5\\,\\text{m}')}:<br>
        ${tex('F = -20 \\times 0{,}5 = -10{,}0\\,\\text{N}')} (arah ke kiri)<br>
        ${tex('T = 2\\pi\\sqrt{\\frac{5}{20}} = 3{,}14\\,\\text{s}')}`,
      sliders: [
        { key: 'k', label: `Konstanta ${tex('k')}`, min: 5, max: 100, step: 1, value: 20, unit: 'N/m' },
        { key: 'dx', label: `Simpangan ${tex('\\Delta x')}`, min: -1.5, max: 1.5, step: 0.1, value: 0.5, unit: 'm' },
        { key: 'm', label: `Massa ${tex('m')}`, min: 1, max: 20, step: 0.5, value: 5, unit: 'kg' }
      ],
      compute: ({ k, dx, m }) => [
        [tex('F = -k \\cdot \\Delta x'), `${fmt(-k * dx, 1)} N`],
        ['Arah gaya', dx > 0 ? '← ke kiri' : dx < 0 ? 'ke kanan →' : '—'],
        [tex('T = 2\\pi\\sqrt{\\frac{m}{k}}'), `${fmt(2 * Math.PI * Math.sqrt(m / k), 2)} s`]
      ]
    },

    demo: {
      steps: [
        'Tangan mendekati balok hijau.',
        'Balok <b>dicubit</b>, lalu ditarik menjauhi titik setimbang.',
        'Cubitan <b>dilepas</b>, dan balok bergetar harmonis bolak-balik.',
        `Panah hijau ${tex('F')} selalu mengarah ke titik setimbang, berlawanan dengan simpangan ${tex('\\Delta x')}.`
      ],
      explain: (r) =>
        `Pegas ${tex(`k = ${fmt(r.data.k, 0)}\\,\\text{N/m}`)} ditarik ${tex(`|\\Delta x| = ${fmt(Math.abs(r.data.x0), 2)}\\,\\text{m}`)}, gaya pemulih maksimum <b>${fmt(r.data.fMax, 1)} N</b>, dan periode terukur <b>${fmt(r.data.periodUkur, 2)} s</b>.<span class="demo-eq-line">${tex(`T = 2\\pi\\sqrt{\\frac{m}{k}} = ${fmt(r.data.periodTeori, 2)}\\,\\text{s}`)}</span>`
    },

    quiz: [
      {
        q: `Apa arti tanda negatif (${tex('-')}) pada persamaan ${tex('F = -k \\cdot \\Delta x')}?`,
        options: ['Arah gaya pegas berlawanan dengan arah simpangan', 'Konstanta pegas selalu negatif', 'Massa benda berkurang saat pegas ditarik'],
        answer: 0,
        why: 'Tanda negatif menunjukkan gaya pemulih selalu mengarah kembali menuju titik setimbang.'
      },
      {
        q: `Pegas dengan ${tex('k = 50\\,\\text{N/m}')} ditarik sejauh ${tex('\\Delta x = 0{,}2\\,\\text{m}')}. Berapa besar gaya pemulihnya?`,
        options: ['10 N', '250 N', '0,4 N'],
        answer: 0,
        why: `${tex('|F| = k \\cdot |\\Delta x| = 50 \\times 0{,}2 = 10\\,\\text{N}')} (arah berlawanan dengan tarikan).`
      },
      {
        q: `Pegas diganti dengan pegas yang lebih kaku (${tex('k')} lebih besar), sedangkan massa tetap. Getarannya menjadi...`,
        options: ['Lebih cepat (periode lebih kecil)', 'Lebih lambat (periode lebih besar)', 'Tidak berubah'],
        answer: 0,
        why: `Dari ${tex('T = 2\\pi\\sqrt{\\frac{m}{k}}')}, nilai ${tex('k')} yang lebih besar menghasilkan periode ${tex('T')} lebih kecil sehingga getaran lebih cepat.`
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
      return `Dengan ${tex(`k = ${fmt(a.k, 0)}\\,\\text{N/m}`)}, satu getaran memerlukan ${fmt(a.periodUkur, 2)} s. Dengan ${tex(`k = ${fmt(b.k, 0)}\\,\\text{N/m}`)}, memerlukan ${fmt(b.periodUkur, 2)} s. Semakin besar konstanta pegas, semakin cepat getarannya.`;
    }
  }
];

export function fmt(n, d) {
  return Number(n)
    .toFixed(d)
    .replace('.', ',');
}
