'use client';
import { fromU, toU, uLen } from '@/lib/units';
import { useMemo, useState } from 'react';
import { useEditor, useLiveEdit } from '@/store/editor';
import { t } from '@/lib/i18n';
import { buildSheet, sheetList, svgPng, type SheetKey } from '@/lib/drawings';
import { Btn, Check, NumField, SelectField, TextField, download, safeName } from './ui';
import { Icon } from './Icon';
import type { WallLayer } from '@/lib/types';
import { getLang, L } from '@/lib/i18n';

const MATS: [string, string, string][] = [['plaster', 'Шавардлага', 'Plaster'], ['brick', 'Тоосго', 'Brick'], ['block', 'Блок', 'Block'], ['conc', 'Бетон', 'Concrete'], ['ins', 'Дулаалга', 'Insulation'], ['wood', 'Мод', 'Timber']];
const cm = (m: number) => Math.round(m * 100);

export default function DrawingsView() {
  const p = useEditor((s) => s.project)!;
  const rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate), toast = useEditor((s) => s.showToast);
  const [key, setKey0] = useState<SheetKey>('cover');
  const [png, setPng] = useState<string | null>(null);
  const svg = useMemo(() => buildSheet(p, key), [p, rev, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const sheets = sheetList(p);
  const cur = sheets.find((s) => s[0] === key) || sheets[0];
  const [, title, no] = cur;
  const setKey = setKey0;
  const T = p.tech, ro = p.roof;
  const le = useLiveEdit();
  const live = (fn: () => void) => le.live(() => fn());
  const commit = le.commit;

  return (
    <div className="absolute inset-0 overflow-auto">
      <div className="grid items-start gap-4 p-3 sm:p-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 dark:border-line-dark dark:bg-panel-dark">
          <div className="flex flex-col gap-1">
            {sheets.map(([k, n, nr]) => (
              <button key={k} onClick={() => setKey(k)} aria-pressed={k === key} className={`rounded-xl px-3 py-2.5 text-left text-sm font-bold ${k === key ? 'bg-ink text-white dark:bg-slate-100 dark:text-ink' : 'hover:bg-paper dark:hover:bg-paper-dark'}`}>{nr} · {n}</button>
            ))}
          </div>
          <div className="flex flex-col gap-3 border-t border-line pt-3 dark:border-line-dark">
            {key === 'found' && <>
              <div className="grid grid-cols-2 gap-2">
                <NumField label={t('footDepth')} unit={uLen()} value={toU(T.depth)} onChange={(v) => live(() => { T.depth = Math.min(6, Math.max(.5, fromU(v))); })} onCommit={commit} />
                <NumField label={t('frostDepth')} unit={uLen()} value={toU(T.frost)} onChange={(v) => live(() => { T.frost = Math.min(6, Math.max(0, fromU(v))); })} onCommit={commit} />
                <NumField label={t('footW')} unit={uLen()} value={toU(T.footW)} onChange={(v) => live(() => { T.footW = Math.min(3, Math.max(.2, fromU(v))); })} onCommit={commit} />
                <NumField label={t('footH')} unit={uLen()} value={toU(T.footH)} onChange={(v) => live(() => { T.footH = Math.min(2, Math.max(.15, fromU(v))); })} onCommit={commit} />
                <NumField label={t('fwall')} unit={uLen()} value={toU(T.fwall)} onChange={(v) => live(() => { T.fwall = Math.min(1, Math.max(.15, fromU(v))); })} onCommit={commit} />
                <NumField label={t('plinth')} unit={uLen()} value={toU(T.plinth)} onChange={(v) => live(() => { T.plinth = Math.min(1.5, Math.max(0, fromU(v))); })} onCommit={commit} />
              </div>
              <Check label={t('basement')} checked={T.basement} onChange={(v) => mutate((P) => { P.tech.basement = v; })} />
              {T.basement && <NumField label={t('baseH')} unit={uLen()} value={toU(T.baseH)} onChange={(v) => live(() => { T.baseH = Math.min(5, Math.max(1.8, fromU(v))); })} onCommit={commit} />}
              <p className="text-xs text-ink-soft dark:text-slate-400">{t('footNote')}</p>
            </>}
            {key === 'wall' && <>
              <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{t('wallLayers')}</span>
              {T.layers.map((l: WallLayer, i: number) => (
                <div key={i + '-' + rev} className="grid grid-cols-[minmax(0,1fr)_60px_88px_34px] gap-1">
                  <input aria-label="Layer name" defaultValue={l[0]} onBlur={(e) => mutate((P) => { P.tech.layers[i][0] = e.target.value; })} className="min-w-0 rounded-lg border border-line bg-paper/60 px-2 py-1.5 text-[13px] dark:border-line-dark dark:bg-paper-dark" />
                  <input aria-label="mm" type="number" defaultValue={l[1]} onBlur={(e) => mutate((P) => { P.tech.layers[i][1] = Math.max(0, parseFloat(e.target.value) || 0); })} className="rounded-lg border border-line bg-paper/60 px-2 py-1.5 text-[13px] dark:border-line-dark dark:bg-paper-dark" />
                  <select aria-label="Material" value={l[2]} onChange={(e) => mutate((P) => { P.tech.layers[i][2] = e.target.value; })} className="rounded-lg border border-line bg-paper/60 px-1 py-1.5 text-[13px] dark:border-line-dark dark:bg-paper-dark">{MATS.map(([v, mn, en]) => <option key={v} value={v}>{getLang() === 'mn' ? mn : en}</option>)}</select>
                  <button aria-label={t('delete')} onClick={() => mutate((P) => { P.tech.layers.splice(i, 1); })} className="rounded-lg border border-line text-ink-soft hover:text-orange-700 dark:border-line-dark"><Icon n="x" size={14} /></button>
                </div>
              ))}
              <Btn onClick={() => mutate((P) => { P.tech.layers.push([getLang() === 'mn' ? 'Шинэ үе' : 'New layer', 50, 'ins']); })}><Icon n="plus" size={16} />{t('addLayer')}</Btn>
            </>}
            {(key === 'roof' || key === 'roofd') && <>
              <SelectField label={t('roofType')} value={ro.type} options={[['gable', t('gable')], ['hip', t('hip')], ['flat', t('flat')]]} onChange={(v) => mutate((P) => { P.roof.type = v as typeof ro.type; })} />
              <div className="grid grid-cols-2 gap-2">
                <NumField label={t('pitch')} unit="°" value={ro.pitch} onChange={(v) => live(() => { ro.pitch = Math.min(60, Math.max(5, v)); })} onCommit={commit} />
                <NumField label={t('overhang')} unit={uLen()} value={toU(ro.overhang)} onChange={(v) => live(() => { ro.overhang = Math.min(2, Math.max(0, fromU(v))); })} onCommit={commit} />
                <NumField label={t('rafSp')} unit={uLen()} value={toU(T.rafSp)} onChange={(v) => live(() => { T.rafSp = Math.min(1.2, Math.max(.3, fromU(v))); })} onCommit={commit} />
                <NumField label={t('sheetW')} unit={uLen()} value={toU(T.sheetW)} onChange={(v) => live(() => { T.sheetW = Math.min(2, Math.max(.5, fromU(v))); })} onCommit={commit} />
              </div>
              <TextField label={t('rafter')} value={T.rafter} onChange={(v) => live(() => { T.rafter = v || '50×200'; })} onCommit={commit} />
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{t('roofLayersL')}
                <textarea key={ro.type + rev} defaultValue={(ro.type === 'flat' ? T.flatLayers : T.roofLayers).join('\n')} rows={7}
                  onBlur={(e) => mutate((P) => { const v = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); if (P.roof.type === 'flat') P.tech.flatLayers = v; else P.tech.roofLayers = v; })}
                  className="rounded-xl border border-line bg-paper/60 p-2 text-[13px] font-normal text-ink dark:border-line-dark dark:bg-paper-dark dark:text-slate-100" />
              </label>
            </>}
            {key === 'sect' && <>
              <label className="flex flex-col gap-2 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Зүсэлтийн байрлал', 'Section position')}
                <input type="range" min={0.05} max={0.95} step={0.01} value={T.secAt ?? 0.5} onChange={(e) => live(() => { T.secAt = +e.target.value; })} onPointerUp={commit} onKeyUp={commit} className="accent-[#2f6fed]" /></label>
              <Btn onClick={() => mutate((P) => { P.tech.secAt = null; })}>{L('Шатаар дайруулах', 'Cut through the stairs')}</Btn>
              <p className="text-xs text-ink-soft dark:text-slate-400">{L('Зүсэлтийн шугам (улаан) план дээр харагдана.', 'The section line (red) is shown on the floor plans.')}</p>
            </>}
            {(key.startsWith('plan') || key === 'open') && <>
              <Check label={t('showTags')} checked={p.opts.tags} onChange={(v) => mutate((P) => { P.opts.tags = v; })} />
              <p className="text-xs text-ink-soft dark:text-slate-400">{t('tagsNote')}</p>
            </>}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line pt-3 dark:border-line-dark">
            <Btn onClick={() => svgPng(svg).then(setPng).catch(() => toast('PNG error'))}><Icon n="image" size={16} />{t('png')}</Btn>
            <Btn onClick={() => download(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), `${safeName(p.name)}-${no}.svg`)}><Icon n="dl" size={16} />{t('svg')}</Btn>
            <Btn kind="dark" onClick={() => { const el = document.getElementById('print-area'); if (el) el.innerHTML = svg; toast(t('printHint'), 4000); setTimeout(() => { try { window.print(); } catch { /* blocked */ } }, 200); }}><Icon n="print" size={16} />{t('printPdf')}</Btn>
            <Btn kind="primary" onClick={() => { const el = document.getElementById('print-area'); if (el) el.innerHTML = sheets.map(([k]) => `<div class="print-page">${buildSheet(p, k)}</div>`).join(''); toast(t('printHint'), 4000); setTimeout(() => { try { window.print(); } catch { /* blocked */ } }, 300); }}><Icon n="print" size={16} />{L(`Бүх ${sheets.length} хуудас / PDF`, `All ${sheets.length} sheets / PDF`)}</Btn>
          </div>
          <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400">{t('drawNote')}</p>
        </aside>
        <div className="sheet min-w-0 rounded-xl shadow-[0_4px_24px_rgba(0,0,0,.12)]" aria-label={title} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      {png && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" onClick={() => setPng(null)}>
          <div className="max-h-[90vh] max-w-[min(1100px,100%)] overflow-auto rounded-2xl bg-white p-4 dark:bg-panel-dark" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={png} alt={title} className="block max-w-full rounded-lg border border-line" />
            <div className="mt-3 flex gap-2"><Btn kind="primary" onClick={() => download(png, `${safeName(p.name)}-${no}.png`)}><Icon n="dl" size={16} />PNG</Btn><Btn onClick={() => setPng(null)}>{t('close')}</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}
