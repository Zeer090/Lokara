import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useAuth } from '../../auth/AuthProvider.jsx';
import api from '../../api/klien.js';
import PageWrapper from '../../components/PageWrapper.jsx';

const fmtTgl = (iso) => {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  });
};

const STATUS_CFG = {
  menunggu:   { cls: 'bg-amber-100 text-amber-700 border-amber-200',   dot: 'bg-amber-500',   label: 'Menunggu' },
  disetujui:  { cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', label: 'Disetujui' },
  ditolak:    { cls: 'bg-rose-100 text-rose-700 border-rose-200',       dot: 'bg-rose-500',    label: 'Ditolak' },
  dibatalkan: { cls: 'bg-slate-100 text-slate-500 border-slate-200',    dot: 'bg-slate-400',   label: 'Dibatalkan' },
  tergusur:   { cls: 'bg-red-100 text-red-700 border-red-200 font-bold', dot: 'bg-red-500',    label: 'Tergusur' },
  selesai:    { cls: 'bg-blue-100 text-blue-700 border-blue-200',       dot: 'bg-blue-500',    label: 'Selesai' },
};

const StatCard = ({ label, value, icon, color, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay, ease: [0.22,1,0.36,1] }}
    className={`${color} rounded-2xl p-5 flex items-center gap-4 border`}
  >
    
    <div>
      <p className="text-3xl font-black leading-none">{value}</p>
      <p className="text-xs font-semibold mt-1 opacity-80">{label}</p>
    </div>
  </motion.div>
);

export default function UserDashboard() {
  const { user } = useAuth();

  const { data: riwayatData } = useQuery({
    queryKey: ['reservasi_saya_dashboard'],
    queryFn: async () => { const res = await api.get('/reservasi/saya'); return res.data?.data || res.data || []; },
  });

  const { data: kasusData } = useQuery({
    queryKey: ['kasus_saya'],
    queryFn: async () => { const res = await api.get('/kasus/saya'); return Array.isArray(res.data) ? res.data : []; },
  });

  const reservasiTerbaru = Array.isArray(riwayatData) ? riwayatData.slice(0, 5) : [];
  const kasusAktif = Array.isArray(kasusData) ? kasusData.filter(k => ['terbuka','diputuskan'].includes(k.status)) : [];
  const stats = [
    { label: 'Disetujui',   value: reservasiTerbaru.filter(r => r.status === 'disetujui').length,  icon: '', color: 'bg-emerald-50 text-emerald-800 border-emerald-100', delay: 0.05 },
    { label: 'Menunggu',    value: reservasiTerbaru.filter(r => r.status === 'menunggu').length,    icon: '', color: 'bg-amber-50 text-amber-800 border-amber-100',    delay: 0.1  },
    { label: 'Selesai',     value: reservasiTerbaru.filter(r => r.status === 'selesai').length,     icon: '', color: 'bg-blue-50 text-blue-800 border-blue-100',       delay: 0.15 },
  ];

  return (
    <PageWrapper>
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Kasus alert */}
        {kasusAktif.map(k => (
          <motion.div key={k.id}
            initial={{ opacity:0, y:-10 }} animate={{ opacity:1, y:0 }}
            className="bg-red-50 border border-red-200 rounded-2xl p-4 flex justify-between items-start gap-4 shadow-sm"
          >
            <div className="flex gap-3 items-start">
              
              <div>
                <p className="font-bold text-red-800 text-sm">Reservasi Anda Digusur</p>
                <p className="text-xs text-red-600 mt-0.5">{String(k.alasan_penggusuran || k.alasan || 'Diberikan oleh pengelola.').slice(0,120)}</p>
              </div>
            </div>
            <Link to={`/app/negosiasi/${k.id}`} className="shrink-0 bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-2 rounded-xl font-bold transition">
              Negosiasi →
            </Link>
          </motion.div>
        ))}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Halo, {user?.nama?.split(' ')[0] || 'Pengguna'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">Kelola reservasi gedung &amp; ruangan Anda.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/app/ajukan" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition shadow-sm shadow-blue-500/20">
              + Ajukan Reservasi
            </Link>
            <Link to="/app/reservasi" className="border border-slate-200 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl font-semibold text-sm transition">
              Riwayat
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {stats.map(s => <StatCard key={s.label} {...s} />)}
        </div>

        {/* Reservasi Terbaru */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 overflow-hidden">
          <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100">
            <h2 className="font-bold text-slate-800">Reservasi Terbaru</h2>
            <Link to="/app/reservasi" className="text-xs text-blue-600 font-semibold hover:underline">Lihat semua →</Link>
          </div>

          {reservasiTerbaru.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              
              <p className="text-sm font-medium">Belum ada reservasi.</p>
              <Link to="/app/ajukan" className="mt-3 inline-block text-xs text-blue-600 font-semibold hover:underline">Ajukan sekarang →</Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {reservasiTerbaru.map((r, i) => {
                const cfg = STATUS_CFG[r.status] || STATUS_CFG.menunggu;
                return (
                  <motion.div key={r.id}
                    initial={{ opacity:0, x:-8 }} animate={{ opacity:1, x:0 }}
                    transition={{ delay: i*0.05, duration:0.3 }}
                    className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-slate-50/60 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dot}`} />
                      <div className="min-w-0">
                        <Link to={`/app/reservasi/${r.id}`} className="text-sm font-semibold text-slate-800 hover:text-blue-600 truncate block">
                          {r.lokasi?.nama || r.gedung || '-'}
                        </Link>
                        <p className="text-xs text-slate-400 mt-0.5">{fmtTgl(r.mulai)}</p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${cfg.cls}`}>{cfg.label}</span>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { to: '/app/ajukan',    icon: '', label: 'Ajukan',    color: 'bg-blue-50 hover:bg-blue-100 text-blue-800'      },
            { to: '/app/reservasi', icon: '', label: 'Riwayat',   color: 'bg-slate-50 hover:bg-slate-100 text-slate-800'   },
            { to: '/app/notifikasi',icon: '', label: 'Notifikasi',color: 'bg-amber-50 hover:bg-amber-100 text-amber-800'   },
            { to: '/jadwal',        icon: '', label: 'Jadwal',    color: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800' },
          ].map(item => (
            <Link key={item.to} to={item.to}
              className={`${item.color} rounded-2xl p-4 flex flex-col items-center gap-2 text-center transition font-semibold text-xs border border-transparent`}
            >
              <span className="text-2xl">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </PageWrapper>
  );
}
