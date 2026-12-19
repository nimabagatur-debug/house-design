'use client';
import { NavLink, go } from '@/lib/nav';
import { useRef, useState } from 'react';
import { useEditor } from '@/store/editor';
import { t, type Key } from '@/lib/i18n';
import type { Tool, View } from '@/lib/types';
import { fix, isProjectJson } from '@/lib/project';
import { Icon, Logo } from './Icon';
import { LangTheme } from './LangTheme';
import { download, safeName } from './ui';
import { planRef } from '@/lib/planRef';
import { L } from '@/lib/i18n';
import { toDXF, toOBJ, toGLB, toXLSX } from '@/lib/exports';
import { useIssues } from './SpecView';

const TOOLS: [Tool, string, Key, string][] = [['select', 'sel', 'tSelect', 'V'], ['wall', 'wall', 'tWall', 'W'], ['room', 'room', 'tRoom', 'R'], ['door', 'door', 'tDoor', 'D'], ['window', 'win', 'tWindow', 'N'], ['pan', 'pan', 'tPan', 'H']];
const VIEWS: [View, string, Key][] = [['plan', 'home', 'v2d'], ['site', 'fence', 'vSite'], ['3d', 'cube', 'v3d'], ['cost', 'coin', 'vCost'], ['draw', 'sheet', 'vDraw'], ['spec', 'check', 'vSpec']];

