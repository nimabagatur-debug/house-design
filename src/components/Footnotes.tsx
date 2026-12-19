'use client';
import { SOURCES } from '@/lib/sources';
import { getLang, L } from '@/lib/i18n';

/** Superscript footnote marker linking to the list at the bottom of the view */
export function Fn({ n }: { n: number }) {
  return <sup className="ml-0.5"><a href={`#fn-${n}`} onClick={(e) => { e.preventDefault(); document.getElementById(`fn-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className="font-bold text-accent no-underline hover:underline" aria-label={L(`Тайлбар ${n}`, `Note ${n}`)}>{n}</a></sup>;
}

/** Numbered source list */
export function Footnotes({ ids }: { ids: number[] }) {
  const mn = getLang() === 'mn';
  return (
    <footer className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-5 text-xs leading-relaxed text-ink-soft dark:border-line-dark dark:bg-panel-dark dark:text-slate-400">
      <b className="text-sm text-ink dark:text-slate-100">{L('Тайлбар ба эх сурвалж', 'Notes and sources')}</b>
      <ol className="flex flex-col gap-1.5">
        {SOURCES.filter((s) => ids.includes(s.n)).map((s) => (
          <li key={s.n} id={`fn-${s.n}`} className="flex gap-2 scroll-mt-24"><b className="w-4 flex-none text-right text-accent">{s.n}</b>
            <span>{mn ? s.mn : s.en} <a href={s.url} target="_blank" rel="noreferrer" className="break-all text-accent underline">{s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a></span></li>
        ))}
      </ol>
      <span>{L('Бүх тооцоо урьдчилсан, үзэл баримтлалын шатных. Барихын өмнө мэргэжлийн архитектор, инженерээр хянуулна уу.', 'All figures are early, concept-stage estimates. Have a licensed architect and engineer review before building.')}</span>
    </footer>
  );
}
