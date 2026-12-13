import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import {
  createDamaskPlasterMaps,
  createWarmLimestoneMaps,
} from './classicalMaterials';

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
  const portalGlowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const stoneMaps = useMemo(() => createWarmLimestoneMaps(), []);
  const damaskMaps = useMemo(() => createDamaskPlasterMaps(), []);

  useEffect(() => {
    return () => {
      stoneMaps.dispose();
      damaskMaps.dispose();
    };
  }, [stoneMaps, damaskMaps]);

  const revealDepth = 0.72;

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
    barrelSoffitGeo,
    vestibuleGeo,
  } = useMemo(() => {
    const r = wallRadius - 0.14;
    const halfArc = wallBayArc * 0.5;
    const edgeX = Math.sin(halfArc) * r;
    const edgeZ = r - Math.cos(halfArc) * r;

    const pierOuterX = 1.22;
    const pierZ = 0.04;
    const dx = edgeX - pierOuterX;
    const dz = edgeZ - pierZ;
    const returnLen = Math.hypot(dx, dz);
    const returnMidX = (pierOuterX + edgeX) * 0.5;
    const returnMidZ = (pierZ + edgeZ) * 0.5;
    const returnYaw = -Math.atan2(dz, dx);

    const innerR = 0.80;
    const outerArchR = 0.98;
    const spandrelTop = 1.12;

    const spandrelShape = new THREE.Shape();
    spandrelShape.moveTo(-pierOuterX, 0);
    spandrelShape.lineTo(-pierOuterX, spandrelTop);
    spandrelShape.lineTo(pierOuterX, spandrelTop);
    spandrelShape.lineTo(pierOuterX, 0);
    spandrelShape.lineTo(innerR, 0);
    spandrelShape.absarc(0, 0, innerR, 0, Math.PI, false);
    spandrelShape.lineTo(-pierOuterX, 0);

    const spandrel = new THREE.ExtrudeGeometry(spandrelShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 64,
    });

    const archivoltShape = new THREE.Shape();
    archivoltShape.moveTo(innerR, 0);
    archivoltShape.lineTo(outerArchR, 0);
    archivoltShape.absarc(0, 0, outerArchR, 0, Math.PI, false);
    archivoltShape.lineTo(-innerR, 0);
    archivoltShape.absarc(0, 0, innerR, Math.PI, 0, true);

    const archivolt = new THREE.ExtrudeGeometry(archivoltShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 64,
    });

    const barrel = new THREE.CylinderGeometry(
      innerR,
      innerR,
      revealDepth,
      48,
      1,
      true,
      0,
      Math.PI
    );
    barrel.rotateZ(-Math.PI * 0.5);
    barrel.rotateY(Math.PI * 0.5);

    const vestShape = new THREE.Shape();
    vestShape.moveTo(-innerR - 0.01, -2.82);
    vestShape.lineTo(-innerR - 0.01, 0);
    vestShape.absarc(0, 0, innerR + 0.01, Math.PI, 0, true);
    vestShape.lineTo(innerR + 0.01, -2.82);
    vestShape.closePath();

    const vestibule = new THREE.ShapeGeometry(vestShape, 64);

    return {
      bayLayout: {
        halfArc,
        edgeX,
        edgeZ,
        returnLen,
        returnMidX,
        returnMidZ,
        returnYaw,
      },
      spandrelGeo: spandrel,
      archivoltGeo: archivolt,
      barrelSoffitGeo: barrel,
      vestibuleGeo: vestibule,
    };
  }, [wallRadius, wallBayArc, revealDepth]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const wallOffset = doorwayGlobalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc;

    group.visible = Math.abs(wallOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.14;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;

    if (portalGlowMatRef.current) {
      const targetEmissive = hovered ? 0.34 : 0.18;
      portalGlowMatRef.current.emissiveIntensity +=
        (targetEmissive - portalGlowMatRef.current.emissiveIntensity) *
        (1 - Math.exp(-dt * 8));
    }
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.72, 0.96), 1.42);
  const plaqueHeight = 0.70;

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
      {/* Subtle 3000K Threshold Downlight */}
      <pointLight
        position={[0, 1.35, 0.55]}
        color="#FFE4B8"
        intensity={hovered ? 1.8 : 1.2}
        distance={6.5}
        decay={2}
      />

      {/* Symmetric Bay Boundary Warm Walnut Piers (matching Pillar.tsx) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0, 0.09]}>
            <boxGeometry args={[0.34, 4.13, 0.32]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#9A724C"
              roughness={0.58}
              metalness={0.05}
            />
          </mesh>
          <mesh position={[0, 2.09, 0.08]}>
            <boxGeometry args={[0.31, 0.06, 0.29]} />
            <meshStandardMaterial color="#1E1712" roughness={0.82} />
          </mesh>
          <mesh position={[0, -2.09, 0.08]}>
            <boxGeometry args={[0.31, 0.06, 0.29]} />
            <meshStandardMaterial color="#1E1712" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Warm Greige-Taupe Flanking Wall Returns + Walnut Baseboard + Gallery Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, 0, -0.04]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 4.25, 0.18]} />
            <meshStandardMaterial
              map={damaskMaps.albedoMap}
              color="#8A8073"
              roughness={0.86}
              metalness={0.02}
            />
          </mesh>

          {/* Dark Walnut Baseboard (#241B14) */}
          <mesh position={[0, -2.03, 0.056]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.18, 0.04]} />
            <meshStandardMaterial color="#241B14" roughness={0.44} metalness={0.05} />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.18, 0.068]}>
              <mesh position={[0, -0.014, -0.002]}>
                <planeGeometry args={[plaqueWidth + 0.05, plaqueHeight + 0.05]} />
                <meshBasicMaterial
                  color="#1A130D"
                  transparent
                  opacity={0.34}
                  depthWrite={false}
                />
              </mesh>

              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.036, plaqueHeight + 0.036, 0.018]} />
                <meshStandardMaterial color="#2C1E13" roughness={0.48} metalness={0.1} />
              </mesh>

              <mesh position={[0, 0, 0.010]}>
                <planeGeometry args={[plaqueWidth + 0.012, plaqueHeight + 0.012]} />
                <meshStandardMaterial color="#A8864E" roughness={0.38} metalness={0.3} />
              </mesh>

              <mesh position={[0, 0, 0.012]}>
                <planeGeometry args={[plaqueWidth, plaqueHeight]} />
                <meshBasicMaterial color="#EFE5CE" toneMapped={false} />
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
                color="#2E2118"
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

      {/* Left & Right Carved Warm Limestone Archway Piers */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 1.02, 0, -0.14]}>
          <mesh position={[0, -0.66, 0]}>
            <boxGeometry args={[0.42, 2.86, revealDepth]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#8C7E6C"
              roughness={0.78}
              metalness={0.04}
            />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.48, 0.09, revealDepth + 0.05]} />
            <meshStandardMaterial color="#7A6C5B" roughness={0.72} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.84, 0]}>
            <boxGeometry args={[0.50, 0.024, revealDepth + 0.07]} />
            <meshStandardMaterial color="#9E7E4C" roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={[0, -1.98, 0]}>
            <boxGeometry args={[0.50, 0.18, revealDepth + 0.06]} />
            <meshStandardMaterial color="#241B14" roughness={0.45} metalness={0.05} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Carved Stone Arch Surround + Shaded Barrel Vault + Subtle Warm Vista */}
      <group position={[0, 0.78, 0.04]}>
        <mesh geometry={spandrelGeo}>
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            color="#857867"
            roughness={0.82}
            metalness={0.03}
          />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            color="#968875"
            roughness={0.75}
            metalness={0.04}
          />
        </mesh>

        {/* Muted Bronze Keystone */}
        <mesh position={[0, 0.89, 0.12]}>
          <boxGeometry args={[0.17, 0.21, 0.28]} />
          <meshStandardMaterial color="#9E7E4C" roughness={0.4} metalness={0.3} />
        </mesh>

        {/* Arch Entablature Cornice */}
        <mesh position={[0, 1.18, 0.06]}>
          <boxGeometry args={[2.54, 0.12, 0.34]} />
          <meshStandardMaterial color="#7C6E5D" roughness={0.76} metalness={0.04} />
        </mesh>
        <mesh position={[0, 1.108, 0.06]}>
          <boxGeometry args={[2.56, 0.02, 0.35]} />
          <meshStandardMaterial color="#9E7E4C" roughness={0.4} metalness={0.3} />
        </mesh>

        {/* Deep Shaded Walnut-Stone Barrel Arch Soffit */}
        <mesh geometry={barrelSoffitGeo} position={[0, 0, -revealDepth * 0.5 + 0.14]}>
          <meshStandardMaterial
            color="#4C3E30"
            roughness={0.84}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Calm Warm-Lit Next Gallery Vista (subtle warm stone depth, never neon yellow) */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -revealDepth + 0.14]}>
          <meshStandardMaterial
            ref={portalGlowMatRef}
            color="#9A8972"
            emissive="#D9BE93"
            emissiveIntensity={0.18}
            roughness={0.85}
          />
        </mesh>

        {/* Honed Stone Threshold Floor */}
        <mesh position={[0, -2.06, -revealDepth * 0.5 + 0.14]}>
          <boxGeometry args={[1.64, 0.04, revealDepth]} />
          <meshStandardMaterial color="#7E7263" roughness={0.42} metalness={0.05} />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.18, 0.24]}
          fontSize={0.044}
          color="#EFE5CE"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Dark Walnut Threshold Sill */}
      <mesh position={[0, -2.02, -0.08]}>
        <boxGeometry args={[1.68, 0.05, revealDepth + 0.06]} />
        <meshStandardMaterial color="#2C2016" roughness={0.46} metalness={0.06} />
      </mesh>
    </group>
  );
};