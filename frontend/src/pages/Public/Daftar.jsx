import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import PageWrapper from '../../components/PageWrapper.jsx';
import api from '../../api/klien.js';

// SVG eye icons (no emoji)
const EyeOn = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path d="M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
    <path fillRule="evenodd" d="M.664 10.59a1.651 1.651 0 010-1.186A10.004 10.004 0 0110 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0110 17c-4.257 0-7.893-2.66-9.336-6.41zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
  </svg>
);
const EyeOff = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
    <path fillRule="evenodd" d="M3.28 2.22a.75.75 0 00-1.06 1.06l14.5 14.5a.75.75 0 101.06-1.06l-1.745-1.745a10.029 10.029 0 003.3-4.38 1.651 1.651 0 000-1.185A10.004 10.004 0 009.999 3a9.956 9.956 0 00-4.744 1.194L3.28 2.22zM7.752 6.69l1.092 1.092a2.5 2.5 0 013.374 3.373l1.091 1.092a4 4 0 00-5.557-5.557z" clipRule="evenodd" />
    <path d="M10.748 13.93l2.523 2.524a10.065 10.065 0 01-3.27.547c-4.258 0-7.894-2.66-9.337-6.41a1.651 1.651 0 010-1.186A10.007 10.007 0 012.839 6.02L6.07 9.252a4 4 0 004.678 4.678z" />
  </svg>
);


/* ── Animated orb ───────────────────────────────────────────────── */
function Orb({ size, x, y, delay, color }) {
  return (
    <motion.div
      className="absolute rounded-full pointer-events-none"
      style={{ width: size, height: size, left: x, top: y, background: color, filter: 'blur(60px)', opacity: 0.32 }}
      animate={{ y: [0, -14, 0], scale: [1, 1.05, 1] }}
      transition={{ duration: 7 + delay, repeat: Infinity, ease: 'easeInOut', delay }}
    />
  );
}

/* ── Password strength bar ──────────────────────────────────────── */
function StrengthBar({ password }) {
  const strength = (() => {
    if (!password) return 0;
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  })();

  const labels = ['', 'Lemah', 'Cukup', 'Kuat', 'Sangat Kuat'];
  const colors = ['', 'bg-rose-500', 'bg-amber-400', 'bg-blue-500', 'bg-emerald-500'];

  if (!password) return null;
  return (
    <div className="mt-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= strength ? colors[strength] : 'bg-slate-200'}`} />
        ))}
      </div>
      <p className={`text-[10px] mt-1 font-semibold ${colors[strength].replace('bg-', 'text-')}`}>
        {labels[strength]}
      </p>
    </div>
  );
}

