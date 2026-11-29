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
  const stableMsRef = useRef(0);
  const lastBoxRef = useRef(null);
  const smoothBoxRef = useRef(null);
  const lastDetectTimeRef = useRef(0);
  const lastLoopTimeRef = useRef(0);
  const missCountRef = useRef(0);
  const lastUiRef = useRef({ terdeteksi: false, pct: -1, status: '' });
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

  // Mode sesuaikan border manual di layar Review
  const [modeEditBorder, setModeEditBorder] = useState(false);
  const [draftBorder, setDraftBorder] = useState(null);
  const [rawPreviewUrl, setRawPreviewUrl] = useState('');
  const borderBoxRef = useRef(null);
  const dragStateRef = useRef(null);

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
          autoCrop: true,
          rotasi: 0,
        });

        setHalamanList((prev) => {
          const next = [
            ...prev,
            {
              rawBlob: blob,
              cropBox: processed.cropBox ?? cropBox,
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
      stableMsRef.current = 0;
      setProgressAuto(0);
    }
  }, [hentikanKamera]);

  const jalankanVisionLoop = useCallback(() => {
    const DETECT_INTERVAL_MS = 28; // ~35 FPS: sangat responsif
    const STABLE_TARGET_MS = 2200; // 2.2 detik stabil di semua refresh rate

    const syncUi = (terdeteksi, pct, status) => {
      const prev = lastUiRef.current;
      if (prev.terdeteksi !== terdeteksi) {
        prev.terdeteksi = terdeteksi;
        setKertasTerdeteksi(terdeteksi);
      }
      if (prev.pct !== pct) {
        prev.pct = pct;
        setProgressAuto(pct);
      }
      if (prev.status !== status) {
        prev.status = status;
        setStatusVision(status);
      }
    };

    const loop = (now) => {
      const video = videoRef.current;
      const overlay = overlayRef.current;
      if (!video || !overlay || video.readyState < 2 || !video.videoWidth) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const cw = overlay.clientWidth;
      const ch = overlay.clientHeight;
      if (cw > 0 && ch > 0 && (overlay.width !== cw || overlay.height !== ch)) {
        overlay.width = cw;
        overlay.height = ch;
      }

      const dt = lastLoopTimeRef.current ? Math.min(120, now - lastLoopTimeRef.current) : 16;
      lastLoopTimeRef.current = now;

      // Hitung area video aktual (memperhitungkan object-contain agar border 100% sejajar)
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.min(overlay.width / vw, overlay.height / vh);
      const rw = vw * scale;
      const rh = vh * scale;
      const rx = (overlay.width - rw) / 2;
      const ry = (overlay.height - rh) / 2;

      // Jalankan deteksi kertas secara periodik (~22 FPS)
      if (now - lastDetectTimeRef.current >= DETECT_INTERVAL_MS) {
        lastDetectTimeRef.current = now;
        const { terdeteksi, box } = deteksiKertasDariFrame(video);

        if (terdeteksi && box) {
          missCountRef.current = 0;

          if (autoScan && !capturingRef.current) {
            const areaRatio = box.w * box.h;
            const prev = lastBoxRef.current;
            const isStabil =
              prev &&
              areaRatio >= 0.16 &&
              Math.abs(box.x - prev.x) < 0.03 &&
              Math.abs(box.y - prev.y) < 0.03 &&
              Math.abs(box.w - prev.w) < 0.035 &&
              Math.abs(box.h - prev.h) < 0.035;

            if (isStabil) {
              stableMsRef.current += DETECT_INTERVAL_MS;
            } else {
              stableMsRef.current = Math.max(0, stableMsRef.current - DETECT_INTERVAL_MS * 1.5);
            }

            lastBoxRef.current = box;

            const pct = Math.min(100, Math.round((stableMsRef.current / STABLE_TARGET_MS) * 100));
            const statusText =
              pct < 35
                ? '📄 Kertas terdeteksi! Tahan posisi agar stabil...'
                : pct < 80
                  ? '📸 Stabil! Jangan bergerak...'
                  : '⚡ Siap memindai! Tahan sebentar...';
            syncUi(true, pct, statusText);

            if (stableMsRef.current >= STABLE_TARGET_MS) {
              jepretFrame(box);
              return;
            }
          } else {
            lastBoxRef.current = box;
            syncUi(true, 0, '📄 Kertas terdeteksi — tekan tombol Jepret');
          }
        } else {
          // Toleransi 4 miss (~180ms) agar border hijau tidak kedip-kedip saat cahaya/tangan goyang
          missCountRef.current += 1;
          if (missCountRef.current > 4) {
            lastBoxRef.current = null;
            smoothBoxRef.current = null;
            stableMsRef.current = Math.max(0, stableMsRef.current - DETECT_INTERVAL_MS);
            syncUi(false, 0, '🔍 Arahkan kamera ke kertas surat...');
          }
        }
      }

      // Gambar overlay pada 60 FPS dengan interpolasi cepat & halus
      const ctx = overlay.getContext('2d');
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      const targetBox = lastBoxRef.current;
      if (targetBox) {
        const s = smoothBoxRef.current || targetBox;
        const alpha = Math.min(1, dt * 0.065);
        const cur = {
          x: s.x + (targetBox.x - s.x) * alpha,
          y: s.y + (targetBox.y - s.y) * alpha,
          w: s.w + (targetBox.w - s.w) * alpha,
          h: s.h + (targetBox.h - s.h) * alpha,
        };
        smoothBoxRef.current = cur;

        const x = rx + cur.x * rw;
        const y = ry + cur.y * rh;
        const w = cur.w * rw;
        const h = cur.h * rh;

        // Gambar bingkai hijau ala CamScanner tepat di atas kertas
        ctx.fillStyle = 'rgba(16, 185, 129, 0.10)';
        ctx.fillRect(x, y, w, h);

        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, w, h);

        // Sudut-sudut tebal
        const corner = 18;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(x, y + corner); ctx.lineTo(x, y); ctx.lineTo(x + corner, y);
        ctx.moveTo(x + w - corner, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + corner);
        ctx.moveTo(x + w, y + h - corner); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - corner, y + h);
        ctx.moveTo(x + corner, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - corner);
        ctx.stroke();
      } else {
        // Bingkai panduan tengah di dalam area video aktual
        const gw = rw * 0.72;
        const gh = rh * 0.78;
        const gx = rx + (rw - gw) / 2;
        const gy = ry + (rh - gh) / 2;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(gx, gy, gw, gh);
        ctx.setLineDash([]);
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  }, [autoScan, jepretFrame]);

  const mulaiKamera = useCallback(async () => {
    setKameraError('');
    setStatusVision('Mengaktifkan kamera...');
    stableMsRef.current = 0;
    smoothBoxRef.current = null;
    lastBoxRef.current = null;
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

  useEffect(() => {
    if (!modeEditBorder || !halamanList[activeIdx]?.rawBlob) {
      setRawPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(halamanList[activeIdx].rawBlob);
    setRawPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [modeEditBorder, activeIdx, halamanList]);

  // Reset saat modal ditutup
  const handleTutup = () => {
    hentikanKamera();
    setModeEditBorder(false);
    setHalamanList([]);
    setModeLayar('kamera');
    onClose();
  };

  const bukaAturBorder = () => {
    const cur = halamanList[activeIdx];
    if (!cur) return;
    setDraftBorder(cur.cropBox || { x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    setModeEditBorder(true);
  };

  const mulaiGeserBorder = (mode, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!draftBorder || !borderBoxRef.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...draftBorder },
    };
  };

  const geserBorder = (e) => {
    const drag = dragStateRef.current;
    const container = borderBoxRef.current;
    if (!drag || !container) return;

    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const b = drag.startBox;
    const MIN_SIZE = 0.12;

    let x1 = b.x;
    let y1 = b.y;
    let x2 = b.x + b.w;
    let y2 = b.y + b.h;

    if (drag.mode === 'move') {
      const nx = Math.max(0, Math.min(1 - b.w, b.x + dx));
      const ny = Math.max(0, Math.min(1 - b.h, b.y + dy));
      setDraftBorder({ x: nx, y: ny, w: b.w, h: b.h });
      return;
    }

    if (drag.mode.includes('w')) x1 = Math.max(0, Math.min(x2 - MIN_SIZE, b.x + dx));
    if (drag.mode.includes('e')) x2 = Math.min(1, Math.max(x1 + MIN_SIZE, b.x + b.w + dx));
    if (drag.mode.includes('n')) y1 = Math.max(0, Math.min(y2 - MIN_SIZE, b.y + dy));
    if (drag.mode.includes('s')) y2 = Math.min(1, Math.max(y1 + MIN_SIZE, b.y + b.h + dy));

    setDraftBorder({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
  };

  const selesaiGeserBorder = () => {
    dragStateRef.current = null;
  };

  const terapkanBorderManual = async () => {
    if (!draftBorder) return;
    await updateHalamanAktif({ cropBox: draftBorder });
    setModeEditBorder(false);
  };

  const handleAmbilGaleri = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setProcessing(true);
    try {
      const baru = [];
      for (const f of files) {
        const processed = await prosesHalamanScan(f, {
          filterMode: 'magic',
          cropBox: null,
          autoCrop: true,
          rotasi: 0,
        });
        baru.push({
          rawBlob: f,
          cropBox: processed.cropBox ?? null,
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
      const nextCrop = Object.prototype.hasOwnProperty.call(changes, 'cropBox')
        ? changes.cropBox
        : current.cropBox;
      const useAutoCrop = Boolean(changes.autoCrop);

      const processed = await prosesHalamanScan(current.rawBlob, {
        filterMode: nextFilter,
        cropBox: useAutoCrop ? null : nextCrop,
        autoCrop: useAutoCrop,
        rotasi: nextRotasi,
      });

      setHalamanList((prev) =>
        prev.map((item, idx) =>
          idx === activeIdx
            ? {
                ...item,
                filterMode: nextFilter,
                rotasi: nextRotasi,
                cropBox: processed.cropBox ?? nextCrop,
                ...processed,
              }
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
            {/* Preview Halaman Aktif atau Editor Border */}
            <div className="bg-slate-950 rounded-xl border border-slate-800 p-3 flex items-center justify-center min-h-[260px] max-h-[50vh]">
              {modeEditBorder && rawPreviewUrl && draftBorder ? (
                <div className="flex flex-col items-center gap-2 w-full">
                  <p className="text-[11px] text-emerald-300 font-semibold">
                    Geser sudut hijau untuk menyesuaikan border kertas
                  </p>
                  <div
                    ref={borderBoxRef}
                    onPointerMove={geserBorder}
                    onPointerUp={selesaiGeserBorder}
                    onPointerCancel={selesaiGeserBorder}
                    className="relative inline-block select-none touch-none"
                  >
                    <img
                      src={rawPreviewUrl}
                      alt="Atur Border Kertas"
                      draggable={false}
                      className="max-h-[38vh] w-auto object-contain rounded"
                    />
                    {/* Area Border Crop */}
                    <div
                      onPointerDown={(e) => mulaiGeserBorder('move', e)}
                      style={{
                        left: `${draftBorder.x * 100}%`,
                        top: `${draftBorder.y * 100}%`,
                        width: `${draftBorder.w * 100}%`,
                        height: `${draftBorder.h * 100}%`,
                      }}
                      className="absolute border-2 border-emerald-400 bg-emerald-400/10 cursor-move"
                    >
                      {[
                        { key: 'nw', cls: '-top-2 -left-2 cursor-nwse-resize' },
                        { key: 'ne', cls: '-top-2 -right-2 cursor-nesw-resize' },
                        { key: 'se', cls: '-bottom-2 -right-2 cursor-nwse-resize' },
                        { key: 'sw', cls: '-bottom-2 -left-2 cursor-nesw-resize' },
                      ].map((h) => (
                        <div
                          key={h.key}
                          onPointerDown={(e) => mulaiGeserBorder(h.key, e)}
                          className={`absolute w-4 h-4 rounded-full bg-emerald-400 border-2 border-slate-950 shadow ${h.cls}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                activePage && (
                  <img
                    src={activePage.previewDataUrl}
                    alt={`Halaman ${activeIdx + 1}`}
                    className="max-h-[44vh] w-auto object-contain rounded shadow"
                  />
                )
              )}
            </div>

            {modeEditBorder ? (
              <div className="flex items-center justify-end gap-2 bg-slate-800/70 p-2.5 rounded-xl border border-slate-700">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => setModeEditBorder(false)}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={terapkanBorderManual}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-bold"
                >
                  {processing ? 'Memproses...' : '✅ Terapkan Border'}
                </button>
              </div>
            ) : (
              <>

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

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={processing}
                  onClick={bukaAturBorder}
                  className="px-2.5 py-1.5 bg-blue-600/80 hover:bg-blue-600 rounded-lg text-[11px] font-semibold"
                  title="Sesuaikan border kertas secara manual"
                >
                  📐 Atur Border
                </button>
                {activePage?.cropBox ? (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => updateHalamanAktif({ cropBox: null })}
                    className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-[11px] font-semibold"
                    title="Tampilkan penuh tanpa auto-crop"
                  >
                    ⛶ Full Frame
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => updateHalamanAktif({ autoCrop: true })}
                    className="px-2.5 py-1.5 bg-emerald-700/80 hover:bg-emerald-600 rounded-lg text-[11px] font-semibold"
                    title="Crop otomatis sesuai tepi kertas"
                  >
                    ✂️ Auto-Crop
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
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
