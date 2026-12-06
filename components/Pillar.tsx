import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PillarProps {
  globalBayEdge: number; // Continuous wall boundary coordinate (e.g. -0.5, 0.5, 1.5 ...)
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

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const bayOffset = globalBayEdge - springWallRef.current;
    const theta = bayOffset * wallBayArc;

    group.visible = Math.abs(bayOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.14;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  return (
    <group ref={groupRef}>
      {/* Main pilaster shaft */}
      <mesh position={[0, 0, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 3.56, 0.24]} />
        <meshStandardMaterial color="#B59F7E" roughness={0.82} metalness={0.05} />
      </mesh>

      {/* Recessed vertical fluting channels */}
      {[-0.075, 0, 0.075].map((fx, i) => (
        <mesh key={i} position={[fx, 0, 0.164]}>
          <planeGeometry args={[0.036, 3.22]} />
          <meshStandardMaterial color="#96805F" roughness={0.88} />
        </mesh>
      ))}

      {/* Classical Capital: Necking + Echinus + Abacus */}
      <mesh position={[0, 1.81, 0.055]}>
        <boxGeometry args={[0.36, 0.07, 0.27]} />
        <meshStandardMaterial color="#A89270" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.89, 0.065]}>
        <boxGeometry args={[0.42, 0.09, 0.31]} />
        <meshStandardMaterial color="#C2AE8E" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.98, 0.075]}>
        <boxGeometry args={[0.48, 0.11, 0.35]} />
        <meshStandardMaterial color="#CDBB9C" roughness={0.74} />
      </mesh>

      {/* Stepped Attic Base Plinth */}
      <mesh position={[0, -1.81, 0.06]}>
        <boxGeometry args={[0.38, 0.08, 0.28]} />
        <meshStandardMaterial color="#A6906E" roughness={0.82} />
      </mesh>
      <mesh position={[0, -1.89, 0.07]}>
        <boxGeometry args={[0.44, 0.1, 0.32]} />
        <meshStandardMaterial color="#988260" roughness={0.84} />
      </mesh>
      <mesh position={[0, -1.99, 0.08]}>
        <boxGeometry args={[0.50, 0.12, 0.36]} />
        <meshStandardMaterial color="#8A7454" roughness={0.86} />
      </mesh>
    </group>
  );
};