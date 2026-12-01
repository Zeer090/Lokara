import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '../../api/klien.js';
import { formatFasilitas } from '../../utils/format.js';
import ScrollExpand from '../../components/ScrollExpand.jsx';
import TechText from '../../components/TechText.jsx';
import FoldText from '../../components/FoldText.jsx';
import VariableProximity from '../../components/VariableProximity.jsx';
import GooeyNav from '../../components/GooeyNav.jsx';
import Stack from '../../components/Stack.jsx';
import BlurText from '../../components/BlurText.jsx';
import CountUp from '../../components/CountUp.jsx';
import Magnet from '../../components/Magnet.jsx';
import AnimatedContent from '../../components/AnimatedContent.jsx';
import ChromaGrid from '../../components/ChromaGrid.jsx';
import ClickSpark from '../../components/ClickSpark.jsx';
import { MotionGrid } from '../../components/ui/motion-grid.jsx';
import CloudShader from '../../components/CloudShader.jsx';
import { ParallaxLayer, SectionBridge } from '../../components/ParallaxHelpers.jsx';

// Format helper
const formatTglLengkap = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string' || !dateStr.includes('-')) return '';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (isNaN(dateObj.getTime())) return String(dateStr);
    return dateObj.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
};

const getHariName = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string' || !dateStr.includes('-')) return '';
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (isNaN(dateObj.getTime())) return '';
    return dateObj.toLocaleDateString('id-ID', { weekday: 'short' });
  } catch {
    return '';
  }
};

const getTglNomor = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string' || !dateStr.includes('-')) return '';
  const parts = dateStr.split('-');
  return parts[2] || '';
};

// Image map per nama lokasi (Unsplash fallback + generated assets)
const LOKASI_IMAGES = {
  'Gedung A':        '/gedung-a.jpg',
  'Gedung B':        'https://images.unsplash.com/photo-1562774053-701939374585?w=700&q=80&auto=format&fit=crop',
  'Gedung C':        'https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=700&q=80&auto=format&fit=crop',
  'Gedung Serbaguna':'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=700&q=80&auto=format&fit=crop',
  'Lab Komputer 1':  'https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?w=700&q=80&auto=format&fit=crop',
  'Lab Komputer 2':  'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=700&q=80&auto=format&fit=crop',
  'Ruang 101':       'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=700&q=80&auto=format&fit=crop',
  'Ruang 102':       'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=700&q=80&auto=format&fit=crop',
  'Ruang Seminar':   'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=700&q=80&auto=format&fit=crop',
};

const LOKASI_ACCENTS = {
  'Gedung A':        '#60a5fa',
  'Gedung B':        '#818cf8',
  'Gedung C':        '#a78bfa',
  'Gedung Serbaguna':'#34d399',
  'Lab Komputer 1':  '#f59e0b',
  'Lab Komputer 2':  '#f97316',
  'Ruang 101':       '#06b6d4',
  'Ruang 102':       '#8b5cf6',
  'Ruang Seminar':   '#10b981',
};

const getLokasiBg = (nama) => {
  // Fallback cerdas berdasarkan kata kunci
  if (!nama) return 'https://images.unsplash.com/photo-1562774053-701939374585?w=700&q=80&auto=format&fit=crop';
  const exact = LOKASI_IMAGES[nama];
  if (exact) return exact;
  const lower = nama.toLowerCase();
  if (lower.includes('lab')) return LOKASI_IMAGES['Lab Komputer 1'];
  if (lower.includes('seminar')) return LOKASI_IMAGES['Ruang Seminar'];
  if (lower.includes('ruang')) return LOKASI_IMAGES['Ruang 101'];
  if (lower.includes('serbaguna')) return LOKASI_IMAGES['Gedung Serbaguna'];
  if (lower.includes('gedung')) return LOKASI_IMAGES['Gedung B'];
  return 'https://images.unsplash.com/photo-1562774053-701939374585?w=700&q=80&auto=format&fit=crop';
};

const getLokasiAccent = (nama) => {
  if (!nama) return '#60a5fa';
  const exact = LOKASI_ACCENTS[nama];
  if (exact) return exact;
  const lower = nama.toLowerCase();
  if (lower.includes('lab')) return '#f59e0b';
  if (lower.includes('seminar')) return '#10b981';
  if (lower.includes('ruang')) return '#06b6d4';
  if (lower.includes('serbaguna')) return '#34d399';
  return '#818cf8';
};

