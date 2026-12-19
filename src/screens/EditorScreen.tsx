'use client';
import dynamic from 'next/dynamic';
import { NavLink } from '@/lib/nav';
import { useEffect, useState } from 'react';
import { useEditor } from '@/store/editor';
import { loadProject, takeStashed } from '@/lib/storage';
import { t } from '@/lib/i18n';
import TopBar, { MobileTabs, MobileTools } from '@/components/TopBar';
import LeftPanel from '@/components/LeftPanel';
import RightPanel from '@/components/RightPanel';
import FloorBar from '@/components/FloorBar';
import SelBar from '@/components/SelBar';
import { Toast } from '@/components/Toast';
import { planRef } from '@/lib/planRef';
import { Logo } from '@/components/Icon';
import { setUnits } from '@/lib/units';
import { setCurrency } from '@/lib/cost';

const Plan2D = dynamic(() => import('@/components/Plan2D'), { ssr: false });
const View3D = dynamic(() => import('@/components/View3D'), { ssr: false, loading: () => <Loading /> });
const CostView = dynamic(() => import('@/components/CostView'), { ssr: false });
const DrawingsView = dynamic(() => import('@/components/DrawingsView'), { ssr: false });
const SpecView = dynamic(() => import('@/components/SpecView'), { ssr: false });
const SiteView = dynamic(() => import('@/components/SiteView'), { ssr: false });

function Loading() { return <div className="absolute inset-0 grid place-items-center text-sm font-semibold text-ink-soft">{t('loading3d')}</div>; }

const HINT: Record<string, Parameters<typeof t>[0]> = { select: 'hSelect', wall: 'hWall', room: 'hRoom', door: 'hDoor', window: 'hWindow', pan: 'hPan' };

export default function EditorScreen({ id }: { id: string }) {
  const params = { id };
  const project = useEditor((s) => s.project), load = useEditor((s) => s.load);
  const view = useEditor((s) => s.view), tool = useEditor((s) => s.tool), placing = useEditor((s) => s.placing);
  const leftOpen = useEditor((s) => s.leftOpen), rightOpen = useEditor((s) => s.rightOpen), setPanels = useEditor((s) => s.setPanels);
  useEditor((s) => s.lang);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    const p = takeStashed(params.id);
    if (p) { load(p); return; }
    loadProject(params.id).then((x) => { if (!alive) return; if (x) load(x); else setMissing(true); }).catch(() => setMissing(true));
    return () => { alive = false; };
  }, [params.id, load]);

  // keyboard shortcuts for the plan
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches?.('input,textarea,select')) return;
      const st = useEditor.getState();
      if (st.view !== 'plan') { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); } return; }
      planRef.current?.key(e);
    };
    const ku = (e: KeyboardEvent) => planRef.current?.keyUp(e);
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  }, []);

  if (missing) return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-4"><Logo size={36} /><p className="text-ink-soft">404 — project not found / төсөл олдсонгүй</p><NavLink to={{ name: 'home' }} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">{t('home')}</NavLink></div>
    </div>
  );
  if (!project || project.id !== params.id) return <div className="grid min-h-screen place-items-center text-ink-soft">…</div>;

  setUnits(project.opts.units); setCurrency(project);
  const hint = placing ? t('hPlace') : t(HINT[tool]);
  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <TopBar />
      <div className="relative flex min-h-0 flex-1">
        {/* left panel: docked on large screens, a drawer on small */}
        {view === 'plan' && <aside className={`${leftOpen ? 'flex' : 'hidden'} absolute inset-y-0 left-0 z-30 w-[300px] max-w-[88vw] flex-col border-r border-line bg-white shadow-2xl dark:border-line-dark dark:bg-panel-dark lg:static lg:flex lg:shadow-none`} aria-label={t('furniture')}>
          <LeftPanel />
        </aside>}
        <main className="relative min-w-0 flex-1 grid-bg">
          {view === 'plan' && <><Plan2D /><MobileTools /><SelBar /><FloorBar /></>}
          {view === '3d' && <View3D />}
          {view === 'cost' && <CostView />}
          {view === 'draw' && <DrawingsView />}
          {view === 'spec' && <SpecView />}
          {view === 'site' && <SiteView />}
        </main>
        {view === 'plan' && (
          <aside className={`${rightOpen ? 'block' : 'hidden'} absolute inset-y-0 right-0 z-30 w-[310px] max-w-[88vw] overflow-y-auto border-l border-line bg-white shadow-2xl dark:border-line-dark dark:bg-panel-dark lg:static lg:block lg:shadow-none`} aria-label="Properties">
            <RightPanel />
          </aside>
        )}
        {(leftOpen || rightOpen) && <button aria-label={t('close')} className="absolute inset-0 z-20 bg-black/20 lg:hidden" onClick={() => setPanels({ leftOpen: false, rightOpen: false })} />}
      </div>
      {view === 'plan' && <div className="hidden h-7 flex-none items-center border-t border-line bg-white px-3 text-xs text-ink-soft dark:border-line-dark dark:bg-panel-dark dark:text-slate-400 md:flex">{hint}</div>}
      <MobileTabs />
      <Toast />
    </div>
  );
}
