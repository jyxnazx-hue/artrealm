import { useRef, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Artwork } from './Artwork';
import { useMuseumStore } from '../store/useMuseumStore';

const WORKS_PER_ROOM = 24;
const SPACING = 0.06;
const RADIUS = 12;

export const Scene = () => {
  // FIX 1: Cast the camera so TypeScript knows it has a .fov property
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  
  // FIX 2: Removed unused 'activeIndex'
  const { 
    targetIndex, roomIndex, isTransitioning,
    setActiveIndex, setTargetIndex, completeSwap, endTransition 
  } = useMuseumStore();

  const spring = useRef({ x: 0, v: 0 });
  const transitionTime = useRef(0);
  const hasSwapped = useRef(false);

  const artworks = useMemo(() => {
    return Array.from({ length: WORKS_PER_ROOM }).map((_, i) => ({
      id: i,
      width: 1.54 + Math.sin(i) * 0.2,
      height: 1.1 + Math.cos(i) * 0.1,
    }));
  }, [roomIndex]);

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (isTransitioning) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      let nextIdx = targetIndex + dir;
      
      if (nextIdx >= WORKS_PER_ROOM) {
        useMuseumStore.getState().triggerRoomTransition();
        return;
      }
      
      nextIdx = Math.max(0, nextIdx);
      setTargetIndex(nextIdx);
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [targetIndex, isTransitioning, setTargetIndex]);

  // FIX 3: Replaced unused 'state' with '_'
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1); 

    const k = 170;
    const c = 26;
    const m = 1;
    
    const force = -k * (spring.current.x - targetIndex) - c * spring.current.v;
    const accel = force / m;
    
    spring.current.v += accel * dt;
    spring.current.x += spring.current.v * dt;

    setActiveIndex(spring.current.x);

    if (isTransitioning) {
      transitionTime.current += dt * 1000; 
      const t = transitionTime.current;

      if (t < 500) {
        const progress = t / 500;
        camera.position.z = 5.4 - (progress * 2.5); 
        camera.fov = 38 + (progress * 15); 
        camera.updateProjectionMatrix();
      } 
      else if (t >= 500 && !hasSwapped.current) {
        completeSwap();
        spring.current.x = 0;
        spring.current.v = 0;
        hasSwapped.current = true;
      } 
      else if (t > 500 && t < 1000) {
        const progress = (t - 500) / 500;
        camera.position.z = 2.9 + (progress * 2.5); 
        camera.fov = 53 - (progress * 15);
        camera.updateProjectionMatrix();
      } 
      else if (t >= 1000) {
        endTransition();
        transitionTime.current = 0;
        hasSwapped.current = false;
        camera.position.z = 5.4;
        camera.fov = 38;
        camera.updateProjectionMatrix();
      }
    } else {
      camera.position.set(0, 1.5, 5.4);
      camera.lookAt(0, 1.5, 0);
    }
  });

  return (
    <>
      <ambientLight intensity={0.6} color="#FFF6E5" />

      <mesh position={[0, 1.5, 12]} rotation={[0, Math.PI, 0]}>
        <cylinderGeometry args={[RADIUS, RADIUS, 4, 64, 1, true, -0.8, 1.6]} />
        <meshStandardMaterial color="#F3EADB" roughness={0.9} side={THREE.BackSide} />
      </mesh>

      <mesh position={[0, 0, 12]} rotation={[Math.PI / 2, Math.PI, 0]}>
        <cylinderGeometry args={[RADIUS, RADIUS, 12, 64, 1, true, -0.8, 1.6]} />
        <meshStandardMaterial color="#D8CCB6" roughness={0.5} side={THREE.BackSide} />
      </mesh>

      <mesh position={[0, 3.0, 12]} rotation={[-Math.PI / 2, Math.PI, 0]}>
        <cylinderGeometry args={[RADIUS, RADIUS, 12, 64, 1, true, -0.8, 1.6]} />
        <meshStandardMaterial color="#F3EADB" roughness={0.8} side={THREE.BackSide} />
      </mesh>

      {artworks.map((art) => {
        const relativeIndex = art.id - spring.current.x;
        
        if (Math.abs(relativeIndex) > 5) return null;

        const angle = relativeIndex * SPACING;
        
        return (
          <Artwork 
            key={art.id} 
            angle={angle} 
            width={art.width} 
            height={art.height} 
            isFocused={Math.abs(relativeIndex) < 0.1}
          />
        );
      })}
    </>
  );
};