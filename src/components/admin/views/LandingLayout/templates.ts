export type LinkConfig = {
  label: string;
  source_type: 'content_page' | 'route' | 'external';
  page_id?: number | null;
  url: string;
  page_title?: string;
  page_status?: string;
};

export type SectionType =
  | 'hero'
  | 'features'
  | 'featured_programs'
  | 'exam_cta'
  | 'benefits'
  | 'content_showcase'
  | 'custom_code';

export type ColumnSpan = 'full' | 'half' | 'third';

export type SectionConfig = {
  id: string;
  type: SectionType;
  name: string;
  enabled: boolean;
  order: number;
  column_span?: ColumnSpan;
  data: any;
};

export type BrandingConfig = {
  site_name: string;
  tagline: string;
  logo_url: string;
  favicon_url: string;
  show_icon_bg: boolean;
};

export type AnnouncementAccent = 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'primary';

export type AnnouncementBarConfig = {
  enabled: boolean;
  text: string;
  accent: AnnouncementAccent;
  cta: LinkConfig;
  dismissible: boolean;
  starts_at: string;
  ends_at: string;
  revision_key?: string;
};

export type PopupConfig = {
  id: string;
  name: string;
  enabled: boolean;
  content_mode: 'visual' | 'custom_code';
  style: 'modal' | 'slide_in' | 'floating_bar';
  image_url: string;
  title: string;
  description: string;
  cta: LinkConfig;
  html: string;
  css: string;
  js: string;
  min_height: number;
  trigger: 'delay' | 'scroll' | 'exit_intent';
  trigger_value: number;
  frequency: 'always' | 'once_per_session' | 'once_per_day' | 'once_forever';
  target_scope: 'home' | 'all' | 'custom';
  target_paths: string[];
  starts_at: string;
  ends_at: string;
};

export type FooterColumn = {
  id: string;
  title: string;
  links: LinkConfig[];
};

export type FooterCustomCode = {
  enabled: boolean;
  html: string;
  css: string;
  js: string;
  min_height: number;
};

export type FooterConfig = {
  show_cta_banner: boolean;
  show_contact: boolean;
  show_social: boolean;
  show_bottom_bar: boolean;
  cta_title: string;
  cta_description: string;
  cta_primary: LinkConfig;
  cta_secondary: LinkConfig;
  description: string;
  phone: string;
  email: string;
  address: string;
  copyright_text: string;
  auto_include_footer_pages: boolean;
  custom_code: FooterCustomCode;
  social_links: {
    facebook: string;
    instagram: string;
    twitter: string;
    linkedin: string;
    youtube: string;
    whatsapp: string;
  };
  columns: FooterColumn[];
  bottom_links: LinkConfig[];
};

export const MAX_SECTIONS = 40;
export const MAX_POPUPS = 10;

export const DEFAULT_BRANDING: BrandingConfig = {
  site_name: 'Arkanin',
  tagline: 'Platform Belajar Masa Depan',
  logo_url: '/logo/arkanin-logo.png',
  favicon_url: '/favicon.ico',
  show_icon_bg: true,
};

export const DEFAULT_ANNOUNCEMENT_BAR: AnnouncementBarConfig = {
  enabled: false,
  text: 'Pendaftaran Batch Terbaru Bootcamp SNBT & CPNS Telah Dibuka — Dapatkan Potongan Khusus Bulan Ini!',
  accent: 'chart-4',
  cta: { label: 'Lihat Program', source_type: 'route', page_id: null, url: '/programs' },
  dismissible: true,
  starts_at: '',
  ends_at: '',
  revision_key: 'rev-default-1',
};

export const DEFAULT_FOOTER_CUSTOM_CODE: FooterCustomCode = {
  enabled: false,
  html: '',
  css: '',
  js: '',
  min_height: 120,
};

