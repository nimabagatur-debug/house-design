'use client';
import { useEffect } from 'react';
import { useEditor } from '@/store/editor';

/** Restores language and theme from the browser on first load. */
export function Boot() {
  useEffect(() => {
    try {
      const l = localStorage.getItem('gp:lang'); if (l === 'en' || l === 'mn') useEditor.getState().setLang(l);
      const th = localStorage.getItem('gp:theme'); if (th === 'dark' || th === 'light') useEditor.getState().setTheme(th);
    } catch { /* storage blocked */ }
  }, []);
  return null;
}
