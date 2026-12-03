import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import api from '../../api/klien.js';
import PageWrapper from '../../components/PageWrapper.jsx';
import { useToast } from '../../components/Toast.jsx';

export default function Pengaturan() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [waAdminNomor, setWaAdminNomor] = useState('');
  const [waGatewayUrl, setWaGatewayUrl] = useState('');
  const [waGatewayToken, setWaGatewayToken] = useState('');
  const [pesanSukses, setPesanSukses] = useState('');

  // 1. Fetch pengaturan sistem
  const { data: pengaturan = {}, isLoading } = useQuery({
    queryKey: ['sistem_pengaturan'],
    queryFn: async () => {
      const res = await api.get('/sistem/pengaturan');
      return res.data || {};
    },
  });

  useEffect(() => {
    setWaAdminNomor(pengaturan?.wa_admin_nomor || '');
    setWaGatewayUrl(pengaturan?.wa_gateway_url || '');
    setWaGatewayToken(pengaturan?.wa_gateway_token || '');
  }, [pengaturan]);

  // 2. Mutasi Simpan Pengaturan
  const mutasiSimpan = useMutation({
    mutationFn: async (payload) => {
      setPesanSukses('');
      const res = await api.put('/sistem/pengaturan', payload);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sistem_pengaturan'] });
      toast.success('Pengaturan sistem berhasil disimpan.');
      setPesanSukses('Pengaturan sistem berhasil disimpan.');
    },
    onError: (err) => {
      toast.error(err.response?.data?.galat || 'Gagal menyimpan pengaturan.');
    },
  });

  const handleSimpan = (e) => {
    e.preventDefault();
    mutasiSimpan.mutate({
      wa_admin_nomor: waAdminNomor.trim(),
      wa_gateway_url: waGatewayUrl.trim() || '',
      wa_gateway_token: waGatewayToken.trim() || '',
    });
  };

  return (
    <PageWrapper>
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="text-3xl font-bold text-slate-900 mb-1">Pengaturan Sistem</h1>
          <p className="text-sm text-slate-500">
            Konfigurasi nomor narahubung darurat WhatsApp dan parameter operasional SMARTSPACE.
          </p>
        </motion.div>

        <AnimatePresence>
          {pesanSukses && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center justify-between shadow-xs"
            >
              <span>{pesanSukses}</span>
              <button onClick={() => setPesanSukses('')} className="font-bold px-1.5 hover:text-emerald-950">×</button>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.form
          onSubmit={handleSimpan}
          autoComplete="off"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="bg-white/95 rounded-2xl shadow-sm border border-slate-200/80 p-6 space-y-5"
        >
          <h2 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-3">
            Kontak WhatsApp Admin / Pengelola (Pengelola Reservasi)
          </h2>

          <div className="text-xs space-y-1.5">
            <label className="block text-slate-700 font-semibold">Nomor WhatsApp Resmi Admin *</label>
            <input
              type="text"
              name="wa_admin_nomor"
              autoComplete="off"
              value={waAdminNomor}
              onChange={(e) => setWaAdminNomor(e.target.value)}
              placeholder="Contoh: 6281234567890 (format internasional tanpa tanda +)"
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 font-mono transition"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Nomor ini menjadi tujuan tombol <strong>"Chat Pengelola via WhatsApp"</strong> di halaman negosiasi penggusuran,
              detail reservasi, dan daftar belum diputuskan pengelola.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3.5">
            <h3 className="font-bold text-slate-800 text-xs">
              Gateway Notifikasi Real-Time ke WhatsApp Pemohon (Fonnte / Custom Webhook)
            </h3>
            <div className="text-xs space-y-1.5">
              <label className="block text-slate-700 font-semibold">URL API Gateway</label>
              <input
                type="url"
                name="wa_gateway_url_custom"
                autoComplete="new-password"
                value={waGatewayUrl}
                onChange={(e) => setWaGatewayUrl(e.target.value)}
                placeholder="Default: https://api.fonnte.com/send"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 font-mono transition"
              />
            </div>
            <div className="text-xs space-y-1.5">
              <label className="block text-slate-700 font-semibold">Token API Gateway WhatsApp</label>
              <input
                type="password"
                name="wa_gateway_token_custom"
                autoComplete="new-password"
                value={waGatewayToken}
                onChange={(e) => setWaGatewayToken(e.target.value)}
                placeholder="Masukkan token Fonnte / WhatsApp Gateway"
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 font-mono transition"
              />
              <p className="text-[11px] text-slate-400">
                Saat diisi, sistem otomatis mengirim pesan WhatsApp ke nomor pemohon ketika terjadi ACC, penolakan, penggusuran jadwal, atau verifikasi akun.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              disabled={mutasiSimpan.isPending || isLoading}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm transition"
            >
              {mutasiSimpan.isPending ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </motion.button>
          </div>
        </motion.form>
      </div>
    </PageWrapper>
  );
}
