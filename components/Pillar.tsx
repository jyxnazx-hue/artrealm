import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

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

  const shaftW = 0.28;
  const shaftH = 3.74;
  const shaftD = 0.17;

  return (
    <group ref={groupRef}>
      {/* Soft contact shadow against the light cream wall */}
      <mesh position={[0.014, 0, -0.05]}>
        <planeGeometry args={[0.33, 4.08]} />
        <meshBasicMaterial color="#3A2A1E" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      {/* Main Dark Walnut Shaft (#3A2A1E) */}
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[shaftW, shaftH, shaftD]} />
        <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
      </mesh>

      {/* Soft directional shading across shaft (lit left side -> shaded right side) */}
      <mesh position={[-shaftW * 0.28, 0, 0.116]}>
        <planeGeometry args={[shaftW * 0.44, shaftH]} />
        <meshBasicMaterial color="#443224" toneMapped={false} />
      </mesh>
      <mesh position={[shaftW * 0.30, 0, 0.116]}>
        <planeGeometry args={[shaftW * 0.40, shaftH]} />
        <meshBasicMaterial color="#312319" toneMapped={false} />
      </mesh>

      {/* 1px warm rim highlight (#6B5240) on lit left edge */}
      <mesh position={[-shaftW * 0.5 + 0.003, 0, 0.031]}>
        <boxGeometry args={[0.006, shaftH, shaftD + 0.002]} />
        <meshBasicMaterial color="#6B5240" toneMapped={false} />
      </mesh>

      {/* 2 faint flutes (~5% contrast) */}
      {[-0.048, 0.048].map((fx, i) => (
        <mesh key={i} position={[fx, 0, 0.118]}>
          <planeGeometry args={[0.02, shaftH - 0.24]} />
          <meshBasicMaterial color="#35261B" toneMapped={false} />
        </mesh>
      ))}

      {/* Simple 2-Step Capital */}
      <mesh position={[0, 1.89, 0.038]}>
        <boxGeometry args={[0.32, 0.055, 0.20]} />
        <meshBasicMaterial color="#402E21" toneMapped={false} />
      </mesh>
      <mesh position={[-0.16 + 0.003, 1.89, 0.039]}>
        <boxGeometry args={[0.006, 0.055, 0.202]} />
        <meshBasicMaterial color="#6B5240" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.97, 0.045]}>
        <boxGeometry args={[0.36, 0.085, 0.23]} />
        <meshBasicMaterial color="#483426" toneMapped={false} />
      </mesh>
      <mesh position={[-0.18 + 0.003, 1.97, 0.046]}>
        <boxGeometry args={[0.006, 0.085, 0.232]} />
        <meshBasicMaterial color="#6B5240" toneMapped={false} />
      </mesh>

      {/* Simple 2-Step Base Plinth */}
      <mesh position={[0, -1.90, 0.038]}>
        <boxGeometry args={[0.32, 0.065, 0.20]} />
        <meshBasicMaterial color="#3E2D20" toneMapped={false} />
      </mesh>
      <mesh position={[-0.16 + 0.003, -1.90, 0.039]}>
        <boxGeometry args={[0.006, 0.065, 0.202]} />
        <meshBasicMaterial color="#6B5240" toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.99, 0.045]}>
        <boxGeometry args={[0.36, 0.105, 0.23]} />
        <meshBasicMaterial color="#322419" toneMapped={false} />
      </mesh>
      <mesh position={[-0.18 + 0.003, -1.99, 0.046]}>
        <boxGeometry args={[0.006, 0.105, 0.232]} />
        <meshBasicMaterial color="#6B5240" toneMapped={false} />
      </mesh>
    </group>
  );
};