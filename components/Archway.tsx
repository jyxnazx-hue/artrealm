import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

interface ArchwayProps {
  doorwayGlobalWall: number; // roomIndex * 13 + 12
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
  nextRoomTitle: string;
  nextRoomEra: string;
  labelsVisible: boolean;
  onEnter: () => void;
}

export const Archway: React.FC<ArchwayProps> = ({
  doorwayGlobalWall,
  springWallRef,
  wallRadius,
  wallBayArc,
  nextRoomTitle,
  nextRoomEra,
  labelsVisible,
  onEnter,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const wallOffset = doorwayGlobalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc;

    group.visible = Math.abs(wallOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.12;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;

    const targetOp = labelsVisible ? 1 : 0;
    const alpha = 1 - Math.exp(-dt * (labelsVisible ? 10 : 18));
    labelOpacityRef.current += (targetOp - labelOpacityRef.current) * alpha;
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      {/* Left Doorway Pier + Capital & Base */}
      <group position={[-0.96, 0, 0.1]}>
        <mesh position={[0, -0.1, 0]}>
          <boxGeometry args={[0.42, 3.6, 0.48]} />
          <meshStandardMaterial color="#B7A180" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.76, 0.02]}>
          <boxGeometry args={[0.52, 0.14, 0.56]} />
          <meshStandardMaterial color="#CBB898" roughness={0.76} />
        </mesh>
        <mesh position={[0, -1.94, 0.02]}>
          <boxGeometry args={[0.52, 0.18, 0.56]} />
          <meshStandardMaterial color="#8E7858" roughness={0.86} />
        </mesh>
      </group>

      {/* Right Doorway Pier + Capital & Base */}
      <group position={[0.96, 0, 0.1]}>
        <mesh position={[0, -0.1, 0]}>
          <boxGeometry args={[0.42, 3.6, 0.48]} />
          <meshStandardMaterial color="#B7A180" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.76, 0.02]}>
          <boxGeometry args={[0.52, 0.14, 0.56]} />
          <meshStandardMaterial color="#CBB898" roughness={0.76} />
        </mesh>
        <mesh position={[0, -1.94, 0.02]}>
          <boxGeometry args={[0.52, 0.18, 0.56]} />
          <meshStandardMaterial color="#8E7858" roughness={0.86} />
        </mesh>
      </group>

      {/* Deep Molded Stone Lintel & Entablature Spanning the Opening */}
      <mesh position={[0, 1.88, 0.12]}>
        <boxGeometry args={[2.44, 0.24, 0.56]} />
        <meshStandardMaterial color="#C4B08E" roughness={0.78} />
      </mesh>
      <mesh position={[0, 2.02, 0.14]}>
        <boxGeometry args={[2.56, 0.1, 0.62]} />
        <meshStandardMaterial color="#D1C0A2" roughness={0.74} />
      </mesh>

      {/* Recessed Shaded Threshold Opening (depth reveal between the two piers) */}
      <mesh position={[0, -0.12, -0.12]}>
        <planeGeometry args={[1.5, 3.66]} />
        <meshBasicMaterial color="#4A3D2F" />
      </mesh>

      {/* Soft warm threshold light spilling along the inner floor */}
      <mesh position={[0, -1.96, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.5, 0.72]} />
        <meshBasicMaterial color="#D8C6A8" transparent opacity={0.35} depthWrite={false} />
      </mesh>

      {/* Destination Gallery Plaque above the Lintel */}
      <Text
        position={[0, 1.62, 0.41]}
        fontSize={0.056}
        color="#2A2017"
        fillOpacity={labelOpacityRef.current}
        anchorX="center"
        anchorY="middle"
      >
        {`${nextRoomTitle} · ${nextRoomEra}`}
      </Text>
    </group>
  );
};