// Draws the services layers (electrical / heating / ventilation) on the 2D editor canvas.
// The context is already translated; world metres × s = canvas pixels.
import type { Project } from './types';
import { computeMEP, type MEP, type Dev, type Line } from './mep';

let cacheKey = '', cache: MEP | null = null;
export function mepFor(p: Project): MEP {
  const key = JSON.stringify(p.floors) + '|' + (p.heat?.fuel || '') + '|' + (p.spec?.region || '');
  if (key !== cacheKey || !cache) { cache = computeMEP(p); cacheKey = key; }
  return cache;
}

const poly = (c: CanvasRenderingContext2D, l: Line, s: number, w: number, dash?: number[], alpha = 1) => {
  c.save(); c.globalAlpha = alpha; c.strokeStyle = l.color; c.lineWidth = w; c.lineJoin = 'round'; c.setLineDash(dash || []);
  c.beginPath(); l.pts.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s))); c.stroke(); c.restore();
};
const tag = (c: CanvasRenderingContext2D, txt: string, x: number, y: number, col = '#111', size = 11) => {
  c.save(); c.font = `600 ${size}px Inter, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); c.restore();
};

function socket(c: CanvasRenderingContext2D, d: Dev, s: number, col: string) {
  const r = Math.max(5, .11 * s); c.save(); c.translate(d.x * s, d.y * s); c.rotate(Math.atan2(d.ny, d.nx) + Math.PI / 2);
  if (d.kind === 'socket_32') { c.fillStyle = '#fff'; c.strokeStyle = col; c.lineWidth = 1.6; c.fillRect(-r, -r * .8, r * 2, r * 1.6); c.strokeRect(-r, -r * .8, r * 2, r * 1.6); c.rotate(-(Math.atan2(d.ny, d.nx) + Math.PI / 2)); tag(c, '32', 0, 0, col, 9); c.restore(); return; }
  c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.closePath(); c.fillStyle = d.kind === 'socket_ip' ? col : '#fff'; c.fill(); c.strokeStyle = col; c.lineWidth = 1.6; c.stroke();
  c.beginPath(); c.moveTo(0, -r); c.lineTo(0, -r * 1.7); c.stroke(); c.restore();
}

export function drawMEP(c: CanvasRenderingContext2D, p: Project, fi: number, s: number, layers: { elec?: boolean; heat?: boolean; vent?: boolean }) {
  if (!layers.elec && !layers.heat && !layers.vent) return;
  let M: MEP; try { M = mepFor(p); } catch { return; }
  const fm = M.floors[fi]; if (!fm) return;
  const col = (id?: string) => M.circuits.find((q) => q.id === id)?.color || '#e8590c';
  if (layers.heat) {
    for (const r of fm.floorHeat) { c.save(); c.globalAlpha = .35; c.fillStyle = '#ffd8a8'; c.beginPath(); r.points.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s))); c.closePath(); c.fill(); c.restore(); }
    for (const l of fm.pipes) poly(c, l, s, Math.max(2, .05 * s));
    for (const d of fm.radiators) {
      const ux = -d.ny, uy = d.nx, h = (d.w || .8) / 2;
      c.save(); c.translate(d.x * s, d.y * s); c.rotate(Math.atan2(uy, ux)); c.fillStyle = d.kind === 'towel' ? '#fff4e6' : '#fff'; c.strokeStyle = '#c92a2a'; c.lineWidth = 2;
      c.fillRect(-h * s, -.08 * s, h * 2 * s, .16 * s); c.strokeRect(-h * s, -.08 * s, h * 2 * s, .16 * s);
      c.lineWidth = 1; for (let x = -h + .1; x < h; x += .1) { c.beginPath(); c.moveTo(x * s, -.08 * s); c.lineTo(x * s, .08 * s); c.stroke(); } c.restore();
      if (s > 35) tag(c, d.watts + ' W', (d.x + d.nx * .4) * s, (d.y + d.ny * .4) * s, '#c92a2a', 10);
    }
    const b = fm.boiler || fm.riser;
    if (b) { const h = .35 * s; c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2; if (fm.boiler) { c.fillRect(b.x * s - h, b.y * s - h, h * 2, h * 2); c.strokeRect(b.x * s - h, b.y * s - h, h * 2, h * 2); tag(c, 'Б', b.x * s, b.y * s, '#111', 13); } else { c.beginPath(); c.arc(b.x * s, b.y * s, 8, 0, 7); c.fill(); c.stroke(); }
      tag(c, b.label || '', b.x * s, b.y * s - h - 10, '#111', 11); }
  }
  if (layers.vent) {
    for (const l of fm.ducts) poly(c, l, s, Math.max(3, .1 * s), undefined, .45);
    for (const a of fm.airArrows) { c.save(); c.translate(a.x * s, a.y * s); c.rotate(a.ang); c.strokeStyle = '#2f9e44'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-12, 0); c.lineTo(8, 0); c.moveTo(2, -6); c.lineTo(9, 0); c.lineTo(2, 6); c.stroke(); c.restore(); }
    for (const tm of fm.terminals) { const sup = tm.kind === 'supply', cc = sup ? '#1c7ed6' : '#e03131'; c.beginPath(); c.arc(tm.x * s, tm.y * s, 10, 0, 7); c.fillStyle = sup ? '#e7f1ff' : '#ffecec'; c.fill(); c.strokeStyle = cc; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(tm.x * s - 5, tm.y * s); c.lineTo(tm.x * s + 5, tm.y * s); if (sup) { c.moveTo(tm.x * s, tm.y * s - 5); c.lineTo(tm.x * s, tm.y * s + 5); } c.stroke(); tag(c, tm.flow + ' м³/ц', tm.x * s, tm.y * s + 20, cc, 10); }
    if (fm.hrv) { const h = fm.hrv, w = .45 * s, d = .3 * s; c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2; c.fillRect(h.x * s - w, h.y * s - d, w * 2, d * 2); c.strokeRect(h.x * s - w, h.y * s - d, w * 2, d * 2); c.beginPath(); c.moveTo(h.x * s - w, h.y * s - d); c.lineTo(h.x * s + w, h.y * s + d); c.moveTo(h.x * s + w, h.y * s - d); c.lineTo(h.x * s - w, h.y * s + d); c.stroke(); tag(c, h.label || '', h.x * s, h.y * s + d + 12); }
    if (fm.riser2) { const r = fm.riser2; c.strokeStyle = '#111'; c.fillStyle = '#fff'; c.lineWidth = 1.5; c.fillRect(r.x * s - 8, r.y * s - 8, 16, 16); c.strokeRect(r.x * s - 8, r.y * s - 8, 16, 16); }
    for (const o of fm.outside) { const cc = o.kind === 'fresh' ? '#1c7ed6' : '#868e96', dir = o.kind === 'fresh' ? 1 : -1; c.save(); c.translate(o.x * s, o.y * s); c.rotate(Math.atan2(o.ny * dir, o.nx * dir)); c.strokeStyle = cc; c.fillStyle = cc; c.lineWidth = 3; c.beginPath(); c.moveTo(-16, 0); c.lineTo(10, 0); c.stroke(); c.beginPath(); c.moveTo(16, 0); c.lineTo(6, -6); c.lineTo(6, 6); c.closePath(); c.fill(); c.restore(); tag(c, o.label || '', o.x * s + o.nx * 30, o.y * s + o.ny * 30 + (o.kind === 'fresh' ? 0 : 13), cc, 10); }
    for (const a of fm.ac) { if (a.kind === 'ac_in') { const ux = -a.ny, uy = a.nx; c.strokeStyle = '#0c8599'; c.lineWidth = Math.max(5, .14 * s); c.lineCap = 'round'; c.beginPath(); c.moveTo((a.x - ux * .45) * s, (a.y - uy * .45) * s); c.lineTo((a.x + ux * .45) * s, (a.y + uy * .45) * s); c.stroke(); c.lineCap = 'butt'; tag(c, a.label || '', (a.x + a.nx * .45) * s, (a.y + a.ny * .45) * s, '#0c8599', 10); }
      else { c.fillStyle = '#fff'; c.strokeStyle = '#0c8599'; c.lineWidth = 1.8; c.fillRect(a.x * s - 14, a.y * s - 9, 28, 18); c.strokeRect(a.x * s - 14, a.y * s - 9, 28, 18); c.beginPath(); c.arc(a.x * s, a.y * s, 6, 0, 7); c.stroke(); } }
  }
  if (layers.elec) {
    for (const l of fm.elecLines) poly(c, l, s, 1.4, [6, 4], .9);
    for (const d of fm.lights) { const r = Math.max(7, .15 * s), cc = col(d.circuit); c.beginPath(); c.arc(d.x * s, d.y * s, r, 0, 7); c.fillStyle = '#fffbe6'; c.fill(); c.strokeStyle = cc; c.lineWidth = 1.6; c.stroke(); const k = r * .7; c.beginPath(); c.moveTo(d.x * s - k, d.y * s - k); c.lineTo(d.x * s + k, d.y * s + k); c.moveTo(d.x * s + k, d.y * s - k); c.lineTo(d.x * s - k, d.y * s + k); c.stroke(); }
    for (const d of fm.switches) { const cc = col(d.circuit); c.beginPath(); c.arc(d.x * s, d.y * s, 4.5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = cc; c.lineWidth = 1.6; c.stroke(); c.beginPath(); c.moveTo(d.x * s + 3, d.y * s - 3); c.lineTo(d.x * s + 11, d.y * s - 11); c.stroke(); }
    for (const d of fm.sockets) socket(c, d, s, col(d.circuit));
    if (fm.board) { const b = fm.board; if (b.kind === 'board') { c.save(); c.translate(b.x * s, b.y * s); c.rotate(Math.atan2(b.ny, b.nx) + Math.PI / 2); c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 2; c.fillRect(-16, -8, 32, 16); c.strokeRect(-16, -8, 32, 16); c.beginPath(); c.moveTo(-16, 8); c.lineTo(16, -8); c.lineTo(16, 8); c.closePath(); c.fillStyle = '#111'; c.fill(); c.restore(); }
      else { c.beginPath(); c.arc(b.x * s, b.y * s, 9, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.arc(b.x * s, b.y * s, 3, 0, 7); c.fillStyle = '#111'; c.fill(); }
      tag(c, b.label || '', b.x * s, b.y * s + 22); }
  }
}