export const DEFAULT_FOOTER: FooterConfig = {
  show_cta_banner: true,
  show_contact: true,
  show_social: true,
  show_bottom_bar: true,
  cta_title: 'Mulai Perjalanan Belajar Anda',
  cta_description:
    'Daftar sebagai student atau member untuk mengakses kelas terstruktur, atau telusuri katalog program kami sesuai kebutuhan belajar Anda.',
  cta_primary: { label: 'Daftar Sekarang', source_type: 'route', page_id: null, url: '/auth/register' },
  cta_secondary: { label: 'Lihat Program', source_type: 'route', page_id: null, url: '/programs' },
  description:
    'Platform pembelajaran dan manajemen asesmen tempat pelajar, pengajar, dan pengelola program berkolaborasi secara terstruktur.',
  phone: '+62 812 3456 7890',
  email: 'support@arkanin.com',
  address: 'Jakarta & Cabang Mitra Seluruh Indonesia',
  copyright_text: 'Arkanin. Hak cipta dilindungi.',
  auto_include_footer_pages: true,
  custom_code: DEFAULT_FOOTER_CUSTOM_CODE,
  social_links: {
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    twitter: 'https://x.com',
    linkedin: 'https://linkedin.com',
    youtube: '',
    whatsapp: '',
  },
  columns: [],
  bottom_links: [],
};

export function createPresetPopup(mode: 'visual' | 'custom_code' = 'visual', index = 1): PopupConfig {
  const uid = `popup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  if (mode === 'custom_code') {
    return {
      id: uid,
      name: `Pop-up Kode #${index}`,
      enabled: false,
      content_mode: 'custom_code',
      style: 'modal',
      image_url: '',
      title: '',
      description: '',
      cta: { label: '', source_type: 'route', page_id: null, url: '/programs' },
      html: `<div class="pp-wrap">\n  <span class="pp-tag">Info Spesial</span>\n  <h3 class="pp-title">Diskon 25% Batch Terbaru</h3>\n  <p class="pp-desc">Gunakan kesempatan mendaftar lebih awal dan dapatkan akses penuh kelas live serta tryout CBT.</p>\n  <a href="/programs" target="_top" class="pp-btn">Lihat Program →</a>\n</div>`,
      css: `.pp-wrap { padding: 24px; text-align: center; }\n.pp-tag { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: var(--accent); color: #fff; margin-bottom: 10px; }\n.pp-title { margin: 0 0 8px; font-size: 20px; font-weight: 800; color: var(--fg); }\n.pp-desc { margin: 0 0 18px; font-size: 13px; color: var(--muted); line-height: 1.5; }\n.pp-btn { display: inline-block; padding: 9px 18px; border-radius: 8px; font-size: 13px; font-weight: 700; text-decoration: none; background: var(--accent-blue); color: #fff; }`,
      js: '',
      min_height: 220,
      trigger: 'delay',
      trigger_value: 3,
      frequency: 'once_per_session',
      target_scope: 'home',
      target_paths: [],
      starts_at: '',
      ends_at: '',
    };
  }
  return {
    id: uid,
    name: `Pop-up Promo #${index}`,
    enabled: false,
    content_mode: 'visual',
    style: 'modal',
    image_url: '',
    title: 'Daftar Batch Terbaru Sekarang!',
    description: 'Dapatkan akses kelas terstruktur, mentor praktisi, dan tryout CBT bersistem IRT dengan potongan khusus bulan ini.',
    cta: { label: 'Lihat Program', source_type: 'route', page_id: null, url: '/programs' },
    html: '',
    css: '',
    js: '',
    min_height: 240,
    trigger: 'delay',
    trigger_value: 4,
    frequency: 'once_per_session',
    target_scope: 'home',
    target_paths: [],
    starts_at: '',
    ends_at: '',
  };
}

export const SECTION_DESCRIPTIONS: Record<SectionType, string> = {
  hero: 'Bagian pembuka paling atas: badge, judul utama, subjudul, dan tombol aksi.',
  features: 'Deretan kartu keunggulan utama lengkap dengan tautan opsional ke Content Page.',
  featured_programs: 'Menampilkan katalog program unggulan terbaru secara otomatis.',
  exam_cta: 'Banner ajakan mengikuti ujian / sertifikasi di bagian tengah beranda.',
  benefits: 'Daftar alasan memilih Arkanin beserta 4 kartu angka statistik.',
  content_showcase: 'Blok informasi yang menarik kartu halaman langsung dari menu Content Page.',
  custom_code: 'Blok bebas HTML + CSS + JS yang dirender aman di dalam sandbox terisolasi.',
};

