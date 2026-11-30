import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '../../api/klien.js';
import { formatFasilitas } from '../../utils/format.js';
import PageWrapper from '../../components/PageWrapper.jsx';

const statusBadge = (status) => {
  const map = {
    menunggu:  'bg-amber-100 text-amber-800 border-amber-200',
    disetujui: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    ditolak:   'bg-rose-100 text-rose-800 border-rose-200',
    tergusur:  'bg-red-100 text-red-800 border-red-300 font-bold',
  };
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border capitalize ${
        map[status?.toLowerCase()] || 'bg-slate-100 text-slate-700'
      }`}
    >
      {status || 'Menunggu'}
    </span>
  );
};

const StatCard = ({ label, value, icon, colorCls, delay }) => (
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
    </div>
  </motion.div>
);

export default function PengelolaDashboard() {
  const { data: listLokasi = [] } = useQuery({
    queryKey: ['pengelola_dashboard_lokasi'],
    queryFn: async () => {
      const res = await api.get('/pengelola/lokasi');
      const data = res.data?.gedung_dikelola || res.data?.lokasi_dikelola || res.data?.data || res.data || [];
      return Array.isArray(data) ? data : [];
    },
  });

  const { data: listMenunggu = [] } = useQuery({
    queryKey: ['pengelola_dashboard_menunggu'],
    queryFn: async () => {
      const res = await api.get('/pengelola/reservasi', { params: { status: 'menunggu' } });
      return res.data?.data || res.data || [];
    },
  });

  const { data: listKasus = [] } = useQuery({
    queryKey: ['pengelola_dashboard_kasus'],
    queryFn: async () => {
      const res = await api.get('/pengelola/kasus', { params: { status: 'terbuka' } });
      return res.data?.data || res.data || [];
    },
  });

  const { data: listDisetujui = [] } = useQuery({
    queryKey: ['pengelola_dashboard_disetujui'],
    queryFn: async () => {
      const res = await api.get('/pengelola/reservasi', { params: { status: 'disetujui' } });
      return res.data?.data || res.data || [];
    },
  });

  const statCards = [
    { label: 'Menunggu Persetujuan', value: listMenunggu.length,  icon: '', colorCls: 'bg-amber-50 text-amber-900 border-amber-200',   delay: 0.05 },
    { label: 'Kasus Negosiasi',      value: listKasus.length,     icon: '', colorCls: 'bg-rose-50 text-rose-900 border-rose-200',       delay: 0.1  },
    { label: 'Peminjaman Disetujui', value: listDisetujui.length, icon: '', colorCls: 'bg-emerald-50 text-emerald-900 border-emerald-200', delay: 0.15 },
    { label: 'Gedung Dikelola',      value: listLokasi.length,    icon: '', colorCls: 'bg-blue-50 text-blue-900 border-blue-200',        delay: 0.2  },
  ];

  const recentList = [...listMenunggu, ...listDisetujui].slice(0, 6);

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22,1,0.36,1] }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-[11px] font-bold text-blue-500 uppercase tracking-widest">
                PENGELOLA RESERVASI · POLINELA
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Dashboard Pengelola
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Verifikasi pengajuan peminjaman gedung &amp; kelola jadwal kampus.
            </p>
          </div>
          <Link
            to="/pengelola/pengajuan"
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-sm shadow-blue-500/20 transition w-fit"
          >
            Lihat Semua Pengajuan ({listMenunggu.length}) →
          </Link>
        </motion.div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((c) => <StatCard key={c.label} {...c} />)}
        </div>

        {/* Antrean Terbaru */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-800">Permohonan Perlu Verifikasi</h2>
              <p className="text-xs text-slate-400 mt-0.5">Pengajuan terbaru yang masuk ke meja Anda</p>
            </div>
            <Link to="/pengelola/pengajuan" className="text-xs text-blue-600 hover:underline font-semibold">
              Buka Antrean Lengkap →
            </Link>
          </div>

          {recentList.length === 0 ? (
            <div className="py-14 text-center text-slate-400 text-sm">
              
              <p>Belum ada permohonan reservasi yang masuk.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-100">
                    <th className="py-3 px-4 text-left">Kode</th>
                    <th className="py-3 px-4 text-left">Pemohon</th>
                    <th className="py-3 px-4 text-left">Gedung</th>
                    <th className="py-3 px-4 text-left">Jadwal</th>
                    <th className="py-3 px-4 text-left">Status</th>
                    <th className="py-3 px-4 text-left">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {recentList.map((row, i) => (
                    <motion.tr
                      key={row.id}
                      initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05, duration: 0.3 }}
                      className="hover:bg-slate-50/70 transition"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-blue-600">
                        {row.kode || row.id?.slice(0, 8)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800">{row.pemohon || row.pengguna?.nama || '-'}</p>
                        <p className="text-[10px] text-slate-400">{row.organisasi || row.pengguna?.organisasi || '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-semibold">
                        {row.gedung || row.lokasi?.nama || '-'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {row.mulai
                          ? new Date(row.mulai).toLocaleDateString('id-ID', {
                              day: 'numeric', month: 'short', year: 'numeric',
                            })
                          : '-'}
                      </td>
                      <td className="py-3 px-4">{statusBadge(row.status)}</td>
                      <td className="py-3 px-4">
                        <Link
                          to={`/pengelola/pengajuan/${row.id}`}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition inline-block"
                        >
                          Periksa →
                        </Link>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Gedung yang Dikelola */}
        {listLokasi.length > 0 && (
          <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-slate-200/80 p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-800">Gedung yang Anda Kelola</h2>
                <p className="text-xs text-slate-400 mt-0.5">Semua permohonan gedung berikut masuk ke meja persetujuan Anda.</p>
              </div>
              <Link to="/pengelola/atur-jadwal" className="text-xs text-blue-600 hover:underline font-semibold">
                Atur Jadwal →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {listLokasi.map((g, i) => (
                <motion.div
                  key={g.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06, duration: 0.3 }}
                  className="border border-slate-200 rounded-2xl p-4 flex flex-col justify-between hover:border-blue-300 hover:shadow-sm transition bg-slate-50/50"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      
                      <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                        Gedung Resmi
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm">{g.nama}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Kapasitas: <span className="font-semibold text-slate-700">{g.kapasitas} orang</span>
                    </p>
                    {formatFasilitas(g.fasilitas) && (
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{formatFasilitas(g.fasilitas)}</p>
                    )}
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between">
                    <span className="text-[10px] text-emerald-700 font-semibold"> Penugasan Aktif</span>
                    <Link to="/pengelola/atur-jadwal" className="text-xs font-semibold text-blue-600 hover:underline">
                      Jadwal →
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PageWrapper>
  );
}
