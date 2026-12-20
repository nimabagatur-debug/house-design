// @ts-nocheck
/* Detailed procedural furniture for the 3D view. Every model is built from the item's own width / depth / height,
   so it still resizes like the plan symbol. Local axes: centre at (0,0), floor at y=0, front = +z.
   Returns null for types not modelled here (the caller falls back to the simple shapes). */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fabricTex, woodTex, stoneTopTex, ornamentTex, rugTex } from './textures';
import { shade } from './catalog';

type Mat = (c: string, o?: any) => T.Material;

export function buildFurniture(it, M: Mat, real: boolean): T.Group | null {
  const g = new T.Group(), w = it.w, d = it.d, h = Math.max(it.h, .01), col = it.color;
  const fab = (c) => M(c, { r: .95, map: real ? fabricTex() : null });
  const wood = (c) => M(c, { r: .62, map: real ? woodTex() : null });
  const paint = (c, r = .45) => M(c, { r });
  const metal = (c = '#b9bcbf', r = .3) => M(c, { m: .7, r });
  const white = M('#f7f7f5', { r: .18 }), glass = M('#b9d3df', { op: .3, r: .05 }), black = M('#1d1f21', { r: .35 }), screen = M('#121821', { r: .12, m: .4 });
  const add = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  /** box: bottom at y */
  const B = (bw, bh, bd, mat, x = 0, y = 0, z = 0, cast = true) => add(new T.BoxGeometry(Math.max(bw, .004), Math.max(bh, .004), Math.max(bd, .004)), mat, x, y + bh / 2, z, cast);
  /** rounded box: bottom at y */
  const RB = (bw, bh, bd, r, mat, x = 0, y = 0, z = 0) => { bw = Math.max(bw, .01); bh = Math.max(bh, .01); bd = Math.max(bd, .01); const rr = Math.max(.002, Math.min(r, bw / 2 - .001, bh / 2 - .001, bd / 2 - .001)); return add(new RoundedBoxGeometry(bw, bh, bd, 3, rr), mat, x, y + bh / 2, z); };
  /** cylinder: bottom at y */
  const C = (rt, rb, ch, mat, x = 0, y = 0, z = 0, seg = 20) => add(new T.CylinderGeometry(rt, rb, ch, seg), mat, x, y + ch / 2, z);
  const S = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = add(new T.SphereGeometry(r, 18, 12), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const lathe = (pts, mat, x = 0, y = 0, z = 0, seg = 28) => add(new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), seg), mat, x, y, z);
  const knob = (x, y, z) => S(.014, metal('#a9a39a'), x, y, z + .01);
  const barH = (len, x, y, z) => { const m = C(.007, .007, len, metal(), 0, 0, 0, 8); m.rotation.z = Math.PI / 2; m.position.set(x, y, z + .025); };
  const barV = (len, x, y, z) => C(.007, .007, len, metal(), x, y, z + .025, 8);
  const legs4 = (lh, r, mat, ix, iz, taper = .75) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(r * taper, r, lh, mat, sx * (w / 2 - ix), 0, sz * (d / 2 - iz), 10); };
  const frontFace = (mat, face) => [mat, mat, mat, mat, face, mat]; // BoxGeometry groups: +x,-x,+y,-y,+z,-z

  function sofa(W, D, H, x0 = 0, z0 = 0, armsL = true, armsR = true, n = 0) {
    const legH = .07, a = Math.min(.17, W * .12), seatTop = Math.min(.46, H * .55), dk = shade(col, -.18);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(.022, .016, legH, wood('#4a3626'), x0 + sx * (W / 2 - .06), 0, z0 + sz * (D / 2 - .06), 8);
    const inW = W - (armsL ? a : 0) - (armsR ? a : 0), cx = x0 + ((armsL ? a : 0) - (armsR ? a : 0)) / 2;
    RB(inW, seatTop - legH - .13, D - .16, .03, fab(dk), cx, legH, z0 + .08);
    RB(W, H - legH, .2, .05, fab(col), x0, legH, z0 - D / 2 + .1);
    if (armsL) RB(a, seatTop + .14 - legH, D, .05, fab(col), x0 - W / 2 + a / 2, legH, z0);
    if (armsR) RB(a, seatTop + .14 - legH, D, .05, fab(col), x0 + W / 2 - a / 2, legH, z0);
    const k = n || (inW > 1.6 ? 3 : inW > .95 ? 2 : 1), cw = inW / k;
    for (let i = 0; i < k; i++) {
      const x = cx - inW / 2 + cw * (i + .5);
      RB(cw - .012, .14, D - .26, .055, fab(shade(col, .06)), x, seatTop - .13, z0 + .09);
      const back = RB(cw - .03, Math.min(.42, H - seatTop + .02), .16, .07, fab(shade(col, .1)), x, seatTop + .01, z0 - D / 2 + .27); back.rotation.x = -.13;
    }
    if (inW > 1) for (const s of [-1, 1]) { const p = RB(.36, .34, .11, .06, fab(shade(col, s > 0 ? .35 : -.3)), cx + s * (inW / 2 - .25), seatTop + .02, z0 - D / 2 + .42); p.rotation.set(-.35, s * .25, s * .12); }
  }
  function drawers(W, H, y0, z, rows, cols, mat, xo = 0) {
    const gp = .006, rw = (W - gp * (cols + 1)) / cols, rh = (H - gp * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) for (let c2 = 0; c2 < cols; c2++) { const x = xo - W / 2 + gp + rw * (c2 + .5) + gp * c2, y = y0 + gp + (rh + gp) * r; B(rw, rh, .018, mat, x, y, z); knob(x, y + rh / 2, z + .009); }
  }
  function tableLamp(x, y, z, s = 1) { C(.06 * s, .07 * s, .02, metal('#8d8478'), x, y, z); C(.008, .008, .26 * s, metal('#8d8478'), x, y + .02, z, 8); lathe([[.07 * s, 0], [.11 * s, -.16 * s], [.105 * s, -.17 * s], [.065 * s, -.01]], M('#f3ead6', { r: .9, e: '#ffe3a8', ds: 1 }), x, y + .27 * s + .14 * s, z); }

  switch (it.type) {
    /* ---------------- living ---------------- */
    case 'sofa': sofa(w, d, h); break;
    case 'armchair': sofa(w, d, h, 0, 0, true, true, 1); break;
    case 'sofa_l': {
      const d0 = Math.min(.95, d * .56), cw = Math.min(.95, w * .38);
      sofa(w, d0, h, 0, -d / 2 + d0 / 2, true, false);
      const legH = .07, seatTop = Math.min(.46, h * .55), zc = -d / 2 + d0 + (d - d0) / 2 - .001, xc = w / 2 - cw / 2;
      RB(cw, seatTop - legH - .13, d - d0, .03, fab(shade(col, -.18)), xc, legH, zc);
      RB(cw - .012, .14, d - d0 - .04, .055, fab(shade(col, .06)), xc, seatTop - .13, zc);
      RB(.17, seatTop + .14 - legH, d, .05, fab(col), w / 2 + .085, legH, 0);
      for (const sz of [d / 2 - .06]) C(.022, .016, legH, wood('#4a3626'), xc, 0, sz, 8);
      break;
    }
    case 'coffee_table': {
      const top = .035; RB(w, top, d, .012, wood(col), 0, h - top, 0);
      B(w - .12, .02, d - .12, wood(shade(col, -.1)), 0, .1, 0);
      legs4(h - top, .022, wood(shade(col, -.25)), .07, .07);
      RB(.24, .035, .17, .006, M('#3e5c76', { r: .7 }), -w * .22, h, -.02); RB(.22, .03, .16, .006, M('#c98b5e', { r: .7 }), -w * .22, h + .035, -.01);
      lathe([[0, 0], [.09, .01], [.12, .06], [.115, .065], [.085, .015], [0, .012]], M('#e9e4dc', { r: .3 }), w * .2, h, .02);
      break;
    }
    case 'tv_unit': {
      const lh = .1; legs4(lh, .015, metal('#2b2b2b'), .08, .08, 1);
      B(w, h - lh, d, wood(col), 0, lh, 0);
      const n = Math.max(2, Math.round(w / .55)), dw = (w - .02) / n;
      for (let i = 0; i < n; i++) { B(dw - .008, h - lh - .03, .015, wood(shade(col, .08)), -w / 2 + .01 + dw * (i + .5), lh + .015, d / 2); barH(Math.min(.2, dw * .4), -w / 2 + .01 + dw * (i + .5), h - .07, d / 2); }
      const tw = Math.min(w * .82, 1.45), th = tw * .565;
      B(.32, .012, .2, metal('#222'), 0, h, -.03); B(.06, .09, .03, metal('#222'), 0, h + .012, -.03);
      RB(tw, th, .035, .006, black, 0, h + .1, -.03); B(tw - .02, th - .02, .002, screen, 0, h + .11, -.011, false);
      RB(Math.min(.9, tw * .6), .06, .08, .02, black, 0, h, d * .28);
      break;
    }
    case 'bookshelf': {
      const sw = .022, n = Math.max(3, Math.round(h / .38)), gap = (h - sw) / n, cs = ['#b0413e', '#e0a458', '#3f6e8c', '#6b8f71', '#d6c7a1', '#7d5a8c', '#c96f4a', '#2f3e46'];
      for (const s of [-1, 1]) B(sw, h, d, wood(col), s * (w / 2 - sw / 2));
      B(w, h, .01, wood(shade(col, -.2)), 0, 0, -d / 2 + .005);
      for (let i = 0; i <= n; i++) B(w - sw * 2, sw, d, wood(col), 0, i * gap);
      let k = 3; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
      for (let i = 0; i < n; i++) { let x = -w / 2 + sw + .01; const lim = w / 2 - sw - .02; while (x < lim) { const r = rnd(); if (r < .08) { x += .1; continue; } const bw = .02 + rnd() * .035, bh = Math.min(gap - .04, .17 + rnd() * .12); if (x + bw > lim) break; const m = B(bw, bh, d * .78, M(cs[Math.floor(rnd() * cs.length)], { r: .8 }), x + bw / 2, i * gap + sw, .01); if (rnd() < .06) m.rotation.z = .2; x += bw + .003; }
        if (i === n - 1) lathe([[0, 0], [.05, 0], [.06, .1], [.03, .16], [.035, .18], [0, .18]], M('#5e7f8f', { r: .3 }), w / 2 - .12, i * gap + sw, 0); }
      break;
    }
    case 'plant': {
      const pr = Math.min(w, d) * .3, ph = Math.min(h * .3, .42);
      lathe([[0, 0], [pr * .72, 0], [pr, ph * .92], [pr * 1.06, ph], [pr * .96, ph], [0, ph * .9]], M('#c7c2b8', { r: .7 }));
      C(pr * .92, pr * .92, .01, M('#3b2b20', { r: 1 }), 0, ph * .88, 0);
      let k = 11; const rnd = () => ((k = (k * 9301 + 49297) % 233280) / 233280);
      const leafM = M(col, { r: .7, ds: 1 }), leafM2 = M(shade(col, .15), { r: .7, ds: 1 }), stem = M('#5b4a2f', { r: .9 });
      const top = h - ph, nL = 14;
      C(.012, .016, top * .55, stem, 0, ph * .9, 0, 6);
      for (let i = 0; i < nL; i++) { const a = i * 2.4 + rnd() * .5, tilt = .35 + rnd() * .75, L = top * (.35 + rnd() * .4), y = ph + top * (.25 + rnd() * .5);
        const lf = add(new T.SphereGeometry(1, 10, 6), i % 2 ? leafM : leafM2, 0, 0, 0); lf.scale.set(L * .22, .012, L * .5);
        lf.position.set(Math.cos(a) * L * .45, y + Math.cos(tilt) * L * .2, Math.sin(a) * L * .45); lf.rotation.set(0, -a + Math.PI / 2, 0); lf.rotateX(tilt * .9); }
      break;
    }
    case 'lamp': {
      C(.15, .16, .025, metal('#3a3a3a'), 0, 0, 0, 24); C(.011, .011, h - .32, metal('#3a3a3a'), 0, .025, 0, 8);
      lathe([[.11, 0], [.18, -.3], [.175, -.31], [.105, -.01]], M(col, { r: .9, e: '#ffe6b0', ds: 1 }), 0, h, 0, 32);
      break;
    }
    case 'rug': { const m = B(w, .012, d, real ? [M(col), M(col), M('#ffffff', { r: 1, map: rugTex(col, 'modern') }), M(col), M(col), M(col)] : M(col, { r: 1 })); m.castShadow = false; break; }
    case 'piano': {
      const bd = d * .58; B(w, h, bd, M(col, { r: .15, m: .1 }), 0, 0, -d / 2 + bd / 2);
      const ky = .72, kd = d - bd; B(w, .06, kd, M(col, { r: .15, m: .1 }), 0, ky - .06, -d / 2 + bd + kd / 2);
      B(w - .1, .02, kd * .55, M('#f6f3ea', { r: .3 }), 0, ky, -d / 2 + bd + kd * .3);
      const nk = Math.floor((w - .1) / .0235); for (let i = 0; i < nk; i++) if ([1, 3, 6, 8, 10].includes(i % 12)) B(.012, .012, kd * .32, black, -w / 2 + .05 + i * .0235, ky + .02, -d / 2 + bd + kd * .2);
      for (const s of [-1, 1]) B(.06, ky - .06, .06, M(col, { r: .15 }), s * (w / 2 - .05), 0, d / 2 - .05);
      B(w * .5, .22, .015, M(col, { r: .15 }), 0, ky + .12, -d / 2 + bd + .01);
      break;
    }
    case 'shoe_cabinet': { B(w, h - .04, d, paint(col), 0, .04, 0); B(w - .04, .04, d - .04, black, 0, 0, 0); const n = Math.max(1, Math.round(w / .5)), dw = (w - .01) / n; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const x = -w / 2 + .005 + dw * (i + .5), y = .05 + (h - .06) / 2 * r; B(dw - .008, (h - .06) / 2 - .008, .016, paint(shade(col, .05)), x, y, d / 2); barH(dw * .4, x, y + (h - .06) / 2 - .05, d / 2); } B(w + .02, .025, d + .02, wood('#a07a55'), 0, h - .025, 0); break; }
    case 'coat_rack': { C(.18, .2, .03, wood(col), 0, 0, 0, 24); C(.02, .025, h - .03, wood(col), 0, .03, 0, 10); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, hk = C(.008, .008, .16, wood(col), 0, 0, 0, 6); hk.position.set(Math.cos(a) * .06, h - .12 - (i % 2) * .08, Math.sin(a) * .06); hk.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); }
      const coat = RB(.34, .62, .12, .05, fab('#6b5b4b'), .14, h - .8, 0); coat.rotation.z = .08; break; }

    /* ---------------- bedroom ---------------- */
    case 'bed_double': case 'bed_single': {
      const legH = .08, baseTop = Math.max(.2, h - .2), mat = fab(shade(col, -.25));
      legs4(legH, .025, wood('#4a3626'), .1, .1, .8);
      RB(w, baseTop - legH, d, .03, mat, 0, legH, 0);
      RB(w - .05, h - baseTop + .02, d - .06, .06, M('#f4f1ea', { r: .9, map: real ? fabricTex() : null }), 0, baseTop - .02, .02);
      RB(w + .06, Math.max(h + .55, 1), .1, .04, mat, 0, 0, -d / 2 - .02);
      const np = it.type === 'bed_double' ? 2 : 1, gp = .06, pw = (w - .12 - gp * (np - 1)) / np;
      for (let i = 0; i < np; i++) { const p = RB(pw, .14, .38, .07, M('#fbfaf7', { r: .95, map: real ? fabricTex() : null }), -w / 2 + .06 + pw * (i + .5) + gp * i, h - .01, -d / 2 + .29); p.rotation.x = -.25; }
      const dv = d * .64; RB(w + .02, .07, dv, .035, fab(col), 0, h - .02, d / 2 - dv / 2 - .02);
      for (const s of [-1, 1]) B(.02, h - baseTop + .02, dv - .04, fab(col), s * (w / 2 + .005), baseTop - .03, d / 2 - dv / 2 - .02);
      RB(w + .03, .04, .34, .02, fab(shade(col, -.35)), 0, h + .045, d / 2 - .3);
      break;
    }
    case 'nightstand': { const lh = .1; legs4(lh, .014, wood(shade(col, -.25)), .04, .04, .8); B(w, h - lh, d, wood(col), 0, lh, 0); drawers(w - .02, h - lh - .03, lh + .01, d / 2, 2, 1, wood(shade(col, .06))); if (w >= .35) tableLamp(-w * .15, h, -.02, .9); break; }
    case 'dresser': { const lh = .1; legs4(lh, .016, wood(shade(col, -.25)), .05, .05, .8); B(w, h - lh, d, wood(col), 0, lh, 0); drawers(w - .02, h - lh - .03, lh + .01, d / 2, 3, w > .8 ? 2 : 1, wood(shade(col, .06))); RB(w * .5, .8, .03, .01, M('#cfd9de', { r: .05, m: .7 }), 0, h + .1, -d / 2 + .02); B(w * .52, .82, .02, wood(shade(col, -.2)), 0, h + .09, -d / 2 + .005); break; }
    case 'wardrobe': {
      B(w, .08, d - .04, black, 0, 0, -.02); B(w, h - .1, d, wood(col), 0, .08, 0); B(w + .03, .03, d + .02, wood(shade(col, -.15)), 0, h - .03, 0);
      const n = Math.max(2, Math.round(w / .5)), dw = (w - .01) / n;
      for (let i = 0; i < n; i++) { const x = -w / 2 + .005 + dw * (i + .5); B(dw - .006, h - .16, .02, wood(shade(col, .05)), x, .1, d / 2); const hx = x + (i % 2 ? -1 : 1) * (dw / 2 - .05); barV(.35, hx, h * .45, d / 2); }
      break;
    }
    /* ---------------- kitchen ---------------- */
    case 'counter': case 'kitchen_sink': {
      const top = .04, pl = .1; B(w, pl, d - .08, black, 0, 0, -.04);
      B(w, h - top - pl, d - .03, paint('#f1efe9'), 0, pl, -.015);
      const n = Math.max(1, Math.round(w / .6)), dw = (w - .006) / n;
      for (let i = 0; i < n; i++) { const x = -w / 2 + .003 + dw * (i + .5), fh = h - top - pl - .01; if (it.type === 'counter' && i === 0 && n > 1) drawers(dw - .004, fh, pl + .004, d / 2 - .015, 3, 1, paint(col)); else { B(dw - .004, fh, .018, paint(col), x, pl + .004, d / 2 - .015); barH(Math.min(.3, dw * .5), x, pl + fh - .06, d / 2 - .015); } }
      const topM = M('#e9e7e3', { r: .35, map: real ? stoneTopTex() : null });
      if (it.type === 'kitchen_sink') {
        const sw2 = Math.min(w * .62, .6), sd = d * .52, zc = .02; for (const [bw, bd, x, z] of [[w, (d - sd) / 2 + zc, 0, -d / 2 + ((d - sd) / 2 + zc) / 2], [w, (d - sd) / 2 - zc, 0, d / 2 - ((d - sd) / 2 - zc) / 2], [(w - sw2) / 2, sd, -w / 2 + (w - sw2) / 4, zc], [(w - sw2) / 2, sd, w / 2 - (w - sw2) / 4, zc]]) B(bw, top, bd, topM, x, h - top, z);
        B(sw2, .16, sd, metal('#c7ccd0', .35), 0, h - .17, zc); B(sw2 - .02, .002, sd - .02, metal('#9aa2a8', .3), 0, h - .17, zc);
        C(.018, .02, .03, metal(), 0, h, -d / 2 + .07, 12); const p = add(new T.TorusGeometry(.11, .011, 8, 20, Math.PI), metal(), 0, h + .2, -d / 2 + .07 + .11); p.rotation.y = Math.PI / 2; C(.011, .011, .2, metal(), 0, h, -d / 2 + .07, 8);
      } else { B(w, top, d, topM, 0, h - top, 0); lathe([[0, 0], [.06, 0], [.08, .14], [.07, .2], [0, .2]], M('#d8c7a3', { r: .5 }), w / 2 - .14, h, -d / 2 + .12); RB(.32, .02, .22, .005, wood('#b48a5a'), -w / 2 + .3, h, -.02); }
      break;
    }
    case 'stove': {
      const top = .03; B(w, h - top, d, metal(col, .3), 0, 0, 0);
      B(w, top, d, M('#151515', { r: .12, m: .3 }), 0, h - top, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const r2 = add(new T.TorusGeometry(a * b > 0 ? .09 : .07, .004, 6, 32), M('#5a5a5a', { r: .4 }), a * w * .22, h + .001, b * d * .22); r2.rotation.x = Math.PI / 2; }
      B(w - .04, h * .55, .02, M('#2a2a2a', { r: .15, m: .2 }), 0, h * .12, d / 2); B(w - .16, h * .3, .004, M('#0f0f0f', { r: .05 }), 0, h * .22, d / 2 + .02); barH(w - .12, 0, h * .12 + h * .55 - .05, d / 2 + .01);
      for (let i = 0; i < 4; i++) { const k = C(.018, .018, .02, metal('#ccc'), 0, 0, 0, 12); k.rotation.x = Math.PI / 2; k.position.set(-w / 2 + .1 + i * (w - .2) / 3, h - .08, d / 2 + .01); }
      break;
    }
    case 'fridge': {
      RB(w, h, d, .03, M(col, { r: .25, m: .25 }), 0, 0, 0);
      B(w - .01, .006, .01, M('#9aa0a4', { r: .4 }), 0, h * .64, d / 2);
      barV(.4, w / 2 - .07, h * .7, d / 2); barV(.5, w / 2 - .07, h * .1, d / 2);
      break;
    }
    case 'freezer': { RB(w, h - .05, d, .03, M(col, { r: .3, m: .1 }), 0, 0, 0); RB(w + .01, .06, d + .01, .02, M(shade(col, -.03), { r: .3 }), 0, h - .06, 0); barH(w * .4, 0, h - .1, d / 2); break; }
    case 'dining_table': case 'desk': case 'kids_desk': {
      const top = it.type === 'dining_table' ? .045 : .03; RB(w, top, d, .008, wood(col), 0, h - top, 0);
      B(w - .14, .08, .02, wood(shade(col, -.12)), 0, h - top - .08, d / 2 - .08); B(w - .14, .08, .02, wood(shade(col, -.12)), 0, h - top - .08, -d / 2 + .08);
      legs4(h - top, .028, wood(shade(col, -.18)), .06, .06, .7);
      if (it.type !== 'dining_table') {
        const dw = Math.min(.42, w * .35), dx = w / 2 - dw / 2 - .04, dh = h - top - .08 - .02; B(dw, dh, d - .12, wood(shade(col, -.05)), dx, h - top - .08 - dh, 0); drawers(dw - .01, dh - .01, h - top - .08 - dh, d / 2 - .06, 2, 1, wood(shade(col, .08)), dx);
        if (it.type === 'desk') { B(.22, .01, .16, metal('#2a2a2a'), -.1, h, -d / 2 + .16); B(.04, .18, .02, metal('#2a2a2a'), -.1, h, -d / 2 + .14); RB(Math.min(.62, w * .5), .36, .025, .005, black, -.1, h + .14, -d / 2 + .14); B(Math.min(.6, w * .48), .34, .002, screen, -.1, h + .15, -d / 2 + .127, false); RB(.42, .015, .14, .005, M('#d9d9d9', { r: .4 }), -.1, h, .02); }
        else { RB(.3, .02, .22, .01, M('#f0b84d', { r: .6 }), -w * .2, h, 0); C(.04, .035, .1, M('#4c86c6', { r: .5 }), w * .1, h, -d * .2, 12); }
      } else if (w > 1.1) { lathe([[0, 0], [.08, 0], [.15, .05], [.16, .07], [.14, .07], [.07, .02], [0, .02]], M('#e9e4dc', { r: .3 }), 0, h, 0); for (const [x, z, c2] of [[-.04, .02, '#d9483b'], [.05, -.03, '#e8b84a'], [.0, .06, '#7bb661']]) S(.045, M(c2, { r: .5 }), x, h + .07, z); }
      break;
    }
    case 'round_table': { C(w / 2, w / 2, .04, wood(col), 0, h - .04, 0, 40); C(.04, .06, h - .04, wood(shade(col, -.2)), 0, 0, 0, 16); C(.26, .3, .035, wood(shade(col, -.2)), 0, 0, 0, 28); break; }
    case 'chair': {
      const sy = Math.min(.46, h * .5), m = wood(col);
      for (const sx of [-1, 1]) { C(.016, .02, sy, m, sx * (w / 2 - .04), 0, d / 2 - .05, 8); C(.016, .02, h, m, sx * (w / 2 - .04), 0, -d / 2 + .04, 8); }
      RB(w, .035, d - .02, .01, m, 0, sy - .035, .01); RB(w - .06, .04, d - .1, .02, fab('#cfc6b8'), 0, sy, .03);
      RB(w - .04, .13, .03, .01, m, 0, h - .2, -d / 2 + .04); B(w - .1, .02, .02, m, 0, sy * .45, -d / 2 + .04);
      break;
    }
    case 'office_chair': {
      const bm = metal('#2a2a2a', .4); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, arm = B(.3, .03, .04, bm, 0, .06, 0); arm.position.set(Math.cos(a) * .15, .075, Math.sin(a) * .15); arm.rotation.y = -a; S(.028, black, Math.cos(a) * .29, .028, Math.sin(a) * .29); }
      C(.025, .025, .34, metal('#999'), 0, .08, 0, 12);
      RB(w * .82, .08, d * .78, .035, fab(col), 0, .42, .02); const bk = RB(w * .72, h - .62, .06, .03, fab(col), 0, .6, -d / 2 + .1); bk.rotation.x = .1;
      B(.03, .18, .03, bm, 0, .48, -d / 2 + .1); for (const s of [-1, 1]) { B(.03, .2, .03, bm, s * (w * .41 + .02), .48, 0); RB(.06, .025, .24, .01, black, s * (w * .41 + .02), .68, .02); }
      break;
    }
    /* ---------------- bathroom ---------------- */
    case 'toilet': {
      const wm = M(col, { r: .12 }); RB(w * .9, .38, .18, .04, wm, 0, .42, -d / 2 + .09); B(.12, .02, .03, metal(), 0, .8, -d / 2 + .09);
      const bowl = lathe([[0, 0], [.13, 0], [.12, .12], [.16, .3], [.19, .4], [0, .4]], wm, 0, 0, .06); bowl.scale.z = 1.25;
      const seat = add(new T.TorusGeometry(.15, .022, 10, 28), white, 0, .41, .06); seat.rotation.x = Math.PI / 2; seat.scale.y = 1.25;
      const lid = RB(.33, .02, .26, .01, white, 0, .43, -.05); lid.rotation.x = -1.35; lid.position.set(0, .56, -d / 2 + .2);
      break;
    }
    case 'bathtub': {
      const wm = M(col, { r: .12 }); RB(w, h, d, .05, wm, 0, 0, 0);
      RB(w - .12, .01, d - .12, .04, M('#d6e6ec', { r: .05, m: .1 }), 0, h - .005, 0);
      C(.02, .02, .08, metal(), 0, h, -d / 2 + .04, 10); const sp = add(new T.TorusGeometry(.06, .012, 8, 16, Math.PI), metal(), 0, h + .08, -d / 2 + .1); sp.rotation.y = Math.PI / 2;
      RB(.34, .02, .22, .01, fab('#9fb7c8'), w / 2 - .12, h, d / 2 - .25).rotation.z = -.3;
      break;
    }
    case 'shower': {
      B(w, .05, d, M('#f1f1f1', { r: .2 })); C(.04, .04, .002, metal('#888'), 0, .05, 0, 16);
      const fr = metal('#b5b8bb', .25), gm = M('#cfe6ee', { op: .22, r: .02 });
      for (const [bw, bd, x, z] of [[w, .008, 0, d / 2 - .01], [.008, d, w / 2 - .01, 0]]) { const p = B(bw, h - .05, bd, gm, x, .05, z, false); }
      B(.025, h - .05, .025, fr, w / 2 - .01, .05, d / 2 - .01); B(w, .02, .02, fr, 0, h - .02, d / 2 - .01); B(.02, .02, d, fr, w / 2 - .01, h - .02, 0);
      C(.012, .012, Math.max(.4, h - 1.05), fr, -w / 2 + .07, .9, -d / 2 + .05, 8); const hd = C(.09, .09, .015, fr, -w / 2 + .2, h - .1, -d / 2 + .18, 24); B(.012, .012, .16, fr, -w / 2 + .07, h - .1, -d / 2 + .1);
      break;
    }
    case 'basin': {
      const vh = h - .12; B(w, vh - .1, d * .95, wood('#a47b55'), 0, .1, -d * .025); B(w - .04, .1, d * .9, black, 0, 0, -d * .05);
      for (const s of [-1, 1]) { B(w / 2 - .008, vh - .12, .016, wood('#b48a62'), s * w / 4, .11, d * .45); barV(.12, s * .05, vh - .2, d * .45); }
      RB(w, .04, d, .01, M('#f4f3f0', { r: .2, map: real ? stoneTopTex() : null }), 0, h - .04, 0);
      const bs = lathe([[0, 0], [.04, 0], [.14, .06], [.16, .12], [.155, .125], [0, .02]], M(col, { r: .1 }), 0, h, .03); bs.scale.z = .8;
      C(.014, .016, .16, metal(), 0, h, -d / 2 + .06, 10); B(.016, .016, .12, metal(), 0, h + .14, -d / 2 + .1);
      B(Math.min(.84, w * .94), .74, .02, metal('#8d8f91'), 0, h + .28, -d / 2 + .01); B(Math.min(.8, w * .9), .7, .004, M('#dfe8ec', { r: .04, m: .6 }), 0, h + .3, -d / 2 + .022);
      break;
    }
    case 'washer': {
      RB(w, h, d, .02, M(col, { r: .25 }), 0, 0, 0); B(w - .02, .11, .006, M('#e3e3e3', { r: .3 }), 0, h - .13, d / 2);
      const ring = add(new T.TorusGeometry(w * .27, .025, 10, 32), metal('#c9cdd0', .3), 0, h * .45, d / 2 + .01); const gl = add(new T.CircleGeometry(w * .25, 32), M('#5c6f7a', { r: .05, m: .3, op: .8 }), 0, h * .45, d / 2 + .012);
      const k = C(.025, .025, .02, metal('#bbb'), 0, 0, 0, 16); k.rotation.x = Math.PI / 2; k.position.set(w / 2 - .1, h - .075, d / 2 + .01);
      break;
    }
    /* ---------------- kids ---------------- */
    case 'bunk_bed': {
      const fr = wood(col), post = .06; for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(post, h, post, fr, sx * (w / 2 - post / 2), 0, sz * (d / 2 - post / 2));
      for (const y0 of [.22, Math.min(h - .45, 1.15)]) { B(w, .1, d, fr, 0, y0); RB(w - .06, .14, d - .08, .04, M('#f4f1ea', { r: .9, map: real ? fabricTex() : null }), 0, y0 + .1, 0); RB(w - .14, .1, .34, .05, M('#fbfaf7', { r: .95 }), 0, y0 + .24, -d / 2 + .25); RB(w - .04, .04, d * .55, .02, fab(['#e07a5f', '#3d85c6'][y0 > .5 ? 1 : 0]), 0, y0 + .22, d / 2 - d * .3); }
      const ty = Math.min(h - .45, 1.15) + .1; for (const sz of [-1, 1]) B(.03, .25, d - .5, fr, w / 2 - .015, ty + .1, sz * .0 - .2);
      for (let i = 0; i < 5; i++) B(.04, .03, .03, fr, w / 2 + .03, .3 + i * .22, d / 2 - .2); for (const zz of [d / 2 - .06, d / 2 - .34]) B(.04, ty + .3, .04, fr, w / 2 + .03, 0, zz);
      break;
    }
    case 'crib': { const fr = wood(col); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.05, h, .05, fr, sx * (w / 2 - .025), 0, sz * (d / 2 - .025)); B(w, .04, d, fr, 0, .3); RB(w - .06, .1, d - .06, .03, M('#fbfaf7', { r: .9 }), 0, .34, 0);
      for (const sz of [-1, 1]) { B(w, .04, .04, fr, 0, h - .04, sz * (d / 2 - .02)); B(w, .03, .03, fr, 0, .3, sz * (d / 2 - .02)); } for (const sx of [-1, 1]) B(.04, .04, d, fr, sx * (w / 2 - .02), h - .04, 0);
      for (let i = 1; i < 12; i++) for (const sx of [-1, 1]) C(.01, .01, h - .37, fr, sx * (w / 2 - .02), .33, -d / 2 + d * i / 12, 6);
      for (let i = 1; i < 6; i++) for (const sz of [-1, 1]) C(.01, .01, h - .37, fr, -w / 2 + w * i / 6, .33, sz * (d / 2 - .02), 6);
      S(.06, M('#f0b84d', { r: .6 }), .1, .5, .2); break; }
    case 'toy_box': { RB(w, h - .06, d, .02, paint(col), 0, 0, 0); RB(w + .02, .06, d + .02, .02, paint(shade(col, -.15)), 0, h - .06, 0); S(.08, M('#e07a5f', { r: .5 }), -w * .25, h + .06, .05); RB(.12, .12, .12, .02, M('#3d85c6', { r: .6 }), w * .2, h, -.03); break; }

    /* ---------------- Mongolian home ---------------- */
    case 'avdar': {
      const body = paint(col), orn = M('#ffffff', { r: .5, map: ornamentTex(col, '#e8b84a', '#2f6fa8', '#3f8a5a', 512, 300) });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.07, .06, .07, paint(shade(col, -.3)), sx * (w / 2 - .05), 0, sz * (d / 2 - .05));
      add(new T.BoxGeometry(w, h - .06, d), real ? frontFace(body, orn) : body, 0, .06 + (h - .06) / 2, 0);
      B(w + .02, .03, d + .02, paint(shade(col, -.2)), 0, h - .03, 0); B(.08, .1, .015, metal('#c9a64a', .3), 0, h - .16, d / 2 + .002);
      break;
    }
    case 'altar': {
      const body = paint(col), orn = M('#ffffff', { r: .5, map: ornamentTex(col, '#e8b84a', '#2f6fa8', '#3f8a5a', 300, 360) });
      B(w, .08, d, paint(shade(col, -.3)));
      add(new T.BoxGeometry(w, h * .5, d), real ? frontFace(body, orn) : body, 0, .08 + h * .25, 0);
      const up = h - .08 - h * .5 - .1; B(w, up, d, body, 0, .08 + h * .5, 0); B(w - .12, up - .1, .01, M('#f0d78a', { r: .4, m: .3 }), 0, .08 + h * .5 + .05, d / 2 - .01);
      B(w - .14, up - .12, .004, M('#c7dbe2', { op: .35, r: .05 }), 0, .08 + h * .5 + .06, d / 2 + .002, false);
      for (let i = 0; i < 3; i++) lathe([[0, 0], [.05, 0], [.055, .06], [.035, .1], [.045, .16], [.02, .22], [0, .24]], M('#d9b24c', { m: .7, r: .3 }), -w * .25 + i * w * .25, .08 + h * .5 + .06, -.02);
      const cr = B(w + .06, .1, d + .04, paint(shade(col, -.15)), 0, h - .1, 0); B(w * .5, .08, .02, M('#e8b84a', { m: .5, r: .35 }), 0, h, d / 2 - .02);
      break;
    }
    case 'low_table': {
      const top = .045, body = paint(col), orn = M('#ffffff', { r: .5, map: ornamentTex(col, '#e8b84a', '#2f6fa8', '#3f8a5a', 512, 340) });
      add(new T.BoxGeometry(w, top, d), real ? [body, body, orn, body, body, body] : body, 0, h - top / 2, 0);
      const sk = .07; for (const sz of [-1, 1]) B(w - .08, sk, .02, paint(shade(col, -.2)), 0, h - top - sk, sz * (d / 2 - .04)); for (const sx of [-1, 1]) B(.02, sk, d - .08, paint(shade(col, -.2)), sx * (w / 2 - .04), h - top - sk, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) lathe([[0, 0], [.03, 0], [.025, .05], [.032, .1], [.022, h - top - .12], [.03, h - top - .02], [0, h - top]], paint(shade(col, -.15)), sx * (w / 2 - .06), 0, sz * (d / 2 - .06), 12);
      lathe([[0, 0], [.045, 0], [.06, .05], [.055, .07], [0, .065]], M('#f5f2ea', { r: .2 }), w * .2, h, 0); lathe([[0, 0], [.045, 0], [.06, .05], [.055, .07], [0, .065]], M('#f5f2ea', { r: .2 }), w * .05, h, .1);
      break;
    }
    case 'stool': {
      const body = paint(col), orn = M('#ffffff', { r: .5, map: ornamentTex(col, '#e8b84a', '#2f6fa8', '#3f8a5a', 256, 256) });
      add(new T.BoxGeometry(w, .04, d), real ? [body, body, orn, body, body, body] : body, 0, h - .02, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = C(.017, .02, h - .04, paint(shade(col, -.2)), sx * (w / 2 - .05), 0, sz * (d / 2 - .05), 8); l.rotation.set(sz * .06, 0, -sx * .06); }
      break;
    }
    case 'ger_bed': {
      const body = paint(col), orn = M('#ffffff', { r: .5, map: ornamentTex(col, '#e8b84a', '#2f6fa8', '#3f8a5a', 512, 220) });
      B(w, .32, d, body, 0, .0, 0); B(w - .02, .25, .015, paint(shade(col, -.2)), 0, .04, d / 2 + .002);
      const hb = .75; add(new T.BoxGeometry(w, hb, .05), real ? [body, body, body, body, orn, body] : body, 0, hb / 2, -d / 2 + .025);
      add(new T.BoxGeometry(w, .5, .05), real ? [body, body, body, body, body, orn] : body, 0, .25, d / 2 - .025);
      RB(w - .06, h - .32 + .02, d - .12, .04, M('#efe7d6', { r: .95, map: real ? fabricTex() : null }), 0, .3, 0);
      RB(w - .04, .05, d * .6, .02, fab('#7c2f2a'), 0, h, d * .15); RB(w - .2, .12, .3, .06, M('#f6f2ea', { r: .95 }), 0, h, -d / 2 + .25);
      break;
    }
    case 'khoimor_rug': { const m = B(w, .014, d, real ? [M(col), M(col), M('#ffffff', { r: 1, map: rugTex(col, 'mongol') }), M(col), M(col), M(col)] : M(col, { r: 1 })); m.castShadow = false; break; }
    case 'ger_stove': {
      const iron = M(col, { m: .5, r: .55 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(.015, .02, .16, iron, sx * (w / 2 - .05), 0, sz * (d / 2 - .05), 8);
      B(w, h - .16 - .04, d, iron, 0, .16, 0); B(w + .04, .04, d + .04, M('#222', { m: .5, r: .5 }), 0, h - .04, 0);
      for (const zz of [-.12, .12]) { const lid = add(new T.TorusGeometry(.1, .012, 6, 24), metal('#555', .5), 0, h + .002, zz); lid.rotation.x = Math.PI / 2; }
      B(w * .45, (h - .2) * .4, .02, M('#2b2b2b', { m: .5 }), 0, .26, d / 2); B(w * .12, .02, .03, metal('#999'), 0, .26 + (h - .2) * .3, d / 2 + .02);
      C(.065, .065, 2.3, M('#707070', { m: .6, r: .4 }), 0, h, -d / 2 + .1, 16);
      const kt = lathe([[0, 0], [.11, 0], [.12, .15], [.08, .2], [.02, .21], [0, .21]], metal('#c0c4c7', .25), 0, h, .12, 24);
      break;
    }
    default: return null;
  }
  return g;
}
