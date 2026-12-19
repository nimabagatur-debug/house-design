// File exports: DXF (CAD), OBJ and GLB (3D), XLSX (Excel). All run in the browser.
import { strToU8, zipSync } from 'fflate';
import type { Project } from './types';
import { opGeom, polyArea, centroid, toWorldI, wallBounds, wv } from './geometry';
import { protoName } from './catalog';
import { L } from './i18n';
import { calcCost, costRows } from './cost';
import { takeoff, GRP_NAME } from './materials';
import { opTypes } from './project';

// ---------- DXF (AutoCAD R12 ASCII, metres) ----------
export function toDXF(p: Project): string {
  const out: string[] = [], e = (...kv: (string | number)[]) => { for (let i = 0; i < kv.length; i += 2) out.push(String(kv[i]), String(kv[i + 1])); };
  const layers: [string, number][] = [['WALLS', 7], ['DOORS', 30], ['WINDOWS', 5], ['ROOMS', 8], ['TEXT', 2], ['FURNITURE', 9], ['STAIRS', 6]];
  e(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC');
  e(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, layers.length);
  for (const [n, c] of layers) e(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS');
  e(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const f3 = (v: number) => v.toFixed(4);
  let ox = 0;
  for (const f of p.floors) {
    const b = wallBounds(f); if (!b) continue;
    const X = (x: number) => f3(x - b.x0 + ox), Y = (y: number) => f3(-(y - b.y0));
    const line = (ly: string, x1: number, y1: number, x2: number, y2: number) => e(0, 'LINE', 8, ly, 10, X(x1), 20, Y(y1), 30, 0, 11, X(x2), 21, Y(y2), 31, 0);
    const text = (ly: string, x: number, y: number, h: number, s: string) => e(0, 'TEXT', 8, ly, 10, X(x), 20, Y(y), 30, 0, 40, h, 1, s.replace(/\n/g, ' '));
    text('TEXT', b.x0, b.y0 - .8, .35, `${p.name} - ${f.name}`);
    for (const w of f.walls) {
      const v = wv(w), h = w.thickness / 2, n = [v.nx * h, v.ny * h];
      // wall outline, broken at openings
      const ops = f.openings.filter((o) => o.wallId === w.id).map((o) => [o.t * v.L - o.width / 2, o.t * v.L + o.width / 2]).sort((a, c) => a[0] - c[0]);
      let s0 = 0; const seg = (a: number, c: number) => { for (const sg of [1, -1]) line('WALLS', w.x1 + v.ux * a + n[0] * sg, w.y1 + v.uy * a + n[1] * sg, w.x1 + v.ux * c + n[0] * sg, w.y1 + v.uy * c + n[1] * sg); };
      for (const [a, c] of ops) { if (a > s0) seg(s0, a); const P = (d: number, sg: number) => [w.x1 + v.ux * d + n[0] * sg, w.y1 + v.uy * d + n[1] * sg]; for (const d of [a, c]) { const [x1, y1] = P(d, 1), [x2, y2] = P(d, -1); line('WALLS', x1, y1, x2, y2); } s0 = c; }
      if (s0 < v.L) seg(s0, v.L);
      for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) line('WALLS', x + n[0], y + n[1], x - n[0], y - n[1]);
    }
    for (const o of f.openings) {
      const g = opGeom(f, o); if (!g) continue;
      const hw = o.width / 2, ax = g.cx - g.ux * hw, ay = g.cy - g.uy * hw, bx = g.cx + g.ux * hw, by = g.cy + g.uy * hw;
      if (o.type === 'window') { const t = g.w.thickness / 6; for (const k of [-t, 0, t]) line('WINDOWS', ax + g.nx * k, ay + g.ny * k, bx + g.nx * k, by + g.ny * k); }
      else {
        const hinge = o.flip & 1 ? [bx, by] : [ax, ay], other = o.flip & 1 ? [ax, ay] : [bx, by], sd = (o.flip & 2 ? -1 : 1) * (g.w.thickness / 2), sw = o.flip & 2 ? -1 : 1;
        const hx = hinge[0] + g.nx * sd, hy = hinge[1] + g.ny * sd, lx = hx + g.nx * o.width * sw, ly = hy + g.ny * o.width * sw;
        line('DOORS', hx, hy, lx, ly);
        const a0 = Math.atan2(-(ly - hy), lx - hx) * 180 / Math.PI, a1 = Math.atan2(-(other[1] + g.ny * sd - hy), other[0] + g.nx * sd - hx) * 180 / Math.PI;
        let s = a0, en = a1; if (((en - s) % 360 + 360) % 360 > 180) [s, en] = [en, s];
        e(0, 'ARC', 8, 'DOORS', 10, X(hx), 20, Y(hy), 30, 0, 40, f3(o.width), 50, f3(s), 51, f3(en));
      }
    }
    for (const r of f.rooms) {
      for (let i = 0; i < r.points.length; i++) { const [x1, y1] = r.points[i], [x2, y2] = r.points[(i + 1) % r.points.length]; line('ROOMS', x1, y1, x2, y2); }
      const [cx, cy] = centroid(r.points); text('TEXT', cx - .8, cy, .22, r.name); text('TEXT', cx - .5, cy + .35, .18, Math.abs(polyArea(r.points)).toFixed(1) + ' m2');
    }
    for (const it of f.items) {
      const pts = [[-it.w / 2, -it.d / 2], [it.w / 2, -it.d / 2], [it.w / 2, it.d / 2], [-it.w / 2, it.d / 2]].map(([a, c]) => toWorldI(it, a, c));
      const ly = /^stairs/.test(it.type) ? 'STAIRS' : 'FURNITURE';
      for (let i = 0; i < 4; i++) line(ly, pts[i][0], pts[i][1], pts[(i + 1) % 4][0], pts[(i + 1) % 4][1]);
      if (ly === 'STAIRS') { const n = Math.round(Math.max(it.w, it.d) / .28); for (let k = 1; k < n; k++) { const tt = -.5 + k / n, [x1, y1] = toWorldI(it, -it.w / 2, tt * it.d), [x2, y2] = toWorldI(it, it.w / 2, tt * it.d); if (it.d >= it.w) line(ly, x1, y1, x2, y2); } }
      else if (it.type !== 'rug') { const [cx, cy] = toWorldI(it, 0, 0); text('FURNITURE', cx - .3, cy, .1, protoName(it.type)); }
    }
    ox += b.w + 6;
  }
  e(0, 'ENDSEC', 0, 'EOF');
  return out.join('\r\n');
}

// ---------- OBJ / GLB ----------
async function houseGroup(p: Project) {
  const { buildHouse } = await import('./scene3d');
  const T = await import('three');
  const { group } = buildHouse(p, { wallsMode: 'full', floorsMode: 'all' });
  // the editor uses a few helper objects (labels, hidden meshes); export only visible meshes
  const g = new T.Group(); g.name = p.name;
  group.updateMatrixWorld(true);
  group.traverse((o: any) => { if (o.isMesh && o.visible !== false) { const m = o.clone(); m.applyMatrix4(o.parent.matrixWorld); g.add(m); } });
  return g;
}
export async function toOBJ(p: Project): Promise<string> {
  const { OBJExporter } = await import('three/examples/jsm/exporters/OBJExporter.js');
  return new OBJExporter().parse(await houseGroup(p));
}
export async function toGLB(p: Project): Promise<Blob> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const g = await houseGroup(p);
  const buf = await new Promise<ArrayBuffer>((res, rej) => new GLTFExporter().parse(g, (r) => res(r as ArrayBuffer), rej, { binary: true }));
  return new Blob([buf], { type: 'model/gltf-binary' });
}

// ---------- XLSX ----------
type Cell = string | number | null;
const xe = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const col = (i: number) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function sheetXml(rows: Cell[][], widths: number[]) {
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    if (v == null || v === '') return '';
    const ref = col(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : typeof v === 'number' ? ' s="2"' : '';
    return typeof v === 'number' ? `<c r="${ref}"${st}><v>${Math.round(v * 100) / 100}</v></c>` : `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}
export function toXLSX(p: Project): Uint8Array {
  const R = calcCost(p), M = takeoff(p);
  const sheets: [string, Cell[][], number[]][] = [];
  sheets.push([L('Төсөв', 'Cost'), costRows(R).map((r) => r.map((v) => (typeof v === 'string' && /^[\d.]+$/.test(v) ? +v : v))), [16, 38, 14, 10, 8, 16, 18]]);
  sheets.push([L('Материал', 'Materials'), [[L('Бүлэг', 'Group'), L('Материал', 'Material'), L('Тоо хэмжээ', 'Quantity'), L('Нэгж', 'Unit'), L('Нэгж үнэ (₮)', 'Unit price (MNT)'), L('Дүн (₮)', 'Total (MNT)')],
    ...M.lines.map((l) => [GRP_NAME[l.grp](), l.name, Math.round(l.qty * 100) / 100, l.unit, l.price, Math.round(l.total)]), ['', L('Нийт материал', 'Materials total'), null, null, null, Math.round(M.total)]], [16, 40, 14, 8, 16, 18]]);
  const rooms: Cell[][] = [[L('Давхар', 'Floor'), L('Өрөө', 'Room'), L('Талбай (м²)', 'Area (m²)'), L('Периметр (м)', 'Perimeter (m)')]];
  for (const f of p.floors) for (const r of f.rooms) { let per = 0; for (let i = 0; i < r.points.length; i++) { const a = r.points[i], b = r.points[(i + 1) % r.points.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); } rooms.push([f.name, r.name, Math.abs(polyArea(r.points)), per]); }
  sheets.push([L('Өрөөнүүд', 'Rooms'), rooms, [16, 32, 14, 14]]);
  sheets.push([L('Хаалга цонх', 'Doors windows'), [[L('Тэмдэг', 'Tag'), L('Төрөл', 'Type'), L('Өргөн (мм)', 'Width (mm)'), L('Өндөр (мм)', 'Height (mm)'), L('Тавцан (мм)', 'Sill (mm)'), L('Тоо', 'Count')],
    ...opTypes(p).map((t) => [t.tag, t.type === 'door' ? L('Хаалга', 'Door') : L('Цонх', 'Window'), Math.round(t.w * 1000), Math.round(t.h * 1000), Math.round(t.sill * 1000), t.list.length])], [10, 12, 14, 14, 14, 10]]);
  const names = sheets.map((s, i) => xe(s[0].slice(0, 31)) || 'Sheet' + (i + 1));
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9F0FF"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>`),
  };
  sheets.forEach(([, rows, w], i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(rows, w)); });
  return zipSync(files);
}
