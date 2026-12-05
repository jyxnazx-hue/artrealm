import { useRef, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Artwork } from './Artwork';
import { useMuseumStore } from '../store/useMuseumStore';

const RADIUS = 5.4;

export const Scene = () => {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const { targetIndex, roomIndex, isTransitioning, setTargetIndex, completeSwap, endTransition } = useMuseumStore();

  const spring = useRef({ x: 0, v: 0 });
  const transitionTime = useRef(0);
  const hasSwapped = useRef(false);

  // Generate 24 works ranging from -12 to +12
  const artworks = useMemo(() => {
    return Array.from({ length: 24 }).map((_, i) => {
      const id = i - 12; 
      return {
        id,
        width: 1.54 + Math.sin(id) * 0.2,
        height: 1.1 + Math.cos(id) * 0.1,
      };
    });
  }, [roomIndex]);

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault(); // Stop the browser from doing anything else
      if (isTransitioning) return;
      
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 10) return; // Ignore tiny trackpad noise

      const dir = delta > 0 ? 1 : -1;
      let nextIdx = targetIndex + dir;
      
      if (nextIdx >= 12) { // Hit the end of the room
        useMuseumStore.getState().triggerRoomTransition();
        return;
      }
      
      if (nextIdx < -12) nextIdx = -12; // Clamp the left side
      setTargetIndex(nextIdx);
    };

    // Attach to document with passive: false to allow preventDefault
    document.addEventListener('wheel', handleWheel, { passive: false });
    return () => document.removeEventListener('wheel', handleWheel);
  }, [targetIndex, isTransitioning, setTargetIndex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1); 

    // Spring Physics
    const k = 170;
    const c = 26;
    const m = 1;
    const force = -k * (spring.current.x - targetIndex) - c * spring.current.v;
    spring.current.v += (force / m) * dt;
    spring.current.x += spring.current.v * dt;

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
      {/* GALLERY LIGHTING */}
      <ambientLight intensity={0.3} color="#FFF6E5" />
      <directionalLight position={[0, 5, 10]} intensity={0.5} color="#FFF6E5" />

      {/* CONCAVE WALL (Dark Espresso) */}
      <mesh position={[0, 1.5, 5.4]}>
        <cylinderGeometry args={[RADIUS, RADIUS, 4, 64, 1, true, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#151210" roughness={0.9} side={THREE.BackSide} />
      </mesh>

      {/* FLOOR BAND (Dark Walnut) */}
      <mesh position={[0, 0, 5.4]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[RADIUS, RADIUS, 12, 64, 1, true, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#1c1613" roughness={0.5} metalness={0.2} side={THREE.BackSide} />
      </mesh>

      {/* CEILING BAND (Near Black) */}
      <mesh position={[0, 3.0, 5.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[RADIUS, RADIUS, 12, 64, 1, true, -Math.PI / 2, Math.PI]} />
        <meshStandardMaterial color="#0a0807" roughness={0.8} side={THREE.BackSide} />
      </mesh>

      {/* ARTWORKS */}
      {artworks.map((art) => (
        <Artwork 
          key={art.id} 
          id={art.id}
          spring={spring}
          width={art.width} 
          height={art.height} 
        />
      ))}
    </>
  );
};