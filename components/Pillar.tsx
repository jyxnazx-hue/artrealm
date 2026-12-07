import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createTravertineStoneMaps } from './classicalMaterials';

interface PillarProps {
  globalBayEdge: number;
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
  const stoneMaps = useMemo(() => createTravertineStoneMaps(), []);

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

    const r = wallRadius - 0.12;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  return (
    <group ref={groupRef}>
      {/* Main honed pale Parisian limestone pilaster shaft */}
      <mesh position={[0, -0.02, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.31, 3.52, 0.2]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          roughnessMap={stoneMaps.roughnessMap}
          roughness={0.82}
          color="#EAE3D5"
        />
      </mesh>

      {/* Subtle recessed salon boiserie panel on the pilaster face */}
      <mesh position={[0, -0.02, 0.142]}>
        <planeGeometry args={[0.19, 3.06]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.3, 0.3)}
          roughness={0.86}
          color="#DDD5C6"
        />
      </mesh>

      {/* Hairline champagne-gilt inner molding rule */}
      <mesh position={[0, -0.02, 0.144]}>
        <planeGeometry args={[0.175, 3.02]} />
        <meshBasicMaterial color="#C8B48A" wireframe />
      </mesh>

      {/* Refined Classical Capital with subtle champagne-gilt astragal ring */}
      <mesh position={[0, 1.74, 0.048]}>
        <boxGeometry args={[0.35, 0.024, 0.23]} />
        <meshStandardMaterial color="#C8B48A" roughness={0.48} metalness={0.35} />
      </mesh>
      <mesh position={[0, 1.80, 0.055]}>
        <boxGeometry args={[0.39, 0.09, 0.26]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.3, 0.3)}
          color="#EFE9DD"
          roughness={0.78}
        />
      </mesh>
      <mesh position={[0, 1.90, 0.065]}>
        <boxGeometry args={[0.45, 0.10, 0.30]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.3, 0.3)}
          color="#F4EFE5"
          roughness={0.76}
        />
      </mesh>

      {/* Stepped Limestone Base Plinth */}
      <mesh position={[0, -1.78, 0.05]}>
        <boxGeometry args={[0.36, 0.06, 0.24]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          color="#E3DCD0"
          roughness={0.82}
        />
      </mesh>
      <mesh position={[0, -1.86, 0.06]}>
        <boxGeometry args={[0.41, 0.08, 0.28]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          color="#D8D0C2"
          roughness={0.84}
        />
      </mesh>
      <mesh position={[0, -1.96, 0.07]}>
        <boxGeometry args={[0.47, 0.12, 0.32]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          color="#CCC3B4"
          roughness={0.86}
        />
      </mesh>
    </group>
  );
};