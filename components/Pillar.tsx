import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPillarStoneMaps } from './classicalMaterials';

interface PillarProps {
  globalBayEdge: number;
  roomIndex?: number;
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
  const stoneMaps = useMemo(() => createPillarStoneMaps(), []);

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

    const r = wallRadius - 0.06;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  const colRadius = 0.145;
  const shaftH = 3.54;
  const fluteAngles = [-0.85, -0.51, -0.17, 0.17, 0.51, 0.85];

  return (
    <group ref={groupRef}>
      {/* Soft ambient-occlusion shadow behind column */}
      <mesh position={[0.012, 0, -0.01]}>
        <planeGeometry args={[0.38, 4.06]} />
        <meshBasicMaterial color="#382819" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Recessed Walnut-Brown & Travertine Wall Pier Backing */}
      <mesh position={[0, -0.01, 0.032]} castShadow receiveShadow>
        <boxGeometry args={[0.34, shaftH + 0.04, 0.07]} />
        <meshStandardMaterial color="#785C40" roughness={0.62} />
      </mesh>

      {/* True 3D Half-Round Fluted Cream-Travertine Classical Column */}
      <mesh position={[0, -0.01, 0.065]} castShadow receiveShadow>
        <cylinderGeometry
          args={[colRadius, colRadius * 1.05, shaftH, 32, 1, false, -Math.PI * 0.5, Math.PI]}
        />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.8, 0.8)}
          roughnessMap={stoneMaps.roughnessMap}
          color="#EAE0CE"
          roughness={0.56}
          metalness={0.04}
        />
      </mesh>

      {/* 6 Classical Vertical Fluting Channels around the Curved Column Shaft */}
      {fluteAngles.map((ang, i) => {
        const fr = colRadius + 0.001;
        return (
          <mesh
            key={i}
            position={[Math.sin(ang) * fr, -0.01, 0.065 + Math.cos(ang) * fr]}
            rotation={[0, ang, 0]}
          >
            <boxGeometry args={[0.018, shaftH - 0.24, 0.008]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#A8957A"
              roughness={0.76}
            />
          </mesh>
        );
      })}

      {/* Sculpted Burnished-Gold Corinthian Capital & Volutes */}
      <mesh position={[0, 1.76, 0.08]} castShadow>
        <cylinderGeometry args={[0.175, 0.16, 0.026, 28]} />
        <meshStandardMaterial color="#D8AE5E" roughness={0.3} metalness={0.8} />
      </mesh>
      <mesh position={[0, 1.83, 0.085]} castShadow>
        <cylinderGeometry args={[0.21, 0.175, 0.10, 28]} />
        <meshStandardMaterial color="#C89C4E" roughness={0.34} metalness={0.76} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`volute-${side}`}
          position={[side * 0.185, 1.86, 0.20]}
          rotation={[Math.PI * 0.5, 0, 0]}
        >
          <cylinderGeometry args={[0.036, 0.036, 0.052, 18]} />
          <meshStandardMaterial color="#EBC67A" roughness={0.28} metalness={0.82} />
        </mesh>
      ))}
      <mesh position={[0, 1.93, 0.095]} castShadow>
        <boxGeometry args={[0.44, 0.085, 0.28]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          color="#EAE0CE"
          roughness={0.56}
        />
      </mesh>

      {/* Stepped Travertine, Gold & Walnut-Brown Attic Base Plinth */}
      <mesh position={[0, -1.79, 0.08]}>
        <cylinderGeometry args={[0.175, 0.185, 0.026, 28]} />
        <meshStandardMaterial color="#D8AE5E" roughness={0.32} metalness={0.78} />
      </mesh>
      <mesh position={[0, -1.84, 0.085]} receiveShadow>
        <cylinderGeometry args={[0.19, 0.21, 0.07, 28]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          color="#DCD0BC"
          roughness={0.6}
        />
      </mesh>
      <mesh position={[0, -1.92, 0.09]} receiveShadow>
        <boxGeometry args={[0.42, 0.08, 0.26]} />
        <meshStandardMaterial color="#6B4D32" roughness={0.54} metalness={0.14} />
      </mesh>
      <mesh position={[0, -2.01, 0.095]} receiveShadow>
        <boxGeometry args={[0.46, 0.095, 0.29]} />
        <meshStandardMaterial color="#422D1B" roughness={0.6} />
      </mesh>
    </group>
  );
};