'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import { EffectComposer, N8AO } from '@react-three/postprocessing';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { buildHouse, buildSite, disposeGroup, type Built } from '@/lib/scene3d';
import { useEditor } from '@/store/editor';
import { t } from '@/lib/i18n';
import { baseOf } from '@/lib/project';
import { centroid, polyArea } from '@/lib/geometry';
import { Icon } from './Icon';
import { L } from '@/lib/i18n';
import { TEX } from '@/lib/textures';
import { wallBounds, opGeom, inPoly } from '@/lib/geometry';
import { defaultSite } from '@/lib/site';
import type { Project, Site } from '@/lib/types';

type Cam = 'orbit' | 'walk';
const ROOF_COLS: [string, string][] = [['#2e3338', 'Графит'], ['#55595e', 'Саарал'], ['#8e3b2f', 'Улаан хүрэн'], ['#a4472f', 'Тоосгон улаан'], ['#3f6b4a', 'Ногоон'], ['#2f5a8a', 'Цэнхэр'], ['#5b4636', 'Хүрэн']];
const WALL_COLS: [string, string][] = [['#f4f1ea', 'Цагаан'], ['#efe3c8', 'Цөцгий'], ['#e2cfa8', 'Элсэн'], ['#d9d9d6', 'Цайвар саарал'], ['#c98b6b', 'Терракот'], ['#cfdde6', 'Цайвар цэнхэр'], ['#b9c7a8', 'Цайвар ногоон']];

/** The plot to show in 3D: the saved one, or a default fence around the house (not for apartments) */
function plotOf(p: Project): Site | null { if (p.meta?.kind === 'apartment' || !p.floors[0]?.walls.length) return null; return p.site || defaultSite(p); }

/** Outside doors of the ground floor: where they are, which way is out, and whether it is a garage door */
function entrances(p: Project) {
  const f = p.floors[0], out: { x: number; z: number; nx: number; nz: number; w: number; garage: boolean }[] = []; if (!f) return out;
  for (const o of f.openings) { if (o.type !== 'door') continue; const g = opGeom(f, o); if (!g || g.w.thickness < .2) continue;
    const t = g.w.thickness / 2 + .3, inA = f.rooms.some((r) => inPoly(g.cx + g.nx * t, g.cy + g.ny * t, r.points) && !/веранда|veranda|terrace/i.test(r.name));
    const s = inA ? -1 : 1; out.push({ x: g.cx + g.nx * s * (g.w.thickness / 2), z: g.cy + g.ny * s * (g.w.thickness / 2), nx: g.nx * s, nz: g.ny * s, w: o.width, garage: o.width >= 2 }); }
  return out;
}
const repUV = (g: THREE.BufferGeometry, w: number, h: number) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); g.setAttribute('uv1', uv.clone()); return g; };

