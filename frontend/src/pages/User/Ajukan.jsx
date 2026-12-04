import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import api from '../../api/klien.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import CamScannerModal from '../../components/CamScannerModal.jsx';
import PageWrapper from '../../components/PageWrapper.jsx';

const fetchLokasiList = async () => {
  const res = await api.get('/lokasi');
  return res.data?.data || res.data || [];
};

const SESI_JADWAL = {
  sesi1: {
    id: 'sesi1',
    ikon: '',
    nama: 'Sesi 1 (Pagi – Sore)',
    rentang: '08:00 – 15:00 WIB',
    minMulai: '08:00',
    maxSelesai: '15:00',
    opsiMulai: ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'],
    opsiSelesai: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'],
  },
  sesi2: {
    id: 'sesi2',
    ikon: '',
    nama: 'Sesi 2 (Sore – Malam)',
    rentang: '15:00 – 20:00 WIB',
    minMulai: '15:00',
    maxSelesai: '20:00',
    opsiMulai: ['15:00', '16:00', '17:00', '18:00', '19:00'],
    opsiSelesai: ['16:00', '17:00', '18:00', '19:00', '20:00'],
  },
};

const getTodayStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getHariShort = (dateStr) => {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('id-ID', { weekday: 'short' });
  } catch {
    return '';
  }
};

