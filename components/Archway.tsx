import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

interface ArchwayProps {
  wallSlot: number; // WALLS_PER_ROOM
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
  nextRoomTitle: string;
  onEnter: () => void;
}

export const Archway: React.FC<ArchwayProps> = ({
  wallSlot,
  springWallRef,
  wallRadius,
  wallBayArc,
  nextRoomTitle,
  onEnter,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const wallOffset = wallSlot - springWallRef.current;
    const theta = wallOffset * wallBayArc;
    group.visible = Math.abs(wallOffset) <= 1.8;
    if (!group.visible) return;

    const r = wallRadius - 0.1;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.25;
    group.rotation.y = -theta;
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      <mesh position={[-0.64, 0, 0.05]}>
        <boxGeometry args={[0.2, 2.7, 0.18]} />
        <meshStandardMaterial color="#BFA988" roughness={0.82} />
      </mesh>
      <mesh position={[0.64, 0, 0.05]}>
        <boxGeometry args={[0.2, 2.7, 0.18]} />
        <meshStandardMaterial color="#BFA988" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.42, 0.05]}>
        <boxGeometry args={[1.52, 0.22, 0.22]} />
        <meshStandardMaterial color="#BFA988" roughness={0.82} />
      </mesh>

      {/* Warm light spilling from the next room */}
      <mesh position={[0, -0.02, 0.02]}>
        <planeGeometry args={[1.08, 2.64]} />
        <meshBasicMaterial color="#FBF3E2" />
      </mesh>

      <Text
        position={[0, 1.66, 0.06]}
        fontSize={0.068}
        color="#F7EFE0"
        anchorX="center"
        anchorY="bottom"
      >
        {`Enter ${nextRoomTitle} →`}
      </Text>
    </group>
  );
};