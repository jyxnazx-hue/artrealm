import { useMemo, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useControls } from 'leva';
import * as THREE from 'three';
import { applyCurvature } from './CurvedMaterial';
import { Artwork } from './Artwork';

// Let's arrange works in Room A (Impressionism) and Room B (Rococo)
// Room A is from x=-10 to x=0. Corridor is x=0 to x=3. Room B is x=3 to x=15.
const ARTWORKS = [
  // Room A
  { id: 0, x: -8.0, width: 1.54, height: 1.1 }, 
  { id: 1, x: -6.5, width: 0.88, height: 1.1 }, 
  { id: 2, x: -5.0, width: 1.10, height: 1.1 }, 
  { id: 3, x: -3.5, width: 1.54, height: 1.1 }, 
  { id: 4, x: -2.0, width: 1.10, height: 1.1 }, 
  // Room B
  { id: 5, x: 4.5,  width: 1.54, height: 1.1 }, 
  { id: 6, x: 6.0,  width: 0.88, height: 1.1 }, 
  { id: 7, x: 7.5,  width: 1.10, height: 1.1 }, 
  { id: 8, x: 9.0,  width: 1.54, height: 1.1 }, 
];

export const Scene = () => {
  const { k } = useControls('Curved World', { k: { value: 0.025, min: 0, max: 0.1, step: 0.001 } });
  const { camera } = useThree();
  
  const cameraX = useRef(0);
  const targetX = useRef(0);
  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, targetX: 0 });

  // Room Profiles
  const roomAColor = useMemo(() => new THREE.Color('#D4E0D9'), []); // Pale blue-green
  const roomBColor = useMemo(() => new THREE.Color('#F4E6E2'), []); // Warm pink-cream
  const corridorColor = useMemo(() => new THREE.Color('#8A7E76'), []); // Darker threshold

  // Materials
  const wallMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ color: roomAColor }), k), [k, roomAColor]);
  const floorMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ color: '#6B635E' }), k), [k]);
  const ceilMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ color: '#6B635E' }), k), [k]);

  const shaders = useRef<any[]>([]);
  
  useEffect(() => {
    shaders.current = [];
    [wallMat, floorMat, ceilMat].forEach(mat => {
      if (mat.userData.shader) shaders.current.push(mat.userData.shader);
    });
  }, [wallMat, floorMat, ceilMat]);

  // Handle Input & Detents
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      targetX.current += (e.deltaY > 0 ? 1.5 : -1.5);
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging.current = true;
      dragStart.current = { x: e.clientX, targetX: targetX.current };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - dragStart.current.x;
      targetX.current = dragStart.current.targetX - (dx * 0.01);
    };

    const handlePointerUp = () => {
      isDragging.current = false;
      // SNAP TO NEAREST WALL (Detent)
      // We snap to the nearest 1.5m increment
      targetX.current = Math.round(targetX.current / 1.5) * 1.5;
    };

    window.addEventListener('wheel', handleWheel);
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  useFrame((_, delta) => {
    // 1. Damped Spring Math for Camera X
    const smoothTime = 0.28;
    cameraX.current = THREE.MathUtils.damp(cameraX.current, targetX.current, smoothTime, delta);

    // 2. Move the Camera
    camera.position.x = cameraX.current;

    // 3. Update Shader Uniforms
    shaders.current.forEach(shader => {
      if (shader) shader.uniforms.uCamX.value = cameraX.current; 
    });

    // 4. Room Profile Crossfade (The Magic)
    // If camera is in Room A (x < 0), color is Room A.
    // If in corridor (0 < x < 3), blend to corridor color.
    // If in Room B (x > 3), blend to Room B color.
    const currentWallColor = new THREE.Color();
    if (cameraX.current < 0) {
      currentWallColor.lerpColors(roomAColor, corridorColor, Math.min(1, Math.max(0, (cameraX.current + 1) / 1))); 
      // Simplified: just use Room A color
      currentWallColor.copy(roomAColor);
    } else if (cameraX.current > 3) {
      currentWallColor.copy(roomBColor);
    } else {
      // Smooth crossfade through the corridor
      const t = cameraX.current / 3;
      currentWallColor.lerpColors(corridorColor, roomBColor, t);
    }
    wallMat.color.lerp(currentWallColor, 1 - Math.exp(-delta / 0.5));
  });

  return (
    <>
      {/* 1. The Main Wall */}
      <mesh position={[0, 1.5, 0]} material={wallMat}>
        <planeGeometry args={[100, 3, 128, 1]} />
      </mesh>

      {/* 2. The Floor */}
      <mesh position={[0, 0, 5]} rotation={[-Math.PI / 2, 0, 0]} material={floorMat}>
        <planeGeometry args={[100, 20, 128, 1]} />
      </mesh>

      {/* 3. The Main Ceiling */}
      <mesh position={[0, 3.0, 5]} rotation={[Math.PI / 2, 0, 0]} material={ceilMat}>
        <planeGeometry args={[100, 20, 128, 1]} />
      </mesh>

      {/* 4. The Corridor Ceiling (Drops down to 2.4m between x=0 and x=3) */}
      <mesh position={[1.5, 2.4, 5]} rotation={[Math.PI / 2, 0, 0]} material={ceilMat}>
        <planeGeometry args={[3, 20, 16, 1]} />
      </mesh>
      
      {/* Corridor Drop Walls (Vertical faces of the doorway) */}
      <mesh position={[0, 2.7, 0]} material={wallMat}>
        <planeGeometry args={[0.6, 3, 2, 16]} />
      </mesh>
      <mesh position={[3, 2.7, 0]} material={wallMat}>
        <planeGeometry args={[0.6, 3, 2, 16]} />
      </mesh>

      {/* 5. The Artworks */}
      {ARTWORKS.map((art) => (
        <Artwork key={art.id} art={art} k={k} shaders={shaders} />
      ))}
    </>
  );
};