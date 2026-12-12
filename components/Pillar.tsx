import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGalleryGlbParts } from './galleryGlb';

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
  const glbParts = useGalleryGlbParts();

  const pilasterClone = useMemo(() => {
    return glbParts?.flutedPilaster ? glbParts.flutedPilaster.clone(true) : null;
  }, [glbParts]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const bayOffset = globalBayEdge - springWallRef.current;
    const theta = bayOffset * wallBayArc;

    group.visible = Math.abs(bayOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.02;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  return (
    <group ref={groupRef}>
      {pilasterClone ? (
        <primitive object={pilasterClone} />
      ) : (
        <mesh position={[0, 0, 0.08]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 4.15, 0.20]} />
          <meshStandardMaterial color="#8A7D68" roughness={0.72} />
        </mesh>
      )}
    </group>
  );
};