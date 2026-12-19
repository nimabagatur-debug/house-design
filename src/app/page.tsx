'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Icon, Logo } from '@/components/Icon';
import { LangTheme } from '@/components/LangTheme';
import { MiniPlan } from '@/components/MiniPlan';
import { Toast } from '@/components/Toast';
import { useEditor } from '@/store/editor';
import { t } from '@/lib/i18n';
import { blank, sample } from '@/lib/project';
import { deleteProject, listProjects, saveProject, stashProject, type ProjectMeta } from '@/lib/storage';
import { signOut, useUser } from '@/lib/useUser';
import type { Project } from '@/lib/types';

export default function Home() {
  const lang = useEditor((s) => s.lang);
  const router = useRouter();
  const { email, cloud } = useUser();
  const [list, setList] = useState<ProjectMeta[] | null>(null);
  const refresh = () => listProjects().then(setList).catch(() => setList([]));
  useEffect(() => { refresh(); }, [email]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const preview = useMemo(() => sample(), [lang]);

  const start = async (p: Project) => {
    stashProject(p);
    try { await saveProject(p); } catch (e) { console.error(e); }
    router.push('/editor/' + p.id);
  };
  const steps: [string, string][] = [[t('step1'), t('step1d')], [t('step2'), t('step2d')], [t('step3'), t('step3d')]];
  const tpls: { title: string; desc: string; make: () => Project; p: Project }[] = [
    { title: t('blankPlan'), desc: t('blankPlanD'), make: () => blank(), p: blank() },
    { title: t('samplePlan'), desc: t('samplePlanD'), make: () => sample(), p: preview },
  ];

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 dark:border-line-dark dark:bg-panel-dark sm:px-10">
        <Link href="/" className="text-ink dark:text-slate-100" aria-label="GerPrint"><Logo size={30} /></Link>
        <div className="flex items-center gap-2">
          <LangTheme />
          {cloud && (email
            ? <button onClick={() => signOut()} className="hidden rounded-xl px-3 py-2 text-sm font-bold text-ink-soft hover:bg-paper dark:text-slate-300 dark:hover:bg-paper-dark sm:inline-flex" title={email}>{t('logout')}</button>
            : <Link href="/login" className="rounded-xl px-3 py-2 text-sm font-bold text-accent hover:bg-accent-soft dark:hover:bg-paper-dark">{t('login')}</Link>)}
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-4 sm:px-10">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-14">
          <div className="flex min-w-0 flex-col gap-5">
            <h1 className="text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-[52px]">{t('heroTitle')}</h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-ink-soft dark:text-slate-300">{t('heroText')}</p>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => start(blank())} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-white hover:bg-accent-dark"><Icon n="plus" size={20} sw={2.2} />{t('startNew')}</button>
              <a href="#templates" className="inline-flex min-h-[48px] items-center rounded-xl border border-line bg-white px-5 text-base font-bold text-ink hover:bg-paper dark:border-line-dark dark:bg-panel-dark dark:text-slate-100">{t('fromTemplate')}</a>
            </div>
            <ol className="mt-2 flex flex-col gap-4">
              {steps.map(([a, b], i) => (
                <li key={i} className="flex items-start gap-3.5">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-accent-soft font-extrabold text-accent dark:bg-accent/20">{i + 1}</span>
                  <span className="flex flex-col"><b className="text-[15px]">{a}</b><span className="text-sm text-ink-soft dark:text-slate-400">{b}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <button onClick={() => start(sample())} className="group flex min-w-0 flex-col gap-3 rounded-[20px] border border-line bg-white p-5 text-left shadow-[0_20px_50px_rgba(32,41,50,.08)] transition hover:border-accent dark:border-line-dark dark:bg-panel-dark">
            <span className="flex flex-wrap items-center justify-between gap-1"><b className="text-[15px]">{t('samplePlan')}</b><span className="text-sm text-ink-soft dark:text-slate-400">{t('samplePlanD')}</span></span>
            <span className="flex justify-center rounded-xl bg-[#fbfcfd] p-2 dark:bg-paper-dark"><MiniPlan p={preview} w={560} h={420} /></span>
          </button>
        </section>

        <section id="templates" className="flex flex-col gap-4 pb-10">
          <h2 className="text-2xl font-extrabold tracking-tight">{t('templates')}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
            {tpls.map((tp) => (
              <button key={tp.title} onClick={() => start(tp.make())} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white text-left transition hover:border-accent dark:border-line-dark dark:bg-panel-dark">
                <span className="flex justify-center border-b border-line bg-[#f8fafc] dark:border-line-dark dark:bg-paper-dark"><MiniPlan p={tp.p} /></span>
                <span className="flex flex-col gap-1 px-4 py-3"><b className="text-[15px]">{tp.title}</b><span className="text-[13px] text-ink-soft dark:text-slate-400">{tp.desc}</span></span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3 pb-14">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-2xl font-extrabold tracking-tight">{t('recent')}</h2>
            <span className="flex items-center gap-1.5 text-[13px] text-ink-soft dark:text-slate-400"><Icon n={email ? 'cloud' : 'file'} size={16} />{email ? t('cloudOn') + ' · ' + email : t('localOnly')}</span>
          </div>
          {list && list.length === 0 && <p className="rounded-2xl border border-dashed border-line p-6 text-ink-soft dark:border-line-dark dark:text-slate-400">{t('noRecent')}</p>}
          <ul className="grid gap-3 md:grid-cols-2">
            {(list || []).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3 dark:border-line-dark dark:bg-panel-dark">
                <Link href={'/editor/' + m.id} className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-[15px]">{m.name}</b>
                  <span className="text-[13px] text-ink-soft dark:text-slate-400">{m.area} m² · {m.floors} {t('floor').toLowerCase()} · {new Date(m.updatedAt).toLocaleString(lang === 'mn' ? 'mn-MN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </Link>
                <button onClick={async () => { await deleteProject(m.id); refresh(); }} aria-label={t('delete') + ': ' + m.name} className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-soft hover:bg-orange-50 hover:text-orange-700 dark:hover:bg-orange-950/40"><Icon n="trash" size={18} /></button>
                <Link href={'/editor/' + m.id} aria-label={t('open') + ': ' + m.name} className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-soft hover:bg-paper dark:hover:bg-paper-dark"><Icon n="chev" size={18} /></Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="border-t border-line px-4 py-6 text-center text-[13px] text-ink-soft dark:border-line-dark dark:text-slate-400 sm:px-10">{t('conceptual')}</footer>
      <Toast />
    </div>
  );
}
