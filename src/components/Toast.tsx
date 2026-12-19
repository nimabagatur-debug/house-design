'use client';
import { useEffect, useState } from 'react';
import { useEditor } from '@/store/editor';

export function Toast() {
  const toast = useEditor((s) => s.toast);
  const [show, setShow] = useState(false);
  useEffect(() => { if (!toast) return; setShow(true); const h = setTimeout(() => setShow(false), toast.ms); return () => clearTimeout(h); }, [toast]);
  if (!toast) return null;
  return (
    <div role="status" aria-live="polite" className={`pointer-events-none fixed left-1/2 top-20 z-[90] max-w-[90vw] -translate-x-1/2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-opacity dark:bg-slate-100 dark:text-ink ${show ? 'opacity-100' : 'opacity-0'}`}>
      {toast.msg}
    </div>
  );
}