export default function Beranda() {
  const navigate = useNavigate();
  const proximityContainerRef = useRef(null);

  const heroNavItems = useMemo(
    () => [
      {
        label: '+ Ajukan Peminjaman',
        onClick: () => navigate('/app/ajukan'),
      },
      {
        label: 'Buka Kalender Bulanan',
        onClick: () => navigate('/jadwal'),
      },
      {
        label: 'Masuk / Daftar',
        onClick: () => navigate('/masuk'),
      },
    ],
    [navigate]
  );

  const gedungStackCards = useMemo(
    () => [
      {
        src: '/gedung-gsg.jpg',
        nama: 'Gedung Serba Guna (GSG)',
        ket: 'Auditorium & Acara Kampus',
      },
      {
        src: '/gedung-utama.jpg',
        nama: 'Gedung Utama & Perpustakaan',
        ket: 'Administrasi & Layanan Akademik',
      },
      {
        src: '/gedung-lab.jpg',
        nama: 'Gedung Laboratorium Terpadu',
        ket: 'Praktikum & Riset Teknologi',
      },
      {
        src: '/gedung-kuliah.jpg',
        nama: 'Gedung Kuliah Bersama',
        ket: 'Ruang Kelas Cerdas POLINELA',
      },
    ],
    []
  );

  // Tanggal default: Hari ini dalam format YYYY-MM-DD
  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterJenis, setFilterJenis] = useState('semua'); // 'semua' | 'gedung' | 'ruangan'
  const [filterStatus, setFilterStatus] = useState('semua'); // 'semua' | 'kosong' | 'terisi'
  const [techFontSize, setTechFontSize] = useState(() =>
    typeof window !== 'undefined'
      ? Math.min(76, Math.max(28, Math.round(window.innerWidth * 0.045)))
      : 64
  );

  useEffect(() => {
    const onResize = () => {
      setTechFontSize(Math.min(76, Math.max(28, Math.round(window.innerWidth * 0.045))));
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Hitung bulan untuk query kalender (YYYY-MM)
  const currentMonth = useMemo(() => {
    return selectedDate.slice(0, 7);
  }, [selectedDate]);

  // 1. Fetch data semua lokasi resmi kampus
  const { data: daftarLokasi = [], isLoading: loadingLokasi } = useQuery({
    queryKey: ['publik_beranda_lokasi'],
    queryFn: async () => {
      const res = await api.get('/lokasi');
      const data = res.data?.data || res.data || [];
      return Array.isArray(data) ? data : [];
    },
  });

  // 2. Fetch jadwal/slot terisi untuk bulan terpilih
  const { data: events = [], isLoading: loadingEvents } = useQuery({
    queryKey: ['publik_beranda_events', currentMonth],
    queryFn: async () => {
      const res = await api.get('/jadwal/kalender', { params: { bulan: currentMonth } });
      const raw = res.data?.events || res.data?.data || res.data || [];
      return Array.isArray(raw) ? raw : [];
    },
  });

  // Generate 7 hari cepat di sekitar selectedDate
  const dateStrip = useMemo(() => {
    const list = [];
    const [y, m, d] = selectedDate.split('-').map(Number);
    const base = new Date(y, m - 1, d);

    // Ambil 3 hari sebelum dan 3 hari sesudah
    for (let offset = -2; offset <= 4; offset++) {
      const nextDate = new Date(base);
      nextDate.setDate(base.getDate() + offset);
      const dy = nextDate.getFullYear();
      const dm = String(nextDate.getMonth() + 1).padStart(2, '0');
      const dd = String(nextDate.getDate()).padStart(2, '0');
      list.push(`${dy}-${dm}-${dd}`);
    }
    return list;
  }, [selectedDate]);

  // GooeyNav items untuk 7-day date picker
  const dateNavItems = useMemo(() =>
    dateStrip.map((dStr) => ({
      label: (
        <span className="flex flex-col items-center leading-tight select-none gap-0.5">
          <span className="text-[9px] uppercase tracking-wider opacity-80 font-semibold">{getHariName(dStr)}</span>
          <span className="text-sm font-extrabold">{getTglNomor(dStr)}</span>
          {dStr === todayStr && (
            <span className="text-[8px] px-1.5 py-px rounded-full bg-current opacity-80 font-bold">Kini</span>
          )}
        </span>
      ),
      onClick: () => setSelectedDate(dStr),
    })),
    [dateStrip, todayStr]
  );

  // Evaluasi ketersediaan setiap lokasi pada tanggal selectedDate
  const statusPerLokasi = useMemo(() => {
    const map = {};

    daftarLokasi.forEach((lok) => {
      // Temukan semua event bentrok untuk lokasi ini pada selectedDate
      const bentrokList = events.filter((ev) => {
        if (ev.lokasi_id !== lok.id) return false;
        if (!ev.start || !ev.end) return false;

        const startTgl = ev.start.slice(0, 10);
        const endTgl = ev.end.slice(0, 10);

        return startTgl <= selectedDate && endTgl >= selectedDate;
      });

      if (bentrokList.length > 0) {
        // Ambil jam terisi
        const jamSlots = bentrokList.map((ev) => {
          try {
            const s = new Date(ev.start).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
            const e = new Date(ev.end).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
            return `${s} - ${e} WIB`;
          } catch {
            return 'Terpakai';
          }
        });

        map[lok.id] = {
          isKosong: false,
          label: 'Terisi Sebagian / Ada Jadwal',
          jamSlots,
          badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        };
      } else {
        map[lok.id] = {
          isKosong: true,
          label: 'Kosong / Tersedia Seharian',
          jamSlots: [],
          badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        };
      }
    });

    return map;
  }, [daftarLokasi, events, selectedDate]);

  // Filter daftar lokasi berdasarkan keyword, jenis, dan status ketersediaan
  const filteredLokasi = useMemo(() => {
    return daftarLokasi.filter((lok) => {
      // Filter Search Keyword
      const q = searchKeyword.toLowerCase().trim();
      const matchKeyword =
        !q ||
        lok.nama?.toLowerCase().includes(q) ||
        formatFasilitas(lok.fasilitas).toLowerCase().includes(q) ||
        String(lok.kapasitas).includes(q);

      // Filter Jenis
      const matchJenis = filterJenis === 'semua' || lok.jenis === filterJenis;

      // Filter Status
      const statusInfo = statusPerLokasi[lok.id];
      const matchStatus =
        filterStatus === 'semua' ||
        (filterStatus === 'kosong' && statusInfo?.isKosong) ||
        (filterStatus === 'terisi' && !statusInfo?.isKosong);

      return matchKeyword && matchJenis && matchStatus;
    });
  }, [daftarLokasi, searchKeyword, filterJenis, filterStatus, statusPerLokasi]);

  // Statistik Counter
  const totalKosong = useMemo(() => {
    return daftarLokasi.filter((l) => statusPerLokasi[l.id]?.isKosong).length;
  }, [daftarLokasi, statusPerLokasi]);

  const totalTerisi = daftarLokasi.length - totalKosong;

  const setTanggalCepat = (hariOffset) => {
    const now = new Date();
    now.setDate(now.getDate() + hariOffset);
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Hero Section dengan ScrollExpand (React Bits) + CloudShader Backdrop */}
      <section className="relative bg-slate-950 text-white">
        <div className="absolute inset-0 pointer-events-none z-0">
          <div className="sticky top-0 h-screen w-full overflow-hidden">
            <CloudShader
              className="h-full w-full"
              speed={0.9}
              count={6}
              cloudColor="#f8fafc"
              skyTopColor="#1e3a8a"
              skyBottomColor="#60a5fa"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/65 via-slate-950/20 to-transparent"
            />
          </div>
        </div>
        <div className="relative z-10">
        <ScrollExpand
          src="/hero-campus.jpg"
          alt="Gedung & Auditorium Kampus Cerdas POLINELA"
          title={
            <div className="w-[46vw] max-w-2xl h-32 sm:h-44 mx-auto">
              <TechText
                text="SMARTSPACE AI"
                fontWeight={700}
                fontSize={techFontSize}
                color="#ffffff"
                accentColor="#60a5fa"
                reveal="letter"
                dashLength={4}
                dashGap={2}
                specks={15}
                intro="metrics"
                introDuration={1.8}
                clickKick
                guides={false}
              />
            </div>
          }
          scrollHint="↓ Scroll ke bawah untuk jelajahi"
          startWidth={52}
          startHeight={58}
          startRadius={24}
          mediaZoom={1.08}
          scrollDistance={0.95}
          holdDistance={0.25}
          overlayScrim={0.62}
          useWindowScroll
        >
          <div className="w-full flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 lg:gap-12">
            <div className="w-full max-w-3xl text-left flex flex-col items-start space-y-4">
              <h1 className="m-0 leading-tight drop-shadow-lg text-left">
                <FoldText
                  text={"Cari & Pinjam Ruangan dan Gedung Kampus\nKapan Saja, Transparan & Otomatis"}
                  foldStyle="paper"
                  splitBy="char"
                  hinge="top"
                  trigger="loop"
                  foldAngle={92}
                  duration={0.65}
                  stagger={0.03}
                  staggerFrom="start"
                  ease="power3.out"
                  loopDelay={4.5}
                  hoverRefold={true}
                  refoldRadius={140}
                  refoldAngle={45}
                  perspective={700}
                  creaseShading={0.55}
                  fontSize="clamp(1.85rem, 4.4vw, 3.6rem)"
                  fontWeight={900}
                  color="#ffffff"
                  className="text-left tracking-tight"
                />
              </h1>
              <div ref={proximityContainerRef} className="relative max-w-3xl text-left">
                <VariableProximity
                  label="Persetujuan instan otomatis untuk ruangan kelas/lab, verifikasi digital resmi pengelola reservasi ruangan dan gedung, serta pendampingan Agen AI saat terjadi penggusuran acara kampus."
                  className="text-sm sm:text-lg md:text-xl leading-relaxed drop-shadow text-left"
                  fromFontVariationSettings="'wght' 450, 'opsz' 14"
                  toFontVariationSettings="'wght' 900, 'opsz' 40"
                  containerRef={proximityContainerRef}
                  radius={90}
                  falloff="gaussian"
                  smoothing={0.2}
                  fromColor="#e2e8f0"
                  toColor="#ffffff"
                  scale={1.04}
                  lift={0.05}
                />
              </div>
              <div className="pt-2 flex justify-start">
                <GooeyNav
                  items={heroNavItems}
                  initialActiveIndex={0}
                  theme="dark"
                  color="#ffffff"
                  activeTextColor="#1d4ed8"
                  colors={['#ffffff', '#60a5fa', '#93c5fd']}
                  size="md"
                  frame={true}
                  particleCount={15}
                  spread={56}
                  animationTime={600}
                  timeVariance={300}
                  gooeyness={0.5}
                  wobble={0.5}
                  hoverEffect={true}
                  triggerOnHover={true}
                  onChange={(index, item) => {
                    if (item?.onClick) {
                      item.onClick();
                    }
                  }}
                />
              </div>
            </div>

            <div className="hidden md:flex flex-col items-center justify-center lg:pr-28 xl:pr-44 shrink-0">
              <div className="w-[260px] h-[310px] xl:w-[310px] xl:h-[360px]">
                <Stack
                  layout="fan"
                  sendToBackOnClick
                  autoplay={true}
                  autoplayDelay={3800}
                  pauseOnHover={true}
                  frame={0}
                  frameColor="transparent"
                  radius={20}
                  spread={0.55}
                  depth={0.5}
                  cards={gedungStackCards.map((item) => (
                    <div
                      key={item.src}
                      className="relative w-full h-full"
                      style={{
                        boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.22), inset 0 1px 0 rgba(255,255,255,0.35)',
                      }}
                    >
                      <img src={item.src} alt={item.nama} draggable={false} />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-4 text-left">
                        <p className="text-sm font-bold text-white leading-snug">{item.nama}</p>
                        <p className="text-[11px] text-blue-200 font-medium">{item.ket}</p>
                      </div>
                    </div>
                  ))}
                />
              </div>
              <p className="mt-4 text-xs font-medium text-slate-200/80 tracking-wide">
                Geser atau klik kartu gedung POLINELA
              </p>
            </div>
          </div>
        </ScrollExpand>
        </div>

        {/* Atmospheric Wave + Blur Bridge dari Hero (POLINELA) menyatu tanpa garis ke MotionGrid (#eef2f6) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 z-30 overflow-hidden"
        >
          <div
            className="absolute inset-0"
            style={{
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 65%, black 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 65%, black 100%)',
              background:
                'linear-gradient(to bottom, rgba(238, 242, 246, 0) 0%, rgba(238, 242, 246, 0.48) 55%, rgba(238, 242, 246, 0.96) 100%)',
            }}
          />
          <svg
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-24"
            style={{ filter: 'blur(5px)' }}
          >
            <path
              d="M0,44 C320,108 640,8 960,64 C1180,102 1340,42 1440,56 L1440,120 L0,120 Z"
              fill="#eef2f6"
              fillOpacity="0.6"
            />
            <path
              d="M0,76 C360,24 720,114 1080,62 C1260,36 1360,72 1440,64 L1440,120 L0,120 Z"
              fill="#eef2f6"
            />
          </svg>
          {/* Feather penutup agar tepi paling bawah 100% menyatu ke #eef2f6 tanpa garis blur */}
          <div
            className="absolute inset-x-0 bottom-0 h-6"
            style={{
              background: 'linear-gradient(to bottom, rgba(238, 242, 246, 0) 0%, #eef2f6 100%)',
            }}
          />
        </div>
      </section>

      {/* SECTION 1: INTERACTIVE CALENDAR & AVAILABILITY SEARCH — MotionGrid (Muted Off-White #eef2f6 + Teal Glow Atas & Bawah) */}
      <MotionGrid
        speed="14s"
        opacity={0.14}
        enableGlow={true}
        lineColor="20, 184, 166"
        backgroundColor="#eef2f6"
        glowGradient="radial-gradient(115% 50% at 50% 0%, rgba(20, 184, 166, 0.24) 0%, transparent 72%), radial-gradient(115% 50% at 50% 100%, rgba(20, 184, 166, 0.24) 0%, transparent 72%)"
        className="relative py-14"
      >
        <section id="cek-jadwal" className="px-4 sm:px-6 max-w-6xl mx-auto relative z-20">
        <ParallaxLayer offset={22}>
        <AnimatedContent distance={40} direction="vertical" delay={0.05} duration={0.55} initialOpacity={0} animateOpacity scale={1} threshold={0.01} once={false}>
        <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl border border-white/80 p-6 sm:p-8 space-y-6">
          {/* Header Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  <BlurText
                    text="Cek Ketersediaan Gedung & Ruangan"
                    delay={80}
                    animateBy="words"
                    direction="top"
                    once={false}
                    className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight"
                  />
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Pilih tanggal dan cari gedung atau ruangan yang <strong className="text-slate-900">kosong</strong> untuk acara atau kuliah pengganti Anda.
              </p>
            </div>

            {/* Quick Status Stats */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <CountUp from={0} to={totalKosong} duration={1.2} delay={0.2} once={false} className="font-bold" /> Kosong / Siap Pakai
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold shadow-xs">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                <CountUp from={0} to={totalTerisi} duration={1.2} delay={0.35} once={false} className="font-bold" /> Ada Jadwal
              </span>
            </div>
          </div>

          {/* Search & Filter Bar Controls */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {/* 1. Keyword Search */}
            <div className="md:col-span-5 relative">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Cari Gedung / Ruangan
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="Ketik nama lokasi (misal: Serbaguna, Lab, Ruang 101)..."
                  className="w-full text-xs border border-slate-300 rounded-xl pl-9 pr-3.5 py-2.5 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
                {searchKeyword && (
                  <button
                    onClick={() => setSearchKeyword('')}
                    className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600 font-bold"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* 2. Date Picker */}
            <div className="md:col-span-4">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Pilih Tanggal Pengecekan
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-xl px-3.5 py-2.5 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
              />
            </div>

            {/* 3. Filter Jenis */}
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Jenis Fasilitas
              </label>
              <select
                value={filterJenis}
                onChange={(e) => setFilterJenis(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2.5 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-800"
              >
                <option value="semua">Semua (Gedung &amp; Ruangan)</option>
                <option value="gedung">Khusus Gedung</option>
                <option value="ruangan">Khusus Ruangan</option>
              </select>
            </div>
          </div>

          {/* Interactive Date Strip (Quick 7-Day Navigation) */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
Navigasi Cepat Tanggal:
                <span className="text-blue-600 ml-1 font-semibold">{formatTglLengkap(selectedDate)}</span>
              </span>
              <div className="flex gap-1.5">
                <Magnet padding={25} magnetStrength={1.2}>
                  <ClickSpark sparkColor="#60a5fa" sparkCount={6} sparkRadius={12} sparkSize={8} duration={350}>
                    <motion.button
                      onClick={() => setTanggalCepat(0)}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                      className={`text-[11px] px-2.5 py-1 rounded-lg font-semibold transition-colors duration-200 ${
                        selectedDate === todayStr ? 'bg-blue-600 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      Hari Ini
                    </motion.button>
                  </ClickSpark>
                </Magnet>
                <Magnet padding={25} magnetStrength={1.2}>
                  <ClickSpark sparkColor="#818cf8" sparkCount={6} sparkRadius={12} sparkSize={8} duration={350}>
                    <motion.button
                      onClick={() => setTanggalCepat(1)}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                      className="text-[11px] px-2.5 py-1 rounded-lg font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors duration-200"
                    >
                      Besok
                    </motion.button>
                  </ClickSpark>
                </Magnet>
                <Magnet padding={25} magnetStrength={1.2}>
                  <ClickSpark sparkColor="#a78bfa" sparkCount={6} sparkRadius={12} sparkSize={8} duration={350}>
                    <motion.button
                      onClick={() => setTanggalCepat(2)}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                      className="text-[11px] px-2.5 py-1 rounded-lg font-semibold bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors duration-200"
                    >
                      Lusa
                    </motion.button>
                  </ClickSpark>
                </Magnet>
              </div>
            </div>

            {/* 7-Day Date Picker — GooeyNav Liquid Effect */}
            <div className="pt-1 w-full">
              <GooeyNav
                items={dateNavItems}
                activeIndex={dateStrip.indexOf(selectedDate)}
                theme="light"
                color="#2563eb"
                activeTextColor="#ffffff"
                size="sm"
                frame={true}
                particleCount={10}
                spread={44}
                animationTime={680}
                timeVariance={120}
                gooeyness={0.72}
                wobble={0.3}
                hoverEffect={true}
                triggerOnHover={false}
                className="gooey-nav--full"
                onChange={(idx) => {
                  const item = dateNavItems[idx];
                  if (item?.onClick) item.onClick();
                }}
              />
            </div>
          </div>

          {/* Filter Status Pills (Semua / Hanya Kosong / Terisi) */}
          <div className="flex items-center gap-2 border-t border-slate-100 pt-4 flex-wrap">
            <span className="text-xs font-semibold text-slate-500">Tampilkan:</span>

            {/* Semua */}
            <ClickSpark sparkColor="#64748b" sparkCount={6} sparkRadius={14} sparkSize={8} duration={340}>
              <motion.button
                onClick={() => setFilterStatus('semua')}
                whileTap={{ scale: 0.93 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold overflow-hidden ${
                  filterStatus === 'semua'
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {filterStatus === 'semua' && (
                  <motion.span layoutId="filter-pill" className="absolute inset-0 bg-slate-800 rounded-xl" initial={false} transition={{ type: 'spring', stiffness: 400, damping: 28 }} style={{ zIndex: 0 }} />
                )}
                <span className="relative z-10">Semua ({daftarLokasi.length})</span>
              </motion.button>
            </ClickSpark>

            {/* Hanya Kosong */}
            <ClickSpark sparkColor="#34d399" sparkCount={6} sparkRadius={14} sparkSize={8} duration={340}>
              <motion.button
                onClick={() => setFilterStatus('kosong')}
                whileTap={{ scale: 0.93 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 overflow-hidden ${
                  filterStatus === 'kosong'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                {filterStatus === 'kosong' && (
                  <motion.span layoutId="filter-pill" className="absolute inset-0 bg-emerald-600 rounded-xl" initial={false} transition={{ type: 'spring', stiffness: 400, damping: 28 }} style={{ zIndex: 0 }} />
                )}
                <span className="relative z-10"> Hanya yang Kosong ({totalKosong})</span>
              </motion.button>
            </ClickSpark>

            {/* Ada Jadwal */}
            <ClickSpark sparkColor="#fb7185" sparkCount={6} sparkRadius={14} sparkSize={8} duration={340}>
              <motion.button
                onClick={() => setFilterStatus('terisi')}
                whileTap={{ scale: 0.93 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className={`relative px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 overflow-hidden ${
                  filterStatus === 'terisi'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                }`}
              >
                {filterStatus === 'terisi' && (
                  <motion.span layoutId="filter-pill" className="absolute inset-0 bg-rose-600 rounded-xl" initial={false} transition={{ type: 'spring', stiffness: 400, damping: 28 }} style={{ zIndex: 0 }} />
                )}
                <span className="relative z-10"> Ada Jadwal ({totalTerisi})</span>
              </motion.button>
            </ClickSpark>
          </div>

          {/* Results Grid */}
          <div className="pt-2">
            {loadingLokasi || loadingEvents ? (
              <div className="py-20 text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-600 border-t-transparent mb-3"></div>
                <p className="text-xs text-slate-500">Memeriksa ketersediaan jadwal gedung &amp; ruangan...</p>
              </div>
            ) : filteredLokasi.length === 0 ? (
              <div className="py-16 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-sm font-semibold text-slate-700">Tidak ada fasilitas yang sesuai kriteria</p>
                <p className="text-xs text-slate-400 mt-1">Coba ganti tanggal atau hapus kata kunci pencarian Anda.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredLokasi.map((lok) => {
                  const status = statusPerLokasi[lok.id] || { isKosong: true, jamSlots: [] };
                  const isGedung = lok.jenis === 'gedung';

                  return (
                    <div
                      key={lok.id}
                      className={`rounded-2xl border flex flex-col justify-between transition-all hover:shadow-md overflow-hidden ${
                        status.isKosong
                          ? 'bg-white border-slate-200/90 hover:border-emerald-300'
                          : 'bg-rose-50/30 border-rose-200/80'
                      }`}
                    >
                      {/* Card Body */}
                      <div className="p-5 flex flex-col justify-between flex-1">
                      {/* Card Header */}
                      <div>
                        {/* Badges */}
                        <div className="flex items-center gap-1.5 mb-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            isGedung
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}>
                            {isGedung ? 'Gedung' : 'Ruangan'}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                            status.isKosong
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}>
                            {status.isKosong ? '● Kosong' : '● Terisi'}
                          </span>
                        </div>
                        <h3 className="font-extrabold text-slate-900 text-base leading-snug mb-0.5">{lok.nama}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Kapasitas: <span className="font-semibold text-slate-700">{lok.kapasitas} orang</span>
                        </p>

                        {formatFasilitas(lok.fasilitas) && (
                          <p className="text-[11px] text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                            {formatFasilitas(lok.fasilitas)}
                          </p>
                        )}
                      </div>

                      {/* Schedule details & Action */}
                      <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
                        {status.isKosong ? (
                          <div className="p-2 rounded-xl bg-emerald-50/80 border border-emerald-100 text-[11px] text-emerald-800 flex items-center gap-1.5">
                            <svg className="w-3.5 h-3.5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                            <span>Tersedia seharian penuh pada {formatTglLengkap(selectedDate)}.</span>
                          </div>
                        ) : (
                          <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 space-y-1">
                            <div className="font-bold flex items-center gap-1">
Waktu Terpakai:
                            </div>
                            <ul className="list-disc list-inside space-y-0.5 text-[10px]">
                              {status.jamSlots.map((slot, idx) => (
                                <li key={idx} className="font-semibold">{slot}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            {isGedung ? 'Verifikasi Pengelola' : 'Persetujuan Instan'}
                          </span>
                          <ClickSpark
                            sparkColor={status.isKosong ? '#60a5fa' : '#94a3b8'}
                            sparkCount={6}
                            sparkRadius={14}
                            sparkSize={8}
                            duration={340}
                          >
                            <motion.div
                              whileHover={{ scale: 1.03 }}
                              whileTap={{ scale: 0.94 }}
                              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                            >
                              <Link
                                to={`/app/ajukan?lokasi_id=${lok.id}`}
                                className={`inline-block px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-200 shadow-xs text-center ${
                                  status.isKosong
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                    : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                }`}
                              >
                                {status.isKosong ? '+ Pinjam Sekarang' : 'Cek Jam Lain'}
                              </Link>
                            </motion.div>
                          </ClickSpark>
                        </div>
                      </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer of Section: Link to Full Calendar */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
            <p>
              Ingin melihat rincian jadwal satu bulan penuh dalam tampilan grid?
            </p>
            <ClickSpark sparkColor="#2563eb" sparkCount={6} sparkRadius={14} sparkSize={8} duration={340}>
              <motion.div
                whileHover={{ x: 3 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
              >
                <Link
                  to="/jadwal"
                  className="inline-flex items-center gap-1.5 font-bold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <span>Buka Kalender Publik Lengkap</span>
                  <span>→</span>
                </Link>
              </motion.div>
            </ClickSpark>
          </div>
        </div>
        </AnimatedContent>
        </ParallaxLayer>
        </section>
      </MotionGrid>

      {/* Bridge Section 1 (#eef2f6) -> Section 2 (#eff6ff) dengan efek wave & blur lembut */}
      <div className="relative">
        <SectionBridge
          fromColor="#eef2f6"
          toColor="#eff6ff"
          midColor="rgba(20, 184, 166, 0.14)"
          className="[&_svg]:blur-[5px]"
        />
      </div>

      {/* SECTION 2: Lokasi Section (Daftar Gedung Utama) — Soft Sky-Indigo Architectural Band + Parallax */}
      <section className="relative z-10 py-18 px-6 overflow-hidden bg-gradient-to-b from-[#eff6ff] via-[#e4edfc] to-[#eef2ff]">
        <ParallaxLayer offset={-38} className="pointer-events-none absolute -inset-y-12 inset-x-0 z-0">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, rgba(37, 99, 235, 0.045) 0px, rgba(37, 99, 235, 0.045) 1px, transparent 1px, transparent 28px)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute -top-20 left-1/2 -translate-x-1/2 h-80 w-[680px] rounded-full blur-3xl opacity-65"
            style={{
              background:
                'radial-gradient(circle, rgba(96, 165, 250, 0.28) 0%, rgba(129, 140, 248, 0.10) 55%, transparent 75%)',
            }}
          />
        </ParallaxLayer>
        <div className="relative z-10 max-w-6xl mx-auto space-y-8">
          <ParallaxLayer offset={18}>
          <AnimatedContent distance={32} direction="vertical" delay={0.04} duration={0.5} initialOpacity={0} animateOpacity threshold={0.05} once={false}>
          <div className="text-center max-w-2xl mx-auto bg-white/90 backdrop-blur-md border border-white/80 rounded-2xl px-6 py-5 shadow-lg">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              <BlurText
                text="Gedung Kampus POLINELA"
                delay={70}
                animateBy="words"
                direction="top"
                once={false}
                className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight"
              />
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5">
              Gedung pertemuan besar, aula, dan gedung serbaguna yang siap menunjang kegiatan akademik maupun kemahasiswaan.
            </p>
          </div>
          </AnimatedContent>
          </ParallaxLayer>

          <ParallaxLayer offset={28}>
          <AnimatedContent distance={36} direction="vertical" delay={0.08} duration={0.55} initialOpacity={0} animateOpacity threshold={0.03} once={false}>
          <ChromaGrid
            items={daftarLokasi
              .filter((lok) => lok.jenis === 'gedung')
              .map((lok) => ({
                image: getLokasiBg(lok.nama),
                title: lok.nama,
                subtitle: `Kapasitas ${lok.kapasitas} orang`,
                accent: getLokasiAccent(lok.nama),
                url: `/app/ajukan?jenis=gedung&lokasi_id=${lok.id}`,
              }))}
            columns={4}
            radius={280}
            softness={0.65}
            damping={0.4}
            grayscale={1}
            dim={0.18}
            glow={0.7}
            borderGlow={1}
            gap={14}
            cardRadius={18}
            aspectRatio="4 / 3"
            theme="light"
            showInfo={true}
            frame={true}
            minCardWidth={200}
          />
          </AnimatedContent>
          </ParallaxLayer>
        </div>
      </section>

      {/* Bridge Section 2 (#eef2ff) -> Section 3 (Deep Twilight #0f172a) */}
      <SectionBridge
        fromColor="#eef2ff"
        toColor="#0f172a"
        midColor="rgba(30, 58, 138, 0.35)"
        flip={true}
      />

      {/* SECTION 3: CTA Section — Deep Campus Twilight Gradient + Parallax */}
      <section className="relative z-10 py-20 px-6 text-center overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950">
        <ParallaxLayer offset={-32} className="pointer-events-none absolute -inset-y-12 inset-x-0 z-0">
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              backgroundImage: `
                linear-gradient(to right, rgba(147, 197, 253, 0.07) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(147, 197, 253, 0.07) 1px, transparent 1px)
              `,
              backgroundSize: '44px 44px',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full blur-3xl opacity-55"
            style={{
              background: 'radial-gradient(circle, rgba(59, 130, 246, 0.42) 0%, transparent 70%)',
            }}
          />
        </ParallaxLayer>
        <ParallaxLayer offset={22}>
        <AnimatedContent distance={36} direction="vertical" delay={0.05} duration={0.55} initialOpacity={0} animateOpacity threshold={0.05} once={false}>
        <div className="relative z-10 max-w-2xl mx-auto space-y-4 bg-white/95 backdrop-blur-md border border-white/80 rounded-3xl p-8 sm:p-12 shadow-2xl">
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            <BlurText
              text="Siap Meminjam Ruangan?"
              delay={75}
              animateBy="words"
              direction="top"
              once={false}
              className="text-3xl font-extrabold text-slate-900 tracking-tight"
            />
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Ajukan permohonan peminjaman ruangan atau gedung kampus secara resmi dalam hitungan menit tanpa birokrasi manual yang rumit.
          </p>
          <div className="pt-2 flex justify-center gap-3 flex-wrap">
            <Magnet padding={30} magnetStrength={1.3}>
              <ClickSpark sparkColor="#ffffff" sparkCount={8} sparkRadius={18} sparkSize={9} duration={380}>
                <motion.div
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                >
                  <Link
                    to="/daftar"
                    className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-3.5 rounded-2xl shadow-lg shadow-blue-600/25 transition-colors duration-200 text-xs sm:text-sm"
                  >
                    Daftar Akun Mahasiswa
                  </Link>
                </motion.div>
              </ClickSpark>
            </Magnet>
            <Magnet padding={30} magnetStrength={1.3}>
              <ClickSpark sparkColor="#64748b" sparkCount={7} sparkRadius={16} sparkSize={8} duration={360}>
                <motion.div
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                >
                  <Link
                    to="/masuk"
                    className="inline-block border border-slate-300 bg-white/80 hover:bg-white text-slate-700 font-semibold px-6 py-3.5 rounded-2xl transition-colors duration-200 text-xs sm:text-sm"
                  >
                    Masuk ke Sistem
                  </Link>
                </motion.div>
              </ClickSpark>
            </Magnet>
          </div>
        </div>
        </AnimatedContent>
        </ParallaxLayer>
      </section>
    </div>
  );
}
