'use client';
import { useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { buildHouse, disposeGroup } from '@/lib/scene3d';
import { TEX } from '@/lib/textures';
import type { Project } from '@/lib/types';

function Fit({ cen }: { cen: { x: number; z: number; size: number; h: number } }) {
  const { camera } = useThree();
  useEffect(() => {
    const R = cen.size * 1.05 + cen.h * .8;
    camera.position.set(cen.x + R * .75, R * .62 + cen.h * .3, cen.z + R * .85);
    camera.lookAt(cen.x, cen.h * .35, cen.z);
  }, [cen, camera]);
  return null;
}

/** Small turning 3D view of a project for the start screen */
export default function HeroHouse3D({ p, dark }: { p: Project; dark?: boolean }) {
  const built = useMemo(() => buildHouse(p, { wallsMode: 'full', floorsMode: 'all', real: true }), [p]);
  useEffect(() => () => disposeGroup(built.group), [built]);
  const grass = useMemo(() => { const g = new THREE.PlaneGeometry(200, 200); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 200, uv.getY(i) * 200); return g; }, []);
  const { cen } = built, sky = dark ? '#1b2a38' : '#cfe2f1';
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 40, near: .1, far: 400 }} gl={{ antialias: true }}>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, 50, 160]} />
      <hemisphereLight args={['#ffffff', '#bfae94', 1.5]} />
      <directionalLight position={[cen.x + 14, 24, cen.z + 18]} intensity={2.1} color="#fff4e5" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004}
        shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={20} shadow-camera-bottom={-20} />
      <mesh rotation-x={-Math.PI / 2} position={[cen.x, -0.02, cen.z]} receiveShadow geometry={grass}><meshStandardMaterial color="#9bb874" map={TEX.grass()} roughness={1} /></mesh>
      <primitive object={built.group} />
      <Fit cen={cen} />
      <OrbitControls target={[cen.x, cen.h * .35, cen.z]} autoRotate autoRotateSpeed={0.8} enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2 - .08} minPolarAngle={.3} />
    </Canvas>
  );
}