/** Steppe outside, a lawn inside the fence, a paved strip round the house and paths from the gate to the doors */
function Ground({ real, cen }: { real: boolean; cen: Built['cen'] }) {
  const p = useEditor((s) => s.project)!, rev = useEditor((s) => s.rev);
  const site = plotOf(p);
  const b = p.floors[0] && p.meta?.kind !== 'apartment' ? wallBounds(p.floors[0]) : null;
  const parts = useMemo(() => {
    const steppe = repUV(new THREE.PlaneGeometry(500, 500), 500, 500);
    const lawn = site ? { g: repUV(new THREE.PlaneGeometry(site.w, site.d), site.w, site.d), x: site.x0 + site.w / 2, z: site.y0 + site.d / 2 } : null;
    const apron = b ? { g: repUV(new THREE.PlaneGeometry(b.w + 1.6, b.h + 1.6), b.w + 1.6, b.h + 1.6), x: b.x0 + b.w / 2, z: b.y0 + b.h / 2 } : null;
    // paths: from the gate straight into the plot, then across to each door (L-shape); a wide paved drive to a garage door
    const paths: { x: number; z: number; w: number; d: number; drive: boolean }[] = [];
    const gate = site?.items.find((i) => i.type === 'gate');
    if (site && gate) for (const e of entrances(p)) {
      const wPath = e.garage ? Math.max(3, e.w + .6) : 1.4, ex = e.x + e.nx * .8, ez = e.z + e.nz * .8;
      const seg = (x1: number, z1: number, x2: number, z2: number) => { const w = Math.abs(x2 - x1) + wPath, d = Math.abs(z2 - z1) + wPath; paths.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, w, d, drive: e.garage }); };
      // start just inside the gate, on the plot side
      const cz = site.y0 + site.d / 2, gz = gate.y + Math.sign(cz - gate.y) * (wPath / 2 + .1);
      if (Math.abs(e.nz) > .5) { seg(gate.x, gz, gate.x, ez); seg(gate.x, ez, ex, ez); seg(ex, ez, e.x, e.z); }
      else { seg(gate.x, gz, gate.x, ez); seg(gate.x, ez, e.x, ez); }
    }
    return { steppe, lawn, apron, paths };
  }, [rev, site?.x0, site?.y0, site?.w, site?.d]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!real) return <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#dfe4dc" roughness={1} /></mesh>;
  const patches = TEX.patches();
  return <>
    <mesh rotation-x={-Math.PI / 2} position={[cen.x, -0.03, cen.z]} receiveShadow geometry={parts.steppe}><meshStandardMaterial color="#f3e2b0" map={TEX.grass()} aoMap={patches} aoMapIntensity={.9} roughness={1} /></mesh>
    {parts.lawn && <mesh rotation-x={-Math.PI / 2} position={[parts.lawn.x, -0.02, parts.lawn.z]} receiveShadow geometry={parts.lawn.g}><meshStandardMaterial color="#d7e6b4" map={TEX.grass()} aoMap={patches} aoMapIntensity={.6} roughness={1} /></mesh>}
    {parts.paths.map((q, i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[q.x, q.drive ? -0.012 : -0.01, q.z]} receiveShadow geometry={repUV(new THREE.PlaneGeometry(q.w, q.d), q.w, q.d)}><meshStandardMaterial color={q.drive ? '#d6d0c6' : '#e2dccf'} map={q.drive ? TEX.paving() : TEX.gravel()} roughness={1} /></mesh>)}
    {parts.apron && <mesh rotation-x={-Math.PI / 2} position={[parts.apron.x, -0.005, parts.apron.z]} receiveShadow geometry={parts.apron.g}><meshStandardMaterial color="#d6d0c6" map={TEX.paving()} roughness={.95} /></mesh>}
  </>;
}

/** Fence and outbuildings from the Plot tab (a default fence until the plot is edited) */
function SiteMesh() {
  const p = useEditor((s) => s.project)!, rev = useEditor((s) => s.rev);
  const g = useMemo(() => { const site = plotOf(p); return site ? buildSite({ ...p, site }) : null; }, [p, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (g) disposeGroup(g); }, [g]);
  return g ? <primitive object={g} /> : null;
}

/** Section cut: clips every material of the house against one plane */
function Section({ built, axis, pos }: { built: Built; axis: 'off' | 'x' | 'z'; pos: number }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.localClippingEnabled = true;
    const box = new THREE.Box3().setFromObject(built.group), mats = new Set<THREE.Material>();
    built.group.traverse((o) => { const m = (o as THREE.Mesh).material; if (!m) return; (Array.isArray(m) ? m : [m]).forEach((x) => mats.add(x)); });
    const plane = axis === 'x' ? new THREE.Plane(new THREE.Vector3(-1, 0, 0), box.min.x + (box.max.x - box.min.x) * pos) : axis === 'z' ? new THREE.Plane(new THREE.Vector3(0, 0, -1), box.min.z + (box.max.z - box.min.z) * pos) : null;
    mats.forEach((m) => { m.clippingPlanes = plane ? [plane] : null; m.clipShadows = true; if (m.userData.side === undefined) m.userData.side = m.side; m.side = plane ? THREE.DoubleSide : m.userData.side; m.needsUpdate = true; });
  }, [built, axis, pos, gl]);
  return null;
}

/** Soft studio-like reflections (built in code, no download) so metal, glass and glossy surfaces read correctly */
function Reflections({ on }: { on: boolean }) {
  const { gl, scene } = useThree();
  useEffect(() => { if (!on) { scene.environment = null; return; } const pm = new THREE.PMREMGenerator(gl), tex = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environment = tex; return () => { scene.environment = null; tex.dispose(); pm.dispose(); }; }, [on, gl, scene]);
  return null;
}

function House({ built }: { built: Built }) {
  useEffect(() => () => disposeGroup(built.group), [built]);
  return <primitive object={built.group} />;
}

