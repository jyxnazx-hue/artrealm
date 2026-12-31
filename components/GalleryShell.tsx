import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  createGalleryMaterialSet,
  GALLERY_PALETTE,
} from './classicalMaterials';
import { Pillar } from './Pillar';

export interface GalleryShellProps {
  roomWidth?: number;
  roomDepth?: number;
  roomHeight?: number;
  pillarPositions?: Array<[number, number, number]>;
}

export const GalleryShell: React.FC<GalleryShellProps> = ({
  roomWidth = 14,
  roomDepth = 18,
  roomHeight = 4.6,
  pillarPositions = [
    [-3.4, 0, -2.2],
    [3.4, 0, -2.2],
    [-3.4, 0, 3.2],
    [3.4, 0, 3.2],
  ],
}) => {
  const materials = useMemo(() => createGalleryMaterialSet(), []);

  useEffect(() => {
    return () => {
      materials.dispose();
    };
  }, [materials]);

  const slatCount = 15;
  const cofferWidth = roomWidth * 0.56;
  const cofferDepth = roomDepth * 0.72;
  const slatSpacing = cofferDepth / slatCount;

  return (
    <group name="artrealm-gallery-shell">
      {/* Subtle warm museum atmosphere & background */}
      <color attach="background" args={['#141210']} />
      <fog attach="fog" args={['#181512', 14, 34]} />

      {/* Low ambient & hemisphere fill so spotlight pools keep dramatic museum contrast */}
      <ambientLight intensity={0.22} color={GALLERY_PALETTE.coveLight} />
      <hemisphereLight
        args={[
          GALLERY_PALETTE.coveLight,
          GALLERY_PALETTE.ambientShadow,
          0.32,
        ]}
      />

      {/* Recessed perimeter cove warm down-wash */}
      <rectAreaLight
        position={[0, roomHeight - 0.12, -roomDepth / 2 + 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}
        width={roomWidth - 1}
        height={0.6}
        intensity={3.2}
        color={GALLERY_PALETTE.coveLight}
      />
      <rectAreaLight
        position={[-roomWidth / 2 + 0.35, roomHeight - 0.12, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        width={roomDepth - 1}
        height={0.6}
        intensity={2.6}
        color={GALLERY_PALETTE.coveLight}
      />
      <rectAreaLight
        position={[roomWidth / 2 - 0.35, roomHeight - 0.12, 0]}
        rotation={[-Math.PI / 2, 0, -Math.PI / 2]}
        width={roomDepth - 1}
        height={0.6}
        intensity={2.6}
        color={GALLERY_PALETTE.coveLight}
      />

      {/* 1. HONED LIMESTONE FLOOR */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        material={materials.floorMaterial}
        receiveShadow
        name="gallery-floor"
      >
        <planeGeometry args={[roomWidth, roomDepth]} />
      </mesh>

      {/* 2. PERIMETER VENETIAN PLASTER WALLS */}
      <group name="gallery-walls">
        {/* Back / Hero Wall */}
        <mesh
          position={[0, roomHeight / 2, -roomDepth / 2]}
          material={materials.wallMaterial}
          receiveShadow
        >
          <planeGeometry args={[roomWidth, roomHeight]} />
        </mesh>

        {/* Front Wall */}
        <mesh
          position={[0, roomHeight / 2, roomDepth / 2]}
          rotation={[0, Math.PI, 0]}
          material={materials.wallMaterial}
          receiveShadow
        >
          <planeGeometry args={[roomWidth, roomHeight]} />
        </mesh>

        {/* Left Wall */}
        <mesh
          position={[-roomWidth / 2, roomHeight / 2, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={materials.wallMaterial}
          receiveShadow
        >
          <planeGeometry args={[roomDepth, roomHeight]} />
        </mesh>

        {/* Right Wall */}
        <mesh
          position={[roomWidth / 2, roomHeight / 2, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          material={materials.wallMaterial}
          receiveShadow
        >
          <planeGeometry args={[roomDepth, roomHeight]} />
        </mesh>
      </group>

      {/* Stepped Dark Walnut Baseboards */}
      <group name="gallery-baseboards">
        <mesh
          position={[0, 0.09, -roomDepth / 2 + 0.025]}
          material={materials.baseboardMaterial}
          receiveShadow
        >
          <boxGeometry args={[roomWidth, 0.18, 0.05]} />
        </mesh>
        <mesh
          position={[0, 0.09, roomDepth / 2 - 0.025]}
          material={materials.baseboardMaterial}
          receiveShadow
        >
          <boxGeometry args={[roomWidth, 0.18, 0.05]} />
        </mesh>
        <mesh
          position={[-roomWidth / 2 + 0.025, 0.09, 0]}
          material={materials.baseboardMaterial}
          receiveShadow
        >
          <boxGeometry args={[0.05, 0.18, roomDepth]} />
        </mesh>
        <mesh
          position={[roomWidth / 2 - 0.025, 0.09, 0]}
          material={materials.baseboardMaterial}
          receiveShadow
        >
          <boxGeometry args={[0.05, 0.18, roomDepth]} />
        </mesh>
      </group>

      {/* 3. ARCHITECTURAL TIMBER PILLARS */}
      {pillarPositions.map((pos, idx) => (
        <Pillar
          key={`pillar-${idx}`}
          position={pos}
          height={roomHeight}
          pillarMaterial={materials.pillarMaterial}
          revealMaterial={materials.revealMaterial}
        />
      ))}

      {/* 4. DARK CHARCOAL SOFFIT & WALNUT COFFERED SLAT CEILING */}
      <group position={[0, roomHeight, 0]} name="gallery-ceiling">
        {/* Upper recessed matte charcoal ceiling deck */}
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, 0.14, 0]}
          material={materials.ceilingSoffitMaterial}
        >
          <planeGeometry args={[roomWidth, roomDepth]} />
        </mesh>

        {/* Perimeter dropped charcoal soffit border (leaves central coffer bay open) */}
        <mesh
          position={[0, 0, -roomDepth / 2 + (roomDepth - cofferDepth) / 4]}
          material={materials.ceilingSoffitMaterial}
        >
          <boxGeometry
            args={[roomWidth, 0.16, (roomDepth - cofferDepth) / 2]}
          />
        </mesh>
        <mesh
          position={[0, 0, roomDepth / 2 - (roomDepth - cofferDepth) / 4]}
          material={materials.ceilingSoffitMaterial}
        >
          <boxGeometry
            args={[roomWidth, 0.16, (roomDepth - cofferDepth) / 2]}
          />
        </mesh>
        <mesh
          position={[-roomWidth / 2 + (roomWidth - cofferWidth) / 4, 0, 0]}
          material={materials.ceilingSoffitMaterial}
        >
          <boxGeometry
            args={[(roomWidth - cofferWidth) / 2, 0.16, cofferDepth]}
          />
        </mesh>
        <mesh
          position={[roomWidth / 2 - (roomWidth - cofferWidth) / 4, 0, 0]}
          material={materials.ceilingSoffitMaterial}
        >
          <boxGeometry
            args={[(roomWidth - cofferWidth) / 2, 0.16, cofferDepth]}
          />
        </mesh>

        {/* Warm walnut coffer beams spanning the central bay */}
        {Array.from({ length: slatCount }).map((_, i) => {
          const z = -cofferDepth / 2 + slatSpacing * (i + 0.5);
          return (
            <mesh
              key={`coffer-slat-${i}`}
              position={[0, 0.03, z]}
              material={materials.ceilingCofferMaterial}
              castShadow
            >
              <boxGeometry args={[cofferWidth, 0.12, 0.14]} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
};
