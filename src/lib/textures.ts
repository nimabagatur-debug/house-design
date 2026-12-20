// Procedural canvas textures for the realistic 3D mode (no image downloads). 1 texture repeat = `size` metres.
import * as T from 'three';

const cache: Record<string, T.CanvasTexture> = {};
let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

function make(key: string, px: number, draw: (c: CanvasRenderingContext2D, n: number) => void, size: number, color = true) {
  if (cache[key]) return cache[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const c = cv.getContext('2d')!; seed = 7; draw(c, px);
  const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(1 / size, 1 / size);
  tx.anisotropy = 4; if (color) tx.colorSpace = T.SRGBColorSpace;
  return (cache[key] = tx);
}
const noise = (c: CanvasRenderingContext2D, n: number, a: number, k = 1800) => { for (let i = 0; i < k; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; c.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2); } };

/** Greyscale-ish detail maps; the mesh colour tints them */
export const TEX = {
  brick: () => make('brick', 256, (c, n) => {
    c.fillStyle = '#d9d2cb'; c.fillRect(0, 0, n, n); const rows = 8, bh = n / rows, bw = n / 4;
    for (let r = 0; r < rows; r++) for (let k = -1; k < 5; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0); const l = 200 + rnd() * 55; c.fillStyle = `rgb(${l},${l * .92},${l * .88})`; c.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4); }
    noise(c, n, .08);
  }, 0.52),
  stone: () => make('stone', 256, (c, n) => {
    c.fillStyle = '#bdb6ab'; c.fillRect(0, 0, n, n); let y = 0;
    while (y < n) { const h = 22 + rnd() * 26; let x = -rnd() * 40; while (x < n) { const w = 30 + rnd() * 60, l = 205 + rnd() * 45; c.fillStyle = `rgb(${l},${l * .97},${l * .92})`; c.beginPath(); c.roundRect(x + 2, y + 2, w - 4, h - 4, 5); c.fill(); x += w; } y += h; }
    noise(c, n, .1);
  }, 1.4),
  siding: () => make('siding', 256, (c, n) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, n, n); const rows = 8, h = n / rows;
    for (let r = 0; r < rows; r++) { const g = c.createLinearGradient(0, r * h, 0, (r + 1) * h); g.addColorStop(0, '#ffffff'); g.addColorStop(.85, '#e9e6e1'); g.addColorStop(1, '#bdb8b0'); c.fillStyle = g; c.fillRect(0, r * h, n, h); }
    for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(120,100,80,${rnd() * .12})`; c.beginPath(); const y = rnd() * n; c.moveTo(0, y); c.lineTo(n, y + rnd() * 4 - 2); c.stroke(); }
  }, 1.2),
  plaster: () => make('plaster', 256, (c, n) => { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, n, n); noise(c, n, .05, 4000); }, 1.5),
  planks: () => make('planks', 256, (c, n) => {
    const rows = 6, h = n / rows;
    for (let r = 0; r < rows; r++) { let x = -rnd() * n * .5; while (x < n) { const w = n * (.45 + rnd() * .5), l = 205 + rnd() * 50; c.fillStyle = `rgb(${l},${l * .95},${l * .9})`; c.fillRect(x, r * h, w, h); c.fillStyle = 'rgba(60,40,20,.35)'; c.fillRect(x, r * h, 1.5, h); x += w; } c.fillStyle = 'rgba(60,40,20,.3)'; c.fillRect(0, r * h, n, 1.5); }
    for (let i = 0; i < 120; i++) { c.strokeStyle = `rgba(90,60,30,${rnd() * .1})`; c.beginPath(); const y = rnd() * n; c.moveTo(rnd() * n, y); c.lineTo(rnd() * n, y + rnd() * 2); c.stroke(); }
  }, 1.1),
  tiles: () => make('tiles', 256, (c, n) => {
    c.fillStyle = '#b9b9b9'; c.fillRect(0, 0, n, n); const k = 4, s = n / k;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const l = 238 + rnd() * 17; c.fillStyle = `rgb(${l},${l},${l})`; c.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
    noise(c, n, .04);
  }, 1.2),
  carpet: () => make('carpet', 128, (c, n) => { c.fillStyle = '#eeeeee'; c.fillRect(0, 0, n, n); noise(c, n, .12, 5000); }, .6),
  concrete: () => make('concrete', 256, (c, n) => { c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, n, n); noise(c, n, .09, 6000); for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(0,0,0,${rnd() * .05})`; c.beginPath(); c.arc(rnd() * n, rnd() * n, 8 + rnd() * 30, 0, 7); c.fill(); } }, 2),
  metalRoof: () => make('metalRoof', 128, (c, n) => {
    c.fillStyle = '#ececec'; c.fillRect(0, 0, n, n); const k = 4, s = n / k;
    for (let i = 0; i < k; i++) { const g = c.createLinearGradient(i * s, 0, (i + 1) * s, 0); g.addColorStop(0, '#bdbdbd'); g.addColorStop(.12, '#ffffff'); g.addColorStop(.2, '#e9e9e9'); g.addColorStop(1, '#dcdcdc'); c.fillStyle = g; c.fillRect(i * s, 0, s, n); }
  }, 1.1),
  tilesRoof: () => make('tilesRoof', 256, (c, n) => {
    c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, n, n); const rows = 8, h = n / rows, w = n / 6;
    for (let r = 0; r < rows; r++) for (let k = -1; k < 7; k++) { const x = k * w + (r % 2 ? w / 2 : 0), l = 215 + rnd() * 35, g = c.createLinearGradient(0, r * h, 0, (r + 1) * h); g.addColorStop(0, `rgb(${l},${l},${l})`); g.addColorStop(1, `rgb(${l * .75},${l * .75},${l * .75})`); c.fillStyle = g; c.beginPath(); c.roundRect(x + 1, r * h, w - 2, h - 1, [0, 0, w / 2, w / 2]); c.fill(); }
  }, 1.2),
  grass: () => make('grass', 256, (c, n) => {
    c.fillStyle = '#a3a585'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 14000; i++) { const g = 120 + rnd() * 100, y = rnd() < .3; c.fillStyle = y ? `rgba(${g},${g * .93},${g * .6},.5)` : `rgba(${g * .78},${g},${g * .62},.5)`; c.fillRect(rnd() * n, rnd() * n, 1, 2 + rnd() * 3); }
  }, 2.2),
  /** large soft light/dark patches, used as an AO map so lawns are not one flat colour */
  patches: () => make('patches', 128, (c, n) => {
    c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) { const x = rnd() * n, y = rnd() * n, r = 8 + rnd() * 30, l = rnd() < .5 ? 255 : 150, gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${l},${l},${l},.55)`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`);
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { c.save(); c.translate(dx, dy); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); } }
  }, 28, false),
  gravel: () => make('gravel', 256, (c, n) => {
    c.fillStyle = '#bdb4a6'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) { const l = 140 + rnd() * 110; c.fillStyle = `rgb(${l},${l * .96},${l * .9})`; c.beginPath(); c.ellipse(rnd() * n, rnd() * n, 1 + rnd() * 2.5, 1 + rnd() * 2, rnd() * 3, 0, 7); c.fill(); }
  }, .8),
  paving: () => make('paving', 256, (c, n) => { c.fillStyle = '#8f8a83'; c.fillRect(0, 0, n, n); const k = 4, s = n / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const l = 170 + rnd() * 30; c.fillStyle = `rgb(${l},${l * .97},${l * .93})`; c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); } }, 1.6),
};