export default function TopBar() {
  const p = useEditor((s) => s.project)!;
  useEditor((s) => s.lang); useEditor((s) => s.rev);
  const tool = useEditor((s) => s.tool), view = useEditor((s) => s.view), save = useEditor((s) => s.save), past = useEditor((s) => s.past.length), future = useEditor((s) => s.future.length);
  const st = useEditor.getState();
  const [menu, setMenu] = useState(false);
  const fileIn = useRef<HTMLInputElement>(null);
  const saveTxt = save === 'saving' ? t('saving') : save === 'error' ? t('saveError') : save === 'saved' ? t('saved') + ' ☁' : save === 'local' ? t('saved') : '';
  const iconBtn = 'flex h-10 w-10 items-center justify-center rounded-xl text-ink hover:bg-paper disabled:opacity-35 dark:text-slate-100 dark:hover:bg-paper-dark';
  const onImport = async (file?: File) => {
    if (!file) return;
    try { const j = JSON.parse(await file.text()); if (!isProjectJson(j)) throw new Error('bad'); const np = fix({ ...j, id: p.id }); st.mutate((P) => { Object.assign(P, np); }); planRef.current?.fit(); st.showToast(t('imported')); }
    catch { st.showToast(t('badFile')); }
  };
  return (
    <header className="flex h-16 flex-none items-center gap-2 border-b border-line bg-white px-2 dark:border-line-dark dark:bg-panel-dark sm:gap-3 sm:px-3">
      <button className={iconBtn + ' lg:hidden'} aria-label={t('furniture')} onClick={() => st.setPanels({ leftOpen: !st.leftOpen, rightOpen: false })}><Icon n="menu" /></button>
      <NavLink to={{ name: 'home' }} className="hidden text-ink dark:text-slate-100 sm:inline-flex" aria-label={t('home')} title={t('home')}><Logo size={26} word={false} /></NavLink>
      <div className="flex min-w-0 flex-col border-r border-line pr-3 dark:border-line-dark">
        <input value={p.name} aria-label={t('name')} onChange={(e) => st.mutate((P) => { P.name = e.target.value; }, false)} onBlur={() => st.mutate(() => {})}
          className="w-[120px] truncate rounded-md bg-transparent px-1 text-[15px] font-extrabold text-ink outline-none hover:bg-paper focus:bg-paper dark:text-slate-100 dark:hover:bg-paper-dark dark:focus:bg-paper-dark sm:w-[170px]" />
        <span className={`px-1 text-[11px] font-semibold ${save === 'error' ? 'text-orange-600' : 'text-emerald-700 dark:text-emerald-400'}`} aria-live="polite">{saveTxt}</span>
      </div>
      {view === 'plan' && (
        <div className="hidden min-w-0 gap-0.5 overflow-x-auto sm:flex" role="toolbar" aria-label="Tools">
          {TOOLS.map(([k, ic, lab, key]) => (
            <button key={k} type="button" onClick={() => st.setTool(k)} aria-pressed={tool === k} title={`${t(lab)} (${key})`}
              className={`flex min-w-[48px] flex-none flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-bold ${tool === k ? 'bg-accent-soft text-accent dark:bg-accent/20' : 'text-ink hover:bg-paper dark:text-slate-100 dark:hover:bg-paper-dark'}`}>
              <Icon n={ic} size={19} /><span className="hidden xl:block">{t(lab)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-none gap-0.5 border-l border-line pl-1 dark:border-line-dark">
        <button className={iconBtn} disabled={!past} onClick={st.undo} aria-label={t('undo')} title={t('undo') + ' (Ctrl+Z)'}><Icon n="undo" /></button>
        <button className={iconBtn + ' hidden sm:flex'} disabled={!future} onClick={st.redo} aria-label={t('redo')} title={t('redo') + ' (Ctrl+Y)'}><Icon n="redo" /></button>
      </div>
      <div className="flex-1" />
      <div className="hidden gap-0.5 rounded-xl bg-paper p-1 dark:bg-paper-dark md:flex" role="tablist">
        {VIEWS.map(([k, ic, lab]) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => st.setView(k)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold ${view === k ? 'bg-white text-ink shadow-sm dark:bg-panel-dark dark:text-slate-100' : 'text-ink-soft hover:text-ink dark:text-slate-400'}`}><Icon n={ic} size={16} />{t(lab)}{k === 'spec' && <IssueDot />}</button>
        ))}
      </div>
      <div className="relative">
        <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} className="flex h-10 items-center gap-1 rounded-xl border border-line px-3 text-sm font-bold text-ink hover:bg-paper dark:border-line-dark dark:text-slate-100 dark:hover:bg-paper-dark">{t('file')}<Icon n="down" size={16} /></button>
        {menu && (
          <div className="absolute right-0 top-12 z-50 flex w-64 flex-col rounded-xl border border-line bg-white p-1.5 shadow-xl dark:border-line-dark dark:bg-panel-dark" onMouseLeave={() => setMenu(false)}>
            {[
              ['dl', t('exportJson'), () => download(URL.createObjectURL(new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' })), safeName(p.name) + '.gerprint.json')],
              ['up', t('importJson'), () => fileIn.current?.click()],
              ['image', t('exportPng'), () => { const u = planRef.current?.exportPng(); if (u) download(u, safeName(p.name) + '.png'); else st.setView('plan'); }],
              ['sheet', L('CAD зураг (.dxf)', 'CAD drawing (.dxf)'), () => download(URL.createObjectURL(new Blob([toDXF(p)], { type: 'application/dxf' })), safeName(p.name) + '.dxf')],
              ['cube', L('3D загвар (.glb)', '3D model (.glb)'), async () => { try { download(URL.createObjectURL(await toGLB(p)), safeName(p.name) + '.glb'); } catch (e) { console.error(e); st.showToast(L('Экспорт амжилтгүй', 'Export failed')); } }],
              ['cube', L('3D загвар (.obj)', '3D model (.obj)'), async () => { try { download(URL.createObjectURL(new Blob([await toOBJ(p)], { type: 'text/plain' })), safeName(p.name) + '.obj'); } catch (e) { console.error(e); st.showToast(L('Экспорт амжилтгүй', 'Export failed')); } }],
              ['coin', L('Төсөв, материал (.xlsx)', 'Cost & materials (.xlsx)'), () => download(URL.createObjectURL(new Blob([toXLSX(p)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), safeName(p.name) + '.xlsx')],
              ['home', t('home'), () => go({ name: 'home' })],
            ].map(([ic, lab, fn]) => (
              <button key={lab as string} type="button" onClick={() => { setMenu(false); (fn as () => void)(); }} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-ink hover:bg-paper dark:text-slate-100 dark:hover:bg-paper-dark"><Icon n={ic as string} size={18} />{lab as string}</button>
            ))}
            <div className="mt-1 border-t border-line px-2 pt-2 dark:border-line-dark"><LangTheme /></div>
          </div>
        )}
        <input ref={fileIn} type="file" accept=".json,application/json" hidden onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <button className={iconBtn + ' lg:hidden'} aria-label="Edit" onClick={() => st.setPanels({ rightOpen: !st.rightOpen, leftOpen: false })}><Icon n="edit" /></button>
    </header>
  );
}

export function MobileTabs() {
  useEditor((s) => s.lang);
  const view = useEditor((s) => s.view), setView = useEditor((s) => s.setView);
  return (
    <nav className="flex h-16 flex-none items-center justify-around border-t border-line bg-white dark:border-line-dark dark:bg-panel-dark md:hidden" aria-label="Views">
      {VIEWS.map(([k, ic, lab]) => (
        <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k} className={`flex min-h-[48px] min-w-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${view === k ? 'text-accent' : 'text-ink-soft dark:text-slate-400'}`}><span className="relative"><Icon n={ic} size={22} />{k === 'spec' && <span className="absolute -right-2 -top-1"><IssueDot /></span>}</span>{t(lab)}</button>
      ))}
    </nav>
  );
}

/** Drawing tools as a floating bar over the plan on phones (the header has no room for them) */
export function MobileTools() {
  const tool = useEditor((s) => s.tool), setTool = useEditor((s) => s.setTool);
  useEditor((s) => s.lang);
  return (
    <div className="absolute left-2 right-2 top-2 z-10 flex justify-center sm:hidden">
      <div className="flex max-w-full gap-0.5 overflow-x-auto rounded-2xl border border-line bg-white/95 p-1 shadow-lg dark:border-line-dark dark:bg-panel-dark/95" role="toolbar" aria-label="Tools">
        {TOOLS.map(([k, ic, lab]) => (
          <button key={k} type="button" onClick={() => setTool(k)} aria-pressed={tool === k} aria-label={t(lab)}
            className={`flex min-h-[44px] min-w-[48px] flex-none flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 text-[10px] font-bold ${tool === k ? 'bg-accent-soft text-accent dark:bg-accent/20' : 'text-ink dark:text-slate-100'}`}>
            <Icon n={ic} size={18} />{t(lab)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Count of plan problems, shown on the Specs tab */
function IssueDot() {
  const n = useIssues().filter((i) => i.level === 'error').length;
  return n ? <span className="ml-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-orange-600 px-1 text-[10px] font-extrabold text-white" aria-label={L(`${n} алдаа`, `${n} problems`)}>{n}</span> : null;
}
