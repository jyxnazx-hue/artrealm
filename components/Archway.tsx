import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

interface ArchwayProps {
  doorwayGlobalWall: number;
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
  const textRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  // Compute exact flanking wall return geometry so the doorway fills the entire bay cleanly
  const bayLayout = useMemo(() => {
    const r = wallRadius - 0.12;
    const halfArc = wallBayArc * 0.5;
    const edgeX = Math.sin(halfArc) * r;
    const edgeZ = r - Math.cos(halfArc) * r;

    const pierOuterX = 1.24;
    const pierZ = 0.06;
    const dx = edgeX - pierOuterX;
    const dz = edgeZ - pierZ;
    const returnLen = Math.hypot(dx, dz);
    const returnMidX = (pierOuterX + edgeX) * 0.5;
    const returnMidZ = (pierZ + edgeZ) * 0.5;
    const returnYaw = -Math.atan2(dz, dx);

    return {
      halfArc,
      edgeX,
      edgeZ,
      returnLen,
      returnMidX,
      returnMidZ,
      returnYaw,
    };
  }, [wallRadius, wallBayArc]);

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
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    if (textRef.current) {
      textRef.current.fillOpacity = labelOpacityRef.current;
    }
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      {/* Symmetric Outer Bay Boundary Pilasters (replaces redundant single pillar) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.32, 3.56, 0.24]} />
            <meshStandardMaterial color="#B59F7E" roughness={0.82} metalness={0.05} />
          </mesh>
          <mesh position={[0, 1.88, 0.065]}>
            <boxGeometry args={[0.42, 0.12, 0.31]} />
            <meshStandardMaterial color="#C2AE8E" roughness={0.76} />
          </mesh>
          <mesh position={[0, -1.94, 0.07]}>
            <boxGeometry args={[0.44, 0.14, 0.32]} />
            <meshStandardMaterial color="#8E7858" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Flanking Stone Wall Returns closing the gap between outer pilasters & doorway piers */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 3.92, 0.22]} />
            <meshStandardMaterial color="#A89373" roughness={0.86} />
          </mesh>
          {/* Decorative recessed wall panel molding on each return */}
          <mesh position={[0, 0.04, 0.115]}>
            <planeGeometry args={[Math.max(0.4, bayLayout.returnLen - 0.55), 2.55]} />
            <meshStandardMaterial color="#9C8767" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Left & Right Monumental Doorway Piers (lowered to sit flush beneath ceiling band) */}
      {([-1, 1] as const).map((side) => (
        <group key={`door-pier-${side}`} position={[side * 1.04, 0, 0.1]}>
          <mesh position={[0, -0.32, 0]}>
            <boxGeometry args={[0.42, 3.24, 0.48]} />
            <meshStandardMaterial color="#B9A382" roughness={0.82} />
          </mesh>
          <mesh position={[0, 1.34, 0.02]}>
            <boxGeometry args={[0.52, 0.13, 0.56]} />
            <meshStandardMaterial color="#CBB898" roughness={0.76} />
          </mesh>
          <mesh position={[0, -1.95, 0.02]}>
            <boxGeometry args={[0.52, 0.18, 0.56]} />
            <meshStandardMaterial color="#8E7858" roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Molded Stone Lintel & Cornice (top at y = +1.74, comfortably below +2.075 ceiling) */}
      <mesh position={[0, 1.52, 0.12]}>
        <boxGeometry args={[2.56, 0.24, 0.56]} />
        <meshStandardMaterial color="#C4B08E" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.68, 0.14]}>
        <boxGeometry args={[2.68, 0.1, 0.62]} />
        <meshStandardMaterial color="#D1C0A2" roughness={0.74} />
      </mesh>

      {/* Recessed Shaded Vestibule Opening */}
      <mesh position={[0, -0.32, -0.14]}>
        <planeGeometry args={[1.66, 3.36]} />
        <meshBasicMaterial color="#423629" />
      </mesh>

      {/* Soft warm threshold light spilling along the inner floor */}
      <mesh position={[0, -1.98, 0.1]}>
        <planeGeometry args={[1.66, 0.06]} />
        <meshBasicMaterial color="#D8C6A8" transparent opacity={0.45} />
      </mesh>

      {/* Destination Gallery Plaque centered cleanly on the Lintel */}
      <Text
        ref={textRef}
        position={[0, 1.52, 0.41]}
        fontSize={0.056}
        color="#2A2017"
        fillOpacity={labelsVisible ? 1 : 0}
        anchorX="center"
        anchorY="middle"
      >
        {`${nextRoomTitle} · ${nextRoomEra}`}
      </Text>
    </group>
  );
};