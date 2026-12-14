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

    const r = wallRadius - 0.05;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.56;
    group.rotation.y = -theta;
  });

  // Slim, subtle proportions (0.20m wide, 3.36m shaft inside 3.84m wall)
  const shaftW = 0.20;
  const shaftH = 3.36;
  const shaftD = 0.09;

  return (
    <group ref={groupRef}>
      {/* Soft warm contact shadow against wall (#5C3A24, never black) */}
      <mesh position={[0.01, 0, 0.002]}>
        <planeGeometry args={[0.25, 3.80]} />
        <meshBasicMaterial color="#5C3A24" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Main Slim Shaft (#9E7F5E) */}
      <mesh position={[0, 0, 0.045]}>
        <boxGeometry args={[shaftW, shaftH, shaftD]} />
        <meshBasicMaterial map={stoneMaps.albedoMap} color="#FFFFFF" toneMapped={false} />
      </mesh>

      {/* Lit Left Bevel & Shaded Right Side (#7C5F43) */}
      <mesh position={[-shaftW * 0.5 + 0.007, 0, 0.091]}>
        <planeGeometry args={[0.014, shaftH]} />
        <meshBasicMaterial color="#B39675" toneMapped={false} />
      </mesh>
      <mesh position={[shaftW * 0.5 - 0.014, 0, 0.091]}>
        <planeGeometry args={[0.028, shaftH]} />
        <meshBasicMaterial color="#7C5F43" toneMapped={false} />
      </mesh>

      {/* At most 2 faint flutes */}
      {[-0.036, 0.036].map((fx, i) => (
        <mesh key={i} position={[fx, 0, 0.0915]}>
          <planeGeometry args={[0.014, shaftH - 0.22]} />
          <meshBasicMaterial color="#8E7051" toneMapped={false} />
        </mesh>
      ))}

      {/* Slim Capital (#B8A07F) */}
      <mesh position={[0, 1.71, 0.052]}>
        <boxGeometry args={[0.24, 0.055, 0.11]} />
        <meshBasicMaterial color="#B8A07F" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.77, 0.06]}>
        <boxGeometry args={[0.28, 0.065, 0.13]} />
        <meshBasicMaterial color="#B8A07F" toneMapped={false} />
      </mesh>

      {/* Slim Stepped Base Plinth (#B8A07F -> #7C5F43) */}
      <mesh position={[0, -1.71, 0.052]}>
        <boxGeometry args={[0.24, 0.06, 0.11]} />
        <meshBasicMaterial color="#B8A07F" toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.78, 0.06]}>
        <boxGeometry args={[0.28, 0.08, 0.13]} />
        <meshBasicMaterial color="#7C5F43" toneMapped={false} />
      </mesh>
    </group>
  );
};