import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../../auth/AuthProvider.jsx';
import PageWrapper from '../../components/PageWrapper.jsx';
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


/* ── Animated floating orb decoration ───────────────────────────── */
function Orb({ size, x, y, delay, color }) {
  return (
    <motion.div
      className="absolute rounded-full pointer-events-none"
      style={{ width: size, height: size, left: x, top: y, background: color, filter: 'blur(60px)', opacity: 0.35 }}
      animate={{ y: [0, -18, 0], scale: [1, 1.06, 1] }}
      transition={{ duration: 6 + delay, repeat: Infinity, ease: 'easeInOut', delay }}
    />
  );
}

export default function Masuk() {
  const { login } = useAuth();

  const [email, setEmail] = useState('pengguna@kampus.ac.id');
  const [password, setPassword] = useState('Pengguna2026!');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      const msg = err.response?.data?.galat || err.response?.data?.message || err.message || 'Email atau kata sandi salah.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (quickEmail, quickPass) => {
    setEmail(quickEmail);
    setPassword(quickPass);
    setError('');
    setLoading(true);
    login(quickEmail, quickPass).catch((err) => {
      const msg = err.response?.data?.galat || err.message || 'Gagal login';
      setError(msg);
      setLoading(false);
    });
  };

  const quickAccounts = [
    { label: 'Mahasiswa', desc: 'Ajukan & pantau peminjaman', email: 'pengguna@kampus.ac.id', pass: 'Pengguna2026!', color: 'bg-blue-50 hover:bg-blue-100 text-blue-700', badge: 'bg-blue-100 text-blue-700' },
    { label: 'Pengelola Gedung', desc: 'Pengelola Reservasi — verifikasi & jadwal', email: 'pengelola_gedung@kampus.ac.id', pass: 'Pengelola2026!', color: 'bg-amber-50 hover:bg-amber-100 text-amber-800', badge: 'bg-amber-100 text-amber-800' },
    { label: 'Admin Sistem', desc: 'Kelola pengguna & penugasan', email: 'sistem@kampus.ac.id', pass: 'Sistem2026!', color: 'bg-blue-50 hover:bg-blue-100 text-blue-800', badge: 'bg-blue-100 text-blue-800' },
    { label: 'Bagian Akademik', desc: 'BAAK — upload jadwal kuliah', email: 'akademik@kampus.ac.id', pass: 'Akademik2026!', color: 'bg-teal-50 hover:bg-teal-100 text-teal-800', badge: 'bg-teal-100 text-teal-800' },
  ];

  return (
    <PageWrapper>
      <div className="min-h-[90vh] bg-transparent flex items-center justify-center px-4 py-10 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <Orb size={320} x="10%" y="5%"  delay={0}   color="radial-gradient(circle, #bfdbfe, #818cf8)" />
          <Orb size={260} x="65%" y="55%" delay={2.5} color="radial-gradient(circle, #c7d2fe, #60a5fa)" />
          <Orb size={180} x="80%" y="10%" delay={1.2} color="radial-gradient(circle, #e0e7ff, #a5b4fc)" />
        </div>

        {/* Card */}
        <motion.div
          className="relative w-full max-w-[440px] bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/70 overflow-hidden"
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Top accent bar */}
          <div className="h-1 w-full bg-gradient-to-r from-blue-500 via-blue-600 to-indigo-600" />

          <div className="p-8">
            {/* Header */}
            <div className="mb-7">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                <span className="text-[11px] font-bold text-blue-500 uppercase tracking-widest">POLINELA · SMARTSPACE</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 leading-tight tracking-tight">
                Masuk ke Akun Anda
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Portal peminjaman gedung &amp; ruangan kampus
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

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">Email</label>
                <input
                  type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@kampus.ac.id"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5 uppercase tracking-wide">Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showPass ? <EyeOff /> : <EyeOn />} required value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 pr-10 text-sm bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition placeholder-slate-400"
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm">
                    {showPass ? <EyeOff /> : <EyeOn />}
                  </button>
                </div>
              </div>

              <motion.button
                type="submit" disabled={loading}
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-blue-500/25 disabled:opacity-60 text-sm"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Memvalidasi...
                  </span>
                ) : 'Masuk Sekarang →'}
              </motion.button>
            </form>

            {/* Quick Login */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 text-center">
                Demo Akun Resmi — 1 Klik Langsung Masuk
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {quickAccounts.map((acc) => (
                  <motion.button
                    key={acc.email}
                    type="button"
                    whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                    onClick={() => handleQuickLogin(acc.email, acc.pass)}
                    className={`text-left px-3 py-2.5 rounded-xl border border-transparent transition ${acc.color}`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <p className="text-xs font-bold leading-tight">{acc.label}</p>
                        <p className="text-[10px] opacity-70 mt-0.5 leading-tight">{acc.desc}</p>
                      </div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold shrink-0 mt-0.5 ${acc.badge}`}>→</span>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Footer */}
            <p className="mt-5 text-center text-xs text-slate-500">
              Belum terdaftar?{' '}
              <Link to="/daftar" className="text-blue-600 font-bold hover:underline">
                Buat akun baru
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </PageWrapper>
  );
}
