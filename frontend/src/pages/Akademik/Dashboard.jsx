import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '../../api/klien.js';
import PageWrapper from '../../components/PageWrapper.jsx';

const fmtTgl = (iso) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return iso; }
};

const StatCard = ({ label, value, sub, icon, colorCls, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.38, delay, ease: [0.22, 1, 0.36, 1] }}
    className={`${colorCls} rounded-2xl p-5 border flex items-center gap-4`}
  >
    <span className="text-2xl">{icon}</span>
    <div>
      <p className="text-3xl font-black leading-none">{value}</p>
      <p className="text-xs font-semibold mt-1 opacity-80">{label}</p>
      {sub && <p className="text-[10px] opacity-60 mt-0.5">{sub}</p>}
    </div>
  </motion.div>
);

export default function AkademikDashboard() {
  const { data: periods = [], isLoading: loadingPeriods } = useQuery({
    queryKey: ['akademik_periods'],
    queryFn: async () => {
      const res = await api.get('/akademik/periods');
      return res.data || [];
    },
  });

  const { data: uploads = [], isLoading: loadingUploads } = useQuery({
    queryKey: ['akademik_uploads'],
    queryFn: async () => {
      const res = await api.get('/akademik/upload');
      return res.data || [];
    },
  });

  const activePeriod = periods[0] || null;

  const { data: activeSchedules = [], isLoading: loadingSchedules } = useQuery({
    queryKey: ['akademik_schedules', activePeriod?.id],
    enabled: !!activePeriod?.id,
    queryFn: async () => {
      const res = await api.get(`/akademik/schedule/${activePeriod.id}`);
      return res.data || [];
    },
  });

  const statCards = [
    {
      label: 'Periode Aktif',
      value: activePeriod ? `TA ${activePeriod.tahun_ajaran}` : '—',
      sub: activePeriod ? `Semester ${activePeriod.semester}` : loadingPeriods ? 'Memuat...' : 'Belum ada',
      icon: null,
      colorCls: 'bg-blue-50 text-blue-900 border-blue-200',
      delay: 0.05,
    },
    {
      label: 'Jadwal Aktif',
      value: loadingSchedules ? '…' : activeSchedules.length,
      sub: 'Sesi perkuliahan mengunci ruangan',
      icon: null,
      colorCls: 'bg-emerald-50 text-emerald-900 border-emerald-200',
      delay: 0.1,
    },
    {
      label: 'Total Upload',
      value: loadingUploads ? '…' : uploads.length,
      sub: 'Datasheet CSV/Excel diproses',
      icon: null,
      colorCls: 'bg-indigo-50 text-indigo-900 border-indigo-200',
      delay: 0.15,
    },
  ];

  const quickActions = [
    {
      to: '/akademik/upload',
      icon: null,
      label: 'Upload Jadwal',
      desc: 'Unggah datasheet CSV baru',
      color: 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/20',
      primary: true,
    },
    {
      to: '/akademik/jadwal',
      icon: null,
      label: 'Lihat Jadwal',
      desc: 'Jadwal kuliah periode aktif',
      color: 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200',
      primary: false,
    },
    {
      to: '/jadwal',
      icon: null,
      label: 'Kalender Publik',
      desc: 'Kalender terbuka mahasiswa',
      color: 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200',
      primary: false,
    },
  ];

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22,1,0.36,1] }}
        >
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-[11px] font-bold text-blue-500 uppercase tracking-widest">
              BAAK · PORTAL AKADEMIK
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Penjadwalan &amp; Alokasi Ruangan
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-xl">
            Unggah datasheet jadwal perkuliahan. Ruangan yang dialokasikan otomatis terkunci di SMARTSPACE
            dan mencegah bentrok peminjaman mahasiswa.
          </p>
        </motion.div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3">
          {quickActions.map((a, i) => (
            <motion.div
              key={a.to}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07, duration: 0.3 }}
            >
              <Link
                to={a.to}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition ${a.color}`}
              >
                <span>{a.icon}</span>
                {a.label}
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {statCards.map((c) => <StatCard key={c.label} {...c} />)}
        </div>

        {/* Upload History Table */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Riwayat Pengunggahan Datasheet</h2>
              <p className="text-xs text-slate-400 mt-0.5">File CSV/Excel yang telah diunggah ke sistem</p>
            </div>
            <Link
              to="/akademik/upload"
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              + Unggah Berkas Baru
            </Link>
          </div>

          {loadingUploads ? (
            <div className="py-12 text-center text-slate-400 text-sm">Memuat riwayat unggahan...</div>
          ) : uploads.length === 0 ? (
            <div className="py-14 px-4 text-center">
              
              <h3 className="text-sm font-bold text-slate-700">Belum ada datasheet yang diunggah</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Silakan unggah jadwal perkuliahan semester dalam format CSV untuk mengunci slot ruangan perkuliahan.
              </p>
              <Link
                to="/akademik/upload"
                className="mt-4 inline-block px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
              >
                Mulai Upload Jadwal
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200/70">
                  <tr>
                    <th className="py-3 px-4">Waktu Unggah</th>
                    <th className="py-3 px-4">Nama Berkas</th>
                    <th className="py-3 px-4">Program Studi</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {uploads.map((up, i) => {
                    const isActive = up.status === 'active';
                    const isFailed = up.status === 'failed';
                    return (
                      <motion.tr
                        key={up.id}
                        initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.04, duration: 0.28 }}
                        className="hover:bg-slate-50/70 transition"
                      >
                        <td className="py-3 px-4 font-mono text-slate-500">{fmtTgl(up.created_at)}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          <div className="flex items-center gap-2">
                            <span>{up.file_path ? up.file_path.split('/').pop() : 'datasheet.csv'}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {up.study_program_id ? 'Prodi Terdaftar' : 'Semua Prodi'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : isFailed
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isActive ? 'Aktif' : isFailed ? 'Gagal Validasi' : up.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Link
                            to="/akademik/jadwal"
                            className="text-blue-600 hover:text-blue-800 font-semibold"
                          >
                            Lihat Jadwal →
                          </Link>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
