import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import api from '../../api/klien.js';
import PageWrapper from '../../components/PageWrapper.jsx';
import { useToast } from '../../components/Toast.jsx';

const STATUS_BADGE = {
  baru: { label: 'Baru', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  diproses: { label: 'Diproses', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  selesai: { label: 'Selesai', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ditolak: { label: 'Ditolak', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const fmtTanggal = (iso) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

export default function LaporFasilitas() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [lokasiId, setLokasiId] = useState('');
  const [ringkasan, setRingkasan] = useState('');
  const [isi, setIsi] = useState('');
  const [anonim, setAnonim] = useState(false);
  const [foto, setFoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: daftarLokasi = [] } = useQuery({
    queryKey: ['lokasi'],
    queryFn: async () => {
      const res = await api.get('/lokasi');
      return res.data?.data || res.data || [];
    },
  });

  const { data: riwayatData, isLoading: loadingRiwayat } = useQuery({
    queryKey: ['laporan_fasilitas_saya'],
    queryFn: async () => {
      const res = await api.get('/laporan-fasilitas/saya');
      return res.data?.data || [];
    },
  });

  const riwayat = Array.isArray(riwayatData) ? riwayatData : [];

  const handleFotoChange = (e) => {
    const file = e.target.files?.[0] || null;
    setFoto(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!lokasiId) {
      toast.error('Silakan pilih gedung atau ruangan terlebih dahulu.');
      return;
    }
    if (!ringkasan.trim() || !isi.trim()) {
      toast.error('Ringkasan dan detail keluhan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('lokasi_id', lokasiId);
      formData.append('ringkasan', ringkasan.trim());
      formData.append('isi', isi.trim());
      formData.append('konfirmasi', '1');
      formData.append('anonim', anonim ? '1' : '0');
      if (foto) {
        formData.append('foto', foto);
      }

      const res = await api.post('/laporan-fasilitas', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(
        res.data?.pesan || 'Laporan kerusakan fasilitas berhasil dikirim dan diteruskan ke pengelola.'
      );
      setLokasiId('');
      setRingkasan('');
      setIsi('');
      setAnonim(false);
      setFoto(null);
      setPreviewUrl('');
      qc.invalidateQueries({ queryKey: ['laporan_fasilitas_saya'] });
      qc.invalidateQueries({ queryKey: ['manajemen_laporan_fasilitas'] });
    } catch (err) {
      toast.error(
        err.response?.data?.galat ||
          err.response?.data?.message ||
          'Gagal mengirim laporan fasilitas.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageWrapper>
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Lapor Kerusakan Fasilitas
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Laporkan kendala AC, proyektor, listrik, atau fasilitas gedung/ruangan agar segera ditangani pengelola.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-700">
            <span>Terintegrasi AI Deteksi Fasilitas</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Laporan (5 kolom) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6"
          >
            <h2 className="text-base font-bold text-slate-900 mb-4">Buat Laporan Baru</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Lokasi Gedung / Ruangan <span className="text-rose-500">*</span>
                </label>
                <select
                  value={lokasiId}
                  onChange={(e) => setLokasiId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">-- Pilih Gedung / Ruangan --</option>
                  {daftarLokasi.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nama} ({l.jenis === 'gedung' ? 'Gedung' : 'Ruangan'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Ringkasan Masalah <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={ringkasan}
                  onChange={(e) => setRingkasan(e.target.value)}
                  placeholder="Contoh: AC tidak dingin / Proyektor tidak menyala"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Detail Keluhan <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder="Jelaskan kondisi kerusakan secara singkat agar teknisi mudah memeriksa..."
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Foto Kerusakan / Kamera <span className="text-slate-400 font-normal">(opsional, maks. 5 MB)</span>
                </label>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFotoChange}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {previewUrl && (
                  <div className="mt-2.5 relative">
                    <img
                      src={previewUrl}
                      alt="Preview foto kerusakan"
                      className="h-40 w-full object-cover rounded-xl border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setFoto(null);
                        setPreviewUrl('');
                      }}
                      className="mt-1.5 text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Hapus Foto
                    </button>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={anonim}
                  onChange={(e) => setAnonim(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Kirim sebagai laporan anonim (identitas pelapor tidak ditampilkan)</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white rounded-xl text-sm font-semibold shadow-sm transition"
              >
                {submitting ? 'Mengirim Laporan...' : 'Kirim Laporan Fasilitas'}
              </button>
            </form>
          </motion.div>

          {/* Riwayat Laporan Saya (7 kolom) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: 0.06 }}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Riwayat Laporan Saya</h2>
              <span className="text-xs font-semibold text-slate-500">
                {riwayat.length} Laporan
              </span>
            </div>

            {loadingRiwayat ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Memuat riwayat laporan...
              </div>
            ) : riwayat.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                <p className="text-sm font-semibold text-slate-600">Belum ada laporan fasilitas</p>
                <p className="text-xs text-slate-400 mt-1">
                  Laporan yang Anda kirim (non-anonim) akan muncul beserta status penanganannya di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {riwayat.map((item) => {
                  const badge = STATUS_BADGE[item.status] || STATUS_BADGE.baru;
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200/80 hover:border-blue-200 transition bg-slate-50/40 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-blue-700">
                              {item.lokasi?.nama || 'Lokasi Umum'}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 mt-1">
                            {item.ringkasan}
                          </h3>
                        </div>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {fmtTanggal(item.dibuat_pada)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{item.isi}</p>

                      {item.catatan_pengelola && (
                        <div className="px-3 py-2 rounded-lg bg-blue-50/70 border border-blue-100 text-xs text-blue-900">
                          <span className="font-semibold">Catatan Pengelola:</span>{' '}
                          {item.catatan_pengelola}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </PageWrapper>
  );
}
