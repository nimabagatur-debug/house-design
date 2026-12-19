'use client';
import { findSel, useEditor } from '@/store/editor';
import { actions } from '@/lib/plan2d';
import { t } from '@/lib/i18n';
import { Icon } from './Icon';
import type { Opening } from '@/lib/types';

export default function SelBar() {
  const p = useEditor((s) => s.project)!, sel = useEditor((s) => s.sel), view = useEditor((s) => s.view);
  useEditor((s) => s.rev); useEditor((s) => s.lang);
  const setPanels = useEditor((s) => s.setPanels);
  if (!sel || view !== 'plan') return null;
  const o = findSel(p, sel); if (!o) return null;
  const b = 'flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold text-ink hover:bg-paper dark:text-slate-100 dark:hover:bg-paper-dark';
  return (
    <div className="absolute bottom-[136px] left-1/2 z-10 flex -translate-x-1/2 sm:bottom-auto sm:top-3 gap-0.5 rounded-xl border border-line bg-white p-1 shadow-[0_8px_24px_rgba(32,41,50,.14)] dark:border-line-dark dark:bg-panel-dark">
      {sel.kind === 'item' && <><button className={b} onClick={() => actions.rotate(90)} aria-label={t('rotate90')}><Icon n="rot" size={18} />90°</button><button className={b} onClick={() => actions.duplicate()} aria-label={t('duplicate')}><Icon n="copy" size={18} /></button></>}
      {sel.kind === 'opening' && (o as Opening).type === 'door' && <><button className={b} onClick={() => actions.flip(1)}><Icon n="flip" size={18} /><span className="hidden sm:inline">{t('flipHinge')}</span></button><button className={b} onClick={() => actions.flip(2)}><Icon n="flip" size={18} className="rotate-90" /><span className="hidden sm:inline">{t('flipSwing')}</span></button></>}
      <button className={b + ' lg:hidden'} onClick={() => setPanels({ rightOpen: true, leftOpen: false })} aria-label="Edit"><Icon n="edit" size={18} /></button>
      <button className={b + ' text-orange-700 dark:text-orange-400'} onClick={() => actions.remove()} aria-label={t('delete')}><Icon n="trash" size={18} /></button>
    </div>
  );
}
