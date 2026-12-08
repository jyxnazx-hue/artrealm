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

    const r = wallRadius - 0.2;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  const panelW = 0.22;
  const panelH = 3.04;
  const accentColor = roomIndex === 1 ? '#C6A66B' : '#8C7454';

  return (
    <group ref={groupRef}>
      {/* Main luminous cream-travertine pilaster shaft */}
      <mesh position={[0, -0.02, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.35, 3.52, 0.26]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          roughness={0.78}
          color="#F5ECDC"
        />
      </mesh>

      {/* Recessed warm stone panel */}
      <mesh position={[0, -0.02, 0.172]}>
        <boxGeometry args={[panelW, panelH, 0.008]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.82} color="#E9DEC8" />
      </mesh>

      {/* Subtle carved perimeter molding strips */}
      <mesh position={[0, -0.02 + panelH * 0.5, 0.178]}>
        <boxGeometry args={[panelW + 0.016, 0.014, 0.012]} />
        <meshStandardMaterial color={accentColor} roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[0, -0.02 - panelH * 0.5, 0.178]}>
        <boxGeometry args={[panelW + 0.016, 0.014, 0.012]} />
        <meshStandardMaterial color={accentColor} roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[-panelW * 0.5, -0.02, 0.178]}>
        <boxGeometry args={[0.014, panelH, 0.012]} />
        <meshStandardMaterial color={accentColor} roughness={0.5} metalness={0.25} />
      </mesh>
      <mesh position={[panelW * 0.5, -0.02, 0.178]}>
        <boxGeometry args={[0.014, panelH, 0.012]} />
        <meshStandardMaterial color={accentColor} roughness={0.5} metalness={0.25} />
      </mesh>

      {/* Classical vertical fluting channels */}
      {[-0.055, 0, 0.055].map((fx, i) => (
        <mesh key={i} position={[fx, -0.02, 0.178]}>
          <boxGeometry args={[0.024, panelH - 0.18, 0.008]} />
          <meshStandardMaterial color="#D4C4A8" roughness={0.84} />
        </mesh>
      ))}

      {/* Classical Ionic/Corinthian Capital with twin volute scrolls & champagne-gilt astragal */}
      <mesh position={[0, 1.74, 0.055]}>
        <boxGeometry args={[0.39, 0.028, 0.29]} />
        <meshStandardMaterial color="#B89860" roughness={0.45} metalness={0.38} />
      </mesh>
      <mesh position={[0, 1.81, 0.065]}>
        <boxGeometry args={[0.44, 0.095, 0.33]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#F7EFE0" roughness={0.74} />
      </mesh>
      {/* Twin Carved Ionic Volutes */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={side}
          position={[side * 0.19, 1.81, 0.21]}
          rotation={[Math.PI * 0.5, 0, 0]}
        >
          <cylinderGeometry args={[0.044, 0.044, 0.06, 16]} />
          <meshStandardMaterial map={stoneMaps.albedoMap} color="#EFE3CE" roughness={0.74} />
        </mesh>
      ))}
      <mesh position={[0, 1.91, 0.075]}>
        <boxGeometry args={[0.50, 0.11, 0.37]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#FBF4E8" roughness={0.72} />
      </mesh>

      {/* Stepped Attic Base Plinth */}
      <mesh position={[0, -1.78, 0.055]}>
        <boxGeometry args={[0.40, 0.065, 0.30]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#EDE2CE" roughness={0.78} />
      </mesh>
      <mesh position={[0, -1.86, 0.065]}>
        <boxGeometry args={[0.46, 0.085, 0.34]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#DFD1B8" roughness={0.8} />
      </mesh>
      <mesh position={[0, -1.96, 0.075]}>
        <boxGeometry args={[0.52, 0.12, 0.38]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#CFC0A4" roughness={0.84} />
      </mesh>
    </group>
  );
};