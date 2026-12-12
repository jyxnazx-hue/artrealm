import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createWarmLimestoneMaps } from './classicalMaterials';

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
  const stoneMaps = useMemo(() => createWarmLimestoneMaps(), []);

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

  const shaftW = 0.32;
  const shaftH = 3.52;
  const shaftD = 0.21;

  return (
    <group ref={groupRef}>
      {/* Soft warm-umber contact shadow behind pilaster */}
      <mesh position={[0.016, 0, -0.05]}>
        <planeGeometry args={[0.38, 4.08]} />
        <meshBasicMaterial color="#2D2217" transparent opacity={0.26} depthWrite={false} />
      </mesh>

      {/* Outer Bronze-Stone Pilaster Frame */}
      <mesh position={[0, -0.01, 0.032]} castShadow receiveShadow>
        <boxGeometry args={[shaftW + 0.04, shaftH + 0.04, shaftD * 0.72]} />
        <meshStandardMaterial color="#7D694E" roughness={0.72} />
      </mesh>

      {/* Main Warm Limestone-Bronze Fluted Pilaster Shaft (image_73c1c0.jpg, image_73c850.jpg) */}
      <mesh position={[0, -0.01, 0.052]} castShadow receiveShadow>
        <boxGeometry args={[shaftW, shaftH, shaftD]} />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.5, 0.5)}
          roughnessMap={stoneMaps.roughnessMap}
          color="#C2AD8E"
          roughness={0.68}
        />
      </mesh>

      {/* 4 Classical Flutes with Warm Lit Fillets & Shaded Channels */}
      {[-0.088, -0.029, 0.029, 0.088].map((fx, i) => (
        <group key={i} position={[fx, -0.01, 0.158]}>
          <mesh>
            <boxGeometry args={[0.022, shaftH - 0.26, 0.01]} />
            <meshStandardMaterial color="#736149" roughness={0.82} />
          </mesh>
          <mesh position={[-0.013, 0, 0.003]}>
            <boxGeometry args={[0.005, shaftH - 0.26, 0.006]} />
            <meshStandardMaterial color="#D4C2A6" roughness={0.64} />
          </mesh>
        </group>
      ))}

      {/* Burnished Antique-Gold Corinthian Capital & Volutes */}
      <mesh position={[0, 1.75, 0.06]}>
        <boxGeometry args={[0.37, 0.022, 0.24]} />
        <meshStandardMaterial color="#CFAF68" roughness={0.34} metalness={0.74} />
      </mesh>
      <mesh position={[0, 1.785, 0.062]}>
        <boxGeometry args={[0.38, 0.018, 0.25]} />
        <meshStandardMaterial color="#E6C87E" roughness={0.3} metalness={0.8} />
      </mesh>

      <mesh position={[0, 1.83, 0.068]}>
        <boxGeometry args={[0.41, 0.065, 0.27]} />
        <meshStandardMaterial color="#B8944C" roughness={0.38} metalness={0.7} />
      </mesh>
      {[-0.13, -0.045, 0.045, 0.13].map((lx, i) => (
        <mesh key={`acanthus-${i}`} position={[lx, 1.83, 0.205]}>
          <boxGeometry args={[0.045, 0.058, 0.018]} />
          <meshStandardMaterial color="#DFC078" roughness={0.32} metalness={0.78} />
        </mesh>
      ))}

      <mesh position={[0, 1.895, 0.074]}>
        <boxGeometry args={[0.45, 0.065, 0.30]} />
        <meshStandardMaterial color="#C8A458" roughness={0.34} metalness={0.76} />
      </mesh>
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`volute-${side}`}
          position={[side * 0.195, 1.905, 0.205]}
          rotation={[Math.PI * 0.5, 0, 0]}
        >
          <cylinderGeometry args={[0.044, 0.044, 0.06, 18]} />
          <meshStandardMaterial color="#E6C87E" roughness={0.3} metalness={0.8} />
        </mesh>
      ))}

      <mesh position={[0, 1.94, 0.08]}>
        <boxGeometry args={[0.48, 0.022, 0.32]} />
        <meshStandardMaterial color="#DFC078" roughness={0.32} metalness={0.78} />
      </mesh>
      <mesh position={[0, 1.99, 0.085]}>
        <boxGeometry args={[0.51, 0.08, 0.34]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#C4B092" roughness={0.68} />
      </mesh>

      {/* Stepped Warm Stone & Walnut Attic Base Plinth */}
      <mesh position={[0, -1.785, 0.06]}>
        <boxGeometry args={[0.37, 0.022, 0.24]} />
        <meshStandardMaterial color="#C4A058" roughness={0.36} metalness={0.72} />
      </mesh>
      <mesh position={[0, -1.83, 0.065]}>
        <boxGeometry args={[0.39, 0.07, 0.26]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#B8A384" roughness={0.7} />
      </mesh>
      <mesh position={[0, -1.91, 0.075]}>
        <boxGeometry args={[0.45, 0.09, 0.30]} />
        <meshStandardMaterial color="#66523C" roughness={0.66} />
      </mesh>
      <mesh position={[0, -2.01, 0.085]}>
        <boxGeometry args={[0.51, 0.11, 0.34]} />
        <meshStandardMaterial color="#423324" roughness={0.68} />
      </mesh>
    </group>
  );
};