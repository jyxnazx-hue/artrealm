import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createLimestoneMaps } from './classicalMaterials';

interface PillarProps {
  globalBayEdge: number;
  roomIndex: number;
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
}

export const Pillar: React.FC<PillarProps> = ({
  globalBayEdge,
  roomIndex,
  springWallRef,
  wallRadius,
  wallBayArc,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const stoneMaps = useMemo(() => createLimestoneMaps(), []);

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

    // Deeper foreground Z-projection so walking laterally creates crisp 3D parallax
    const r = wallRadius - 0.22;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  const panelW = 0.21;
  const panelH = 3.04;
  const trimColor = roomIndex === 1 ? '#B89B6A' : '#4A3828';

  return (
    <group ref={groupRef}>
      {/* Main warm cream-limestone pilaster shaft */}
      <mesh position={[0, -0.02, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 3.52, 0.26]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          roughness={0.82}
          color="#E6DBC8"
        />
      </mesh>

      {/* Recessed inner architectural panel */}
      <mesh position={[0, -0.02, 0.172]}>
        <boxGeometry args={[panelW, panelH, 0.008]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.86}
          color="#D5C7B0"
        />
      </mesh>

      {/* Clean 3D Perimeter Frame Strips (zero wireframe diagonals) */}
      <mesh position={[0, -0.02 + panelH * 0.5, 0.178]}>
        <boxGeometry args={[panelW + 0.016, 0.014, 0.012]} />
        <meshStandardMaterial color={trimColor} roughness={0.55} />
      </mesh>
      <mesh position={[0, -0.02 - panelH * 0.5, 0.178]}>
        <boxGeometry args={[panelW + 0.016, 0.014, 0.012]} />
        <meshStandardMaterial color={trimColor} roughness={0.55} />
      </mesh>
      <mesh position={[-panelW * 0.5, -0.02, 0.178]}>
        <boxGeometry args={[0.014, panelH, 0.012]} />
        <meshStandardMaterial color={trimColor} roughness={0.55} />
      </mesh>
      <mesh position={[panelW * 0.5, -0.02, 0.178]}>
        <boxGeometry args={[0.014, panelH, 0.012]} />
        <meshStandardMaterial color={trimColor} roughness={0.55} />
      </mesh>

      {/* Baroque Vertical Fluting in Gallery 01 */}
      {roomIndex === 0 &&
        [-0.052, 0, 0.052].map((fx, i) => (
          <mesh key={i} position={[fx, -0.02, 0.178]}>
            <boxGeometry args={[0.022, panelH - 0.16, 0.008]} />
            <meshStandardMaterial color="#B8A68C" roughness={0.88} />
          </mesh>
        ))}

      {/* Classical Capital with dark walnut astragal & stepped cream-stone cornice */}
      <mesh position={[0, 1.74, 0.055]}>
        <boxGeometry args={[0.38, 0.032, 0.29]} />
        <meshStandardMaterial color="#3E2E20" roughness={0.58} />
      </mesh>
      <mesh position={[0, 1.81, 0.065]}>
        <boxGeometry args={[0.42, 0.095, 0.33]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          color="#ECE2D0"
          roughness={0.78}
        />
      </mesh>
      <mesh position={[0, 1.91, 0.075]}>
        <boxGeometry args={[0.48, 0.11, 0.37]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          color="#F3ECE0"
          roughness={0.75}
        />
      </mesh>

      {/* Stepped Attic Base Plinth with dark walnut ground trim */}
      <mesh position={[0, -1.78, 0.055]}>
        <boxGeometry args={[0.39, 0.065, 0.30]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#DDD0BA" roughness={0.82} />
      </mesh>
      <mesh position={[0, -1.86, 0.065]}>
        <boxGeometry args={[0.45, 0.085, 0.34]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#C7B69B" roughness={0.84} />
      </mesh>
      <mesh position={[0, -1.96, 0.075]}>
        <boxGeometry args={[0.51, 0.12, 0.38]} />
        <meshStandardMaterial color="#3E2E20" roughness={0.72} />
      </mesh>
    </group>
  );
};