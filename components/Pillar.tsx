import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createArchitecturalStoneMaps } from './classicalMaterials';

interface PillarProps {
  globalBayEdge: number;
  roomIndex: number;
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
}

export const Pillar: React.FC<PillarProps> = ({
  globalBayEdge,
  springWallRef,
  wallRadius,
  wallBayArc,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const stoneMaps = useMemo(() => createArchitecturalStoneMaps(), []);

  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const bayOffset = globalBayEdge - springWallRef.current;
    const theta = bayOffset * wallBayArc;

    group.visible = Math.abs(bayOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.13;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  return (
    <group ref={groupRef}>
      {/* Subtle wall contact AO shadow behind pilaster */}
      <mesh position={[0, -0.02, -0.058]}>
        <planeGeometry args={[0.38, 3.85]} />
        <meshBasicMaterial color="#1A150E" transparent opacity={0.34} depthWrite={false} />
      </mesh>

      {/* Main 3D Architectural Pilaster Shaft */}
      <mesh position={[0, -0.02, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 3.48, 0.20]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.55, 0.55)}
          roughness={0.76}
          color="#968569"
        />
      </mesh>

      {/* 3D Recessed Vertical Fluting Channels */}
      {[-0.075, -0.025, 0.025, 0.075].map((fx, i) => (
        <mesh key={i} position={[fx, -0.02, 0.143]}>
          <boxGeometry args={[0.02, 3.08, 0.008]} />
          <meshStandardMaterial map={stoneMaps.albedoMap} color="#6E604A" roughness={0.84} />
        </mesh>
      ))}

      {/* 3D Stepped Capital & Burnished Gold Astragal */}
      <mesh position={[0, 1.73, 0.05]}>
        <boxGeometry args={[0.32, 0.024, 0.23]} />
        <meshStandardMaterial color="#B89656" roughness={0.4} metalness={0.56} />
      </mesh>
      <mesh position={[0, 1.81, 0.06]}>
        <boxGeometry args={[0.38, 0.10, 0.27]} />
        <meshStandardMaterial color="#CFAF6E" roughness={0.38} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.91, 0.07]}>
        <boxGeometry args={[0.44, 0.09, 0.31]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#A69577" roughness={0.74} />
      </mesh>

      {/* 3D Stepped Attic Base Plinth */}
      <mesh position={[0, -1.78, 0.05]}>
        <boxGeometry args={[0.33, 0.07, 0.24]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#827359" roughness={0.78} />
      </mesh>
      <mesh position={[0, -1.87, 0.06]}>
        <boxGeometry args={[0.39, 0.10, 0.28]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#6C5F49" roughness={0.82} />
      </mesh>
      <mesh position={[0, -1.97, 0.07]}>
        <boxGeometry args={[0.45, 0.11, 0.32]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#544938" roughness={0.84} />
      </mesh>
    </group>
  );
};