/** Floor texture for a finish colour (wood tones → planks, light → tiles, …) */
export function floorTex(hex: string) {
  const h = hex.toLowerCase();
  if (['#d8b98c', '#94704f', '#c9ab84', '#d9bf98'].includes(h)) return TEX.planks();
  if (['#e6e4de', '#c2c6c7', '#f2efea', '#cfdde3', '#cfdccf'].includes(h)) return TEX.tiles();
  if (h === '#bdb5aa') return TEX.carpet();
  if (h === '#aeaba6') return TEX.concrete();
  return TEX.plaster();
}
export const facadeTex = (f?: string) => (f === 'brick' ? TEX.brick() : f === 'wood' ? TEX.siding() : f === 'stone' ? TEX.stone() : TEX.plaster());

/* ---------- furniture textures ---------- */
/** woven fabric, greyscale (tinted by the material colour) */
export const fabricTex = () => make('fabric', 128, (c, n) => {
  c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 2) { c.fillStyle = `rgba(0,0,0,${.04 + rnd() * .04})`; c.fillRect(0, y, n, 1); }
  for (let x = 0; x < n; x += 2) { c.fillStyle = `rgba(255,255,255,${.05 + rnd() * .05})`; c.fillRect(x, 0, 1, n); }
  noise(c, n, .06, 2500);
}, .25);
/** wood grain, greyscale-warm (tinted by the material colour) */
export const woodTex = () => make('wood', 256, (c, n) => {
  c.fillStyle = '#eeeeee'; c.fillRect(0, 0, n, n);
  for (let i = 0; i < 110; i++) { const y = rnd() * n, a = .02 + rnd() * .05, amp = 1 + rnd() * 2.5, f = 1 + rnd() * 2; c.strokeStyle = `rgba(70,45,20,${a})`; c.lineWidth = .5 + rnd() * 1.1; c.beginPath();
    for (let x = 0; x <= n; x += 4) { const yy = y + Math.sin(x / n * Math.PI * 2 * f) * amp; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
  noise(c, n, .04, 1200);
}, .8);
/** light stone / quartz worktop */
export const stoneTopTex = () => make('stoneTop', 256, (c, n) => {
  c.fillStyle = '#eeeeec'; c.fillRect(0, 0, n, n); noise(c, n, .12, 7000);
  for (let i = 0; i < 6; i++) { c.strokeStyle = `rgba(120,120,120,${.06 + rnd() * .08})`; c.lineWidth = .8; c.beginPath(); let x = rnd() * n, y = rnd() * n; c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rnd() * 50 - 15; y += rnd() * 30 - 15; c.lineTo(x, y); } c.stroke(); }
}, .9);

/** Mongolian-style painted ornament (original geometric design): key-pattern border, corner scrolls and a central knot.
 *  Full colour, used with a white material. key = colours so different furniture can differ. */
export function ornamentTex(bg = '#b8352a', gold = '#e8b84a', blue = '#2f6fa8', green = '#3f8a5a', w = 512, h = 256) {
  const key = 'orn' + bg + gold + blue + green + w + h;
  if (cache[key]) return cache[key];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!;
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const bw = Math.min(w, h) * .13;
  // key-pattern (meander) border
  const meander = (x0: number, y0: number, len: number, horiz: boolean) => {
    const u = bw * .9, step = u * 1.25; c.strokeStyle = gold; c.lineWidth = u * .16; c.lineCap = 'square';
    for (let s = 0; s + step <= len + .1; s += step) { const P = (a: number, b: number) => (horiz ? [x0 + s + a * u, y0 + b * u] : [x0 + b * u, y0 + s + a * u]);
      const pts = [[0, .9], [0, .1], [.9, .1], [.9, .75], [.3, .75], [.3, .35], [.6, .35]]; c.beginPath(); pts.forEach(([a, b], i) => { const [x, y] = P(a, b); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
  };
  c.fillStyle = shadeC(bg, -.25); c.fillRect(0, 0, w, bw * 1.15); c.fillRect(0, h - bw * 1.15, w, bw * 1.15); c.fillRect(0, 0, bw * 1.15, h); c.fillRect(w - bw * 1.15, 0, bw * 1.15, h);
  meander(bw * .1, bw * .1, w - bw * .4, true); meander(bw * .1, h - bw * 1.05, w - bw * .4, true);
  // inner panel
  c.strokeStyle = gold; c.lineWidth = 3; c.strokeRect(bw * 1.45, bw * 1.45, w - bw * 2.9, h - bw * 2.9);
  // corner scrolls (cloud-like spirals)
  const scroll = (x: number, y: number, r: number, sx: number, sy: number, col: string) => { c.strokeStyle = col; c.lineWidth = r * .22; c.beginPath(); for (let a = 0; a < Math.PI * 3.2; a += .1) { const rr = r * (1 - a / (Math.PI * 3.6)); const px = x + sx * Math.cos(a) * rr, py = y + sy * Math.sin(a) * rr; a ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); };
  const ir = (h - bw * 2.9) * .22;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const cx = sx > 0 ? bw * 1.45 + ir * 1.1 : w - bw * 1.45 - ir * 1.1, cy = sy > 0 ? bw * 1.45 + ir * 1.1 : h - bw * 1.45 - ir * 1.1; scroll(cx, cy, ir, sx, sy, blue); scroll(cx + sx * ir * .9, cy + sy * ir * .2, ir * .55, -sx, sy, green); }
  // central endless-knot-like interlace: a rotated square lattice with rounded loops
  const cx = w / 2, cy = h / 2, R = (h - bw * 2.9) * .36;
  c.save(); c.translate(cx, cy); c.rotate(Math.PI / 4);
  c.fillStyle = shadeC(gold, -.1); c.fillRect(-R * .78, -R * .78, R * 1.56, R * 1.56);
  c.strokeStyle = bg; c.lineWidth = R * .1; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(-R * .78, k * R * .3); c.lineTo(R * .78, k * R * .3); c.stroke(); c.beginPath(); c.moveTo(k * R * .3, -R * .78); c.lineTo(k * R * .3, R * .78); c.stroke(); }
  c.strokeStyle = gold; c.lineWidth = R * .12; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.beginPath(); c.arc(ax * R * .78, ay * R * .78, R * .28, 0, Math.PI * 2); c.stroke(); }
  c.restore();
  // side medallions
  for (const s of [-1, 1]) { const x = cx + s * w * .27; c.fillStyle = blue; c.beginPath(); c.ellipse(x, cy, R * .55, R * .38, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = gold; c.lineWidth = 3; c.stroke(); scroll(x - R * .2, cy, R * .28, 1, 1, gold); scroll(x + R * .2, cy, R * .28, -1, -1, gold); }
  noiseC(c, w, h);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  return (cache[key] = tx);
}
/** Mongolian rug: field colour, a stepped border and a central medallion */
export function rugTex(field: string, kind: 'mongol' | 'modern') {
  const key = 'rug' + field + kind; if (cache[key]) return cache[key];
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d')!;
  c.fillStyle = field; c.fillRect(0, 0, n, n);
  if (kind === 'modern') {
    c.strokeStyle = shadeC(field, .4); c.lineWidth = 12; c.strokeRect(26, 26, n - 52, n - 52); c.strokeStyle = shadeC(field, -.2); c.lineWidth = 3; c.strokeRect(50, 50, n - 100, n - 100);
    for (let y = 70; y < n - 70; y += 22) { c.fillStyle = shadeC(field, (y / 22) % 3 === 0 ? -.08 : .05); c.fillRect(60, y, n - 120, 11); }
  } else {
    const gold = '#e8b84a', blue = '#244f7d', dark = shadeC(field, -.35);
    c.fillStyle = blue; c.fillRect(0, 0, n, 64); c.fillRect(0, n - 64, n, 64); c.fillRect(0, 0, 64, n); c.fillRect(n - 64, 0, 64, n);
    c.strokeStyle = gold; c.lineWidth = 6; for (let s = 8; s < n; s += 40) for (const [x, y, hz] of [[s, 10, 1], [s, n - 54, 1], [10, s, 0], [n - 54, s, 0]] as const) { c.beginPath(); const P = (a: number, b: number) => (hz ? [x + a, y + b] : [x + b, y + a]); const pts = [[0, 40], [0, 6], [30, 6], [30, 32], [12, 32], [12, 18]]; pts.forEach(([a, b], i) => { const [px, py] = P(a, b); i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke(); }
    c.strokeStyle = gold; c.lineWidth = 4; c.strokeRect(80, 80, n - 160, n - 160);
    c.save(); c.translate(n / 2, n / 2); c.rotate(Math.PI / 4); c.fillStyle = blue; c.fillRect(-95, -95, 190, 190); c.fillStyle = gold; c.fillRect(-60, -60, 120, 120); c.fillStyle = dark; c.fillRect(-30, -30, 60, 60); c.restore();
    for (const [x, y] of [[130, 130], [n - 130, 130], [130, n - 130], [n - 130, n - 130]]) { c.fillStyle = gold; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); c.fillStyle = blue; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); }
  }
  noiseC(c, n, n, .1);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  return (cache[key] = tx);
}
function shadeC(hex: string, f: number) { const v = parseInt(hex.slice(1), 16); let r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255; const t = f < 0 ? 0 : 255, k = Math.abs(f); r = Math.round(r + (t - r) * k); g = Math.round(g + (t - g) * k); b = Math.round(b + (t - b) * k); return `rgb(${r},${g},${b})`; }
function noiseC(c: CanvasRenderingContext2D, w: number, h: number, a = .06) { for (let i = 0; i < w * h / 60; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; c.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } }
