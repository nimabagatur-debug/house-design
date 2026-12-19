'use client';
import { useRouter } from 'next/navigation';
import { NavLink, go } from '@/lib/nav';
import { useEffect, useMemo, useState } from 'react';
import { Icon, Logo } from '@/components/Icon';
import { LangTheme } from '@/components/LangTheme';
import { MiniPlan } from '@/components/MiniPlan';
import dynamic from 'next/dynamic';
import { projectArea } from '@/lib/project';
const HeroHouse3D = dynamic(() => import('@/components/HeroHouse3D'), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-[#cfe2f1] dark:bg-[#1b2a38]" /> });
import { Toast } from '@/components/Toast';
import { useEditor } from '@/store/editor';
import { t } from '@/lib/i18n';
import { blank, sample } from '@/lib/project';
import { SAMPLES, fromWizard, randomGood } from '@/lib/generate';
import { validate } from '@/lib/validate';
import { WizardModal } from '@/components/WizardModal';
import { L } from '@/lib/i18n';
import { listPartners } from '@/lib/storage';
import { PARTNER_CONTACT_EMAIL, type Partner } from '@/config/partners';
import { deleteProject, listProjects, saveProject, stashProject, type ProjectMeta } from '@/lib/storage';
import { signOut, useUser } from '@/lib/useUser';
import type { Project } from '@/lib/types';

export default function HomeScreen() {
  const lang = useEditor((s) => s.lang);
  const router = useRouter();
  const { email, cloud } = useUser();
  const [list, setList] = useState<ProjectMeta[] | null>(null);
  const [wiz, setWiz] = useState(false);
  const [allSamples, setAllSamples] = useState(false);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [contact, setContact] = useState<Partner | null>(null);
  useEffect(() => { listPartners().then(setPartners).catch(() => {}); }, []);
  const refresh = () => listProjects().then(setList).catch(() => setList([]));
  useEffect(() => { refresh(); }, [email]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // random house for the hero card, made in the browser (a new one on every visit and on the dice button)
  const [hero, setHero] = useState<Project | null>(null);
  const [heroTab, setHeroTab] = useState<'3d' | '2d'>('3d');
  const roll = () => setHero(randomGood(Date.now(), validate));
  useEffect(() => { roll(); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const theme = useEditor((s) => s.theme);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const samples = useMemo(() => SAMPLES.map((s) => ({ s, p: s.make() })), [lang]);

  const start = async (p: Project) => {
    stashProject(p);
    try { await saveProject(p); } catch (e) { console.error(e); }
    go({ name: 'editor', id: p.id }, router.push);
  };
  const steps: [string, string][] = [[t('step1'), t('step1d')], [t('step2'), t('step2d')], [t('step3'), t('step3d')]];

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 dark:border-line-dark dark:bg-panel-dark sm:px-10">
        <NavLink to={{ name: 'home' }} className="text-ink dark:text-slate-100" aria-label="GerPrint"><Logo size={30} /></NavLink>
        <div className="flex items-center gap-2">
          <LangTheme />
          {cloud && (email
            ? <button onClick={() => signOut()} className="hidden rounded-xl px-3 py-2 text-sm font-bold text-ink-soft hover:bg-paper dark:text-slate-300 dark:hover:bg-paper-dark sm:inline-flex" title={email}>{t('logout')}</button>
            : <NavLink to={{ name: 'login' }} className="rounded-xl px-3 py-2 text-sm font-bold text-accent hover:bg-accent-soft dark:hover:bg-paper-dark">{t('login')}</NavLink>)}
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-4 sm:px-10">
        <section className="grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-14">
          <div className="flex min-w-0 flex-col gap-5">
            <h1 className="text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-[52px]">{t('heroTitle')}</h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-ink-soft dark:text-slate-300">{t('heroText')}</p>
            <div className="flex flex-wrap gap-3">
              <button onClick={() => setWiz(true)} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-white hover:bg-accent-dark"><Icon n="wand" size={20} sw={2.2} />{L('Төлөвлөгөө үүсгэх', 'Create a plan')}</button>
              <button onClick={() => start(blank())} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-line bg-white px-5 text-base font-bold text-ink hover:bg-paper dark:border-line-dark dark:bg-panel-dark dark:text-slate-100"><Icon n="plus" size={20} sw={2.2} />{L('Хоосноос эхлэх', 'Blank plan')}</button>
              <button onClick={() => start(randomGood(Date.now(), validate))} className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-line bg-white px-5 text-base font-bold text-ink hover:bg-paper dark:border-line-dark dark:bg-panel-dark dark:text-slate-100"><Icon n="dice" size={20} />{L('Санамсаргүй загвар', 'Random design')}</button>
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
          <div className="flex min-w-0 flex-col gap-3 rounded-[20px] border border-line bg-white p-4 shadow-[0_20px_50px_rgba(32,41,50,.08)] dark:border-line-dark dark:bg-panel-dark sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex min-w-0 flex-col"><b className="truncate text-[15px]">{L('Санамсаргүй байшин', 'Random house')}</b>
                <span className="text-sm text-ink-soft dark:text-slate-400">{hero ? `${hero.floors.length} ${L('давхар', hero.floors.length > 1 ? 'storeys' : 'storey')} · ${hero.floors.reduce((a, f) => a + f.rooms.length, 0)} ${L('өрөө', 'rooms')} · ${projectArea(hero).toFixed(0)} m²` : '…'}</span></span>
              <span className="flex gap-1.5">
                <span className="flex rounded-xl bg-paper p-1 dark:bg-paper-dark" role="tablist">{(['3d', '2d'] as const).map((k) => <button key={k} role="tab" aria-selected={heroTab === k} onClick={() => setHeroTab(k)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${heroTab === k ? 'bg-white shadow-sm dark:bg-panel-dark' : 'text-ink-soft dark:text-slate-400'}`}>{k.toUpperCase()}</button>)}</span>
                <button onClick={roll} aria-label={L('Өөр байшин', 'Another house')} title={L('Өөр байшин', 'Another house')} className="flex h-10 w-10 items-center justify-center rounded-xl border border-line hover:bg-paper dark:border-line-dark dark:hover:bg-paper-dark"><Icon n="dice" size={20} /></button>
              </span>
            </div>
            <div className="relative h-[300px] overflow-hidden rounded-xl sm:h-[340px]">
              {hero && heroTab === '3d' && <HeroHouse3D key={hero.id} p={hero} dark={theme === 'dark'} />}
              {hero && heroTab === '2d' && <div className={`grid h-full gap-2 ${hero.floors.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>{hero.floors.map((f, i) => <div key={f.id} className="flex min-w-0 flex-col items-center justify-center rounded-xl bg-[#fbfcfd] p-2 dark:bg-paper-dark"><MiniPlan p={hero} floor={i} w={hero.floors.length > 1 ? 300 : 560} h={hero.floors.length > 1 ? 280 : 300} detail /><span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{f.name}</span></div>)}</div>}
            </div>
            {hero && heroTab === '3d' && <div className={`grid gap-2 ${hero.floors.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>{hero.floors.map((f, i) => <button key={f.id} onClick={() => setHeroTab('2d')} className="flex items-center gap-2 rounded-xl bg-[#fbfcfd] p-1.5 text-left dark:bg-paper-dark"><span className="w-[110px] flex-none"><MiniPlan p={hero} floor={i} w={110} h={70} /></span><span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{f.name}<br />{f.rooms.length} {L('өрөө', 'rooms')}</span></button>)}</div>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-ink-soft dark:text-slate-400">{L('Чирж эргүүлнэ · шоо дээр дарвал өөр байшин', 'Drag to turn · press the dice for another house')}</span>
              <button onClick={() => hero && start(hero)} disabled={!hero} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-4 font-bold text-white hover:bg-black disabled:opacity-50 dark:bg-slate-100 dark:text-ink"><Icon n="edit" size={18} />{L('Энэ байшинг засах', 'Edit this house')}</button>
            </div>
          </div>
        </section>

        <section id="templates" className="flex flex-col gap-4 pb-10">
          <div className="flex flex-wrap items-end justify-between gap-2"><h2 className="text-2xl font-extrabold tracking-tight">{t('templates')}</h2><span className="text-sm text-ink-soft dark:text-slate-400">{L('Бүгд үнэгүй · нээгээд дуртайгаараа засна', 'All free · open one and change anything')}</span></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(allSamples ? samples : samples.filter(({ s: x }) => ['sL', 'sG', 'sW'].includes(x.key))).map(({ s: tp, p: pp }) => (
              <button key={tp.key} onClick={() => start(tp.make())} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white text-left transition hover:border-accent dark:border-line-dark dark:bg-panel-dark">
                <span className="flex justify-center border-b border-line bg-[#f8fafc] p-1 dark:border-line-dark dark:bg-paper-dark"><MiniPlan p={pp} w={300} h={200} /></span>
                <span className="flex flex-col gap-1 px-4 py-3"><b className="text-[15px]">{tp.title()}</b><span className="text-[13px] text-ink-soft dark:text-slate-400">{tp.desc()}</span></span>
              </button>
            ))}
            <button onClick={() => setWiz(true)} className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-accent/60 bg-accent-soft/40 p-4 text-center text-accent dark:bg-accent/10">
              <Icon n="wand" size={28} /><b className="text-[15px]">{L('Өөрийн хэмжээгээр үүсгэх', 'Make one to your size')}</b><span className="text-[13px] text-ink-soft dark:text-slate-400">{L('Өргөн, гүн, өрөөний тоо, хэв маяг', 'Width, depth, rooms, style')}</span>
            </button>
          </div>
          <button onClick={() => setAllSamples(!allSamples)} className="mx-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-white px-5 font-bold hover:bg-paper dark:border-line-dark dark:bg-panel-dark dark:hover:bg-paper-dark">{allSamples ? L('Цөөн харуулах', 'Show fewer') : L(`Бүх загварыг харах (${samples.length})`, `Show all designs (${samples.length})`)}<Icon n="down" size={18} className={allSamples ? 'rotate-180' : ''} /></button>
        </section>

        <section className="flex flex-col gap-4 pb-10">
          <div><h2 className="text-2xl font-extrabold tracking-tight">{L('Барилгын компаниудын загвар', 'Designs from building companies')}</h2>
            <p className="text-sm text-ink-soft dark:text-slate-400">{L('Хамтрагч компаниудын бэлэн загвараар эхэлж, тэдэнтэй шууд холбогдоно.', 'Start from a partner company\'s design and contact them directly.')}</p></div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {partners.map((pt) => (
              <article key={pt.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 dark:border-line-dark dark:bg-panel-dark">
                <header className="flex items-center gap-3">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl text-white" style={{ background: pt.color || '#202932' }}><Icon n="building" size={22} /></span>
                  <span className="flex min-w-0 flex-col"><b className="truncate">{pt.name}</b><span className="text-xs text-ink-soft dark:text-slate-400">{pt.city}{pt.demo ? ' · ' + L('жишээ карт', 'example card') : ''}</span></span>
                </header>
                {(pt.about_mn || pt.about_en) && <p className="text-sm text-ink-soft dark:text-slate-400">{lang === 'mn' ? pt.about_mn : pt.about_en || pt.about_mn}</p>}
                <ul className="flex flex-col gap-1.5">
                  {pt.templates.map((tp, i) => { const smp = SAMPLES.find((x) => x.key === tp.sample); return (
                    <li key={i}><button onClick={() => { const pr = tp.wizard ? fromWizard(tp.wizard) : smp ? smp.make() : blank(); pr.name = lang === 'mn' ? tp.title_mn : tp.title_en; pr.meta = { ...(pr.meta || {}), partner: pt.name }; start(pr); }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-paper px-3 py-2.5 text-left text-sm font-semibold hover:bg-accent-soft dark:bg-paper-dark dark:hover:bg-accent/20">
                      <span className="min-w-0 truncate">{lang === 'mn' ? tp.title_mn : tp.title_en}</span>
                      <span className="flex-none text-xs text-ink-soft dark:text-slate-400">{tp.price_from ? L(`${(tp.price_from / 1e6).toFixed(0)} сая ₮-өөс`, `from ${(tp.price_from / 1e6).toFixed(0)}M ₮`) : ''}</span>
                    </button></li>); })}
                </ul>
                <button onClick={() => setContact(pt)} className="mt-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line font-bold hover:bg-paper dark:border-line-dark dark:hover:bg-paper-dark"><Icon n="phone" size={18} />{L('Холбогдох', 'Contact')}</button>
              </article>
            ))}
            <article className="flex flex-col justify-center gap-2 rounded-2xl border border-dashed border-line p-5 dark:border-line-dark">
              <b>{L('Та барилгын компани уу?', 'Are you a building company?')}</b>
              <p className="text-sm text-ink-soft dark:text-slate-400">{L('Өөрийн загваруудаа GerPrint-д байршуулж, захиалагчидтай шууд холбогдоорой. Үнэгүй.', 'Put your house designs on GerPrint and reach clients directly. Free.')}</p>
              {PARTNER_CONTACT_EMAIL && <a href={`mailto:${PARTNER_CONTACT_EMAIL}?subject=GerPrint partner`} className="inline-flex w-fit items-center gap-2 text-sm font-bold text-accent"><Icon n="mail" size={16} />{PARTNER_CONTACT_EMAIL}</a>}
            </article>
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
                <NavLink to={{ name: 'editor', id: m.id }} className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-[15px]">{m.name}</b>
                  <span className="text-[13px] text-ink-soft dark:text-slate-400">{m.area} m² · {m.floors} {t('floor').toLowerCase()} · {new Date(m.updatedAt).toLocaleString(lang === 'mn' ? 'mn-MN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </NavLink>
                <button onClick={async () => { await deleteProject(m.id); refresh(); }} aria-label={t('delete') + ': ' + m.name} className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-soft hover:bg-orange-50 hover:text-orange-700 dark:hover:bg-orange-950/40"><Icon n="trash" size={18} /></button>
                <NavLink to={{ name: 'editor', id: m.id }} aria-label={t('open') + ': ' + m.name} className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-soft hover:bg-paper dark:hover:bg-paper-dark"><Icon n="chev" size={18} /></NavLink>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="border-t border-line px-4 py-6 text-center text-[13px] text-ink-soft dark:border-line-dark dark:text-slate-400 sm:px-10">{t('conceptual')}</footer>
      {wiz && <WizardModal onClose={() => setWiz(false)} onCreate={(pr) => { setWiz(false); start(pr); }} />}
      {contact && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true" aria-label={contact.name} onClick={() => setContact(null)}>
          <div className="flex w-full max-w-[420px] flex-col gap-3 rounded-t-3xl bg-white p-6 dark:bg-panel-dark sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><b className="text-lg">{contact.name}</b><button onClick={() => setContact(null)} aria-label={L('Хаах', 'Close')} className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-paper dark:hover:bg-paper-dark"><Icon n="x" /></button></div>
            {contact.demo && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{L('Энэ бол жишээ карт — бодит холбоо барих мэдээлэл алга.', 'This is an example card — it has no real contact details.')}</p>}
            {contact.phone && <a href={`tel:${contact.phone}`} className="flex items-center gap-3 rounded-xl border border-line p-3 font-semibold dark:border-line-dark"><Icon n="phone" size={18} />{contact.phone}</a>}
            {contact.email && <a href={`mailto:${contact.email}`} className="flex items-center gap-3 rounded-xl border border-line p-3 font-semibold dark:border-line-dark"><Icon n="mail" size={18} />{contact.email}</a>}
            {contact.facebook && <a href={contact.facebook} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-line p-3 font-semibold dark:border-line-dark"><Icon n="user" size={18} />Facebook / Messenger</a>}
            {contact.website && <a href={contact.website} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border border-line p-3 font-semibold dark:border-line-dark"><Icon n="cloud" size={18} />{contact.website.replace(/^https?:\/\//, '')}</a>}
            <p className="text-xs text-ink-soft dark:text-slate-400">{L('Төлөвлөгөөгөө .json, PDF зургаар татаж аваад компанид илгээж болно.', 'You can download your plan as .json and PDF sheets and send it to the company.')}</p>
          </div>
        </div>
      )}
      <Toast />
    </div>
  );
}
