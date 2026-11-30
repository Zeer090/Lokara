/**
 * Toast.jsx — Custom animated popup pengganti window.alert()
 * Gunakan: import { useToast, ToastContainer } from '../components/Toast.jsx'
 *
 * Di root App.jsx tambahkan: <ToastContainer />
 * Di komponen manapun: const { toast } = useToast();
 *   toast.success('Berhasil disimpan!');
 *   toast.error('Gagal memuat data.');
 *   toast.info('Perlu perhatian.');
 *   toast.warning('Periksa kembali.');
 */
import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

/* ─── Context ─────────────────────────────────────────────── */
const ToastCtx = createContext(null);

/* ─── SVG Icons (no emoji) ─────────────────────────────────── */
const CheckIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
    <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
  </svg>
);
const XIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
  </svg>
);
const WarnIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
    <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
  </svg>
);
const InfoIcon = () => (
  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z" clipRule="evenodd" />
  </svg>
);
const CloseBtn = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" className="w-3.5 h-3.5">
    <path d="M3.72 3.72a.75.75 0 011.06 0L8 6.94l3.22-3.22a.75.75 0 111.06 1.06L9.06 8l3.22 3.22a.75.75 0 11-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 01-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 010-1.06z" />
  </svg>
);

/* ─── Config per type ──────────────────────────────────────── */
const TYPE_CFG = {
  success: {
    icon: CheckIcon,
    bar:  'bg-emerald-500',
    ring: 'bg-emerald-100 text-emerald-600',
    title:'Berhasil',
  },
  error: {
    icon: XIcon,
    bar:  'bg-rose-500',
    ring: 'bg-rose-100 text-rose-600',
    title:'Terjadi Kesalahan',
  },
  warning: {
    icon: WarnIcon,
    bar:  'bg-amber-500',
    ring: 'bg-amber-100 text-amber-700',
    title:'Peringatan',
  },
  info: {
    icon: InfoIcon,
    bar:  'bg-blue-500',
    ring: 'bg-blue-100 text-blue-600',
    title:'Informasi',
  },
};

/* ─── Provider ─────────────────────────────────────────────── */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const push = useCallback((type, message, duration = 4500) => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, type, message, duration }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
    return id;
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = {
    success: (msg, dur) => push('success', msg, dur),
    error:   (msg, dur) => push('error',   msg, dur),
    warning: (msg, dur) => push('warning', msg, dur),
    info:    (msg, dur) => push('info',    msg, dur),
  };

  return (
    <ToastCtx.Provider value={{ toast, dismiss }}>
      {children}
      <ToastContainer toasts={toasts} dismiss={dismiss} />
    </ToastCtx.Provider>
  );
}

/* ─── Hook ─────────────────────────────────────────────────── */
export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be inside <ToastProvider>');
  return ctx;
}

/* ─── Single Toast Card ────────────────────────────────────── */
function ToastCard({ id, type, message, duration, dismiss }) {
  const cfg = TYPE_CFG[type] || TYPE_CFG.info;
  const Icon = cfg.icon;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24, scale: 0.95 }}
      animate={{ opacity: 1, y: 0,  scale: 1    }}
      exit={{    opacity: 0, y: -16, scale: 0.95, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className="relative w-[340px] max-w-[90vw] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
    >
      {/* Top colour bar */}
      <div className={`h-1 w-full ${cfg.bar}`} />

      {/* Progress bar */}
      {duration > 0 && (
        <motion.div
          className={`absolute top-0 left-0 h-1 ${cfg.bar} opacity-30`}
          initial={{ width: '100%' }}
          animate={{ width: '0%' }}
          transition={{ duration: duration / 1000, ease: 'linear' }}
        />
      )}

      <div className="flex items-start gap-3 px-4 pt-4 pb-4">
        {/* Icon ring */}
        <div className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${cfg.ring}`}>
          <Icon />
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0 pt-0.5">
          <p className="text-sm font-bold text-slate-800">{cfg.title}</p>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{message}</p>
        </div>

        {/* Close */}
        <button
          onClick={() => dismiss(id)}
          className="shrink-0 w-6 h-6 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition mt-0.5"
        >
          <CloseBtn />
        </button>
      </div>
    </motion.div>
  );
}

/* ─── Container (renders in portal-like fixed position) ──────── */
function ToastContainer({ toasts, dismiss }) {
  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 items-end pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto">
            <ToastCard {...t} dismiss={dismiss} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