const Ajukan = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialJenis = searchParams.get('jenis') === 'ruangan' ? 'ruangan' : 'gedung';
  const initialLokasiId = searchParams.get('lokasi_id') || '';

  const todayStr = useMemo(() => getTodayStr(), []);

  const [tipePeminjaman, setTipePeminjaman] = useState(initialJenis);
  const [lokasiId, setLokasiId] = useState(initialLokasiId);
  const [tanggalMulai, setTanggalMulai] = useState(todayStr);
  const [tanggalSelesai, setTanggalSelesai] = useState(todayStr);
  const [sesiAktif, setSesiAktif] = useState('sesi1');
  const [jamMulai, setJamMulai] = useState('08:00');
  const [jamSelesai, setJamSelesai] = useState('15:00');
  const [noHp, setNoHp] = useState(() => user?.no_hp || '');
  const [peserta, setPeserta] = useState('');
  const [tujuan, setTujuan] = useState('');
  const [kegiatanOrmawa, setKegiatanOrmawa] = useState(false);
  const [fileSurat, setFileSurat] = useState(null);
  const [modeSurat, setModeSurat] = useState('pdf'); // 'pdf' | 'scan'
  const [camScannerOpen, setCamScannerOpen] = useState(false);
  const [camPreviewUrl, setCamPreviewUrl] = useState('');
  const [camPageCount, setCamPageCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasilSukses, setHasilSukses] = useState(null);

  const { data: daftarLokasi = [], isLoading: loadingLokasi } = useQuery({
    queryKey: ['lokasi'],
    queryFn: fetchLokasiList,
  });

  // Sinkronkan tipe & lokasi jika user datang dari klik tombol di Beranda
  useEffect(() => {
    if (initialLokasiId && daftarLokasi.length > 0) {
      const found = daftarLokasi.find((l) => l.id === initialLokasiId);
      if (found) {
        setTipePeminjaman(found.jenis);
        setLokasiId(found.id);
      }
    }
  }, [initialLokasiId, daftarLokasi]);

  // Ambil jadwal terisi bulan terpilih untuk lokasi yang dipilih (sama dengan Kalender)
  const currentMonth = tanggalMulai ? tanggalMulai.slice(0, 7) : todayStr.slice(0, 7);
  const { data: eventsLokasi = [], isLoading: loadingJadwal } = useQuery({
    queryKey: ['ajukan_kalender_lokasi', currentMonth, lokasiId],
    queryFn: async () => {
      if (!lokasiId) return [];
      const res = await api.get('/jadwal/kalender', {
        params: { bulan: currentMonth, lokasi_id: lokasiId },
      });
      return res.data?.events || [];
    },
    enabled: Boolean(lokasiId),
  });

  const jadwalHariIni = useMemo(() => {
    if (!tanggalMulai || !tanggalSelesai || !eventsLokasi.length) return [];
    return eventsLokasi.filter((ev) => {
      if (!ev.start || !ev.end) return false;
      const s = ev.start.slice(0, 10);
      const e = ev.end.slice(0, 10);
      return s <= tanggalSelesai && e >= tanggalMulai;
    });
  }, [eventsLokasi, tanggalMulai, tanggalSelesai]);

  // 7-hari date strip (mulai dari hari ini atau sekitar tanggal mulai dipilih)
  const dateStrip = useMemo(() => {
    const baseStr = tanggalMulai >= todayStr ? tanggalMulai : todayStr;
    const [y, m, d] = baseStr.split('-').map(Number);
    const base = new Date(y, m - 1, d);
    const list = [];
    for (let offset = 0; offset < 7; offset++) {
      const next = new Date(base);
      next.setDate(base.getDate() + offset);
      const dy = next.getFullYear();
      const dm = String(next.getMonth() + 1).padStart(2, '0');
      const dd = String(next.getDate()).padStart(2, '0');
      list.push(`${dy}-${dm}-${dd}`);
    }
    return list;
  }, [tanggalMulai, todayStr]);

  const handleUbahTanggalMulai = (val) => {
    setTanggalMulai(val);
    if (!tanggalSelesai || val > tanggalSelesai) {
      setTanggalSelesai(val);
    }
  };

  const lokasiTersedia = daftarLokasi.filter((l) => l.jenis === tipePeminjaman);
  const selectedLokasi = daftarLokasi.find((l) => l.id === lokasiId);
  const sesiObj = SESI_JADWAL[sesiAktif];

  const unduhHasilScanPdf = () => {
    if (!fileSurat) return;
    const url = URL.createObjectURL(fileSurat);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileSurat.name || 'scan_surat_permohonan.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePilihTipe = (tipe) => {
    setTipePeminjaman(tipe);
    setLokasiId('');
    setKegiatanOrmawa(false);
    setFileSurat(null);
    setCamPreviewUrl('');
    setErrorMsg('');
    if (tipe === 'gedung') {
      const s = SESI_JADWAL[sesiAktif];
      setJamMulai(s.minMulai);
      setJamSelesai(s.maxSelesai);
    }
    setSearchParams({ jenis: tipe });
  };

  const handlePilihSesi = (sesiKey) => {
    const s = SESI_JADWAL[sesiKey];
    setSesiAktif(sesiKey);
    setJamMulai(s.minMulai);
    setJamSelesai(s.maxSelesai);
  };

  const handleUbahJamMulai = (val) => {
    setJamMulai(val);
    if (jamSelesai <= val) {
      const nextValid = sesiObj.opsiSelesai.find((o) => o > val) || sesiObj.maxSelesai;
      setJamSelesai(nextValid);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!lokasiId || !tanggalMulai || !tanggalSelesai || !jamMulai || !jamSelesai || !tujuan || !noHp.trim()) {
      setErrorMsg('Mohon lengkapi semua kolom wajib termasuk Nomor HP / WhatsApp.');
      return;
    }

    if (tanggalSelesai < tanggalMulai) {
      setErrorMsg('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    const satuHari = tanggalMulai === tanggalSelesai;
    if (tipePeminjaman === 'gedung') {
      if (jamMulai < sesiObj.minMulai || jamSelesai > sesiObj.maxSelesai || (satuHari && jamSelesai <= jamMulai)) {
        setErrorMsg(`Waktu peminjaman gedung untuk ${sesiObj.nama} harus berada di antara ${sesiObj.minMulai} – ${sesiObj.maxSelesai} WIB.`);
        return;
      }
    } else if (satuHari && jamSelesai <= jamMulai) {
      setErrorMsg('Jam selesai harus lebih akhir daripada jam mulai.');
      return;
    }

    const perluSurat = tipePeminjaman === 'gedung' || (tipePeminjaman === 'ruangan' && kegiatanOrmawa);

    if (perluSurat && !fileSurat) {
      setErrorMsg(
        tipePeminjaman === 'gedung'
          ? 'Peminjaman gedung wajib mengunggah surat permohonan resmi dalam format PDF.'
          : 'Peminjaman ruangan untuk Event Kegiatan wajib mengunggah surat permohonan resmi dalam format PDF.'
      );
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('lokasi_id', lokasiId);
      formData.append('mulai', `${tanggalMulai} ${jamMulai}:00`);
      formData.append('selesai', `${tanggalSelesai} ${jamSelesai}:00`);
      formData.append('keperluan', tujuan);
      formData.append('no_hp', noHp.trim());
      formData.append('kegiatan_ormawa', tipePeminjaman === 'ruangan' && kegiatanOrmawa ? '1' : '0');
      if (peserta) {
        formData.append('jumlah_peserta', peserta);
      }
      if (fileSurat && perluSurat) {
        formData.append('surat', fileSurat);
      }

      const res = await api.post('/reservasi', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setHasilSukses(res.data);
    } catch (err) {
      const msg =
        err.response?.data?.galat ||
        err.response?.data?.pesan ||
        err.response?.data?.message ||
        'Gagal mengirim reservasi. Pastikan jadwal yang dipilih belum terisi.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  if (hasilSukses) {
    const isApproved = hasilSukses.reservasi?.status === 'disetujui';
    return (
      <PageWrapper>
      <div className="max-w-lg mx-auto mt-14 p-8 bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 text-center">
        <div className="text-5xl mb-4">{isApproved ? '' : ''}</div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">
          {isApproved
            ? 'Ruangan Berhasil Dipesan!'
            : tipePeminjaman === 'ruangan'
            ? 'Pengajuan Event Kegiatan Terkirim!'
            : 'Pengajuan Gedung Terkirim!'}
        </h2>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          {hasilSukses.pesan}
        </p>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-left mb-4 space-y-1.5">
          <p><strong>Kode Booking:</strong> <span className="font-mono text-blue-600 font-bold">{hasilSukses.reservasi?.kode || '-'}</span></p>
          <p><strong>Kategori:</strong> <span className="capitalize font-semibold">{tipePeminjaman}</span></p>
          <p><strong>Lokasi:</strong> {hasilSukses.reservasi?.lokasi?.nama || selectedLokasi?.nama}</p>
          <p><strong>Jadwal:</strong> {hasilSukses.reservasi?.mulai} s/d {hasilSukses.reservasi?.selesai}</p>
          <p><strong>Status:</strong> <span className={`font-semibold capitalize ${isApproved ? 'text-emerald-600' : 'text-amber-600'}`}>{hasilSukses.reservasi?.status}</span></p>
        </div>
        {!isApproved && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-left text-amber-900 mb-6 leading-relaxed">
            <p className="font-bold text-amber-950 mb-1">Pengambilan Memo Manual (Minimal H-3)</p>
            <p>
              Setelah pengajuan disetujui oleh <span className="font-semibold">Bu Eci (Pengelola Gedung)</span>, memo resmi wajib diambil secara manual di <span className="font-semibold">Ruangan Pengelola Gedung</span> minimal <span className="font-semibold">H-3</span> sebelum tanggal awal kegiatan.
            </p>
          </div>
        )}
        <div className="flex gap-3 justify-center">
          <Link
            to="/app/reservasi"
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm"
          >
            Lihat Riwayat Saya
          </Link>
          <button
            onClick={() => { setHasilSukses(null); setLokasiId(''); setTujuan(''); setFileSurat(null); }}
            className="px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-medium"
          >
            Ajukan Lagi
          </button>
        </div>
      </div>
      </PageWrapper>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 mb-1">Pengajuan Peminjaman</h1>
        <p className="text-sm text-slate-500">
          Pilih kategori, tanggal dari kalender, dan sesi waktu kegiatan Anda.
        </p>
      </div>

      {/* Tab Kategori */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-1.5 bg-slate-200/70 rounded-2xl">
        <motion.button
          type="button"
          onClick={() => handlePilihTipe('gedung')}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          className={`py-3.5 px-4 rounded-xl text-left transition-all ${
            tipePeminjaman === 'gedung'
              ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
          }`}
        >
          <div>
            <h3 className="font-bold text-sm">Peminjaman Gedung</h3>
            <p className="text-[11px] text-slate-500">Kapasitas besar, wajib surat PDF, ACC Pengelola Reservasi</p>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={() => handlePilihTipe('ruangan')}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          className={`py-3.5 px-4 rounded-xl text-left transition-all ${
            tipePeminjaman === 'ruangan'
              ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
          }`}
        >
          <div>
            <h3 className="font-bold text-sm">Peminjaman Ruangan</h3>
            <p className="text-[11px] text-slate-500">Kelas / Lab / Seminar — Rutin (tanpa surat) atau Event Kegiatan (wajib surat)</p>
          </div>
        </motion.button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-bold">{errorMsg}</span>
          </div>
          {errorMsg.toLowerCase().includes('akademik') && (
            <p className="text-[11px] text-rose-700 pl-6">
              Ruangan ini terpakai jadwal kuliah aktif. Silakan cek slot yang kosong di kalender atau pilih ruangan lain.
            </p>
          )}
        </div>
      )}

      {/* Form Card */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-white/80 p-6 sm:p-8 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. Pilih Lokasi */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih {tipePeminjaman === 'gedung' ? 'Gedung' : 'Ruangan'} <span className="text-rose-500">*</span>
            </label>
            <select
              value={lokasiId}
              onChange={(e) => setLokasiId(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">-- Pilih {tipePeminjaman === 'gedung' ? 'Gedung' : 'Ruangan'} --</option>
              {loadingLokasi ? (
                <option disabled>Memuat daftar {tipePeminjaman}...</option>
              ) : (
                lokasiTersedia.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama} — Kapasitas {l.kapasitas} orang
                  </option>
                ))
              )}
            </select>
          </div>

          {/* 2. Jangka Waktu Kegiatan (Tanggal Mulai s/d Tanggal Selesai + Date Strip) */}
          <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                Jangka Waktu Kegiatan <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-500 font-medium">
                {tanggalMulai === tanggalSelesai
                  ? '1 hari (isi Tanggal Selesai lebih akhir jika lebih dari 1 hari)'
                  : `${Math.max(1, Math.round((new Date(tanggalSelesai) - new Date(tanggalMulai)) / 86400000) + 1)} hari`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tanggal Mulai <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => handleUbahTanggalMulai(e.target.value)}
                  min={todayStr}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tanggal Selesai <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  min={tanggalMulai || todayStr}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            {/* 7-Day Date Strip — smooth liquid selection */}
            <div className="grid grid-cols-7 gap-1.5">
              {dateStrip.map((dStr) => {
                const aktif = dStr === tanggalMulai;
                const dalamRentang = dStr > tanggalMulai && dStr <= tanggalSelesai;
                return (
                  <motion.button
                    key={dStr}
                    type="button"
                    onClick={() => handleUbahTanggalMulai(dStr)}
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.93 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                    className={`relative py-2 px-1 rounded-xl text-center border overflow-hidden ${
                      aktif
                        ? 'text-white border-blue-600 shadow-md shadow-blue-500/20'
                        : dalamRentang
                        ? 'bg-blue-100/80 text-blue-900 border-blue-300'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                    }`}
                  >
                    {aktif && (
                      <motion.span
                        layoutId="ajukan-date-blob"
                        className="absolute inset-0 bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl"
                        initial={false}
                        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                      />
                    )}
                    <span className={`relative z-10 block text-[10px] font-medium ${aktif ? 'text-blue-100' : dalamRentang ? 'text-blue-600' : 'text-slate-400'}`}>
                      {getHariShort(dStr)}
                    </span>
                    <span className="relative z-10 block text-sm font-extrabold mt-0.5">{dStr.slice(8, 10)}</span>
                  </motion.button>
                );
              })}
            </div>

            {/* Live Status Ketersediaan dari Kalender */}
            {lokasiId && (
              <div className={`p-3 rounded-xl border text-xs ${
                loadingJadwal
                  ? 'bg-white border-slate-200 text-slate-500'
                  : jadwalHariIni.length === 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}>
                {loadingJadwal ? (
                  <span>Memeriksa jadwal terisi di kalender...</span>
                ) : jadwalHariIni.length === 0 ? (
                  <span className="font-semibold">Kosong seharian — belum ada jadwal terisi pada tanggal ini.</span>
                ) : (
                  <div className="space-y-1">
                    <p className="font-bold">Jadwal Terisi pada Tanggal Ini (hindari jam berikut):</p>
                    <div className="flex flex-wrap gap-1.5">
                      {jadwalHariIni.map((ev, idx) => {
                        const s = new Date(ev.start).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                        const e = new Date(ev.end).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                        return (
                          <span key={idx} className="px-2 py-0.5 bg-white border border-amber-300 rounded-md font-semibold text-[11px]">
                            {s}–{e} WIB ({ev.sumber === 'jadwal_kuliah' ? 'Kuliah' : 'Terpakai'})
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Waktu Kegiatan: Wajib Sesi (Gedung) vs Bebas (Ruangan) */}
          {tipePeminjaman === 'gedung' ? (
            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
Pilih Sesi Peminjaman Gedung <span className="text-rose-500">*</span>
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  Batas Wajib: 08:00–15:00 (Sesi 1) • 15:00–20:00 (Sesi 2)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.values(SESI_JADWAL).map((s) => {
                  const selected = sesiAktif === s.id;
                  return (
                    <motion.button
                      key={s.id}
                      type="button"
                      onClick={() => handlePilihSesi(s.id)}
                      whileHover={{ scale: 1.03, y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                      className={`p-3.5 rounded-xl border text-left flex items-center gap-3 ${
                        selected
                          ? 'bg-gradient-to-br from-blue-500 to-blue-700 text-white border-blue-600 shadow-md shadow-blue-500/25'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/30'
                      }`}
                    >
                      <span className="text-2xl">{s.ikon}</span>
                      <div>
                        <p className="text-xs font-bold">{s.nama}</p>
                        <p className={`text-[11px] font-semibold mt-0.5 ${selected ? 'text-blue-100' : 'text-slate-500'}`}>
                          {s.rentang}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
Waktu Peminjaman Ruangan (Bebas) <span className="text-rose-500">*</span>
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  Atur jam mulai &amp; selesai sesuai kebutuhan
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Jam Mulai <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={jamMulai}
                    onChange={(e) => setJamMulai(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Jam Selesai <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={jamSelesai}
                    onChange={(e) => setJamSelesai(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* Estimasi Peserta & No. HP / WhatsApp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nomor HP / WhatsApp Aktif <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                value={noHp}
                onChange={(e) => setNoHp(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Notifikasi ACC, penolakan, atau penggusuran dikirim ke WA ini.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Estimasi Jumlah Peserta
              </label>
              <input
                type="number"
                min="1"
                value={peserta}
                onChange={(e) => setPeserta(e.target.value)}
                placeholder="Contoh: 30"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Keperluan / Tujuan */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tujuan &amp; Keperluan Acara <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={tujuan}
              onChange={(e) => setTujuan(e.target.value)}
              rows={3}
              placeholder={`Jelaskan kegiatan yang akan diadakan di ${tipePeminjaman} ini...`}
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {/* Pilihan Jenis Penggunaan: Rutin / Event Kegiatan (KHUSUS PEMINJAMAN RUANGAN) */}
          {tipePeminjaman === 'ruangan' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Jenis Penggunaan Ruangan <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setKegiatanOrmawa(false);
                    setFileSurat(null);
                    setCamPreviewUrl('');
                    setErrorMsg('');
                  }}
                  className={`p-3 rounded-xl border text-left transition ${
                    !kegiatanOrmawa
                      ? 'bg-blue-50 border-blue-400 ring-1 ring-blue-300'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className={`text-xs font-bold ${!kegiatanOrmawa ? 'text-blue-900' : 'text-slate-800'}`}>
                    Rutin
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Kuliah pengganti / kegiatan rutin — tanpa surat, langsung ACC
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKegiatanOrmawa(true);
                    setErrorMsg('');
                  }}
                  className={`p-3 rounded-xl border text-left transition ${
                    kegiatanOrmawa
                      ? 'bg-blue-50 border-blue-400 ring-1 ring-blue-300'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className={`text-xs font-bold ${kegiatanOrmawa ? 'text-blue-900' : 'text-slate-800'}`}>
                    Event Kegiatan
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Kegiatan Ormawa / acara khusus — wajib unggah / scan surat PDF
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Lampiran Surat PDF / Scan Kamera -> PDF (GEDUNG atau RUANGAN EVENT KEGIATAN) */}
          {(tipePeminjaman === 'gedung' || kegiatanOrmawa) ? (
            <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="block text-xs font-bold text-blue-950">
                  Surat Permohonan Resmi {tipePeminjaman === 'ruangan' ? '(Event Kegiatan) ' : ''}(Format PDF, Maks. 1 MB) <span className="text-rose-500">*</span>
                </label>
                <div className="inline-flex flex-wrap bg-blue-100/80 p-0.5 rounded-lg text-[11px] font-semibold gap-0.5">
                  <button
                    type="button"
                    onClick={() => setModeSurat('pdf')}
                    className={`px-2.5 py-1 rounded-md transition ${
                      modeSurat === 'pdf' ? 'bg-white text-blue-900 shadow-xs' : 'text-blue-700'
                    }`}
                  >
                    Unggah PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeSurat('scan')}
                    className={`px-2.5 py-1 rounded-md transition ${
                      modeSurat === 'scan' ? 'bg-white text-blue-900 shadow-xs' : 'text-blue-700'
                    }`}
                  >
                    Scan Surat → PDF
                  </button>
                </div>
              </div>

              {modeSurat === 'pdf' ? (
                <div className="space-y-1.5">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => {
                      const f = e.target.files[0] || null;
                      if (f && f.size > 1024 * 1024) {
                        setErrorMsg('Ukuran berkas PDF maksimal 1 MB. Gunakan fitur Scan Surat agar otomatis terkompres di bawah 1 MB.');
                        e.target.value = '';
                        setFileSurat(null);
                        return;
                      }
                      setErrorMsg('');
                      setFileSurat(f);
                      setCamPreviewUrl('');
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200"
                  />
                  <p className="text-[11px] text-blue-700">Surat akan diperiksa oleh Pengelola sebelum persetujuan diterbitkan.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] text-blue-800 bg-blue-100/70 px-3 py-2 rounded-xl border border-blue-200">
                    <strong>Smart Document Scanner:</strong> Arahkan kamera ke kertas surat atau pilih dari galeri. Border kertas terdeteksi otomatis, tepi dipotong presisi, warna dibersihkan agar rapi, lalu digenerate ke PDF A4 <strong>persis 100% sesuai surat asli</strong> (kop, tanda tangan &amp; stempel tetap utuh).
                  </p>

                  <button
                    type="button"
                    onClick={() => setCamScannerOpen(true)}
                    className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-2"
                  >
                    <span>{camPreviewUrl ? 'Scan Ulang / Tambah Halaman' : 'Buka Scanner Surat'}</span>
                  </button>

                  {camPreviewUrl && fileSurat && (
                    <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-emerald-700">
                           PDF Hasil Scan Siap ({camPageCount} Hal • {(fileSurat.size / 1024).toFixed(1)} KB)
                        </span>
                        <button
                          type="button"
                          onClick={unduhHasilScanPdf}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-semibold transition"
                        >
                           Unduh PDF
                        </button>
                      </div>
                      <img
                        src={camPreviewUrl}
                        alt="Preview hasil scan surat"
                        className="max-h-48 w-full object-contain rounded-lg border border-slate-200 bg-slate-50"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-[11px] text-slate-500 flex items-center gap-2">
              <span>Peminjaman ruangan untuk kegiatan Rutin tidak memerlukan surat izin dinas. Form langsung siap diproses otomatis.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !lokasiId}
            className="w-full py-3 rounded-xl transition shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300"
          >
            {loading
              ? 'Memproses...'
              : tipePeminjaman === 'gedung'
              ? 'Kirim Permohonan Gedung ke Pengelola'
              : kegiatanOrmawa
              ? 'Kirim Permohonan Event Kegiatan ke Pengelola'
              : 'Pesan Ruangan Sekarang (Otomatis Disetujui)'}
          </button>
        </form>
      </div>

      {/* Modal Smart Document Scanner */}
      <CamScannerModal
        open={camScannerOpen}
        onClose={() => setCamScannerOpen(false)}
        onSelesaiPdf={(pdfFile, previewUrl, totalHal) => {
          setFileSurat(pdfFile);
          setCamPreviewUrl(previewUrl);
          setCamPageCount(totalHal);
        }}
      />
    </div>
  );
};

export default Ajukan;