/** Afternoon sun from the south-west (plan north = -z), so shadows fall to the north-east where the camera sees them */
export const sunDir = new THREE.Vector3(-0.62, 0.62, 0.48).normalize();
function Sun({ cen, hq }: { cen: Built['cen']; hq: boolean }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useEffect(() => {
    const l = ref.current; if (!l) return;
    const S = cen.size + cen.h * 0.5 + 8, D = S * 2;
    l.position.set(cen.x + sunDir.x * D, sunDir.y * D, cen.z + sunDir.z * D);
    l.target.position.set(cen.x, 0, cen.z); scene.add(l.target);
    Object.assign(l.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 0.5, far: D * 2.5 });
    l.shadow.camera.updateProjectionMatrix();
  }, [cen, scene]);
  return <directionalLight key={hq ? 'hq' : 'lq'} ref={ref} color="#fff1dc" intensity={2.6} castShadow shadow-mapSize={hq ? [4096, 4096] : [1536, 1536]} shadow-radius={hq ? 4 : 2} shadow-bias={-0.0003} shadow-normalBias={0.03} />;
}

function CameraRig({ cen, cam, fitKey, controls }: { cen: Built['cen']; cam: Cam; fitKey: number; controls: React.RefObject<OrbitImpl> }) {
  const { camera, gl } = useThree();
  const walk = useRef({ yaw: 0, pitch: -0.05, keys: new Set<string>(), y: 1.6, look: null as null | [number, number] });
  // fit / start walk
  useEffect(() => {
    camera.rotation.order = 'YXZ';
    if (cam === 'orbit') {
      const S = cen.size, R = S * 1.25 + cen.h * 0.9;
      camera.position.set(cen.x + R * 0.55, R * 0.5 + cen.h * 0.5, cen.z + R * 1.0);
      controls.current?.target.set(cen.x, cen.h * 0.4, cen.z); controls.current?.update();
    } else {
      const p = useEditor.getState().project!; const f = p.floors[p.cur];
      let best: { A: number; c: [number, number] } | null = null;
      for (const r of f.rooms) { const A = Math.abs(polyArea(r.points)); if (!best || A > best.A) best = { A, c: centroid(r.points) }; }
      const c = best ? best.c : [cen.x, cen.z];
      walk.current.y = baseOf(p, p.cur) + 1.6; walk.current.yaw = 0; walk.current.pitch = -0.05;
      camera.position.set(c[0], walk.current.y, c[1]);
    }
  }, [cam, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // walk input
  useEffect(() => {
    if (cam !== 'walk') return;
    const el = gl.domElement, w = walk.current;
    const kd = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches?.('input,textarea,select')) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { w.keys.add(k); e.preventDefault(); } };
    const ku = (e: KeyboardEvent) => w.keys.delete(e.key.toLowerCase());
    const pd = (e: PointerEvent) => { w.look = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
    const pm = (e: PointerEvent) => { if (!w.look) return; w.yaw -= (e.clientX - w.look[0]) * 0.005; w.pitch = Math.max(-1.2, Math.min(1.2, w.pitch - (e.clientY - w.look[1]) * 0.004)); w.look = [e.clientX, e.clientY]; };
    const pu = () => { w.look = null; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); el.addEventListener('pointerdown', pd); el.addEventListener('pointermove', pm); el.addEventListener('pointerup', pu);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); el.removeEventListener('pointerdown', pd); el.removeEventListener('pointermove', pm); el.removeEventListener('pointerup', pu); w.keys.clear(); };
  }, [cam, gl]);
  useFrame((_, dt) => {
    if (cam !== 'walk') return;
    const w = walk.current, K = w.keys, sp = 2.4 * Math.min(dt, 0.05);
    let f = 0, s = 0;
    if (K.has('w') || K.has('arrowup')) f++; if (K.has('s') || K.has('arrowdown')) f--; if (K.has('d')) s++; if (K.has('a')) s--;
    if (K.has('arrowleft')) w.yaw += 1.6 * dt; if (K.has('arrowright')) w.yaw -= 1.6 * dt;
    camera.position.x += (-Math.sin(w.yaw) * f + Math.cos(w.yaw) * s) * sp;
    camera.position.z += (-Math.cos(w.yaw) * f - Math.sin(w.yaw) * s) * sp;
    camera.position.y = w.y; camera.rotation.set(w.pitch, w.yaw, 0);
  });
  return null;
}

