'use client';
import { useEditor } from '@/store/editor';
import { t } from '@/lib/i18n';
import { addFloor } from '@/lib/project';
import { Icon } from './Icon';

export function useAddFloor() {
  return () => {
    const st = useEditor.getState(); let msg = '', ms = 3500;
    st.mutate((P) => {
      const { floor, below, res } = addFloor(P);
      if (!res) msg = t('floorAdded', { f: floor.name });
      else if (res.ok) { msg = t('stairsPlaced', { f: floor.name, s: res.type === 'stairs' ? t('straight') : t('lshape'), r: res.room, b: below.name }) + (res.overlap ? t('stairsOverlap') : ''); if (res.overlap) ms = 7000; }
      else { msg = t('stairsNoSpace', { f: floor.name, b: below.name, r: res.room || '—' }); ms = 7000; }
    });
    st.setSel(null); st.showToast(msg, ms);
  };
}

export default function FloorBar() {
  const p = useEditor((s) => s.project)!;
  useEditor((s) => s.rev); useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate), setSel = useEditor((s) => s.setSel);
  const add = useAddFloor();
  return (
    <div className="absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-200px)] gap-0.5 overflow-x-auto rounded-xl border border-line bg-white p-1 shadow-sm dark:border-line-dark dark:bg-panel-dark">
      {p.floors.map((f, i) => (
        <button key={f.id} type="button" onClick={() => { mutate((P) => { P.cur = i; }, false); setSel(null); }} aria-pressed={p.cur === i}
          className={`flex-none whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-bold ${p.cur === i ? 'bg-ink text-white dark:bg-slate-100 dark:text-ink' : 'text-ink hover:bg-paper dark:text-slate-100 dark:hover:bg-paper-dark'}`}>{f.name}</button>
      ))}
      <button type="button" onClick={add} className="flex flex-none items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-bold text-accent hover:bg-accent-soft dark:hover:bg-accent/15"><Icon n="plus" size={16} />{t('floors')}</button>
    </div>
  );
}
