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

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
    barrelSoffitGeo,
    vestibuleGeo,
  } = useMemo(() => {
    const r = wallRadius - 0.12;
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

    const r = wallRadius - 0.12;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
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
      {/* Symmetric Bay Boundary Warm Limestone Pilasters (matches Pillar.tsx) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, -0.01, 0.032]}>
            <boxGeometry args={[0.34, 3.66, 0.15]} />
            <meshBasicMaterial color="#7D694E" toneMapped={false} />
          </mesh>

          <mesh position={[0, -0.01, 0.052]}>
            <boxGeometry args={[0.30, 3.62, 0.20]} />
            <meshBasicMaterial map={stoneMaps.albedoMap} color="#DFCEB2" toneMapped={false} />
          </mesh>

          <mesh position={[0, 1.80, 0.06]}>
            <boxGeometry args={[0.35, 0.022, 0.23]} />
            <meshBasicMaterial color="#C4A25E" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.87, 0.068]}>
            <boxGeometry args={[0.40, 0.10, 0.27]} />
            <meshBasicMaterial color="#B59F7E" toneMapped={false} />
          </mesh>
          <mesh position={[0, 2.00, 0.082]}>
            <boxGeometry args={[0.48, 0.095, 0.32]} />
            <meshBasicMaterial color="#A89272" toneMapped={false} />
          </mesh>

          <mesh position={[0, -1.83, 0.06]}>
            <boxGeometry args={[0.35, 0.022, 0.23]} />
            <meshBasicMaterial color="#B89A62" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.96, 0.075]}>
            <boxGeometry args={[0.44, 0.09, 0.29]} />
            <meshBasicMaterial color="#6B5840" toneMapped={false} />
          </mesh>
          <mesh position={[0, -2.06, 0.085]}>
            <boxGeometry args={[0.49, 0.11, 0.32]} />
            <meshBasicMaterial color="#3B2E20" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Warm Stone-Taupe Flanking Wall Returns + Dado + Cream & Walnut Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, 0, -0.04]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 4.25, 0.18]} />
            <meshBasicMaterial map={plasterMaps.albedoMap} color="#F2DFBE" toneMapped={false} />
          </mesh>

          <mesh position={[0, 2.04, 0.056]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.16, 0.06]} />
            <meshBasicMaterial color="#9E896B" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.88, 0.058]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.028, 0.035]} />
            <meshBasicMaterial color="#C4A25E" toneMapped={false} />
          </mesh>

          <mesh position={[0, -1.69, 0.052]}>
            <planeGeometry args={[bayLayout.returnLen + 0.08, 0.86]} />
            <meshBasicMaterial color="#665640" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.26, 0.056]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 0.042, 0.035]} />
            <meshBasicMaterial color="#4A3B2B" toneMapped={false} />
          </mesh>
          <mesh position={[0, -2.04, 0.054]}>
            <planeGeometry args={[bayLayout.returnLen + 0.08, 0.16]} />
            <meshBasicMaterial color="#2B2016" toneMapped={false} />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.20, 0.068]}>
              <mesh position={[0, -0.014, -0.002]}>
                <planeGeometry args={[plaqueWidth + 0.05, plaqueHeight + 0.05]} />
                <meshBasicMaterial
                  color="#241910"
                  transparent
                  opacity={0.26}
                  depthWrite={false}
                />
              </mesh>

              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.036, plaqueHeight + 0.036, 0.018]} />
                <meshBasicMaterial color="#3B2E20" toneMapped={false} />
              </mesh>

              <mesh position={[0, 0, 0.010]}>
                <planeGeometry args={[plaqueWidth + 0.012, plaqueHeight + 0.012]} />
                <meshBasicMaterial color="#C4A25E" toneMapped={false} />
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

      {/* Left & Right Warm Carved Limestone Archway Piers (0.65m Deep Reveal) */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 1.02, 0, -0.14]}>
          <mesh position={[0, -0.66, 0]}>
            <boxGeometry args={[0.42, 2.92, revealDepth]} />
            <meshBasicMaterial map={stoneMaps.albedoMap} color="#DFCEB2" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.50, 0.10, revealDepth + 0.06]} />
            <meshBasicMaterial color="#B59F7E" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.845, 0]}>
            <boxGeometry args={[0.52, 0.026, revealDepth + 0.08]} />
            <meshBasicMaterial color="#DFC078" toneMapped={false} />
          </mesh>
          <mesh position={[0, -2.02, 0]}>
            <boxGeometry args={[0.50, 0.18, revealDepth + 0.06]} />
            <meshBasicMaterial color="#3B2E20" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Warm Stone & Antique-Gold Arch Surround + Sunlit Next Room (#F2DFB8) */}
      <group position={[0, 0.78, 0.04]}>
        <mesh geometry={spandrelGeo}>
          <meshBasicMaterial map={stoneMaps.albedoMap} color="#D4C1A3" toneMapped={false} />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial map={stoneMaps.albedoMap} color="#E2D1B4" toneMapped={false} />
        </mesh>

        <mesh position={[0, 0.89, 0.12]}>
          <boxGeometry args={[0.18, 0.22, 0.28]} />
          <meshBasicMaterial color="#DFC078" toneMapped={false} />
        </mesh>

        <mesh position={[0, 1.18, 0.06]}>
          <boxGeometry args={[2.54, 0.13, 0.34]} />
          <meshBasicMaterial color="#B59F7E" toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.105, 0.06]}>
          <boxGeometry args={[2.56, 0.022, 0.35]} />
          <meshBasicMaterial color="#C4A25E" toneMapped={false} />
        </mesh>

        {/* 0.65m Deep Curved Barrel Arch Reveal Soffit */}
        <mesh geometry={barrelSoffitGeo} position={[0, 0, -revealDepth * 0.5 + 0.14]}>
          <meshBasicMaterial color="#8A765A" side={THREE.BackSide} toneMapped={false} />
        </mesh>

        {/* Warm Sunlit Next Gallery Beyond (#F2DFB8) */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -revealDepth + 0.14]}>
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#F2DFB8"
            transparent
            opacity={0.98}
            toneMapped={false}
          />
        </mesh>

        {/* Warm Sunlit Threshold Floor Spill */}
        <mesh position={[0, -2.08, -revealDepth * 0.5 + 0.14]}>
          <boxGeometry args={[1.64, 0.04, revealDepth]} />
          <meshBasicMaterial color="#E5CFA5" toneMapped={false} />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.18, 0.24]}
          fontSize={0.046}
          color="#2E2118"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Warm Walnut Threshold Step */}
      <mesh position={[0, -2.06, -0.08]}>
        <boxGeometry args={[1.68, 0.05, revealDepth + 0.06]} />
        <meshBasicMaterial color="#4A3B2B" toneMapped={false} />
      </mesh>
    </group>
  );
};