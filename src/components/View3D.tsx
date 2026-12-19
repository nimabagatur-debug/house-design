'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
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
import { wallBounds } from '@/lib/geometry';

type Cam = 'orbit' | 'walk';

/** Grass ground and a paved apron around the house for the realistic mode */
function Ground({ real, cen }: { real: boolean; cen: Built['cen'] }) {
  const p = useEditor((s) => s.project)!;
  const grass = useMemo(() => { const g = new THREE.PlaneGeometry(400, 400); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 400, uv.getY(i) * 400); return g; }, []);
  const b = p.floors[0] && wallBounds(p.floors[0]);
  const apron = useMemo(() => { if (!b) return null; const w = b.w + 2.4, h = b.h + 2.4, g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h); return { g, x: b.x0 + b.w / 2, z: b.y0 + b.h / 2 }; }, [b?.x0, b?.y0, b?.w, b?.h]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!real) return <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow><planeGeometry args={[400, 400]} /><meshStandardMaterial color="#dfe4dc" roughness={1} /></mesh>;
  return <>
    <mesh rotation-x={-Math.PI / 2} position={[cen.x, -0.02, cen.z]} receiveShadow geometry={grass}><meshStandardMaterial color="#9bb874" map={TEX.grass()} roughness={1} /></mesh>
    {apron && <mesh rotation-x={-Math.PI / 2} position={[apron.x, -0.005, apron.z]} receiveShadow geometry={apron.g}><meshStandardMaterial color="#d6d0c6" map={TEX.paving()} roughness={.95} /></mesh>}
  </>;
}

/** Fence and outbuildings from the Plot tab */
function SiteMesh() {
  const p = useEditor((s) => s.project)!, rev = useEditor((s) => s.rev);
  const g = useMemo(() => buildSite(p), [p, rev]); // eslint-disable-line react-hooks/exhaustive-deps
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

function House({ built }: { built: Built }) {
  useEffect(() => () => disposeGroup(built.group), [built]);
  return <primitive object={built.group} />;
}

function Sun({ cen }: { cen: Built['cen'] }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const { scene } = useThree();
  useEffect(() => {
    const l = ref.current; if (!l) return;
    const S = cen.size + cen.h * 0.5;
    l.position.set(cen.x + S * 0.6, S * 1.4 + cen.h, cen.z + S * 0.9);
    l.target.position.set(cen.x, 0, cen.z); scene.add(l.target);
    Object.assign(l.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 0.5, far: S * 5 });
    l.shadow.camera.updateProjectionMatrix();
  }, [cen, scene]);
  return <directionalLight ref={ref} color="#fff4e5" intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />;
}

function CameraRig({ cen, cam, fitKey, controls }: { cen: Built['cen']; cam: Cam; fitKey: number; controls: React.RefObject<OrbitImpl> }) {
  const { camera, gl } = useThree();
  const walk = useRef({ yaw: 0, pitch: -0.05, keys: new Set<string>(), y: 1.6, look: null as null | [number, number] });
  // fit / start walk
  useEffect(() => {
    camera.rotation.order = 'YXZ';
    if (cam === 'orbit') {
      const S = cen.size, R = S * 1.25 + cen.h * 0.9;
      camera.position.set(cen.x + R * 0.5, R * 0.85 + cen.h * 0.4, cen.z + R * 0.95);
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
  const [sec, setSec] = useState<'off' | 'x' | 'z'>('off');
  const [secPos, setSecPos] = useState(0.5);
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
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 50, near: 0.05, far: 500, position: [10, 10, 10] }} gl={{ preserveDrawingBuffer: true }}>
        <color attach="background" args={[real ? (useEditor.getState().theme === 'dark' ? '#1b2a38' : '#cfe2f1') : useEditor.getState().theme === 'dark' ? '#0f1418' : '#e7ecef']} />
        {real && <fog attach="fog" args={[useEditor.getState().theme === 'dark' ? '#1b2a38' : '#cfe2f1', 60, 220]} />}
        <hemisphereLight args={['#ffffff', '#bfae94', 1.5]} />
        <ambientLight intensity={0.35} />
        <Sun cen={built.cen} />
        <Ground real={real} cen={built.cen} />
        <House built={built} />
        <SiteMesh />
        <Section built={built} axis={sec} pos={secPos} />
        <OrbitControls ref={controls as never} makeDefault enabled={cam === 'orbit'} enableDamping maxPolarAngle={Math.PI / 2 - 0.03} minDistance={1} maxDistance={150} />
        <CameraRig cen={built.cen} cam={cam} fitKey={fitKey} controls={controls} />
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
        <button className={seg(false) + ' rounded-xl border border-line shadow-sm dark:border-line-dark'} onClick={() => setFitKey((k) => k + 1)}>{t('resetView')}</button>
      </div>
      {sec !== 'off' && <label className="absolute bottom-12 left-1/2 flex w-[min(420px,86vw)] -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-white/95 px-3 py-2 text-[13px] font-bold shadow-sm dark:border-line-dark dark:bg-panel-dark/95">
        {L('Зүсэлтийн байрлал', 'Cut position')}<input type="range" min={0.02} max={0.98} step={0.01} value={secPos} onChange={(e) => setSecPos(+e.target.value)} className="flex-1 accent-[#2f6fed]" /></label>}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink/80 px-3 py-1.5 text-xs text-white">{cam === 'walk' ? t('hintWalk') : t('hint3d')}</div>
    </div>
  );
}