export default function Daftar() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    namaLengkap: '',
    email: '',
    noHp: '',
    peran: 'pengguna',
    organisasi: '',
    password: '',
    konfirmasiPassword: '',
  });
  const [kartuIdentitas, setKartuIdentitas] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [terdaftarMenunggu, setTerdaftarMenunggu] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const isMahasiswa = form.peran === 'pengguna';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.noHp.trim()) {
      setError('Nomor HP / WhatsApp wajib diisi.');
      return;
    }
    if (!kartuIdentitas) {
      setError(isMahasiswa ? 'Wajib mengunggah foto/PDF KTM.' : 'Wajib mengunggah foto/PDF Kartu Identitas Pengajar.');
      return;
    }
    if (form.password !== form.konfirmasiPassword) {
      setError('Kata sandi dan konfirmasi tidak cocok.');
      return;
    }
    if (form.password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('nama', form.namaLengkap.trim());
      formData.append('email', form.email.trim());
      formData.append('no_hp', form.noHp.trim());
      formData.append('peran', form.peran);
      if (form.organisasi.trim()) {
        formData.append('organisasi', form.organisasi.trim());
      }
      formData.append('password', form.password);
      formData.append('kartu_identitas', kartuIdentitas);

      const res = await api.post('/auth/daftar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setTerdaftarMenunggu(
        res.data?.pesan ||
          'Pendaftaran berhasil dikirim. Akun Anda menunggu verifikasi dari Admin Sistem sebelum dapat digunakan untuk masuk.'
      );
    } catch (err) {
      setError(err.response?.data?.galat || err.response?.data?.message || err.message || 'Pendaftaran gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  if (terdaftarMenunggu) {
    return (
      <PageWrapper>
        <div className="min-h-[90vh] bg-transparent flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/80 p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-6 h-6">
                <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
              </svg>
            </div>
            <h2 className="text-xl font-black text-slate-900">Pendaftaran Berhasil Dikirim</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{terdaftarMenunggu}</p>
            <div className="pt-2">
              <Link
                to="/masuk"
                className="inline-block w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition shadow-sm"
              >
                Kembali ke Halaman Masuk
              </Link>
            </div>
          </div>
        </div>
      </PageWrapper>
    );
  }

  const fields = [
    { name: 'namaLengkap', label: 'Nama Lengkap', type: 'text', placeholder: 'Contoh: Budi Santoso', required: true },
    { name: 'email', label: 'Email Kampus', type: 'email', placeholder: 'nama@kampus.ac.id', required: true },
    { name: 'noHp', label: 'Nomor HP / WhatsApp', type: 'tel', placeholder: 'Contoh: 081234567890', required: true },
    { name: 'organisasi', label: 'Unit / Organisasi / Prodi (Opsional)', type: 'text', placeholder: 'Contoh: HMJ Informatika / BAAK', required: false },
  ];

  return (
    <PageWrapper>
      <div className="min-h-[90vh] bg-transparent flex items-center justify-center px-4 py-10 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <Orb size={300} x="5%"  y="10%" delay={0}   color="radial-gradient(circle, #bfdbfe, #818cf8)" />
          <Orb size={240} x="70%" y="50%" delay={2}   color="radial-gradient(circle, #c7d2fe, #34d399)" />
          <Orb size={180} x="75%" y="5%"  delay={1.5} color="radial-gradient(circle, #e0e7ff, #60a5fa)" />
        </div>

        {/* Card */}
        <motion.div
          className="relative w-full max-w-[440px] bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/70 overflow-hidden"
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Top accent */}
          <div className="h-1 w-full bg-gradient-to-r from-emerald-400 via-blue-500 to-indigo-500" />

          <div className="p-8">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-widest">POLINELA · SMARTSPACE</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 leading-tight tracking-tight">
                Buat Akun Baru
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Pilih peran dan unggah kartu identitas untuk verifikasi akun
              </p>
            </div>

            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
                className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-4 py-3 mb-5 flex items-center gap-2"
              >
                 {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Pilihan Peran */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">Daftar Sebagai *</label>
                <select
                  name="peran"
                  value={form.peran}
                  onChange={(e) => {
                    handleChange(e);
                    setKartuIdentitas(null);
                  }}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-3 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 font-semibold text-slate-800"
                >
                  <option value="pengguna">Mahasiswa / Pengguna (Wajib KTM)</option>
                  <option value="akademik">Bagian Akademik / BAAK (Wajib Kartu Identitas Pengajar)</option>
                  <option value="pengelola_gedung">Pengelola Gedung &amp; Ruangan (Wajib Kartu Identitas Pengajar)</option>
                  <option value="pengelola_sistem">Pengelola Sistem / Admin (Wajib Kartu Identitas Pengajar)</option>
                </select>
              </div>

              {fields.map(({ name, label, type, placeholder, required }) => (
                <div key={name}>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">
                    {label} {required && <span className="text-rose-500">*</span>}
                  </label>
                  <input
                    type={type} name={name} required={required}
                    value={form[name]} onChange={handleChange}
                    placeholder={placeholder}
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition placeholder-slate-400"
                  />
                </div>
              ))}

              {/* Upload Kartu Identitas */}
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 space-y-1.5">
                <label className="block text-xs font-bold text-blue-950 uppercase tracking-wide">
                  {isMahasiswa ? 'Unggah KTM (Kartu Tanda Mahasiswa)' : 'Unggah Kartu Identitas Pengajar'} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  required
                  onChange={(e) => setKartuIdentitas(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
                />
                <p className="text-[11px] text-blue-700">
                  Format JPG, PNG, atau PDF (maks. 5 MB). Berkas akan diverifikasi Admin Sistem sebelum akun aktif.
                </p>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'} name="password" required
                    value={form.password} onChange={handleChange}
                    placeholder="Min. 8 karakter"
                    className="w-full border border-slate-200 rounded-xl pl-9 pr-10 py-3 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition placeholder-slate-400"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm">
                    {showPass ? <EyeOff /> : <EyeOn />}
                  </button>
                </div>
                <StrengthBar password={form.password} />
              </div>

              {/* Konfirmasi */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">Konfirmasi Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'} name="konfirmasiPassword" required
                    value={form.konfirmasiPassword} onChange={handleChange}
                    placeholder="Ulangi kata sandi"
                    className={`w-full border rounded-xl pl-9 pr-10 py-3 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:border-transparent transition placeholder-slate-400 ${
                      form.konfirmasiPassword && form.password !== form.konfirmasiPassword
                        ? 'border-rose-300 focus:ring-rose-400'
                        : 'border-slate-200 focus:ring-blue-400'
                    }`}
                  />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm">
                    {showConfirm ? <EyeOff /> : <EyeOn />}
                  </button>
                  {form.konfirmasiPassword && form.password === form.konfirmasiPassword && (
                    <span className="absolute right-9 top-1/2 -translate-y-1/2 text-emerald-500">
                      <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                        <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                      </svg>
                    </span>
                  )}
                </div>
              </div>

              {/* Info verifikasi */}
              <div className="bg-blue-50/80 border border-blue-100 rounded-xl px-4 py-2.5 flex items-start gap-2.5">
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-blue-500 mt-0.5 shrink-0">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
                </svg>
                <p className="text-xs text-blue-700">
                  Setiap pendaftaran wajib verifikasi berkas oleh Admin Sistem. Status verifikasi akan dikirim ke WhatsApp Anda.
                </p>
              </div>

              <motion.button
                type="submit" disabled={loading}
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                className="w-full bg-gradient-to-r from-emerald-500 to-blue-600 hover:from-emerald-600 hover:to-blue-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20 disabled:opacity-60 text-sm"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Mendaftarkan...
                  </span>
                ) : 'Daftar Sekarang →'}
              </motion.button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500">
              Sudah punya akun?{' '}
              <Link to="/masuk" className="text-blue-600 font-bold hover:underline">
                Masuk di sini
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </PageWrapper>
  );
}
