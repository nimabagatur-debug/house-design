'use client';
import { useEffect, useRef, useState } from 'react';
import { Layer, Shape, Stage } from 'react-konva';
import type Konva from 'konva';
import { PlanEngine } from '@/lib/plan2d';
import { useEditor } from '@/store/editor';
import { planRef } from '@/lib/planRef';
import { t } from '@/lib/i18n';


export default function Plan2D() {
  const host = useRef<HTMLDivElement>(null);
  const layer = useRef<Konva.Layer>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cursor, setCursor] = useState('default');
  const [coords, setCoords] = useState('');
  const [zoom, setZoom] = useState(100);
  const engine = useRef<PlanEngine>();
  if (!engine.current) engine.current = new PlanEngine();
  const eng = engine.current;

  // redraw whenever the model, selection, tool, theme or placement changes
  const rev = useEditor((s) => s.rev), sel = useEditor((s) => s.sel), tool = useEditor((s) => s.tool), theme = useEditor((s) => s.theme), placing = useEditor((s) => s.placing), cur = useEditor((s) => s.project?.cur);
  useEffect(() => { layer.current?.batchDraw(); }, [rev, sel, tool, theme, placing]);
  useEffect(() => { if (size.w) eng.fit(); }, [cur]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tool !== 'wall') eng.drawing = null; setCursor(tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair'); }, [tool, eng]);

  useEffect(() => {
    planRef.current = eng;
    eng.redraw = () => { layer.current?.batchDraw(); setZoom(Math.round((eng.view.s / 60) * 100)); };
    eng.onCoords = (x, y) => setCoords(`x ${x.toFixed(2)} m · y ${y.toFixed(2)} m`);
    eng.onCursor = (c) => setCursor(c);
    const el = host.current!;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setSize({ w: Math.floor(r.width), h: Math.floor(r.height) }); });
    ro.observe(el);
    return () => { ro.disconnect(); if (planRef.current === eng) planRef.current = null; };
  }, [eng]);
  useEffect(() => { if (size.w) eng.resize(size.w, size.h); }, [size, eng]);

  useEffect(() => {
    const el = host.current!;
    const pos = (e: PointerEvent | WheelEvent | DragEvent) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const down = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); const [x, y] = pos(e); eng.down(e, x, y); };
    const move = (e: PointerEvent) => { const [x, y] = pos(e); eng.move(e, x, y); };
    const up = (e: PointerEvent) => eng.up(e);
    const wheel = (e: WheelEvent) => { e.preventDefault(); const [x, y] = pos(e); eng.zoomAt(x, y, Math.exp(-e.deltaY * 0.0015)); };
    const ctx = (e: Event) => e.preventDefault();
    const leave = () => eng.leave();
    const dbl = () => eng.dbl();
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => { e.preventDefault(); const type = e.dataTransfer?.getData('text/plain'); if (!type) return; const [x, y] = pos(e); eng.drop(type, x, y); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', leave); el.addEventListener('dblclick', dbl); el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('contextmenu', ctx);
    el.addEventListener('dragover', over); el.addEventListener('drop', drop);
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', leave); el.removeEventListener('dblclick', dbl); el.removeEventListener('wheel', wheel); el.removeEventListener('contextmenu', ctx);
      el.removeEventListener('dragover', over); el.removeEventListener('drop', drop);
    };
  }, [eng]);

  return (
    <div className="absolute inset-0">
      <div ref={host} className="absolute inset-0 touch-none select-none" style={{ cursor }} data-testid="plan2d">
        {size.w > 0 && (
          <Stage width={size.w} height={size.h} listening={false}>
            <Layer ref={layer} listening={false}>
              <Shape listening={false} sceneFunc={(c) => eng.draw((c as unknown as { _context: CanvasRenderingContext2D })._context)} />
            </Layer>
          </Stage>
        )}
      </div>
      <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-lg bg-white/80 px-2 py-1 text-[11px] font-semibold text-ink-soft dark:bg-panel-dark/80 dark:text-slate-400 md:block">{coords}</div>
      <ZoomBox zoom={zoom} />
    </div>
  );
}

function ZoomBox({ zoom }: { zoom: number }) {
  const b = 'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-ink hover:bg-paper dark:text-slate-100 dark:hover:bg-paper-dark';
  return (
    <div className="absolute bottom-12 right-3 flex items-center gap-0.5 rounded-xl border border-line bg-white p-1 shadow-sm dark:border-line-dark dark:bg-panel-dark md:bottom-10">
      <button className={b} aria-label="Zoom out" onClick={() => planRef.current?.zoom(0.8)}>−</button>
      <span className="w-12 text-center text-[13px] font-bold">{zoom}%</span>
      <button className={b} aria-label="Zoom in" onClick={() => planRef.current?.zoom(1.25)}>+</button>
      <button className={b + ' text-[13px] font-bold'} onClick={() => planRef.current?.fit()}>{t('fit')}</button>
    </div>
  );
}
