import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createMarblePilasterMaps } from './classicalMaterials';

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
  const marbleMaps = useMemo(() => createMarblePilasterMaps(), []);

  useEffect(() => {
    return () => marbleMaps.dispose();
  }, [marbleMaps]);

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
      {/* Main cream-veined marble pilaster shaft */}
      <mesh position={[0, -0.02, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 3.48, 0.22]} />
        <meshStandardMaterial
          map={marbleMaps.albedoMap}
          normalMap={marbleMaps.normalMap}
          normalScale={new THREE.Vector2(0.4, 0.4)}
          roughness={0.74}
          color="#F3ECE0"
        />
      </mesh>

      {/* 4 Classical vertical fluting channels */}
      {[-0.09, -0.03, 0.03, 0.09].map((fx, i) => (
        <mesh key={i} position={[fx, -0.02, 0.153]}>
          <boxGeometry args={[0.024, 3.08, 0.008]} />
          <meshStandardMaterial
            map={marbleMaps.albedoMap}
            color="#D4C5AE"
            roughness={0.82}
          />
        </mesh>
      ))}

      {/* Burnished Antique-Gold Corinthian/Ionic Capital */}
      <mesh position={[0, 1.73, 0.05]}>
        <boxGeometry args={[0.36, 0.026, 0.25]} />
        <meshStandardMaterial color="#C8A662" roughness={0.38} metalness={0.62} />
      </mesh>
      <mesh position={[0, 1.81, 0.06]}>
        <boxGeometry args={[0.42, 0.11, 0.29]} />
        <meshStandardMaterial color="#DFC078" roughness={0.36} metalness={0.65} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <mesh
          key={side}
          position={[side * 0.19, 1.83, 0.18]}
          rotation={[Math.PI * 0.5, 0, 0]}
        >
          <cylinderGeometry args={[0.04, 0.04, 0.05, 16]} />
          <meshStandardMaterial color="#E6C882" roughness={0.34} metalness={0.68} />
        </mesh>
      ))}
      <mesh position={[0, 1.92, 0.07]}>
        <boxGeometry args={[0.48, 0.10, 0.34]} />
        <meshStandardMaterial map={marbleMaps.albedoMap} color="#F7F0E4" roughness={0.72} />
      </mesh>

      {/* Stepped Cream & Sienna Marble Dado Base Plinth */}
      <mesh position={[0, -1.78, 0.05]}>
        <boxGeometry args={[0.37, 0.07, 0.26]} />
        <meshStandardMaterial map={marbleMaps.albedoMap} color="#EAE0CE" roughness={0.76} />
      </mesh>
      <mesh position={[0, -1.87, 0.06]}>
        <boxGeometry args={[0.43, 0.10, 0.30]} />
        <meshStandardMaterial map={marbleMaps.albedoMap} color="#D8C2A2" roughness={0.8} />
      </mesh>
      <mesh position={[0, -1.97, 0.07]}>
        <boxGeometry args={[0.49, 0.11, 0.34]} />
        <meshStandardMaterial map={marbleMaps.albedoMap} color="#CBB494" roughness={0.82} />
      </mesh>
    </group>
  );
};