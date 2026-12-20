'use client';
import { fromU, toU, uLen } from '@/lib/units';
import { curFloor, findSel, useEditor, useLiveEdit } from '@/store/editor';
import { t } from '@/lib/i18n';
import { FLOORS, PROTO, protoName } from '@/lib/catalog';
import { baseOf, isStair, projectArea, stairDims, stairInfo } from '@/lib/project';
import { clamp, lvS, opGeom, polyArea, wv } from '@/lib/geometry';
import { actions } from '@/lib/plan2d';
import { Btn, Check, ColorField, NumField, Section, SelectField, TextField } from './ui';
import { Icon } from './Icon';
import { getLang, L } from '@/lib/i18n';
import type { Item, Opening, Room, Wall } from '@/lib/types';

const cm = (m: number) => Math.round(m * 100);

export default function RightPanel() {
  const p = useEditor((s) => s.project)!;
  useEditor((s) => s.rev); useEditor((s) => s.lang);
  const sel = useEditor((s) => s.sel);
  const mutate = useEditor((s) => s.mutate), showToast = useEditor((s) => s.showToast), setSel = useEditor((s) => s.setSel);
  const { live, commit } = useLiveEdit();
  const o = sel ? findSel(p, sel) : null;
  const f = curFloor(p);

  if (sel && o && sel.kind === 'item') {
    const it = o as Item, pr = PROTO[it.type];
    const upd = (fn: (x: Item) => void) => live((P, F) => { const x = F.items.find((q) => q.id === it.id); if (x) fn(x); });
    return (
      <div>
        <Section>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent dark:bg-accent/20"><Icon n="sofa" size={26} /></span>
            <div className="flex min-w-0 flex-col"><b className="truncate text-[17px]">{protoName(it.type)}</b><span className="text-[13px] text-ink-soft dark:text-slate-400">{t('hintItem')}</span></div>
          </div>
          {isStair(it) && <>
            <p className="text-xs text-ink-soft dark:text-slate-400">{t('stairInfo', { n: stairInfo(it.h).n, r: Math.round(stairInfo(it.h).rise * 1000) })}</p>
            <SelectField label={t('stairShape')} value={it.type} options={[['stairs', t('straight')], ['stairs_l', t('lshape')]]} onChange={(v) => mutate((P, F) => { const x = F.items.find((q) => q.id === it.id); if (x) { x.type = v; Object.assign(x, stairDims(v, x.h)); } })} />
            <Btn onClick={() => mutate((P, F) => { const x = F.items.find((q) => q.id === it.id); if (x) { x.h = F.height; Object.assign(x, stairDims(x.type, x.h)); } })}>{t('fitFloor')}</Btn>
          </>}
        </Section>
        <Section title={t('size')}>
          <div className="grid grid-cols-3 gap-2">
            <NumField label={t('width')} unit={uLen()} value={toU(it.w)} onChange={(v) => upd((x) => { x.w = Math.max(.05, fromU(v)); })} onCommit={commit} />
            <NumField label={t('depth')} unit={uLen()} value={toU(it.d)} onChange={(v) => upd((x) => { x.d = Math.max(.02, fromU(v)); })} onCommit={commit} />
            <NumField label={t('height')} unit={uLen()} value={toU(it.h)} onChange={(v) => upd((x) => { x.h = Math.max(.01, fromU(v)); })} onCommit={commit} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumField label={t('rotation')} unit="°" step={15} value={Math.round(it.rot)} onChange={(v) => upd((x) => { x.rot = ((v % 360) + 360) % 360; })} onCommit={commit} />
            <NumField label={t('elevation')} unit={uLen()} value={toU(it.elev || 0)} onChange={(v) => upd((x) => { x.elev = Math.max(0, fromU(v)); })} onCommit={commit} />
          </div>
          <ColorField label={t('colour')} value={it.color} onChange={(v) => upd((x) => { x.color = v; })} onCommit={commit} />
          {pr && <div className="flex items-center justify-between rounded-xl bg-paper px-3 py-2.5 text-sm dark:bg-paper-dark"><span className="text-ink-soft dark:text-slate-400">{t('vCost')}</span><b>{(+p.costs.furn[it.type] || 0).toLocaleString('en-US')} ₮</b></div>}
        </Section>
        <Section>
          <div className="grid grid-cols-3 gap-2">
            <Btn onClick={() => actions.rotate(90)}><Icon n="rot" size={16} />90°</Btn>
            <Btn onClick={() => actions.duplicate()}><Icon n="copy" size={16} />{t('duplicate')}</Btn>
            <Btn kind="danger" onClick={() => actions.remove()}><Icon n="trash" size={16} /></Btn>
          </div>
        </Section>
      </div>
    );
  }
  if (sel && o && sel.kind === 'wall') {
    const w = o as Wall, v = wv(w);
    const upd = (fn: (x: Wall) => void) => live((P, F) => { const x = F.walls.find((q) => q.id === w.id); if (x) fn(x); });
    return (
      <div>
        <Section title={t('wall')}>
          <p className="-mt-1 text-xs text-ink-soft dark:text-slate-400">{t('hintWall')}</p>
          <div className="grid grid-cols-3 gap-2">
            <NumField label={t('length')} unit={uLen()} value={toU(v.L)} onChange={(val) => live((P, F) => {
              const x = F.walls.find((q) => q.id === w.id); if (!x) return; const vv = wv(x), nl = Math.max(.2, fromU(val)), ex = x.x2, ey = x.y2, nx = x.x1 + vv.ux * nl, ny = x.y1 + vv.uy * nl;
              const ops = F.openings.filter((q) => q.wallId === x.id).map((q) => [q, q.t * vv.L] as [Opening, number]);
              for (const ww of F.walls) { if (Math.hypot(ww.x1 - ex, ww.y1 - ey) < 1e-4) { ww.x1 = nx; ww.y1 = ny; } if (Math.hypot(ww.x2 - ex, ww.y2 - ey) < 1e-4) { ww.x2 = nx; ww.y2 = ny; } }
              for (const r of F.rooms) r.points = r.points.map((pt) => (Math.hypot(pt[0] - ex, pt[1] - ey) < 1e-4 ? [nx, ny] : pt));
              for (const [q, s] of ops) q.t = clamp(s, q.width / 2, nl - q.width / 2) / nl;
            })} onCommit={commit} />
            <NumField label={t('thickness')} unit={uLen()} value={toU(w.thickness)} onChange={(val) => upd((x) => { x.thickness = clamp(fromU(val), .05, 1); })} onCommit={commit} />
            <NumField label={t('height')} unit={uLen()} value={toU(w.height)} onChange={(val) => upd((x) => { x.height = clamp(fromU(val), .3, 10); })} onCommit={commit} />
          </div>
          <ColorField label={t('colour')} value={w.color || '#f4f1ea'} onChange={(val) => upd((x) => { x.color = val; })} onCommit={commit} />
          <Btn kind="danger" onClick={() => actions.remove()}><Icon n="trash" size={16} />{t('deleteWall')}</Btn>
        </Section>
      </div>
    );
  }
  if (sel && o && sel.kind === 'opening') {
    const op = o as Opening, g = opGeom(f, op);
    const upd = (fn: (x: Opening) => void) => live((P, F) => { const x = F.openings.find((q) => q.id === op.id); if (x) fn(x); });
    return (
      <div>
        <Section title={op.type === 'door' ? t('door') : t('window')}>
          <p className="-mt-1 text-xs text-ink-soft dark:text-slate-400">{t('hintOpening')}</p>
          <div className="grid grid-cols-2 gap-2">
            <NumField label={t('width')} unit={uLen()} value={toU(op.width)} onChange={(val) => upd((x) => { const L = g ? g.L : 5; x.width = clamp(fromU(val), .3, L - .05); if (g) x.t = clamp(x.t * g.L, x.width / 2, g.L - x.width / 2) / g.L; })} onCommit={commit} />
            <NumField label={t('height')} unit={uLen()} value={toU(op.height)} onChange={(val) => upd((x) => { x.height = clamp(fromU(val), .2, 5); })} onCommit={commit} />
            {op.type === 'window' && <NumField label={t('sill')} unit={uLen()} value={toU(op.sill)} onChange={(val) => upd((x) => { x.sill = clamp(fromU(val), 0, 4); })} onCommit={commit} />}
          </div>
          {op.type === 'door' && <div className="grid grid-cols-2 gap-2"><Btn onClick={() => actions.flip(1)}><Icon n="flip" size={16} />{t('flipHinge')}</Btn><Btn onClick={() => actions.flip(2)}><Icon n="flip" size={16} />{t('flipSwing')}</Btn></div>}
          <Btn kind="danger" onClick={() => actions.remove()}><Icon n="trash" size={16} />{t('delete')}</Btn>
        </Section>
      </div>
    );
  }
  if (sel && o && sel.kind === 'room') {
    const r = o as Room, A = Math.abs(polyArea(r.points));
    let per = 0; r.points.forEach((pt, i) => { const q = r.points[(i + 1) % r.points.length]; per += Math.hypot(q[0] - pt[0], q[1] - pt[1]); });
    const upd = (fn: (x: Room) => void) => live((P, F) => { const x = F.rooms.find((q) => q.id === r.id); if (x) fn(x); });
    return (
      <div>
        <Section title={t('room')}>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-paper p-3 dark:bg-paper-dark"><b className="block text-xl">{A.toFixed(1)}</b><span className="text-xs text-ink-soft dark:text-slate-400">{t('area')}</span></div>
            <div className="rounded-xl bg-paper p-3 dark:bg-paper-dark"><b className="block text-xl">{per.toFixed(1)}</b><span className="text-xs text-ink-soft dark:text-slate-400">{t('perimeter')}</span></div>
          </div>
          <TextField label={t('name')} value={r.name} onChange={(v) => upd((x) => { x.name = v; })} onCommit={commit} />
          <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{t('floorFinish')}</span>
          <div className="grid grid-cols-4 gap-1.5">
            {FLOORS.map(([k, mn, en, c]) => (
              <button key={k} title={getLang() === 'mn' ? mn : en} aria-label={getLang() === 'mn' ? mn : en} onClick={() => mutate((P, F) => { const x = F.rooms.find((q) => q.id === r.id); if (x) x.floor = c; })}
                className={`relative h-11 rounded-lg border-2 ${r.floor.toLowerCase() === c ? 'border-accent' : 'border-line dark:border-line-dark'}`} style={{ background: c }}>
                <span className="absolute inset-x-0 bottom-0 truncate rounded-b-md bg-white/75 px-0.5 text-[9px] font-semibold text-ink">{getLang() === 'mn' ? mn : en}</span>
              </button>
            ))}
          </div>
          <ColorField label={t('custom')} value={r.floor} onChange={(v) => upd((x) => { x.floor = v; })} onCommit={commit} />
          <Btn kind="danger" onClick={() => actions.remove()}><Icon n="trash" size={16} />{t('deleteRoom')}</Btn>
        </Section>
      </div>
    );
  }
  // nothing selected: plan overview and settings
  const A = projectArea(p);
  const ro = p.roof;
  return (
    <div>
      <Section>
        <b className="text-[17px]">{p.name}</b>
        <p className="-mt-2 text-xs text-ink-soft dark:text-slate-400">{t('nothingSel')}</p>
        <div className="grid grid-cols-2 gap-2">
          {[[A.toFixed(1), t('floorArea')], [String(p.floors.reduce((a, x) => a + x.rooms.length, 0)), t('rooms')], [`${p.floors.reduce((a, x) => a + x.openings.filter((q) => q.type === 'door').length, 0)} / ${p.floors.reduce((a, x) => a + x.openings.filter((q) => q.type === 'window').length, 0)}`, t('doorsWindows')], [String(p.floors.reduce((a, x) => a + x.items.length, 0)), t('items')]].map(([v, l]) => (
            <div key={l} className="rounded-xl bg-paper p-3 dark:bg-paper-dark"><b className="block text-xl">{v}</b><span className="text-xs text-ink-soft dark:text-slate-400">{l}</span></div>
          ))}
        </div>
        <div className="flex flex-col">
          {f.rooms.map((r) => (
            <button key={r.id} onClick={() => setSel({ kind: 'room', id: r.id })} className="flex items-center justify-between rounded-lg px-1.5 py-1.5 text-sm hover:bg-paper dark:hover:bg-paper-dark">
              <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-sm border border-black/10" style={{ background: r.floor }} />{r.name}</span><span className="text-ink-soft dark:text-slate-400">{Math.abs(polyArea(r.points)).toFixed(1)} m²</span>
            </button>
          ))}
        </div>
      </Section>
      <Section title={`${f.name} · ${t('level')} ${lvS(baseOf(p, p.cur))} m`}>
        <div className="grid grid-cols-2 gap-2">
          <TextField label={t('name')} value={f.name} onChange={(v) => live((P, F) => { F.name = v || F.name; })} onCommit={commit} />
          <NumField label={t('floorHeight')} unit={uLen()} value={toU(f.height)} onChange={(v) => live((P, F) => { F.height = clamp(fromU(v), 2, 8); })} onCommit={commit} />
        </div>
        {p.floors.length > 1 && <Btn kind="danger" onClick={() => { const n = f.name; mutate((P) => { P.floors.splice(P.cur, 1); P.cur = Math.max(0, P.cur - 1); }); setSel(null); showToast(n + ' — ' + t('deleted')); }}><Icon n="trash" size={16} />{t('deleteFloor')}</Btn>}
      </Section>
      <Section title={t('roof')}>
        <SelectField label={t('roofType')} value={ro.type} options={[['gable', t('gable')], ['hip', t('hip')], ['flat', t('flat')]]} onChange={(v) => mutate((P) => { P.roof.type = v as typeof ro.type; })} />
        <div className="grid grid-cols-2 gap-2">
          <NumField label={t('pitch')} unit="°" value={ro.pitch} onChange={(v) => live((P) => { P.roof.pitch = clamp(v, 5, 60); })} onCommit={commit} />
          <NumField label={t('overhang')} unit={uLen()} value={toU(ro.overhang)} onChange={(v) => live((P) => { P.roof.overhang = clamp(fromU(v), 0, 2); })} onCommit={commit} />
        </div>
        <ColorField label={t('colour')} value={ro.color} onChange={(v) => live((P) => { P.roof.color = v; })} onCommit={commit} />
        <Check label={t('showRoof')} checked={ro.show} onChange={(v) => mutate((P) => { P.roof.show = v; })} />
      </Section>
      <Section title={t('newWalls')}>
        <div className="grid grid-cols-2 gap-2">
          <NumField label={t('thickness')} unit={uLen()} value={toU(p.defaults.wallT)} onChange={(v) => live((P) => { P.defaults.wallT = clamp(fromU(v), .05, 1); })} onCommit={commit} />
          <NumField label={t('height')} unit={uLen()} value={toU(p.defaults.wallH)} onChange={(v) => live((P) => { P.defaults.wallH = clamp(fromU(v), 1, 10); })} onCommit={commit} />
        </div>
      </Section>
      <Section title={t('display')}>
        <Check label={t('showGrid')} checked={p.opts.grid} onChange={(v) => mutate((P) => { P.opts.grid = v; })} />
        <Check label={t('snap')} checked={p.opts.snap} onChange={(v) => mutate((P) => { P.opts.snap = v; })} />
        <Check label={t('showDims')} checked={p.opts.dims} onChange={(v) => mutate((P) => { P.opts.dims = v; })} />
        <Check label={t('showTags')} checked={p.opts.tags} onChange={(v) => mutate((P) => { P.opts.tags = v; })} />
      </Section>
      <Section title={L('Инженерийн шугам сүлжээ', 'Building services')}>
        <Check label={L('⚡ Цахилгаан: самбар, розетк, гэрэл', '⚡ Electrical: board, sockets, lights')} checked={!!p.opts.mep?.elec} onChange={(v) => mutate((P) => { P.opts.mep = { ...P.opts.mep, elec: v }; })} />
        <Check label={L('🔥 Халаалт: бойлер, радиатор, хоолой', '🔥 Heating: boiler, radiators, pipes')} checked={!!p.opts.mep?.heat} onChange={(v) => mutate((P) => { P.opts.mep = { ...P.opts.mep, heat: v }; })} />
        <Check label={L('🌬 Агааржуулалт: рекуператор, урсгал, AC', '🌬 Ventilation: heat-recovery unit, air flow, AC')} checked={!!p.opts.mep?.vent} onChange={(v) => mutate((P) => { P.opts.mep = { ...P.opts.mep, vent: v }; })} />
        <p className="mt-1 text-[11px] leading-5 text-ink-soft dark:text-slate-400">{L('Таны планаас автоматаар гарна. Зураг хэсэгт E/H/V хуудсууд бий. Жинхэнэ төслийг мэргэжлийн цахилгаанчин, инженер хийнэ.', 'Generated from your plan. Full sheets E/H/V are in Drawings. A licensed electrician / engineer designs the real systems.')}</p>
      </Section>
      <Section>
        <p className="text-xs leading-6 text-ink-soft dark:text-slate-400"><b className="text-ink dark:text-slate-200">V</b> {t('tSelect')} · <b className="text-ink dark:text-slate-200">W</b> {t('tWall')} · <b className="text-ink dark:text-slate-200">R</b> {t('tRoom')} · <b className="text-ink dark:text-slate-200">D</b> {t('tDoor')} · <b className="text-ink dark:text-slate-200">N</b> {t('tWindow')}<br /><b className="text-ink dark:text-slate-200">Q / E</b> 15° (Shift 90°) · <b className="text-ink dark:text-slate-200">F</b> {t('flipSwing')} · <b className="text-ink dark:text-slate-200">Ctrl+D</b> {t('duplicate')}<br /><b className="text-ink dark:text-slate-200">Ctrl+Z / Ctrl+Y</b> {t('undo')} / {t('redo')} · <b className="text-ink dark:text-slate-200">Space</b> + drag</p>
      </Section>
    </div>
  );
}
