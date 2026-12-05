import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface PillarProps {
  pillarIndex: number; // 0..WALLS_PER_ROOM (boundaries between walls)
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
}

export const Pillar: React.FC<PillarProps> = ({
  pillarIndex,
  springWallRef,
  wallRadius,
  wallBayArc,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    // Pillar sits at the left edge (-0.5 bay) of wall `pillarIndex`
    const bayOffset = pillarIndex - 0.5 - springWallRef.current;
    const theta = bayOffset * wallBayArc;

    group.visible = Math.abs(bayOffset) <= 2.2;
    if (!group.visible) return;

    const r = wallRadius - 0.14;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  return (
    <group ref={groupRef}>
      {/* Main projecting plaster & limestone pilaster shaft */}
      <mesh position={[0, 0, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.26, 4.12, 0.24]} />
        <meshStandardMaterial color="#B59F7E" roughness={0.82} metalness={0.05} />
      </mesh>

      {/* Recessed vertical fluting strip on the pillar face */}
      <mesh position={[0, 0, 0.165]}>
        <planeGeometry args={[0.12, 3.45]} />
        <meshStandardMaterial color="#9E8867" roughness={0.86} />
      </mesh>

      {/* Top architectural capital molding */}
      <mesh position={[0, 1.94, 0.06]}>
        <boxGeometry args={[0.36, 0.18, 0.3]} />
        <meshStandardMaterial color="#C8B494" roughness={0.78} />
      </mesh>

      {/* Bottom stepped base plinth */}
      <mesh position={[0, -1.94, 0.06]}>
        <boxGeometry args={[0.36, 0.2, 0.3]} />
        <meshStandardMaterial color="#8F7A5B" roughness={0.84} />
      </mesh>
    </group>
  );
};