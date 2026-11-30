import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '../../api/klien.js';
import PageWrapper from '../../components/PageWrapper.jsx';

const StatCard = ({ label, value, colorCls, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] }}
    className={`${colorCls} rounded-2xl p-5 border text-center`}
  >
    <p className="text-3xl font-black leading-none">{value}</p>
    <p className="text-xs font-semibold mt-1.5 opacity-80">{label}</p>
  </motion.div>
);

export default function SistemDashboard() {
  const { data: ringkasan = {}, isLoading: loadingRingkasan } = useQuery({
    queryKey: ['sistem_ringkasan'],
    queryFn: async () => {
      const res = await api.get('/laporan/ringkasan');
      return res.data || {};
    },
  });

  const { data: gedungTanpa = [], isLoading: loadingTanpa } = useQuery({
    queryKey: ['sistem_gedung_tanpa_pengelola'],
    queryFn: async () => {
      const res = await api.get('/sistem/gedung-tanpa-pengelola');
      return res.data?.data || res.data || [];
    },
  });

  const jumlahTanpaPengelola = Array.isArray(gedungTanpa) ? gedungTanpa.length : 0;

  const statCards = [
    { label: 'Total Gedung', value: loadingRingkasan ? '…' : (ringkasan.total_gedung ?? '—'), colorCls: 'bg-blue-50 text-blue-900 border-blue-200',       delay: 0.05 },
    { label: 'Total Ruangan', value: loadingRingkasan ? '…' : (ringkasan.total_ruangan ?? '—'), colorCls: 'bg-indigo-50 text-indigo-900 border-indigo-200', delay: 0.1  },
    { label: 'Reservasi Aktif', value: loadingRingkasan ? '…' : (ringkasan.total_reservasi_aktif ?? ringkasan.total_reservasi ?? '—'), colorCls: 'bg-amber-50 text-amber-900 border-amber-200', delay: 0.15 },
    { label: 'Disetujui', value: loadingRingkasan ? '…' : (ringkasan.total_disetujui ?? '—'), colorCls: 'bg-emerald-50 text-emerald-900 border-emerald-200', delay: 0.2  },
  ];

  const menuItems = [
    { label: 'Data Pengguna',       desc: 'Peran & Status',        to: '/sistem/pengguna',              icon: '' },
    { label: 'Lokasi & Fasilitas',  desc: 'Gedung & Ruangan',      to: '/sistem/lokasi',                icon: '' },
    { label: 'Penugasan Pengelola', desc: 'SK Penugasan Gedung',   to: '/sistem/penugasan',             icon: '' },
    { label: 'Pengaturan Sistem',   desc: 'WhatsApp & Kebijakan',  to: '/sistem/pengaturan',            icon: '' },
    { label: 'Audit Log',           desc: 'Aktivitas & Akses',     to: '/sistem/log',                   icon: '' },
    { label: 'Tanpa Pengelola',     desc: 'Antrean Darurat',       to: '/sistem/gedung-tanpa-pengelola', icon: '' },
  ];

  return (
    <PageWrapper>
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22,1,0.36,1] }}
        >
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
            <span className="text-[11px] font-bold text-indigo-500 uppercase tracking-widest">
              ADMIN SISTEM · POLINELA
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Dashboard Sistem
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Pemantauan infrastruktur, peran pengguna, dan tata kelola gedung kampus.
          </p>
        </motion.div>

        {/* Alert Banner */}
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08, duration: 0.35 }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {jumlahTanpaPengelola > 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                
                <div>
                  <p className="font-bold text-amber-900 text-sm">{jumlahTanpaPengelola} Gedung Tanpa Pengelola</p>
                  <p className="text-xs text-amber-700">Perlu penugasan agar permohonan dapat diverifikasi.</p>
                </div>
              </div>
              <Link
                to="/sistem/gedung-tanpa-pengelola"
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition"
              >
                Lihat →
              </Link>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-emerald-800">
              
              <span className="font-semibold text-sm">Semua gedung telah memiliki penugasan pengelola resmi.</span>
            </div>
          )}

          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              
              <div>
                <p className="font-bold text-indigo-900 text-sm">Kelola Akun &amp; Hak Akses</p>
                <p className="text-xs text-indigo-700">Audit peran mahasiswa, pengelola, dan staf akademik.</p>
              </div>
            </div>
            <Link
              to="/sistem/pengguna"
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold whitespace-nowrap transition"
            >
              Kelola →
            </Link>
          </div>
        </motion.div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {statCards.map((c) => <StatCard key={c.label} {...c} />)}
        </div>

        {/* Menu Navigasi */}
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
            Menu Konfigurasi &amp; Audit
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {menuItems.map((s, i) => (
              <motion.div
                key={s.to}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05, duration: 0.28 }}
              >
                <Link
                  to={s.to}
                  className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-sm p-4 hover:shadow-md hover:border-blue-300 transition flex flex-col items-center text-center group w-full"
                >
                      <p className="text-xs font-bold text-slate-800">{s.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{s.desc}</p>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
