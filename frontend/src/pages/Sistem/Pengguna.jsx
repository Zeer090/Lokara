import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import api from '../../api/klien.js';
import PageWrapper from '../../components/PageWrapper.jsx';
import { useToast } from '../../components/Toast.jsx';

const roleBadge = {
  pengguna: 'bg-blue-100 text-blue-800 border-blue-200',
  pengelola_gedung: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  pengelola_sistem: 'bg-blue-100 text-blue-800 border-blue-200',
  akademik: 'bg-amber-100 text-amber-800 border-amber-200',
};

const verifBadge = {
  menunggu: { label: 'Menunggu Verifikasi', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  terverifikasi: { label: 'Terverifikasi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ditolak: { label: 'Ditolak', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export default function Pengguna() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [filterPeran, setFilterPeran] = useState('semua');
  const [filterVerif, setFilterVerif] = useState('semua');
  const [errorMessage, setErrorMessage] = useState('');

  // Modal Preview Identitas, Tolak, & Hapus Akun
  const [previewData, setPreviewData] = useState(null); // { nama, jenis, url, isPdf }
  const [tolakTarget, setTolakTarget] = useState(null);
  const [alasanTolak, setAlasanTolak] = useState('');
  const [hapusTarget, setHapusTarget] = useState(null);

  const { data: listPengguna = [], isLoading, refetch } = useQuery({
    queryKey: ['sistem_pengguna'],
    queryFn: async () => {
      const res = await api.get('/sistem/pengguna');
      return res.data?.data || res.data || [];
    },
  });

  const mutasiUbahPeran = useMutation({
    mutationFn: async ({ id, peran }) => {
      setErrorMessage('');
      const res = await api.post(`/sistem/pengguna/${id}/peran`, { peran });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sistem_pengguna'] });
      toast.success('Peran pengguna berhasil diperbarui.');
    },
    onError: (err) => {
      setErrorMessage(err.response?.data?.galat || err.response?.data?.message || 'Gagal mengubah peran pengguna.');
    },
  });

  const mutasiStatusAktif = useMutation({
    mutationFn: async ({ id, aktif }) => {
      setErrorMessage('');
      const res = await api.patch(`/sistem/pengguna/${id}/aktif`, { aktif });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sistem_pengguna'] });
      toast.success('Status akun berhasil diperbarui.');
    },
    onError: (err) => {
      setErrorMessage(err.response?.data?.galat || err.response?.data?.message || 'Gagal mengubah status aktif.');
    },
  });

  const mutasiVerifikasi = useMutation({
    mutationFn: async ({ id, keputusan, catatan }) => {
      setErrorMessage('');
      const res = await api.post(`/sistem/pengguna/${id}/verifikasi`, { keputusan, catatan });
      return res.data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['sistem_pengguna'] });
      toast.success(data?.pesan || 'Verifikasi akun berhasil diproses.');
      setTolakTarget(null);
      setAlasanTolak('');
    },
    onError: (err) => {
      toast.error(err.response?.data?.galat || 'Gagal memproses verifikasi akun.');
    },
  });

  const mutasiHapus = useMutation({
    mutationFn: async (id) => {
      const res = await api.delete(`/sistem/pengguna/${id}`);
      return res.data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['sistem_pengguna'] });
      toast.success(data?.pesan || 'Akun berhasil dihapus.');
      setHapusTarget(null);
    },
    onError: (err) => {
      toast.error(err.response?.data?.galat || 'Gagal menghapus akun.');
    },
  });

  const handleLihatIdentitas = async (u) => {
    try {
      const res = await api.get(`/sistem/pengguna/${u.id}/identitas`, { responseType: 'blob' });
      const blob = res.data;
      const isPdf = blob.type?.includes('pdf') || u.path_identitas?.toLowerCase().endsWith('.pdf');
      const url = URL.createObjectURL(blob);
      setPreviewData({
        nama: u.nama,
        jenis: u.jenis_identitas === 'ktm' ? 'KTM (Kartu Tanda Mahasiswa)' : 'Kartu Identitas Pengajar',
        url,
        isPdf,
      });
    } catch {
      toast.error('Gagal memuat berkas kartu identitas.');
    }
  };

  const tutupPreview = () => {
    if (previewData?.url) URL.revokeObjectURL(previewData.url);
    setPreviewData(null);
  };

  const filtered = listPengguna.filter((u) => {
    const matchSearch =
      u.nama?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase()) ||
      (u.organisasi || '').toLowerCase().includes(search.toLowerCase());
    const matchRole = filterPeran === 'semua' || u.peran === filterPeran;
    const stVerif = u.status_verifikasi || 'terverifikasi';
    const matchVerif = filterVerif === 'semua' || stVerif === filterVerif;
    return matchSearch && matchRole && matchVerif;
  });

  const jumlahMenunggu = listPengguna.filter((u) => u.status_verifikasi === 'menunggu').length;

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-1">Kelola Akun &amp; Verifikasi</h1>
            <p className="text-sm text-slate-500">
              Verifikasi berkas KTM / Kartu Identitas Pengajar pendaftar baru serta atur peran akun SMARTSPACE POLINELA.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {jumlahMenunggu > 0 && (
              <button
                type="button"
                onClick={() => setFilterVerif('menunggu')}
                className="px-3.5 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition"
              >
                {jumlahMenunggu} Menunggu Verifikasi
              </button>
            )}
            <button
              onClick={() => refetch()}
              className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition"
            >
              Segarkan Data
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-center justify-between">
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage('')} className="font-bold">×</button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="bg-white/95 rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between"
        >
          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, atau organisasi..."
              className="w-full text-xs border border-slate-300 rounded-xl pl-3.5 pr-4 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterVerif}
              onChange={(e) => setFilterVerif(e.target.value)}
              className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-700"
            >
              <option value="semua">Semua Status Verifikasi</option>
              <option value="menunggu">Menunggu Verifikasi</option>
              <option value="terverifikasi">Terverifikasi</option>
              <option value="ditolak">Ditolak</option>
            </select>

            <select
              value={filterPeran}
              onChange={(e) => setFilterPeran(e.target.value)}
              className="text-xs border border-slate-300 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium text-slate-700"
            >
              <option value="semua">Semua Peran</option>
              <option value="pengguna">Pengguna (Mahasiswa)</option>
              <option value="pengelola_gedung">Pengelola Gedung</option>
              <option value="akademik">Akademik (BAAK)</option>
              <option value="pengelola_sistem">Pengelola Sistem</option>
            </select>
          </div>
        </motion.div>

        {/* Table */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="bg-white/95 rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden"
        >
          {isLoading ? (
            <div className="py-16 text-center text-slate-400 text-xs">Memuat daftar akun...</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-xs">Tidak ada pengguna yang cocok dengan filter.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-semibold border-b border-slate-100">
                    <th className="py-3 px-4 text-left">Nama</th>
                    <th className="py-3 px-4 text-left">Email &amp; No. HP</th>
                    <th className="py-3 px-4 text-left">Peran Sistem</th>
                    <th className="py-3 px-4 text-left">Identitas &amp; Verifikasi</th>
                    <th className="py-3 px-4 text-left">Status Akun</th>
                    <th className="py-3 px-4 text-left">Kelola</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((u) => {
                    const stVerif = u.status_verifikasi || 'terverifikasi';
                    const vBadge = verifBadge[stVerif] || verifBadge.terverifikasi;
                    return (
                      <tr key={u.id} className={`transition ${stVerif === 'menunggu' ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}`}>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{u.nama}</div>
                          <div className="text-[10px] text-slate-400">{u.organisasi || '-'}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          <div>{u.email}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{u.no_hp || '-'}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-bold border capitalize ${
                              roleBadge[u.peran] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {u.peran ? u.peran.replace('_', ' ') : 'pengguna'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col items-start gap-1">
                            <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-bold border ${vBadge.cls}`}>
                              {vBadge.label}
                            </span>
                            {u.path_identitas && (
                              <button
                                type="button"
                                onClick={() => handleLihatIdentitas(u)}
                                className="text-[11px] font-semibold text-blue-600 hover:underline whitespace-nowrap"
                              >
                                Lihat {u.jenis_identitas === 'ktm' ? 'KTM' : 'Kartu Pengajar'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              u.aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {u.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {stVerif === 'menunggu' ? (
                              <>
                                <button
                                  type="button"
                                  disabled={mutasiVerifikasi.isPending}
                                  onClick={() => mutasiVerifikasi.mutate({ id: u.id, keputusan: 'setujui' })}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold transition whitespace-nowrap"
                                >
                                  Verifikasi &amp; Aktifkan
                                </button>
                                <button
                                  type="button"
                                  disabled={mutasiVerifikasi.isPending}
                                  onClick={() => { setTolakTarget(u); setAlasanTolak(''); }}
                                  className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[10px] font-bold transition whitespace-nowrap"
                                >
                                  Tolak
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHapusTarget(u)}
                                  className="px-2.5 py-1 bg-white hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 rounded-lg text-[10px] font-bold transition whitespace-nowrap"
                                >
                                  Hapus
                                </button>
                              </>
                            ) : (
                              <>
                                <select
                                  value={u.peran}
                                  onChange={(e) => mutasiUbahPeran.mutate({ id: u.id, peran: e.target.value })}
                                  disabled={mutasiUbahPeran.isPending}
                                  className="text-[11px] border border-slate-300 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                >
                                  <option value="pengguna">Pengguna</option>
                                  <option value="pengelola_gedung">Pengelola Gedung</option>
                                  <option value="pengelola_sistem">Pengelola Sistem</option>
                                  <option value="akademik">Akademik</option>
                                </select>
                                <button
                                  onClick={() => mutasiStatusAktif.mutate({ id: u.id, aktif: !u.aktif })}
                                  disabled={mutasiStatusAktif.isPending}
                                  className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition ${
                                    u.aktif
                                      ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                                      : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                >
                                  {u.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHapusTarget(u)}
                                  className="text-[10px] font-semibold px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white transition"
                                >
                                  Hapus
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>

      {/* Modal Preview Kartu Identitas */}
      <AnimatePresence>
        {previewData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
            onClick={tutupPreview}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
              className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{previewData.jenis}</h3>
                  <p className="text-xs text-slate-500">Pendaftar: {previewData.nama}</p>
                </div>
                <button onClick={tutupPreview} className="text-slate-400 hover:text-slate-700 text-lg font-bold px-2">×</button>
              </div>
              {previewData.isPdf ? (
                <iframe src={previewData.url} title="Preview Identitas" className="w-full h-96 rounded-xl border border-slate-200" />
              ) : (
                <img src={previewData.url} alt="Kartu Identitas" className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 bg-slate-50" />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tolak Pendaftaran */}
      <AnimatePresence>
        {tolakTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
            onClick={() => setTolakTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
              className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">Tolak Pendaftaran Akun</h3>
                <p className="text-xs text-slate-500 mt-0.5">Pendaftar: <strong>{tolakTarget.nama}</strong> ({tolakTarget.email})</p>
              </div>
              <textarea
                rows={3}
                value={alasanTolak}
                onChange={(e) => setAlasanTolak(e.target.value)}
                placeholder="Tuliskan alasan penolakan (misal: Foto KTM buram / tidak sesuai)..."
                className="w-full border border-slate-300 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-rose-400"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTolakTarget(null)}
                  className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!alasanTolak.trim() || mutasiVerifikasi.isPending}
                  onClick={() => mutasiVerifikasi.mutate({ id: tolakTarget.id, keputusan: 'tolak', catatan: alasanTolak.trim() })}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold"
                >
                  {mutasiVerifikasi.isPending ? 'Memproses...' : 'Tolak Pendaftaran'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Konfirmasi Hapus Akun */}
      <AnimatePresence>
        {hapusTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
            onClick={() => setHapusTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
              className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <h3 className="text-sm font-bold text-rose-700">Hapus Akun Permanen</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Apakah Anda yakin ingin menghapus akun <strong>{hapusTarget.nama}</strong> ({hapusTarget.email}) secara permanen? Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setHapusTarget(null)}
                  className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={mutasiHapus.isPending}
                  onClick={() => mutasiHapus.mutate(hapusTarget.id)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs"
                >
                  {mutasiHapus.isPending ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageWrapper>
  );
}
