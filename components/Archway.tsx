import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import {
  createPillarStoneMaps,
  createWallPlasterMaps,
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
  const portalGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const stoneMaps = useMemo(() => createPillarStoneMaps(), []);
  const plasterMaps = useMemo(() => createWallPlasterMaps(), []);

  useEffect(() => {
    return () => {
      stoneMaps.dispose();
      plasterMaps.dispose();
    };
  }, [stoneMaps, plasterMaps]);

  const revealDepth = 0.65;
  const wallHeight = 3.84;

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
    barrelSoffitGeo,
    vestibuleGeo,
  } = useMemo(() => {
    const r = wallRadius - 0.05;
    const halfArc = wallBayArc * 0.5;
    const edgeX = Math.sin(halfArc) * r;
    const edgeZ = r - Math.cos(halfArc) * r;

    const pierOuterX = 1.18;
    const pierZ = 0.02;
    const dx = edgeX - pierOuterX;
    const dz = edgeZ - pierZ;
    const returnLen = Math.hypot(dx, dz);
    const returnMidX = (pierOuterX + edgeX) * 0.5;
    const returnMidZ = (pierZ + edgeZ) * 0.5;
    const returnYaw = -Math.atan2(dz, dx);

    const innerR = 0.78;
    const outerArchR = 0.94;
    const spandrelTop = 1.14;

    const spandrelShape = new THREE.Shape();
    spandrelShape.moveTo(-pierOuterX, 0);
    spandrelShape.lineTo(-pierOuterX, spandrelTop);
    spandrelShape.lineTo(pierOuterX, spandrelTop);
    spandrelShape.lineTo(pierOuterX, 0);
    spandrelShape.lineTo(innerR, 0);
    spandrelShape.absarc(0, 0, innerR, 0, Math.PI, false);
    spandrelShape.lineTo(-pierOuterX, 0);

    const spandrel = new THREE.ExtrudeGeometry(spandrelShape, {
      depth: 0.16,
      bevelEnabled: false,
      curveSegments: 64,
    });

    const archivoltShape = new THREE.Shape();
    archivoltShape.moveTo(innerR, 0);
    archivoltShape.lineTo(outerArchR, 0);
    archivoltShape.absarc(0, 0, outerArchR, 0, Math.PI, false);
    archivoltShape.lineTo(-innerR, 0);
    archivoltShape.absarc(0, 0, innerR, Math.PI, 0, true);

    const archivolt = new THREE.ExtrudeGeometry(archivoltShape, {
      depth: 0.22,
      bevelEnabled: false,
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
    vestShape.moveTo(-innerR - 0.01, -2.72);
    vestShape.lineTo(-innerR - 0.01, 0);
    vestShape.absarc(0, 0, innerR + 0.01, Math.PI, 0, true);
    vestShape.lineTo(innerR + 0.01, -2.72);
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

    const r = wallRadius - 0.05;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.56;
    group.rotation.y = -theta;

    if (portalGlowMatRef.current) {
      const targetOp = hovered ? 1.0 : 0.96;
      portalGlowMatRef.current.opacity +=
        (targetOp - portalGlowMatRef.current.opacity) * (1 - Math.exp(-dt * 10));
    }
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.64, 0.92), 1.36);
  const plaqueHeight = 0.64;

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
      {/* Symmetric Slim Boundary Pillars matching Pillar.tsx (#9E7F5E / #B8A07F) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0, 0.045]}>
            <boxGeometry args={[0.20, 3.36, 0.09]} />
            <meshBasicMaterial map={stoneMaps.albedoMap} color="#FFFFFF" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.74, 0.055]}>
            <boxGeometry args={[0.26, 0.09, 0.12]} />
            <meshBasicMaterial color="#B8A07F" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.74, 0.055]}>
            <boxGeometry args={[0.26, 0.10, 0.12]} />
            <meshBasicMaterial color="#7C5F43" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Flanking Wall Returns (#B09070), Dado (#8A6A4C), Skirting (#5C3A24) & Plaque (#EFE3CC) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, 0, -0.04]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, wallHeight, 0.16]} />
            <meshBasicMaterial color="#B09070" toneMapped={false} />
          </mesh>

          <mesh position={[0, 1.86, 0.048]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.11, 0.05]} />
            <meshBasicMaterial color="#6B4C35" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.79, 0.050]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.016, 0.03]} />
            <meshBasicMaterial color="#FFE2A8" toneMapped={false} />
          </mesh>

          <mesh position={[0, -1.53, 0.042]}>
            <planeGeometry args={[bayLayout.returnLen + 0.08, 0.78]} />
            <meshBasicMaterial color="#8A6A4C" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.13, 0.046]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 0.038, 0.03]} />
            <meshBasicMaterial color="#6B4C35" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.84, 0.044]}>
            <planeGeometry args={[bayLayout.returnLen + 0.08, 0.16]} />
            <meshBasicMaterial color="#5C3A24" toneMapped={false} />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.18, 0.056]}>
              <mesh position={[0.01, -0.012, -0.002]}>
                <planeGeometry args={[plaqueWidth + 0.04, plaqueHeight + 0.04]} />
                <meshBasicMaterial
                  color="#3B2716"
                  transparent
                  opacity={0.25}
                  depthWrite={false}
                />
              </mesh>

              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.032, plaqueHeight + 0.032, 0.016]} />
                <meshBasicMaterial color="#5A361B" toneMapped={false} />
              </mesh>

              <mesh position={[0, 0, 0.009]}>
                <planeGeometry args={[plaqueWidth + 0.010, plaqueHeight + 0.010]} />
                <meshBasicMaterial color="#C49C72" toneMapped={false} />
              </mesh>

              <mesh position={[0, 0, 0.011]}>
                <planeGeometry args={[plaqueWidth, plaqueHeight]} />
                <meshBasicMaterial color="#EFE3CC" toneMapped={false} />
              </mesh>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.16, 0.015]}
                fontSize={0.034}
                letterSpacing={0.14}
                color="#6B4C35"
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.0, 0.015]}
                fontSize={0.052}
                color="#3A2A1E"
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.12}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, -0.16, 0.015]}
                fontSize={0.038}
                color="#5C3A24"
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Archway Piers (#9E7F5E / #B8A07F / #5C3A24) */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, -0.14]}>
          <mesh position={[0, -0.58, 0]}>
            <boxGeometry args={[0.38, 2.68, revealDepth]} />
            <meshBasicMaterial map={stoneMaps.albedoMap} color="#FFFFFF" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <boxGeometry args={[0.44, 0.09, revealDepth + 0.05]} />
            <meshBasicMaterial color="#B8A07F" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.84, 0]}>
            <boxGeometry args={[0.44, 0.16, revealDepth + 0.05]} />
            <meshBasicMaterial color="#5C3A24" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Arch Surround + Sunlit Next Gallery Beyond (#FFE2A8 / #EFE3CC) */}
      <group position={[0, 0.76, 0.02]}>
        <mesh geometry={spandrelGeo}>
          <meshBasicMaterial color="#9E7F5E" toneMapped={false} />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial color="#B8A07F" toneMapped={false} />
        </mesh>

        <mesh position={[0, 0.86, 0.10]}>
          <boxGeometry args={[0.16, 0.20, 0.24]} />
          <meshBasicMaterial color="#C49C72" toneMapped={false} />
        </mesh>

        <mesh position={[0, 1.12, 0.04]}>
          <boxGeometry args={[2.44, 0.12, 0.30]} />
          <meshBasicMaterial color="#B8A07F" toneMapped={false} />
        </mesh>

        <mesh geometry={barrelSoffitGeo} position={[0, 0, -revealDepth * 0.5 + 0.14]}>
          <meshBasicMaterial color="#7C5F43" side={THREE.BackSide} toneMapped={false} />
        </mesh>

        <mesh geometry={vestibuleGeo} position={[0, 0, -revealDepth + 0.14]}>
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#EFE3CC"
            transparent
            opacity={0.96}
            toneMapped={false}
          />
        </mesh>

        <mesh position={[0, -2.66, -revealDepth * 0.5 + 0.14]}>
          <boxGeometry args={[1.56, 0.04, revealDepth]} />
          <meshBasicMaterial color="#C8A980" toneMapped={false} />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.12, 0.20]}
          fontSize={0.044}
          color="#3A2A1E"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Threshold Step (#6B4C35) */}
      <mesh position={[0, -1.89, -0.08]}>
        <boxGeometry args={[1.60, 0.05, revealDepth + 0.05]} />
        <meshBasicMaterial color="#6B4C35" toneMapped={false} />
      </mesh>
    </group>
  );
};
