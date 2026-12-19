'use client';
import { NavLink } from '@/lib/nav';
import { useState } from 'react';
import { Logo } from '@/components/Icon';
import { LangTheme } from '@/components/LangTheme';
import { useEditor } from '@/store/editor';
import { t } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  useEditor((s) => s.lang);
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [err, setErr] = useState('');
  const sb = supabase();
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (!sb) return;
    setState('sending'); setErr('');
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + '/' } });
    if (error) { setErr(error.message); setState('error'); } else setState('sent');
  };
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 dark:border-line-dark dark:bg-panel-dark sm:px-10">
        <NavLink to={{ name: 'home' }} aria-label="GerPrint"><Logo size={30} /></NavLink><LangTheme />
      </header>
      <main className="flex flex-1 items-center justify-center p-4">
        <form onSubmit={send} className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-line bg-white p-6 dark:border-line-dark dark:bg-panel-dark">
          <h1 className="text-2xl font-extrabold">{t('loginTitle')}</h1>
          {!sb ? <p className="text-ink-soft dark:text-slate-300">{t('noSupabase')}</p> : <>
            <p className="text-ink-soft dark:text-slate-300">{t('loginText')}</p>
            <label className="flex flex-col gap-1 text-sm font-semibold">{t('email')}
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-accent dark:border-line-dark dark:bg-paper-dark" />
            </label>
            <button disabled={state === 'sending'} className="min-h-[46px] rounded-xl bg-accent font-bold text-white hover:bg-accent-dark disabled:opacity-60">{state === 'sending' ? '…' : t('sendLink')}</button>
            {state === 'sent' && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">{t('linkSent')}</p>}
            {state === 'error' && <p role="alert" className="rounded-xl bg-orange-50 p-3 text-sm font-semibold text-orange-800 dark:bg-orange-950/40 dark:text-orange-300">{err}</p>}
          </>}
          <NavLink to={{ name: 'home' }} className="text-sm font-bold text-accent">← {t('back')}</NavLink>
        </form>
      </main>
    </div>
  );
}