export default function View3D() {
  const project = useEditor((s) => s.project)!;
  const rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate);
  const [walls, setWalls] = useState<'full' | 'cut'>('full');
  const [floors, setFloors] = useState<'all' | 'upto'>('all');
  const [cam, setCam] = useState<Cam>('orbit');
  const [fitKey, setFitKey] = useState(0);
  const [real, setReal] = useState(true);
  // Good quality (ambient occlusion, sharper shadows) by default on computers; Fast on phones
  const [hq, setHq] = useState(() => { try { const v = localStorage.getItem('gp3dq'); if (v) return v === 'hq'; } catch {} return typeof window === 'undefined' || !matchMedia('(pointer: coarse)').matches; });
  useEffect(() => { try { localStorage.setItem('gp3dq', hq ? 'hq' : 'lq'); } catch {} }, [hq]);
  const [sec, setSec] = useState<'off' | 'x' | 'z'>('off');
  const [secPos, setSecPos] = useState(0.5);
  const [colors, setColors] = useState(false);
  const controls = useRef<OrbitImpl>(null);
  const built = useMemo(() => buildHouse(project, { wallsMode: walls, floorsMode: floors, real }), [project, rev, walls, floors, real]); // eslint-disable-line react-hooks/exhaustive-deps
  const roofOn = project.roof.show && walls === 'full' && floors === 'all';
  const seg = (on: boolean) => `px-3 py-2 text-[13px] font-bold ${on ? 'bg-ink text-white dark:bg-slate-100 dark:text-ink' : 'bg-white text-ink hover:bg-paper dark:bg-panel-dark dark:text-slate-100'}`;
  const toggleRoof = () => {
    if (roofOn) mutate((p) => { p.roof.show = false; });
    else { mutate((p) => { p.roof.show = true; }); setWalls('full'); setFloors('all'); setFitKey((k) => k + 1); }
  };
  return (
    <div className="absolute inset-0 bg-[#e7ecef] dark:bg-[#0f1418]">
      <Canvas key={hq ? 'hq' : 'lq'} shadows="soft" dpr={hq ? [1, 2] : [1, 1.25]} camera={{ fov: 50, near: 0.05, far: 500, position: [10, 10, 10] }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={[real ? '#cfe0ec' : useEditor.getState().theme === 'dark' ? '#0f1418' : '#e7ecef']} />
        {real && <Sky distance={4000} sunPosition={[sunDir.x, sunDir.y, sunDir.z]} turbidity={2.2} rayleigh={0.9} mieCoefficient={0.004} mieDirectionalG={0.8} />}
        {real && <fog attach="fog" args={['#dfe6e6', 90, 320]} />}
        <hemisphereLight args={['#dcebff', '#a89a78', real ? .95 : 1.5]} />
        <Reflections on={real} />
        <ambientLight intensity={real ? 0.18 : 0.35} />
        <Sun cen={built.cen} hq={hq} />
        <Ground real={real} cen={built.cen} />
        <House built={built} />
        <SiteMesh />
        <Section built={built} axis={sec} pos={secPos} />
        <OrbitControls ref={controls as never} makeDefault enabled={cam === 'orbit'} enableDamping maxPolarAngle={Math.PI / 2 - 0.03} minDistance={1} maxDistance={150} />
        <CameraRig cen={built.cen} cam={cam} fitKey={fitKey} controls={controls} />
        {hq && real && <EffectComposer multisampling={4} enableNormalPass={false}><N8AO aoRadius={1.2} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes /></EffectComposer>}
      </Canvas>
      <div className="absolute left-3 top-3 flex flex-wrap gap-2">
        <div className="flex overflow-hidden rounded-xl border border-line shadow-sm dark:border-line-dark">
          <button className={seg(cam === 'orbit')} onClick={() => setCam('orbit')}><span className="inline-flex items-center gap-1.5"><Icon n="orbit" size={16} />{t('orbit')}</span></button>
          <button className={seg(cam === 'walk')} onClick={() => setCam('walk')}><span className="inline-flex items-center gap-1.5"><Icon n="walk" size={16} />{t('walk')}</span></button>
        </div>
        <div className="flex overflow-hidden rounded-xl border border-line shadow-sm dark:border-line-dark">
          <button className={seg(walls === 'full')} onClick={() => setWalls('full')}>{t('fullWalls')}</button>
          <button className={seg(walls === 'cut')} onClick={() => setWalls('cut')}>{t('cutaway')}</button>
        </div>
        <div className="flex overflow-hidden rounded-xl border border-line shadow-sm dark:border-line-dark">
          <button className={seg(floors === 'all')} onClick={() => { setFloors('all'); setFitKey((k) => k + 1); }}>{t('allFloors')}</button>
          <button className={seg(floors === 'upto')} onClick={() => { setFloors('upto'); setFitKey((k) => k + 1); }}>{t('uptoFloor')}</button>
        </div>
        <button className={seg(roofOn) + ' rounded-xl border border-line shadow-sm dark:border-line-dark'} aria-pressed={roofOn} onClick={toggleRoof}>{t('roof')}</button>
        <button className={seg(real) + ' rounded-xl border border-line shadow-sm dark:border-line-dark'} aria-pressed={real} onClick={() => setReal(!real)}>{L('Бодит', 'Realistic')}</button>
        <div className="flex overflow-hidden rounded-xl border border-line shadow-sm dark:border-line-dark" role="group" aria-label={L('Зүсэлт', 'Section')}>
          <span className="flex items-center gap-1 bg-white px-2.5 text-[13px] font-bold dark:bg-panel-dark"><Icon n="cut" size={15} />{L('Зүсэлт', 'Section')}</span>
          {(['off', 'x', 'z'] as const).map((a) => <button key={a} className={seg(sec === a)} onClick={() => { setSec(a); if (a !== 'off') { setWalls('full'); } }}>{a === 'off' ? L('Үгүй', 'Off') : a === 'x' ? L('Урт', 'Long') : L('Хөндлөн', 'Cross')}</button>)}
        </div>
        <div className="flex overflow-hidden rounded-xl border border-line shadow-sm dark:border-line-dark" role="group" aria-label={L('Чанар', 'Quality')}>
          <button className={seg(!hq)} onClick={() => setHq(false)} title={L('Утсан дээр хурдан', 'Smooth on phones')}>{L('Хурдан', 'Fast')}</button>
          <button className={seg(hq)} onClick={() => setHq(true)} title={L('Сүүдэр, гэрэлтүүлэг сайн', 'Better light and shadows')}>{L('Сайн', 'Good')}</button>
        </div>
        <button className={seg(colors) + ' rounded-xl border border-line shadow-sm dark:border-line-dark'} aria-pressed={colors} onClick={() => setColors(!colors)}>{L('Өнгө', 'Colours')}</button>
        <button className={seg(false) + ' rounded-xl border border-line shadow-sm dark:border-line-dark'} onClick={() => setFitKey((k) => k + 1)}>{t('resetView')}</button>
      </div>
      {colors && <div className="absolute left-3 top-[64px] w-[280px] rounded-2xl border border-line bg-white/95 p-3 shadow-lg dark:border-line-dark dark:bg-panel-dark/95">
        {([[L('Дээвэр', 'Roof'), ROOF_COLS, project.roof.color, (c: string) => mutate((P) => { P.roof.color = c; })],
          [L('Гадна хана', 'Outside walls'), WALL_COLS, project.floors[0]?.walls.find((w) => w.thickness >= .2)?.color || '#f4f1ea', (c: string) => mutate((P) => { for (const f of P.floors) for (const w of f.walls) if (w.thickness >= .2) w.color = c; })]] as const).map(([lab, cols, curC, set]) => (
          <div key={lab} className="mb-2 last:mb-0"><div className="mb-1.5 text-xs font-bold text-ink-soft dark:text-slate-400">{lab}</div>
            <div className="flex flex-wrap gap-1.5">{cols.map(([c, n]) => <button key={c} title={n} aria-label={n} onClick={() => set(c)} className={'h-8 w-8 rounded-lg border-2 ' + (curC.toLowerCase() === c ? 'border-accent' : 'border-black/10')} style={{ background: c }} />)}</div></div>))}
      </div>}
      {sec !== 'off' && <label className="absolute bottom-12 left-1/2 flex w-[min(420px,86vw)] -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-white/95 px-3 py-2 text-[13px] font-bold shadow-sm dark:border-line-dark dark:bg-panel-dark/95">
        {L('Зүсэлтийн байрлал', 'Cut position')}<input type="range" min={0.02} max={0.98} step={0.01} value={secPos} onChange={(e) => setSecPos(+e.target.value)} className="flex-1 accent-[#2f6fed]" /></label>}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/80 px-3 py-1.5 text-xs text-white">{cam === 'walk' ? t('hintWalk') : t('hint3d')}</div>
    </div>
  );
}
