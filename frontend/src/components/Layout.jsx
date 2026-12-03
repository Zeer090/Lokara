import React, { useState, useMemo, useRef, useEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../auth/AuthProvider.jsx';
import api from '../api/klien.js';
import { parseTeksRingkas } from '../utils/format.js';
import GooeyNav from './GooeyNav.jsx';
import LightBackground from './LightBackground.jsx';
import { MotionGrid } from './ui/motion-grid.jsx';
import ClickSpark from './ClickSpark.jsx';
import SmoothCursor from './SmoothCursor.jsx';

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const sembunyiHeader = location.pathname === '/';
  const qc = useQueryClient();
  const [showAssistant, setShowAssistant] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { sender: 'bot', text: 'Halo! Saya Asisten Informasi SMARTSPACE. Ada yang bisa saya bantu terkait jadwal, kapasitas, atau aturan peminjaman gedung?' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isBotTyping, setIsBotTyping] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (showAssistant) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isBotTyping, showAssistant]);
  const [sessionId] = useState(() => {
    let s = sessionStorage.getItem('asisten_info_sesi');
    if (!s) {
      s = 'sesi_' + Math.random().toString(36).substring(2, 12);
      sessionStorage.setItem('asisten_info_sesi', s);
    }
    return s;
  });

  // 0. Daftar lokasi aktif untuk kartu konfirmasi laporan fasilitas
  const { data: daftarLokasiChat = [] } = useQuery({
    queryKey: ['chat_daftar_lokasi'],
    queryFn: async () => {
      const res = await api.get('/lokasi');
      const data = res.data?.data || res.data || [];
      return Array.isArray(data) ? data : [];
    },
    staleTime: 60000,
  });

  // 1. Polling notifikasi unread tiap 30 detik
  const { data: notifData = [] } = useQuery({
    queryKey: ['header_notifikasi_unread', user?.role],
    queryFn: async () => {
      if (!user) return [];
      const res = await api.get('/notifikasi');
      const list = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      return list.filter((n) => !n.dibaca_pada);
    },
    enabled: Boolean(user),
    refetchInterval: 30000,
  });
  const unreadNotifCount = notifData.length;

  // 2. Kasus penggusuran aktif milik pengguna (untuk menu & notifikasi banner)
  const { data: userKasusList = [] } = useQuery({
    queryKey: ['header_user_kasus_aktif'],
    queryFn: async () => {
      if (user?.role !== 'pengguna') return [];
      const res = await api.get('/kasus/saya');
      const list = Array.isArray(res.data) ? res.data : [];
      return list.filter((k) => ['terbuka', 'diputuskan'].includes(k.status));
    },
    enabled: user?.role === 'pengguna',
    refetchInterval: 30000,
  });
  const openKasus = userKasusList[0];

  // 3. Counter pengajuan menunggu milik pengelola gedung
  const { data: pengelolaMenunggu = [] } = useQuery({
    queryKey: ['header_pengelola_menunggu'],
    queryFn: async () => {
      if (user?.role !== 'pengelola_gedung') return [];
      const res = await api.get('/pengelola/reservasi', { params: { status: 'menunggu' } });
      return res.data?.data || res.data || [];
    },
    enabled: user?.role === 'pengelola_gedung',
    refetchInterval: 30000,
  });
  const countMenunggu = pengelolaMenunggu.length;

  const kirimPesanCepat = async (msg) => {
    if (!msg.trim() || isBotTyping) return;
    setChatMessages((prev) => [...prev, { sender: 'user', text: msg }]);
    setIsBotTyping(true);
    try {
      const res = await api.post('/asisten-info/pesan', { pesan: msg, sesi: sessionId });
      const reply = res.data?.jawaban || res.data?.pesan || 'Terima kasih, pesan Anda telah diterima.';
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: reply,
          usulanLaporan: res.data?.usulan_laporan || null,
          laporanStatus: null,
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { sender: 'bot', text: 'Asisten sedang sibuk. Silakan coba sesaat lagi.' }
      ]);
    } finally {
      setIsBotTyping(false);
    }
  };

  const handleKonfirmasiLaporan = async (msgIdx, payload) => {
    setChatMessages((prev) =>
      prev.map((m, i) => (i === msgIdx ? { ...m, laporanStatus: 'sending' } : m))
    );
    try {
      const formData = new FormData();
      if (payload.lokasi_id) formData.append('lokasi_id', payload.lokasi_id);
      formData.append('ringkasan', payload.ringkasan);
      formData.append('isi', payload.isi);
      formData.append('konfirmasi', '1');
      formData.append('anonim', payload.anonim ? '1' : '0');
      if (payload.foto) formData.append('foto', payload.foto);

      await api.post('/laporan-fasilitas', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      qc.invalidateQueries({ queryKey: ['publik_beranda_lokasi'] });
      qc.invalidateQueries({ queryKey: ['manajemen_laporan_fasilitas'] });

      setChatMessages((prev) =>
        prev.map((m, i) => (i === msgIdx ? { ...m, laporanStatus: 'sent' } : m))
      );
    } catch {
      setChatMessages((prev) =>
        prev.map((m, i) => (i === msgIdx ? { ...m, laporanStatus: 'error' } : m))
      );
    }
  };

  const handleBatalLaporan = (msgIdx) => {
    setChatMessages((prev) =>
      prev.map((m, i) => (i === msgIdx ? { ...m, laporanStatus: 'cancelled' } : m))
    );
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isBotTyping) return;
    const msg = chatInput.trim();
    setChatInput('');
    await kirimPesanCepat(msg);
  };

  const navClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive
      ? 'bg-blue-600 text-white shadow-sm'
      : 'text-gray-600 hover:text-blue-600 hover:bg-blue-50'
    }`;

  // Menu items untuk GooeyNav berdasarkan role
  const menuItems = useMemo(() => {
    if (!user) {
      return [
        { label: 'Beranda', to: '/' },
        { label: 'Jadwal Publik', to: '/jadwal' },
      ];
    }
    if (user.role === 'pengguna') {
      const list = [
        { label: 'Dashboard', to: '/app' },
        { label: 'Pinjam Gedung', to: '/app/ajukan?jenis=gedung' },
        { label: 'Pinjam Ruangan', to: '/app/ajukan?jenis=ruangan' },
        { label: 'Riwayat Saya', to: '/app/reservasi' },
        { label: 'Lapor Fasilitas', to: '/app/lapor-fasilitas' },
      ];
      if (openKasus) {
        list.push({ label: `Negosiasi (${userKasusList.length})`, to: `/app/negosiasi/${openKasus.id}` });
      }
      list.push({
        label: unreadNotifCount > 0 ? `Notifikasi (${unreadNotifCount})` : 'Notifikasi',
        to: '/app/notifikasi',
      });
      return list;
    }
    if (user.role === 'pengelola_gedung') {
      return [
        { label: 'Dashboard', to: '/pengelola' },
        { label: countMenunggu > 0 ? `Pengajuan (${countMenunggu})` : 'Pengajuan', to: '/pengelola/pengajuan' },
        { label: 'Atur Jadwal', to: '/pengelola/atur-jadwal' },
        { label: 'Kasus', to: '/pengelola/kasus' },
        { label: 'Kerusakan', to: '/pengelola/laporan-fasilitas' },
        { label: 'Laporan', to: '/pengelola/laporan' },
      ];
    }
    if (user.role === 'pengelola_sistem') {
      return [
        { label: 'Dashboard', to: '/sistem' },
        { label: 'Akun', to: '/sistem/pengguna' },
        { label: 'Lokasi', to: '/sistem/lokasi' },
        { label: 'Penugasan', to: '/sistem/penugasan' },
        { label: 'Pengaturan', to: '/sistem/pengaturan' },
        { label: 'Log', to: '/sistem/log' },
        { label: 'Laporan', to: '/sistem/laporan' },
      ];
    }
    if (user.role === 'akademik') {
      return [
        { label: 'Dashboard', to: '/akademik' },
        { label: 'Upload Jadwal', to: '/akademik/upload' },
        { label: 'Jadwal Kuliah', to: '/akademik/jadwal' },
        { label: 'Kalender', to: '/jadwal' },
      ];
    }
    return [];
  }, [user, openKasus, userKasusList.length, unreadNotifCount, countMenunggu]);

  const activeNavIndex = useMemo(() => {
    const full = location.pathname + location.search;
    const exactIdx = menuItems.findIndex((item) => item.to === full);
    if (exactIdx !== -1) return exactIdx;
    const pathIdx = menuItems.findIndex((item) => item.to.split('?')[0] === location.pathname);
    if (pathIdx !== -1) return pathIdx;
    // Longest prefix match (ignoring root '/')
    let best = 0;
    let bestLen = -1;
    menuItems.forEach((item, idx) => {
      const base = item.to.split('?')[0];
      if (base !== '/' && location.pathname.startsWith(base) && base.length > bestLen) {
        best = idx;
        bestLen = base.length;
      }
    });
    return best;
  }, [menuItems, location.pathname, location.search]);

  return (
    <div className={`min-h-screen flex flex-col text-gray-800 ${sembunyiHeader ? 'bg-slate-50' : 'relative overflow-x-clip'}`}>
      <SmoothCursor />
      {/* Background: MotionGrid biru untuk semua dashboard setelah login; LightBackground untuk halaman non-landing lainnya */}
      {!sembunyiHeader && (
        user ? (
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
            <MotionGrid
              speed="14s"
              opacity={0.14}
              enableGlow={true}
              lineColor="37, 99, 235"
              backgroundColor="#eef2f6"
              glowGradient="radial-gradient(115% 50% at 50% 0%, rgba(37, 99, 235, 0.22) 0%, transparent 72%), radial-gradient(115% 50% at 50% 100%, rgba(59, 130, 246, 0.22) 0%, transparent 72%)"
              className="h-full w-full"
            />
          </div>
        ) : (
          <LightBackground className="fixed inset-0 z-0" />
        )
      )}

      {/* MAIN HEADER & NAVIGATION (disembunyikan di landing page / agar ScrollExpand full-screen) */}
      {!sembunyiHeader && (
        <header className="bg-white/85 backdrop-blur-xl border-b border-slate-200/70 sticky top-0 z-40 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16 gap-3">
              {/* Navigation Menus — GooeyNav (React Bits), tanpa scrollbar */}
              <nav className="hidden md:flex items-center overflow-visible">
                <GooeyNav
                  items={menuItems}
                  activeIndex={activeNavIndex}
                  theme="light"
                  color="#2563eb"
                  activeTextColor="#ffffff"
                  size="sm"
                  frame={true}
                  particleCount={12}
                  spread={48}
                  animationTime={500}
                  gooeyness={0.5}
                  wobble={0.45}
                  hoverEffect={true}
                  triggerOnHover={false}
                  onChange={(_, item) => {
                    if (item?.to) navigate(item.to);
                  }}
                />
              </nav>

              {/* Right Side / Auth actions */}
              <div className="flex items-center gap-3">
                {!user ? (
                  <div className="flex items-center gap-2">
                    <Link
                      to="/masuk"
                      className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-blue-600 transition"
                    >
                      Masuk
                    </Link>
                    <Link
                      to="/daftar"
                      className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition"
                    >
                      Daftar
                    </Link>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    {/* Lonceng Notifikasi (Semua Peran) */}
                    <motion.div whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 420, damping: 22 }}>
                      <Link
                        to="/notifikasi"
                        title="Notifikasi"
                        className="relative flex items-center justify-center w-9 h-9 text-slate-600 hover:text-blue-600 hover:bg-blue-50/80 rounded-xl transition"
                      >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
                        </svg>
                        {unreadNotifCount > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[17px] h-[17px] px-1 text-[9px] font-extrabold text-white bg-rose-600 rounded-full shadow-xs animate-pulse">
                            {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                          </span>
                        )}
                      </Link>
                    </motion.div>

                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-semibold text-slate-800 leading-tight">{user.name}</p>
                      <span className="text-[10px] font-medium uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {user.role.replace('_', ' ')}
                      </span>
                    </div>
                    <ClickSpark sparkColor="#f43f5e" sparkCount={6} sparkRadius={14} sparkSize={8} duration={340}>
                      <motion.button
                        onClick={logout}
                        whileTap={{ scale: 0.94 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                        className="px-3 py-1.5 text-xs font-medium text-rose-600 bg-rose-50/70 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors"
                      >
                        Keluar
                      </motion.button>
                    </ClickSpark>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Nav Bar */}
          <div className="md:hidden border-t border-white/60 px-4 py-2 bg-white/70 backdrop-blur-md overflow-x-auto flex gap-1 whitespace-nowrap">
            {!user && (
              <>
                <NavLink to="/" end className={navClass}>Beranda</NavLink>
                <NavLink to="/jadwal" className={navClass}>Jadwal</NavLink>
              </>
            )}
            {user?.role === 'pengguna' && (
              <>
                <NavLink to="/app" end className={navClass}>Dashboard</NavLink>
                <NavLink to="/app/ajukan?jenis=gedung" className={navClass}>Pinjam Gedung</NavLink>
                <NavLink to="/app/ajukan?jenis=ruangan" className={navClass}>Pinjam Ruangan</NavLink>
                <NavLink to="/app/reservasi" className={navClass}>Riwayat</NavLink>
                <NavLink to="/app/negosiasi/1" className={navClass}>Negosiasi</NavLink>
                <NavLink to="/app/notifikasi" className={navClass}>Notifikasi</NavLink>
              </>
            )}
            {user?.role === 'pengelola_gedung' && (
              <>
                <NavLink to="/pengelola" end className={navClass}>Dashboard</NavLink>
                <NavLink to="/pengelola/pengajuan" className={navClass}>Pengajuan</NavLink>
                <NavLink to="/pengelola/atur-jadwal" className={navClass}>Atur Jadwal</NavLink>
                <NavLink to="/pengelola/kasus" className={navClass}>Kasus</NavLink>
                <NavLink to="/pengelola/laporan" className={navClass}>Laporan</NavLink>
              </>
            )}
            {user?.role === 'pengelola_sistem' && (
              <>
                <NavLink to="/sistem" end className={navClass}>Dashboard</NavLink>
                <NavLink to="/sistem/pengguna" className={navClass}>Pengguna</NavLink>
                <NavLink to="/sistem/lokasi" className={navClass}>Lokasi</NavLink>
                <NavLink to="/sistem/penugasan" className={navClass}>Penugasan</NavLink>
                <NavLink to="/sistem/pengaturan" className={navClass}>Pengaturan</NavLink>
                <NavLink to="/sistem/log" className={navClass}>Log</NavLink>
              </>
            )}
            {user?.role === 'akademik' && (
              <>
                <NavLink to="/akademik" end className={navClass}>Dashboard</NavLink>
                <NavLink to="/akademik/upload" className={navClass}>Upload Jadwal</NavLink>
                <NavLink to="/akademik/jadwal" className={navClass}>Jadwal Kuliah</NavLink>
                <NavLink to="/jadwal" className={navClass}>Kalender</NavLink>
              </>
            )}
          </div>
        </header>
      )}

      {/* MAIN CONTENT CONTAINER */}
      <main className="relative z-10 flex-1 overflow-x-clip">
        {children}
      </main>

      {/* FLOATING AI ASSISTANT (ASISTEN INFORMASI) */}
      <div className="fixed bottom-6 right-6 z-50">
        <AnimatePresence mode="wait">
          {!showAssistant ? (
            <motion.div
              key="assistant-fab"
              initial={{ opacity: 0, scale: 0.85, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 12 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
            >
              <ClickSpark sparkColor="#38bdf8" sparkCount={8} sparkRadius={20} sparkSize={8} duration={360}>
                <motion.button
                  type="button"
                  onClick={() => setShowAssistant(true)}
                  whileHover={{ scale: 1.04, y: -2 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  className="group relative flex items-center gap-2.5 bg-gradient-to-r from-blue-600 via-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white pl-3.5 pr-4 py-3 rounded-full shadow-[0_12px_30px_-6px_rgba(37,99,235,0.65)] ring-4 ring-blue-500/20 hover:ring-blue-400/35 border border-white/25 font-semibold text-sm cursor-pointer"
                >
                  <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white/20">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-50" />
                    <svg className="relative w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </span>
                  <span className="tracking-tight">Asisten Informasi</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-white/20 text-blue-50">
                    AI
                  </span>
                </motion.button>
              </ClickSpark>
            </motion.div>
          ) : (
            <motion.div
              key="assistant-panel"
              style={{ transformOrigin: 'bottom right' }}
              initial={{ opacity: 0, scale: 0.86, y: 24, filter: 'blur(6px)' }}
              animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, scale: 0.88, y: 20, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-80 sm:w-96 overflow-hidden flex flex-col h-[440px]"
            >
              <div className="bg-gradient-to-r from-blue-600 via-blue-600 to-cyan-600 text-white px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-bold text-sm leading-tight">Asisten Informasi SMARTSPACE</h4>
                    <span className="text-[10px] text-blue-100 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 inline-block" />
                      Bantuan cepat jadwal &amp; aturan gedung
                    </span>
                  </div>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.1, rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                  onClick={() => setShowAssistant(false)}
                  className="text-white/90 hover:text-white hover:bg-white/15 w-7 h-7 rounded-lg flex items-center justify-center text-lg font-bold leading-none"
                >
                  ×
                </motion.button>
              </div>

              {/* Chat message history */}
              <div className="flex-1 p-3 overflow-y-auto space-y-2.5 bg-slate-50 text-xs">
                {chatMessages.map((m, idx) => (
                  <motion.div
                    key={idx}
                    initial={
                      m.sender === 'user'
                        ? { opacity: 0, x: 16, scale: 0.96 }
                        : { opacity: 0, y: 12, scale: 0.96, filter: 'blur(5px)' }
                    }
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' }}
                    transition={{
                      duration: m.sender === 'user' ? 0.22 : 0.42,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3 py-2 leading-relaxed whitespace-pre-line ${
                        m.sender === 'user'
                          ? 'bg-blue-600 text-white rounded-br-sm shadow-xs'
                          : 'bg-white border border-slate-200/90 text-slate-800 rounded-bl-sm shadow-xs'
                      }`}
                    >
                      {parseTeksRingkas(m.text).map((tok, i) => {
                        const content =
                          tok.type === 'bold' ? (
                            <strong className="font-semibold">{tok.value}</strong>
                          ) : tok.type === 'italic' ? (
                            <em className="italic">{tok.value}</em>
                          ) : (
                            tok.value
                          );
                        return m.sender === 'bot' ? (
                          <motion.span
                            key={i}
                            initial={{ opacity: 0, filter: 'blur(3px)' }}
                            animate={{ opacity: 1, filter: 'blur(0px)' }}
                            transition={{ duration: 0.32, delay: Math.min(i * 0.03, 0.25) }}
                          >
                            {content}
                          </motion.span>
                        ) : (
                          <React.Fragment key={i}>{content}</React.Fragment>
                        );
                      })}
                    </div>

                    {m.sender === 'bot' && m.usulanLaporan && (
                      <KartuKonfirmasiLaporan
                        usulan={m.usulanLaporan}
                        status={m.laporanStatus}
                        daftarLokasi={daftarLokasiChat}
                        onKonfirmasi={(payload) => handleKonfirmasiLaporan(idx, payload)}
                        onBatal={() => handleBatalLaporan(idx)}
                      />
                    )}
                  </motion.div>
                ))}
                <AnimatePresence>
                  {isBotTyping && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="flex justify-start"
                    >
                      <div className="bg-white border border-slate-200 text-slate-500 rounded-2xl rounded-bl-sm px-3 py-2 text-xs italic shadow-sm flex items-center gap-1.5">
                        {[0, 0.15, 0.3].map((d, idxDot) => (
                          <motion.span
                            key={idxDot}
                            animate={{ y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
                            transition={{ duration: 0.75, repeat: Infinity, delay: d, ease: 'easeInOut' }}
                            className="inline-block w-1.5 h-1.5 bg-blue-600 rounded-full"
                          />
                        ))}
                        <span className="ml-1 text-[11px]">Asisten sedang menjawab...</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div ref={chatEndRef} />
              </div>

              {/* Input form */}
              <div className="border-t border-slate-200 bg-white p-2.5 space-y-1.5">
                <div className="flex flex-wrap gap-1">
                  {(user?.role === 'pengelola_gedung'
                    ? ['Cara ACC pengajuan?', 'Cara daftarkan acara kampus?', 'Cara cek kerusakan?']
                    : user?.role === 'akademik'
                    ? ['Cara upload jadwal Excel?', 'Jika jadwal bentrok?', 'Cara cek jadwal aktif?']
                    : user?.role === 'pengelola_sistem'
                    ? ['Cara tugaskan pengelola?', 'Cara tambah gedung/ruangan?', 'Cara kelola akun?']
                    : user?.role === 'pengguna'
                    ? ['Bedanya Rutin & Event?', 'Cara lapor fasilitas?', 'Gedung kosong hari ini?']
                    : ['Kapasitas GSG?', 'Syarat pinjam gedung?', 'Gedung kosong hari ini?']
                  ).map((q) => (
                    <motion.button
                      key={q}
                      type="button"
                      disabled={isBotTyping}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => kirimPesanCepat(q)}
                      className="text-[10px] bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 px-2.5 py-1 rounded-full border border-slate-200 transition"
                    >
                      {q}
                    </motion.button>
                  ))}
                </div>
                {user?.role !== 'pengelola_gedung' && user?.role !== 'pengelola_sistem' && (
                  <a
                    href="https://wa.me/62895336819200?text=Halo%20Pengelola%20SMARTSPACE,%20saya%20ingin%20berkonsultasi%20mengenai%20fasilitas%20gedung%20kampus."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100/80 py-1 px-2.5 rounded-lg border border-emerald-200 transition"
                  >
                    Hubungi Pengelola via WhatsApp
                  </a>
                )}
                <form onSubmit={handleSendChat} className="flex gap-1.5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Tanyakan jadwal, kapasitas, atau aturan..."
                    disabled={isBotTyping}
                    className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-60"
                  />
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.94 }}
                    disabled={isBotTyping || !chatInput.trim()}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3.5 py-2 rounded-lg text-xs font-semibold transition"
                  >
                    Kirim
                  </motion.button>
                </form>
                <div className="text-[10px] text-slate-400 text-center">
                  Percakapan publik tersimpan maksimal 30 hari.
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* FOOTER */}
      <footer className="relative z-10 bg-white/85 backdrop-blur-md border-t border-white/60 py-6 text-center text-xs text-slate-600">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>2026 SMARTSPACE AI — Sistem Peminjaman Gedung &amp; Ruangan Cerdas</p>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Privasi &amp; Aturan</span>
            <span>•</span>
            <span>Kontrak Data Bisnis</span>
            <span>•</span>
            <span>Zona Waktu Asia/Jakarta</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