export type CustomTemplate = {
  key: string;
  title: string;
  desc: string;
  html: string;
  css: string;
  js: string;
  minHeight: number;
};

export const CUSTOM_CODE_TEMPLATES: CustomTemplate[] = [
  {
    key: 'promo-banner',
    title: 'Banner Promo & CTA',
    desc: 'Spanduk promosi dengan sorotan diskon dan tombol menuju halaman program.',
    minHeight: 200,
    html: `<div class="promo-wrap">
  <div class="promo-badge">Penawaran Terbatas</div>
  <h2 class="promo-title">Diskon 25% Bootcamp SNBT & CPNS</h2>
  <p class="promo-desc">Daftar batch terbaru bulan ini dan dapatkan akses penuh kelas live serta tryout CBT bersistem IRT.</p>
  <a href="/programs" target="_top" class="promo-btn">Lihat Program Promo →</a>
</div>`,
    css: `.promo-wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 28px 32px;
  border-radius: 18px;
  border: 1px solid var(--border);
  background: linear-gradient(135deg, rgba(148, 98, 0, 0.14), rgba(31, 108, 159, 0.10));
  text-align: center;
}
.promo-badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  background: var(--accent);
  color: #fff;
  margin-bottom: 10px;
}
.promo-title {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 800;
  color: var(--fg);
}
.promo-desc {
  margin: 0 auto 18px;
  max-width: 600px;
  font-size: 14px;
  color: var(--muted);
}
.promo-btn {
  display: inline-block;
  padding: 10px 22px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  background: var(--accent-blue);
  color: #fff;
}`,
    js: '',
  },
  {
    key: 'faq-accordion',
    title: 'FAQ Accordion Interaktif',
    desc: 'Daftar tanya jawab buka-tutup menggunakan JavaScript ringan.',
    minHeight: 280,
    html: `<div class="faq-box">
  <h2 class="faq-heading">Pertanyaan Umum</h2>
  <div class="faq-item">
    <button type="button" class="faq-q">Bagaimana cara mulai belajar di Arkanin?<span>+</span></button>
    <div class="faq-a">Daftar akun gratis, pilih program yang sesuai, lalu akses modul serta jadwal kelas langsung dari Workspace Anda.</div>
  </div>
  <div class="faq-item">
    <button type="button" class="faq-q">Apakah tersedia kelas tatap muka di cabang?<span>+</span></button>
    <div class="faq-a">Ya, program luring tersedia di cabang mitra Jakarta Selatan, Bandung, Surabaya, dan Yogyakarta.</div>
  </div>
  <div class="faq-item">
    <button type="button" class="faq-q">Apakah siswa mendapatkan sertifikat resmi?<span>+</span></button>
    <div class="faq-a">Setiap peserta yang memenuhi syarat kehadiran dan nilai ujian otomatis memperoleh sertifikat digital terverifikasi.</div>
  </div>
</div>`,
    css: `.faq-box {
  max-width: 820px;
  margin: 0 auto;
  padding: 20px 16px;
}
.faq-heading {
  margin: 0 0 14px;
  font-size: 22px;
  font-weight: 800;
  text-align: center;
  color: var(--fg);
}
.faq-item {
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg);
  margin-bottom: 10px;
  overflow: hidden;
}
.faq-q {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 13px 16px;
  border: 0;
  background: transparent;
  color: var(--fg);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}
.faq-a {
  display: none;
  padding: 0 16px 14px;
  font-size: 13px;
  color: var(--muted);
  line-height: 1.6;
}
.faq-item.open .faq-a { display: block; }
.faq-item.open .faq-q span { transform: rotate(45deg); display: inline-block; }`,
    js: `document.querySelectorAll('.faq-q').forEach(function (btn) {
  btn.addEventListener('click', function () {
    btn.parentElement.classList.toggle('open');
  });
});`,
  },
  {
    key: 'testimonial-grid',
    title: 'Kartu Testimoni Siswa',
    desc: 'Grid 3 kolom testimoni alumni dengan bintang rating dan kutipan singkat.',
    minHeight: 240,
    html: `<div class="tm-wrap">
  <h2 class="tm-heading">Cerita Alumni Arkanin</h2>
  <div class="tm-grid">
    <article class="tm-card">
      <div class="tm-stars">★★★★★</div>
      <p class="tm-text">"Tryout CBT dan klinik soal mingguannya benar-benar membantu saya lolos Kedokteran UI."</p>
      <div class="tm-author">Raka Pratama · Alumni SNBT</div>
    </article>
    <article class="tm-card">
      <div class="tm-stars">★★★★★</div>
      <p class="tm-text">"Mentor sabar menjelaskan dari nol sampai paham pola soal TIU & TWK terbaru."</p>
      <div class="tm-author">Nadia Safitri · Peserta CPNS</div>
    </article>
    <article class="tm-card">
      <div class="tm-stars">★★★★★</div>
      <p class="tm-text">"Orang tua bisa memantau progres belajar saya dengan transparan setiap minggu."</p>
      <div class="tm-author">Farhan Maulana · Siswa SMA</div>
    </article>
  </div>
</div>`,
    css: `.tm-wrap { max-width: 1120px; margin: 0 auto; padding: 16px; }
.tm-heading { margin: 0 0 18px; font-size: 22px; font-weight: 800; text-align: center; color: var(--fg); }
.tm-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
.tm-card {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 18px;
  background: var(--bg);
}
.tm-stars { color: var(--accent); font-size: 13px; margin-bottom: 8px; }
.tm-text { margin: 0 0 12px; font-size: 13px; color: var(--fg); line-height: 1.55; }
.tm-author { font-size: 12px; font-weight: 700; color: var(--muted); }`,
    js: '',
  },
  {
    key: 'counter-widget',
    title: 'Counter Statistik Interaktif',
    desc: 'Angka pencapaian yang berhitung naik otomatis saat halaman dimuat.',
    minHeight: 170,
    html: `<div class="stat-row">
  <div class="stat-card"><strong class="num" data-target="1250">0</strong><span>Siswa Aktif</span></div>
  <div class="stat-card"><strong class="num" data-target="94">0</strong><span>% Tingkat Kelulusan</span></div>
  <div class="stat-card"><strong class="num" data-target="48">0</strong><span>Mentor Bersertifikat</span></div>
  <div class="stat-card"><strong class="num" data-target="7">0</strong><span>Cabang Mitra</span></div>
</div>`,
    css: `.stat-row {
  max-width: 1080px;
  margin: 0 auto;
  padding: 12px 16px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}
.stat-card {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px 14px;
  text-align: center;
  background: var(--bg);
}
.stat-card strong {
  display: block;
  font-size: 28px;
  font-weight: 800;
  color: var(--accent-green);
}
.stat-card span {
  font-size: 12px;
  color: var(--muted);
}`,
    js: `document.querySelectorAll('.num').forEach(function (el) {
  var target = Number(el.getAttribute('data-target') || 0);
  var cur = 0;
  var step = Math.max(1, Math.ceil(target / 30));
  var timer = setInterval(function () {
    cur += step;
    if (cur >= target) { el.textContent = target.toLocaleString('id-ID'); clearInterval(timer); }
    else { el.textContent = cur.toLocaleString('id-ID'); }
  }, 25);
});`,
  },
  {
    key: 'blank',
    title: 'Kanvas Kosong (Custom HTML/CSS/JS)',
    desc: 'Mulai dari nol dengan HTML, CSS, dan JavaScript kustom Anda sendiri.',
    minHeight: 180,
    html: `<div class="custom-box">
  <h3>Seksi Kustom Baru</h3>
  <p>Edit tab HTML, CSS, dan JS untuk menyesuaikan tampilan dan interaksi seksi ini.</p>
</div>`,
    css: `.custom-box {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 14px;
  border: 1px dashed var(--border);
  text-align: center;
}
.custom-box h3 { margin: 0 0 6px; color: var(--fg); }
.custom-box p { margin: 0; font-size: 13px; color: var(--muted); }`,
    js: '',
  },
];

