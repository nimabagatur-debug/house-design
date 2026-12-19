'use client';
import { useEffect, useRef, useState } from 'react';
import { useEditor } from '@/store/editor';
import { t, getLang } from '@/lib/i18n';
import { CATALOG, CATS, type Proto } from '@/lib/catalog';
import { drawSymbol } from '@/lib/plan2d';
import { stairDims } from '@/lib/project';
import { Icon } from './Icon';
import { useAddFloor } from './FloorBar';

function Tile({ p, active, onPick }: { p: Proto; active: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d'); if (!c) return;
    const dpr = 2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, 92, 58);
    let w = p.w, d = p.d; if (p.type.startsWith('stairs')) { const sd = stairDims(p.type, 3); w = sd.w; d = sd.d; }
    const s = Math.min(76 / w, 46 / d, 60); c.translate(46, 29); drawSymbol(c, p.type, w, d, p.color, s);
  }, [p]);
  const name = getLang() === 'mn' ? p.mn : p.en;
  return (
    <button type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', p.type)} onClick={onPick} title={name}
      className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border bg-white px-1 py-2 text-ink transition hover:border-accent dark:bg-panel-dark dark:text-slate-100 ${active ? 'border-accent ring-2 ring-accent-soft' : 'border-line dark:border-line-dark'}`}>
      <canvas ref={ref} width={184} height={116} className="h-[58px] w-[92px] rounded-md bg-[#fbfbf9] dark:bg-[#e9ecef]" />
      <b className="w-full truncate px-1 text-center text-[12px]">{name}</b>
      <span className="text-[11px] text-ink-soft dark:text-slate-400">{Math.round(p.w * 100)}×{Math.round(p.d * 100)}</span>
    </button>
  );
}

export default function LeftPanel() {
  useEditor((s) => s.lang); useEditor((s) => s.rev);
  const p = useEditor((s) => s.project)!;
  const placing = useEditor((s) => s.placing), setPlacing = useEditor((s) => s.setPlacing), setTool = useEditor((s) => s.setTool); const setView = useEditor((s) => s.setView);
  const mutate = useEditor((s) => s.mutate), setSel = useEditor((s) => s.setSel), setPanels = useEditor((s) => s.setPanels);
  const [tab, setTab] = useState<'furn' | 'floors'>('furn');
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const addFloor = useAddFloor();
  const list = CATALOG.filter((x) => (cat === 'all' || x.cat === cat) && (!q || (x.mn + ' ' + x.en).toLowerCase().includes(q.toLowerCase())));
  const tabBtn = (k: typeof tab, label: string) => <button type="button" onClick={() => setTab(k)} aria-pressed={tab === k} className={`border-b-2 px-1 py-3 text-[13px] font-bold ${tab === k ? 'border-accent text-ink dark:text-slate-100' : 'border-transparent text-ink-soft dark:text-slate-400'}`}>{label}</button>;
  return (
    <div className="flex h-full flex-col">
      <div className="flex gap-4 border-b border-line px-4 dark:border-line-dark">{tabBtn('furn', t('furniture'))}{tabBtn('floors', t('floors'))}</div>
      {tab === 'furn' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
          <label className="flex items-center gap-2 rounded-xl border border-line bg-paper/70 px-3 text-ink-soft dark:border-line-dark dark:bg-paper-dark"><Icon n="search" size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} className="w-full bg-transparent py-2.5 text-[15px] text-ink outline-none dark:text-slate-100" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CATS.map(([k, mn, en]) => <button key={k} type="button" onClick={() => setCat(k)} aria-pressed={cat === k} className={`rounded-full border px-3 py-1 text-xs font-bold ${cat === k ? 'border-ink bg-ink text-white dark:border-slate-100 dark:bg-slate-100 dark:text-ink' : 'border-line bg-white text-ink dark:border-line-dark dark:bg-panel-dark dark:text-slate-200'}`}>{getLang() === 'mn' ? mn : en}</button>)}
          </div>
          <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-2 overflow-auto pb-2">
            {list.map((x) => <Tile key={x.type} p={x} active={placing?.type === x.type} onPick={() => { setView('plan'); setTool('select'); setPlacing({ type: x.type, rot: 0, x: 0, y: 0 }); setPanels({ leftOpen: false }); }} />)}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 p-3">
          {[...p.floors].map((f, i) => ({ f, i })).reverse().map(({ f, i }) => (
            <button key={f.id} type="button" onClick={() => { mutate((P) => { P.cur = i; }, false); setSel(null); }} aria-pressed={p.cur === i}
              className={`flex items-center justify-between rounded-xl border px-3 py-3 text-left ${p.cur === i ? 'border-accent bg-accent-soft dark:bg-accent/15' : 'border-line bg-white hover:bg-paper dark:border-line-dark dark:bg-panel-dark'}`}>
              <span className="flex flex-col"><b className="text-sm">{f.name}</b><span className="text-xs text-ink-soft dark:text-slate-400">{f.rooms.length} {t('rooms')} · {f.items.length} {t('items')}</span></span>
              <Icon n="layers" size={18} />
            </button>
          ))}
          <button type="button" onClick={addFloor} className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-accent px-3 py-3 text-sm font-bold text-accent hover:bg-accent-soft dark:hover:bg-accent/15"><Icon n="plus" size={18} />{t('addFloor')}</button>
        </div>
      )}
    </div>
  );
}
