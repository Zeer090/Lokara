import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  deteksiKertasDariFrame,
  prosesHalamanScan,
  gabungHalamanJadiPdf,
} from '../utils/scanToPdf.js';

/**
 * Modal CamScanner:
 * - Kamera Vision real-time dengan deteksi kertas otomatis + auto-capture
 * - Review multi-halaman dengan filter Magic Color / B&W / Asli dan rotasi 90°
 * - Langsung menggabungkan menjadi 1 file PDF A4 siap kirim
 */
export default function CamScannerModal({ open, onClose, onSelesaiPdf }) {
  const videoRef = useRef(null);
  const overlayRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const stableCountRef = useRef(0);
  const lastBoxRef = useRef(null);
  const capturingRef = useRef(false);

  const [modeLayar, setModeLayar] = useState('kamera'); // 'kamera' | 'review'
  const [autoScan, setAutoScan] = useState(true);
  const [statusVision, setStatusVision] = useState('Mengaktifkan kamera...');
  const [kertasTerdeteksi, setKertasTerdeteksi] = useState(false);
  const [progressAuto, setProgressAuto] = useState(0);
  const [kameraError, setKameraError] = useState('');

  // Daftar halaman yang sudah di-scan: [{ rawBlob, cropBox, filterMode, rotasi, previewDataUrl, jpegBytes, width, height }]
  const [halamanList, setHalamanList] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [processing, setProcessing] = useState(false);

  const hentikanKamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const jepretFrame = useCallback(async (cropBox = null) => {
    if (capturingRef.current) return;
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    capturingRef.current = true;
    setProcessing(true);

    try {
      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);

      const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/jpeg', 0.92));
      if (blob) {
        const processed = await prosesHalamanScan(blob, {
          filterMode: 'magic',
          cropBox,
          rotasi: 0,
        });

        setHalamanList((prev) => {
          const next = [
            ...prev,
            {
              rawBlob: blob,
              cropBox,
              filterMode: 'magic',
              rotasi: 0,
              ...processed,
            },
          ];
          setActiveIdx(next.length - 1);
          return next;
        });

        hentikanKamera();
        setModeLayar('review');
      }
    } finally {
      capturingRef.current = false;
      setProcessing(false);
      stableCountRef.current = 0;
      setProgressAuto(0);
    }
  }, [hentikanKamera]);

  const jalankanVisionLoop = useCallback(() => {
    const loop = () => {
      const video = videoRef.current;
      const overlay = overlayRef.current;
      if (!video || !overlay || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      if (overlay.width !== video.clientWidth || overlay.height !== video.clientHeight) {
        overlay.width = video.clientWidth;
        overlay.height = video.clientHeight;
      }

      const ctx = overlay.getContext('2d');
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      const { terdeteksi, box } = deteksiKertasDariFrame(video);
      setKertasTerdeteksi(terdeteksi);

      if (terdeteksi && box) {
        const x = box.x * overlay.width;
        const y = box.y * overlay.height;
        const w = box.w * overlay.width;
        const h = box.h * overlay.height;

        // Gambar bingkai hijau ala CamScanner
        ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
        ctx.fillRect(x, y, w, h);

        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);

        // Sudut-sudut tebal
        const corner = 18;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 5;
        ctx.beginPath();
        // Kiri atas
        ctx.moveTo(x, y + corner); ctx.lineTo(x, y); ctx.lineTo(x + corner, y);
        // Kanan atas
        ctx.moveTo(x + w - corner, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + corner);
        // Kanan bawah
        ctx.moveTo(x + w, y + h - corner); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - corner, y + h);
        // Kiri bawah
        ctx.moveTo(x + corner, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - corner);
        ctx.stroke();

        if (autoScan && !capturingRef.current) {
          // ── Stability check: bandingkan posisi box dengan frame sebelumnya ──
          // Hanya increment counter jika kertas tidak bergerak signifikan
          const THRESHOLD_FRAME = 150; // ≈ 2.5 detik pada 60fps
          const areaRatio = box.w * box.h; // nilai 0–1 relatif terhadap frame

          const prev = lastBoxRef.current;
          const isStabil =
            prev &&
            areaRatio >= 0.25 && // kertas harus memenuhi minimal 25% frame
            Math.abs(box.x - prev.x) < 0.025 &&
            Math.abs(box.y - prev.y) < 0.025 &&
            Math.abs(box.w - prev.w) < 0.03 &&
            Math.abs(box.h - prev.h) < 0.03;

          if (isStabil) {
            stableCountRef.current += 1;
          } else {
            // Kertas bergerak → reset pelan (bukan langsung nol, agar tidak kedip-kedip)
            stableCountRef.current = Math.max(0, stableCountRef.current - 4);
          }

          lastBoxRef.current = box;

          const pct = Math.min(100, Math.round((stableCountRef.current / THRESHOLD_FRAME) * 100));
          setProgressAuto(pct);

          // Status text multi-fase berdasarkan % progress
          if (pct === 0) {
            setStatusVision('📄 Kertas terdeteksi! Tahan posisi agar stabil...');
          } else if (pct < 40) {
            setStatusVision('📄 Kertas terdeteksi! Tahan posisi agar stabil...');
          } else if (pct < 80) {
            setStatusVision('📸 Stabil! Jangan bergerak...');
          } else {
            setStatusVision('⚡ Siap memindai! Tahan posisi sebentar lagi...');
          }

          if (stableCountRef.current >= THRESHOLD_FRAME) {
            jepretFrame(box);
            return;
          }
        } else {
          lastBoxRef.current = box;
          setStatusVision('📄 Kertas terdeteksi — tekan tombol Jepret');
        }
      } else {
        // Bingkai panduan tengah jika kertas belum terdeteksi penuh
        const gw = overlay.width * 0.72;
        const gh = overlay.height * 0.76;
        const gx = (overlay.width - gw) / 2;
        const gy = (overlay.height - gh) / 2;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(gx, gy, gw, gh);
        ctx.setLineDash([]);

        // Reset box referensi dan counter saat kertas hilang dari frame
        lastBoxRef.current = null;
        stableCountRef.current = Math.max(0, stableCountRef.current - 2);
        setProgressAuto(0);
        setStatusVision('🔍 Arahkan kamera ke kertas surat...');
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  }, [autoScan, jepretFrame]);

  const mulaiKamera = useCallback(async () => {
    setKameraError('');
    setStatusVision('Mengaktifkan kamera...');
    stableCountRef.current = 0;
    setProgressAuto(0);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      jalankanVisionLoop();
    } catch {
      setKameraError('Kamera tidak tersedia atau izin ditolak. Anda tetap bisa memilih foto surat dari galeri.');
      setStatusVision('Kamera tidak aktif');
    }
  }, [jalankanVisionLoop]);

  useEffect(() => {
    if (open && modeLayar === 'kamera') {
      mulaiKamera();
    } else {
      hentikanKamera();
    }
    return () => hentikanKamera();
  }, [open, modeLayar, mulaiKamera, hentikanKamera]);

  // Reset saat modal ditutup
  const handleTutup = () => {
    hentikanKamera();
    setHalamanList([]);
    setModeLayar('kamera');
    onClose();
  };

  const handleAmbilGaleri = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setProcessing(true);
    try {
      const baru = [];
      for (const f of files) {
        const processed = await prosesHalamanScan(f, { filterMode: 'magic', cropBox: null, rotasi: 0 });
        baru.push({
          rawBlob: f,
          cropBox: null,
          filterMode: 'magic',
          rotasi: 0,
          ...processed,
        });
      }
      setHalamanList((prev) => {
        const next = [...prev, ...baru];
        setActiveIdx(next.length - 1);
        return next;
      });
      hentikanKamera();
      setModeLayar('review');
    } finally {
      setProcessing(false);
    }
  };

  const updateHalamanAktif = async (changes) => {
    const current = halamanList[activeIdx];
    if (!current) return;
    setProcessing(true);
    try {
      const nextFilter = changes.filterMode ?? current.filterMode;
      const nextRotasi = changes.rotasi ?? current.rotasi;
      const nextCrop = changes.hasOwnProperty('cropBox') ? changes.cropBox : current.cropBox;

      const processed = await prosesHalamanScan(current.rawBlob, {
        filterMode: nextFilter,
        cropBox: nextCrop,
        rotasi: nextRotasi,
      });

      setHalamanList((prev) =>
        prev.map((item, idx) =>
          idx === activeIdx
            ? { ...item, filterMode: nextFilter, rotasi: nextRotasi, cropBox: nextCrop, ...processed }
            : item
        )
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleHapusHalaman = () => {
    const sisa = halamanList.filter((_, idx) => idx !== activeIdx);
    setHalamanList(sisa);
    if (sisa.length === 0) {
      setModeLayar('kamera');
    } else {
      setActiveIdx(Math.max(0, activeIdx - 1));
    }
  };

  const handleSelesai = () => {
    if (halamanList.length === 0) return;
    const pdfFile = gabungHalamanJadiPdf(halamanList, `camscanner_surat_${Date.now()}.pdf`);
    onSelesaiPdf(pdfFile, halamanList[0]?.previewDataUrl || '', halamanList.length);
    handleTutup();
  };

  if (!open) return null;

  const activePage = halamanList[activeIdx];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-900 text-white rounded-2xl border border-slate-700 w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg">📸</span>
            <div>
              <h3 className="text-sm font-bold leading-tight">SMARTSPACE CamScanner</h3>
              <p className="text-[11px] text-slate-400">
                {modeLayar === 'kamera'
                  ? 'Deteksi tepi kertas otomatis & ubah ke PDF'
                  : `Review Hasil Scan (${halamanList.length} Halaman)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTutup}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
          >
            ✕ Tutup
          </button>
        </div>

        {/* Body */}
        {modeLayar === 'kamera' ? (
          <div className="flex-1 flex flex-col p-3 sm:p-4 space-y-3 overflow-y-auto">
            {/* Status & Toggle Auto-Scan */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={`px-3 py-1 rounded-full font-semibold ${
                kertasTerdeteksi
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}>
                {statusVision}
              </span>

              <button
                type="button"
                onClick={() => setAutoScan(!autoScan)}
                className={`px-3 py-1 rounded-full font-semibold border transition ${
                  autoScan
                    ? 'bg-emerald-600/30 border-emerald-500 text-emerald-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                ⚡ Auto-Scan: {autoScan ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Video + Canvas Vision Overlay */}
            <div className="relative bg-black rounded-xl overflow-hidden border border-slate-700 flex items-center justify-center min-h-[280px] sm:min-h-[360px]">
              {kameraError ? (
                <div className="p-6 text-center space-y-3">
                  <p className="text-3xl">📷</p>
                  <p className="text-xs text-rose-300 max-w-sm mx-auto">{kameraError}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-h-[52vh] object-contain"
                  />
                  <canvas
                    ref={overlayRef}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />
                </>
              )}

              {progressAuto > 0 && (
                <div className="absolute bottom-3 left-4 right-4 bg-slate-900/80 rounded-full h-2 overflow-hidden border border-emerald-500/50">
                  <div
                    className="bg-emerald-400 h-full transition-all duration-75"
                    style={{ width: `${progressAuto}%` }}
                  />
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-xl text-xs font-semibold cursor-pointer transition">
                🖼️ Pilih dari Galeri
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  onChange={handleAmbilGaleri}
                  className="hidden"
                />
              </label>

              {!kameraError && (
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => jepretFrame(lastBoxRef.current)}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-lg transition flex items-center gap-2"
                >
                  <span>📸</span>
                  <span>{processing ? 'Memproses...' : 'Jepret Sekarang'}</span>
                </button>
              )}

              {halamanList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setModeLayar('review')}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-xs font-bold"
                >
                  Lihat {halamanList.length} Halaman →
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col p-3 sm:p-4 space-y-3 overflow-y-auto">
            {/* Preview Halaman Aktif */}
            <div className="bg-slate-950 rounded-xl border border-slate-800 p-3 flex items-center justify-center min-h-[260px] max-h-[48vh]">
              {activePage && (
                <img
                  src={activePage.previewDataUrl}
                  alt={`Halaman ${activeIdx + 1}`}
                  className="max-h-[44vh] w-auto object-contain rounded shadow"
                />
              )}
            </div>

            {/* Thumbnail Multi-halaman */}
            {halamanList.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {halamanList.map((hal, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`relative flex-shrink-0 w-14 h-18 rounded-lg overflow-hidden border-2 ${
                      idx === activeIdx ? 'border-emerald-400' : 'border-slate-700 opacity-60'
                    }`}
                  >
                    <img src={hal.previewDataUrl} alt="" className="w-full h-full object-cover" />
                    <span className="absolute bottom-0 right-0 bg-slate-900/80 text-[10px] px-1">
                      {idx + 1}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Filter & Rotasi Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800/70 p-2.5 rounded-xl border border-slate-700">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'magic', label: '✨ Magic Color' },
                  { id: 'bw', label: '🖤 Hitam Putih' },
                  { id: 'asli', label: '🖼️ Asli' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    disabled={processing}
                    onClick={() => updateHalamanAktif({ filterMode: f.id })}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      activePage?.filterMode === f.id
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5">
                {activePage?.cropBox && (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => updateHalamanAktif({ cropBox: null })}
                    className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-[11px] font-semibold"
                    title="Tampilkan penuh tanpa auto-crop"
                  >
                    ⛶ Full Frame
                  </button>
                )}
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => updateHalamanAktif({ rotasi: ((activePage?.rotasi || 0) + 90) % 360 })}
                  className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-[11px] font-semibold"
                >
                  ↻ Putar 90°
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleHapusHalaman}
                  className="px-2.5 py-1.5 bg-rose-600/80 hover:bg-rose-600 rounded-lg text-[11px] font-semibold"
                >
                  🗑️
                </button>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setModeLayar('kamera')}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-xl text-xs font-semibold"
              >
                ➕ Tambah Halaman
              </button>

              <button
                type="button"
                disabled={processing || halamanList.length === 0}
                onClick={handleSelesai}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg transition"
              >
                ✅ Selesai &amp; Buat PDF ({halamanList.length} Hal)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
