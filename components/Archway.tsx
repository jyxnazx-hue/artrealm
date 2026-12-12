import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { useGalleryGlbParts } from './galleryGlb';

interface ArchwayProps {
  doorwayGlobalWall: number;
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
  nextRoomTitle: string;
  nextRoomEra: string;
  onHoverPortal: (hovered: boolean) => void;
  onEnter: () => void;
}

const SERIF_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-500-normal.woff';

export const Archway: React.FC<ArchwayProps> = ({
  doorwayGlobalWall,
  springWallRef,
  wallRadius,
  wallBayArc,
  nextRoomTitle,
  nextRoomEra,
  onHoverPortal,
  onEnter,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const glbParts = useGalleryGlbParts();

  const archClone = useMemo(() => {
    return glbParts?.enfiladeArchway ? glbParts.enfiladeArchway.clone(true) : null;
  }, [glbParts]);

  const bayLayout = useMemo(() => {
    const r = wallRadius - 0.03;
    const halfArc = wallBayArc * 0.5;
    const edgeX = Math.sin(halfArc) * r;
    const edgeZ = r - Math.cos(halfArc) * r;

    const pierOuterX = 1.24;
    const pierZ = 0.02;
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

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const wallOffset = doorwayGlobalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc;

    group.visible = Math.abs(wallOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.03;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.78, 0.94), 1.38);
  const plaqueHeight = 0.68;

  return (
    <group
      ref={groupRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        onHoverPortal(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        onHoverPortal(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      {/* Warm Skylight Spill illuminating the threshold floor */}
      <pointLight
        position={[0, 1.4, 0.55]}
        color="#FFE6B8"
        intensity={hovered ? 2.4 : 1.75}
        distance={6.5}
        decay={1.8}
      />

      {/* Mid-Dark Stone-Taupe Flanking Wall Returns */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, 0, -0.06]} receiveShadow>
            <boxGeometry args={[bayLayout.returnLen + 0.14, 4.15, 0.16]} />
            <meshStandardMaterial color="#4B4338" roughness={0.86} />
          </mesh>

          {/* Cream & Walnut Gallery Plaque on right return */}
          {side === 1 && (
            <group position={[0, 0.18, 0.035]}>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.04, plaqueHeight + 0.04, 0.02]} />
                <meshStandardMaterial color="#291E15" roughness={0.5} metalness={0.2} />
              </mesh>
              <mesh position={[0, 0, 0.012]}>
                <planeGeometry args={[plaqueWidth, plaqueHeight]} />
                <meshBasicMaterial color="#F2E8D2" toneMapped={false} />
              </mesh>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.18, 0.016]}
                fontSize={0.036}
                letterSpacing={0.14}
                color="#6B5240"
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.01, 0.016]}
                fontSize={0.056}
                color="#291E15"
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.12}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, -0.18, 0.016]}
                fontSize={0.04}
                color="#4A3828"
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Deep Blender Enfilade Archway (0.65m reveal + keystone + sunlit portal) */}
      {archClone ? (
        <group position={[0, 0, 0.42]}>
          <primitive object={archClone} />
        </group>
      ) : (
        <mesh position={[0, 0.2, 0.1]}>
          <boxGeometry args={[2.4, 3.8, 0.4]} />
          <meshStandardMaterial color="#8A7D68" roughness={0.75} />
        </mesh>
      )}

      {/* Carved Entablature Destination Inscription */}
      <Text
        font={SERIF_FONT_URL}
        position={[0, 1.98, 0.48]}
        fontSize={0.046}
        color="#F2E8D2"
        anchorX="center"
        anchorY="middle"
      >
        {`${nextRoomTitle} · ${nextRoomEra}`}
      </Text>
    </group>
  );
};