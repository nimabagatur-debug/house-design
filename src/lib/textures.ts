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
    c.fillStyle = '#7b9a55'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) { const g = 120 + rnd() * 70; c.fillStyle = `rgba(${g * .55},${g},${g * .4},.5)`; c.fillRect(rnd() * n, rnd() * n, 1, 2 + rnd() * 3); }
  }, 3),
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
