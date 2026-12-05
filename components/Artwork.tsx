import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';

interface ArtworkProps {
  work: ArtworkItem;
  springWallRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  wallRadius: number;
  wallBayArc: number;
  isWallActive: boolean;
  isHovered: boolean;
  onHover: (hovered: boolean) => void;
  onSelectWall: () => void;
}

// Wider angular spacing inside the 0.55 rad wall bay so 3 works breathe cleanly between the edge pillars
const SLOT_OFFSETS: Record<0 | 1 | 2, number> = {
  0: -0.168, // Left work
  1: 0,      // Center anchor work
  2: 0.168,  // Right work
};

export const Artwork: React.FC<ArtworkProps> = ({
  work,
  springWallRef,
  hoveredAngleRef,
  wallRadius,
  wallBayArc,
  isWallActive,
  isHovered,
  onHover,
  onSelectWall,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const scaleRef = useRef(1);

  const isCenterSlot = work.slotInWall === 1;
  // Closer eye-level proportions (145cm gallery hang)
  const height = isCenterSlot ? 1.44 : 1.30;
  const width = height * work.aspectRatio;
  const frameBorder = 0.065;

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const wallOffset = work.wallIndex - springWallRef.current;
    const theta = wallOffset * wallBayArc + SLOT_OFFSETS[work.slotInWall];

    if (isHovered) {
      hoveredAngleRef.current = theta;
    }

    const r = wallRadius - 0.11 - (isHovered ? 0.09 : 0);
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.56;
    group.rotation.y = -theta;

    const targetScale = isHovered ? 1.06 : isWallActive ? 1.0 : 0.95;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);
  });

  return (
    <group
      ref={groupRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (isHovered) hoveredAngleRef.current = null;
        onHover(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectWall();
      }}
    >
      {/* Warm plaster spotlight glow directly behind the frame */}
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[width + 0.72, height + 0.72]} />
        <meshBasicMaterial
          color={work.glowHex}
          transparent
          opacity={isHovered ? 0.54 : isWallActive ? 0.16 : 0.05}
          depthWrite={false}
        />
      </mesh>

      {/* Dark walnut/bronze museum frame */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[width + frameBorder * 2, height + frameBorder * 2, 0.04]} />
        <meshStandardMaterial color="#362B20" roughness={0.55} metalness={0.15} />
      </mesh>

      {/* Warm cream archival mat */}
      <mesh position={[0, 0, 0.042]}>
        <planeGeometry args={[width + 0.045, height + 0.045]} />
        <meshBasicMaterial color="#F5EDE0" />
      </mesh>

      {/* Unlit crisp artwork surface */}
      <mesh position={[0, 0, 0.046]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={work.toneHex} />
      </mesh>

      {/* High-contrast espresso gallery placard below the frame */}
      <Text
        position={[0, -(height * 0.5 + 0.15), 0.04]}
        fontSize={0.054}
        color={isHovered ? '#1B140E' : '#2E241B'}
        anchorX="center"
        anchorY="top"
        maxWidth={width + 0.2}
      >
        {`${work.title}\n${work.artist}, ${work.year}`}
      </Text>
    </group>
  );
};