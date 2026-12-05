import { useMemo, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useControls } from 'leva';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { applyCurvature } from './CurvedMaterial';
import { Artwork } from './Artwork';
import { useMuseumStore } from '../store/useMuseumStore';

const WALL_SPAN = 5.2;
const BAYS = [-2, -1, 0, 1, 2]; 
const ARTWORKS = BAYS.flatMap((bayIndex) => {
  const center = bayIndex * WALL_SPAN;
  return [
    { id: `${bayIndex}-A`, x: center - 1.5, width: 1.54, height: 1.1 },
    { id: `${bayIndex}-B`, x: center,       width: 0.88, height: 1.1 },
    { id: `${bayIndex}-C`, x: center + 1.5, width: 1.10, height: 1.1 },
  ];
});

export const Scene = () => {
  const { k } = useControls('Curved World', { k: { value: 0.025, min: 0, max: 0.1, step: 0.001 } });
  const { camera } = useThree();
  
  const { setCameraX, setTargetX } = useMuseumStore();
  
  const localCameraX = useRef(0);
  const localTargetX = useRef(0);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, targetX: 0, lastX: 0, lastTime: 0, velocity: 0 });

  // --- MATERIALS ---
  // The Wall: Warm plaster
  const wallMat = useMemo(() => applyCurvature(new THREE.MeshStandardMaterial({ color: '#F3EADB', roughness: 0.9 }), k), [k]);
  // The Floor: Darker, glossier wood/stone
  const floorMat = useMemo(() => applyCurvature(new THREE.MeshStandardMaterial({ color: '#8A7E76', roughness: 0.4, metalness: 0.1 }), k), [k]);
  // The Ceiling: Darker to create contrast
  const ceilMat = useMemo(() => applyCurvature(new THREE.MeshStandardMaterial({ color: '#4a4340', roughness: 1.0 }), k), [k]);
  // The Architecture: Slightly lighter than the wall
  const archMat = useMemo(() => applyCurvature(new THREE.MeshStandardMaterial({ color: '#E3D8C3', roughness: 0.8 }), k), [k]);

  const shaders = useRef<any[]>([]);
  
  useEffect(() => {
    shaders.current = [];
    [wallMat, floorMat, ceilMat, archMat].forEach(mat => {
      if (mat.userData.shader) shaders.current.push(mat.userData.shader);
    });
  }, [wallMat, floorMat, ceilMat, archMat]);

  // --- INPUT HANDLING ---
  useEffect(() => {
    const snapToNearest = (x: number) => Math.round(x / WALL_SPAN) * WALL_SPAN;

    const step = (direction: number) => {
      localTargetX.current = snapToNearest(localTargetX.current + (direction * WALL_SPAN));
      setTargetX(localTargetX.current);
    };

    let wheelAccumulator = 0;
    let wheelCooldown = false;
    const handleWheel = (e: WheelEvent) => {
      if (wheelCooldown) return;
      wheelAccumulator += e.deltaY;
      if (Math.abs(wheelAccumulator) > 120) {
        step(Math.sign(wheelAccumulator));
        wheelAccumulator = 0;
        wheelCooldown = true;
        setTimeout(() => { wheelCooldown = false; }, 100);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging.current = true;
      dragStart.current = { x: e.clientX, targetX: localTargetX.current, lastX: e.clientX, lastTime: performance.now(), velocity: 0 };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging.current) return;
      const now = performance.now();
      const dt = now - dragStart.current.lastTime;
      const dx = e.clientX - dragStart.current.lastX;
      if (dt > 0) dragStart.current.velocity = -(dx * 0.015) / (dt / 1000);

      dragStart.current.lastX = e.clientX;
      dragStart.current.lastTime = now;

      const totalDx = e.clientX - dragStart.current.x;
      localTargetX.current = dragStart.current.targetX - (totalDx * 0.015);
      setTargetX(localTargetX.current);
    };

    const handlePointerUp = () => {
      if (!isDragging.current) return;
      isDragging.current = false;
      const projectedX = localTargetX.current + (dragStart.current.velocity * 0.25);
      localTargetX.current = snapToNearest(projectedX);
      setTargetX(localTargetX.current);
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [setTargetX]);

  useFrame((_, delta) => {
    // SLOWED DOWN PACING: 0.65s smooth time
    const smoothTime = 0.65;
    localCameraX.current = THREE.MathUtils.damp(localCameraX.current, localTargetX.current, smoothTime, delta);
    setCameraX(localCameraX.current);

    camera.position.x = localCameraX.current;
    camera.position.y = 1.5;
    camera.position.z = 5.4;
    camera.lookAt(localCameraX.current, 1.5, 0); 

    shaders.current.forEach(shader => {
      if (shader) shader.uniforms.uCamX.value = localCameraX.current; 
    });
  });

  return (
    <>
      {/* GLOBAL LIGHTING */}
      <ambientLight intensity={0.4} color="#FFF6E5" />
      <directionalLight position={[0, 5, 10]} intensity={0.3} color="#F3EADB" />

      {/* ENVIRONMENT */}
      <mesh position={[0, 1.5, 0]} material={wallMat}>
        <planeGeometry args={[1000, 3, 256, 1]} />
      </mesh>
      <mesh position={[0, 0, 5]} rotation={[-Math.PI / 2, 0, 0]} material={floorMat}>
        <planeGeometry args={[1000, 20, 256, 1]} />
      </mesh>
      <mesh position={[0, 3.0, 5]} rotation={[Math.PI / 2, 0, 0]} material={ceilMat}>
        <planeGeometry args={[1000, 20, 256, 1]} />
      </mesh>

      {/* ARCHITECTURE: Pilasters every 5.2m */}
      {BAYS.map((b) => (
        <mesh key={`pilaster-${b}`} position={[b * WALL_SPAN + (WALL_SPAN / 2), 1.5, 0.05]} material={archMat}>
          <boxGeometry args={[0.25, 3, 0.1]} />
        </mesh>
      ))}

      {/* ARTWORKS */}
      {ARTWORKS.map((art) => (
        <Artwork key={art.id} art={art} k={k} shaders={shaders} />
      ))}
    </>
  );
};