export function createPresetSection(type: SectionType, order: number, template?: CustomTemplate): SectionConfig {
  const uid = `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  if (type === 'custom_code') {
    const tpl = template || CUSTOM_CODE_TEMPLATES[0];
    return {
      id: uid,
      type: 'custom_code',
      name: tpl.title,
      enabled: true,
      order,
      column_span: 'full',
      data: {
        html: tpl.html,
        css: tpl.css,
        js: tpl.js,
        height_mode: 'auto',
        min_height: tpl.minHeight,
      },
    };
  }
  if (type === 'hero') {
    return {
      id: uid,
      type: 'hero',
      name: 'Hero Section Baru',
      enabled: true,
      order,
      column_span: 'full',
      data: {
        badge_text: 'Platform Belajar',
        headline: 'Judul Utama Baru',
        highlight_word: 'Arkanin',
        subheadline: 'Tuliskan deskripsi singkat penawaran utama Anda.',
        social_proof_text: '1,000+ Siswa Bergabung',
        primary_cta: { label: 'Mulai Belajar', source_type: 'route', page_id: null, url: '/programs' },
        secondary_cta: { label: 'Daftar Akun', source_type: 'route', page_id: null, url: '/auth/register' },
        secondary_cta_auth: { label: 'Ikuti Ujian', source_type: 'route', page_id: null, url: '/exams' },
      },
    };
  }
  if (type === 'features') {
    return {
      id: uid,
      type: 'features',
      name: 'Keunggulan Baru',
      enabled: true,
      order,
      column_span: 'full',
      data: {
        items: [
          { id: 'f1', icon: 'BookOpen', title: 'Kurikulum Terupdate', desc: 'Materi sesuai standar industri.', accent: 'chart-2', link: { label: '', source_type: 'route', page_id: null, url: '/programs' } },
          { id: 'f2', icon: 'Users', title: 'Mentor Expert', desc: 'Belajar langsung dari praktisi.', accent: 'chart-3', link: { label: '', source_type: 'route', page_id: null, url: '/become-mentor' } },
          { id: 'f3', icon: 'Trophy', title: 'Sertifikat Resmi', desc: 'Bukti kompetensi terverifikasi.', accent: 'chart-4', link: { label: '', source_type: 'route', page_id: null, url: '/exams' } },
        ],
      },
    };
  }
  if (type === 'featured_programs') {
    return {
      id: uid,
      type: 'featured_programs',
      name: 'Program Unggulan',
      enabled: true,
      order,
      column_span: 'full',
      data: {
        title: 'Program Unggulan',
        subtitle: 'Pilihan terbaik untuk memulai belajar.',
        limit: 4,
        cta: { label: 'Lihat Semua Program', source_type: 'route', page_id: null, url: '/programs' },
      },
    };
  }
  if (type === 'exam_cta') {
    return {
      id: uid,
      type: 'exam_cta',
      name: 'Banner CTA Ujian',
      enabled: true,
      order,
      column_span: 'full',
      data: {
        title: 'Uji Kemampuanmu Sekarang',
        description: 'Ikuti ujian sertifikasi dan raih sertifikat kompetensi resmi.',
        cta: { label: 'Lihat Daftar Ujian', source_type: 'route', page_id: null, url: '/exams' },
      },
    };
  }
  if (type === 'benefits') {
    return {
      id: uid,
      type: 'benefits',
      name: 'Kenapa Memilih Arkanin',
      enabled: true,
      order,
      column_span: 'full',
      data: {
        title: 'Kenapa Memilih Kami?',
        items: ['Akses materi fleksibel', 'Konsultasi langsung dengan mentor', 'Sertifikat kompetensi'],
        stats: [
          { id: 's1', icon: 'PlayCircle', value: '50+', label: 'Kelas' },
          { id: 's2', icon: 'Users', value: '10k+', label: 'Siswa' },
          { id: 's3', icon: 'Star', value: '4.9', label: 'Rating' },
          { id: 's4', icon: 'ShieldCheck', value: '100%', label: 'Kualitas' },
        ],
      },
    };
  }
  return {
    id: uid,
    type: 'content_showcase',
    name: 'Daftar Post Content Page',
    enabled: true,
    order,
    column_span: 'full',
    data: {
      title: 'Artikel & Informasi Terbaru',
      subtitle: 'Daftar halaman informasi yang diterbitkan dari menu Content Page.',
      source_mode: 'latest',
      display_style: 'cards',
      limit: 6,
      page_ids: [],
    },
  };
}