function KartuKonfirmasiLaporan({ usulan, status, daftarLokasi, onKonfirmasi, onBatal }) {
  const [lokasiId, setLokasiId] = useState(usulan.lokasi_id || '');
  const [ringkasan, setRingkasan] = useState(
    `[${(usulan.kategori || 'fasilitas').replace(/_/g, ' ').toUpperCase()}] ${String(usulan.deskripsi_kerusakan || '').slice(0, 80)}`
  );
  const [isi, setIsi] = useState(usulan.deskripsi_kerusakan || '');
  const [anonim, setAnonim] = useState(false);
  const [foto, setFoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const handleFotoChange = (e) => {
    const f = e.target.files?.[0] || null;
    setFoto(f);
    if (f) {
      setPreviewUrl(URL.createObjectURL(f));
    } else {
      setPreviewUrl('');
    }
  };

  if (status === 'cancelled') {
    return (
      <div className="mt-1.5 bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-500">
        Pengiriman laporan dibatalkan.
      </div>
    );
  }

  if (status === 'sent') {
    return (
      <div className="mt-1.5 w-[92%] bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-[11px] text-emerald-800 space-y-0.5">
        <p className="font-bold"> Laporan Terkirim &amp; Terintegrasi AI</p>
        <p className="text-emerald-700">Deskripsi fasilitas ruangan/gedung telah diperbarui dan diteruskan ke pengelola.</p>
      </div>
    );
  }

  return (
    <div className="mt-1.5 w-[92%] bg-amber-50/90 border border-amber-200 rounded-xl p-2.5 text-[11px] space-y-2 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-amber-900">Konfirmasi Laporan Fasilitas</span>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Lokasi:</label>
        <select
          value={lokasiId}
          onChange={(e) => setLokasiId(e.target.value)}
          className="w-full bg-white border border-amber-200 rounded-lg px-2 py-1 text-[11px] text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
        >
          <option value="">-- Umum / Belum spesifik --</option>
          {daftarLokasi.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nama} ({l.jenis})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Ringkasan:</label>
        <input
          type="text"
          value={ringkasan}
          onChange={(e) => setRingkasan(e.target.value.slice(0, 200))}
          className="w-full bg-white border border-amber-200 rounded-lg px-2 py-1 text-[11px] text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
        />
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Detail Keluhan:</label>
        <textarea
          rows={2}
          value={isi}
          onChange={(e) => setIsi(e.target.value.slice(0, 2000))}
          className="w-full bg-white border border-amber-200 rounded-lg px-2 py-1 text-[11px] text-slate-800 resize-none focus:outline-none focus:ring-1 focus:ring-amber-500"
        />
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Foto / Kamera (opsional):</label>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFotoChange}
          className="w-full text-[10px] text-slate-600 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-amber-100 file:text-amber-800 hover:file:bg-amber-200"
        />
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Preview foto kerusakan"
            className="mt-1.5 h-20 w-full object-cover rounded-lg border border-amber-200"
          />
        )}
      </div>

      <label className="flex items-center gap-1.5 text-[10px] text-slate-600 cursor-pointer">
        <input
          type="checkbox"
          checked={anonim}
          onChange={(e) => setAnonim(e.target.checked)}
          className="rounded border-slate-300"
        />
        <span>Kirim sebagai anonim</span>
      </label>

      {status === 'error' && (
        <p className="text-[10px] text-rose-600 font-semibold">Gagal mengirim laporan. Periksa kembali isian Anda.</p>
      )}

      <div className="flex items-center gap-1.5 pt-0.5">
        <button
          type="button"
          disabled={status === 'sending' || !ringkasan.trim() || !isi.trim()}
          onClick={() => onKonfirmasi({ lokasi_id: lokasiId || null, ringkasan, isi, anonim, foto })}
          className="flex-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold py-1.5 px-2 rounded-lg text-[11px] transition"
        >
          {status === 'sending' ? 'Memproses AI...' : ' Konfirmasi Kirim'}
        </button>
        <button
          type="button"
          disabled={status === 'sending'}
          onClick={onBatal}
          className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[11px] font-medium transition"
        >
          Batal
        </button>
      </div>
    </div>
  );
}

export default Layout;
