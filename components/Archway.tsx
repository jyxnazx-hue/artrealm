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
  const portalGlowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const stoneMaps = useMemo(() => createWarmLimestoneMaps(), []);
  const damaskMaps = useMemo(() => createDamaskPlasterMaps(), []);

  useEffect(() => {
    return () => {
      stoneMaps.dispose();
      damaskMaps.dispose();
    };
  }, [stoneMaps, damaskMaps]);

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
      {/* Warm Skylight Spill illuminating the threshold floor */}
      <pointLight
        position={[0, 1.35, 0.55]}
        color="#FFE8BA"
        intensity={hovered ? 2.6 : 2.1}
        distance={7.5}
        decay={1.8}
      />

      {/* Symmetric Bay Boundary Warm Honey-Limestone Pilasters */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, -0.01, 0.032]}>
            <boxGeometry args={[0.36, 3.56, 0.15]} />
            <meshBasicMaterial color="#8F7858" toneMapped={false} />
          </mesh>

          <mesh position={[0, -0.01, 0.052]}>
            <boxGeometry args={[0.32, 3.52, 0.21]} />
            <meshBasicMaterial map={stoneMaps.albedoMap} color="#CBB696" toneMapped={false} />
          </mesh>

          <mesh position={[0, 1.77, 0.06]}>
            <boxGeometry args={[0.38, 0.03, 0.25]} />
            <meshBasicMaterial color="#E6C87E" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.86, 0.07]}>
            <boxGeometry args={[0.44, 0.12, 0.29]} />
            <meshBasicMaterial color="#CFAF68" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.98, 0.085]}>
            <boxGeometry args={[0.51, 0.085, 0.34]} />
            <meshBasicMaterial color="#C8B292" toneMapped={false} />
          </mesh>

          <mesh position={[0, -1.785, 0.06]}>
            <boxGeometry args={[0.37, 0.022, 0.24]} />
            <meshBasicMaterial color="#C8A458" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.89, 0.075]}>
            <boxGeometry args={[0.45, 0.11, 0.30]} />
            <meshBasicMaterial color="#786148" toneMapped={false} />
          </mesh>
          <mesh position={[0, -2.01, 0.085]}>
            <boxGeometry args={[0.51, 0.11, 0.34]} />
            <meshBasicMaterial color="#4D3B2A" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Warm Honey-Taupe Flanking Wall Returns + Dado + Cream & Walnut Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, 0, -0.04]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 4.15, 0.18]} />
            <meshBasicMaterial map={damaskMaps.albedoMap} color="#A68E6C" toneMapped={false} />
          </mesh>

          <mesh position={[0, 1.99, 0.056]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.16, 0.06]} />
            <meshBasicMaterial color="#B59F7E" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.82, 0.058]}>
            <boxGeometry args={[bayLayout.returnLen + 0.12, 0.032, 0.035]} />
            <meshBasicMaterial color="#D4B26A" toneMapped={false} />
          </mesh>

          <mesh position={[0, -1.62, 0.052]}>
            <planeGeometry args={[bayLayout.returnLen + 0.08, 0.90]} />
            <meshBasicMaterial color="#735E45" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.17, 0.056]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 0.045, 0.035]} />
            <meshBasicMaterial color="#6B543C" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.985, 0.054]}>
            <planeGeometry args={[bayLayout.returnLen + 0.08, 0.18]} />
            <meshBasicMaterial color="#3D2E20" toneMapped={false} />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.20, 0.068]}>
              <mesh position={[0, -0.014, -0.002]}>
                <planeGeometry args={[plaqueWidth + 0.05, plaqueHeight + 0.05]} />
                <meshBasicMaterial
                  color="#2E2116"
                  transparent
                  opacity={0.26}
                  depthWrite={false}
                />
              </mesh>

              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.036, plaqueHeight + 0.036, 0.018]} />
                <meshBasicMaterial color="#3B2B1C" toneMapped={false} />
              </mesh>

              <mesh position={[0, 0, 0.010]}>
                <planeGeometry args={[plaqueWidth + 0.012, plaqueHeight + 0.012]} />
                <meshBasicMaterial color="#CFAF68" toneMapped={false} />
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
            <boxGeometry args={[0.42, 2.86, revealDepth]} />
            <meshBasicMaterial map={stoneMaps.albedoMap} color="#C4AF8F" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.50, 0.10, revealDepth + 0.06]} />
            <meshBasicMaterial color="#D2BEA0" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.845, 0]}>
            <boxGeometry args={[0.52, 0.028, revealDepth + 0.08]} />
            <meshBasicMaterial color="#E6C87E" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.98, 0]}>
            <boxGeometry args={[0.50, 0.18, revealDepth + 0.06]} />
            <meshBasicMaterial color="#4D3B2A" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Warm Stone & Gold Arch Surround + Sunlit Next Room (#F6E6C4) */}
      <group position={[0, 0.78, 0.04]}>
        <mesh geometry={spandrelGeo}>
          <meshBasicMaterial map={stoneMaps.albedoMap} color="#B8A180" toneMapped={false} />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial map={stoneMaps.albedoMap} color="#CEB999" toneMapped={false} />
        </mesh>

        <mesh position={[0, 0.89, 0.12]}>
          <boxGeometry args={[0.18, 0.22, 0.28]} />
          <meshBasicMaterial color="#E6C87E" toneMapped={false} />
        </mesh>

        <mesh position={[0, 1.18, 0.06]}>
          <boxGeometry args={[2.54, 0.13, 0.34]} />
          <meshBasicMaterial color="#C8B292" toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.105, 0.06]}>
          <boxGeometry args={[2.56, 0.022, 0.35]} />
          <meshBasicMaterial color="#CFAF68" toneMapped={false} />
        </mesh>

        {/* 0.65m Deep Curved Coffered Barrel Arch Reveal Soffit */}
        <mesh geometry={barrelSoffitGeo} position={[0, 0, -revealDepth * 0.5 + 0.14]}>
          <meshBasicMaterial color="#A8906E" side={THREE.BackSide} toneMapped={false} />
        </mesh>

        {/* Warm Sunlit Next Gallery Beyond (#F6E6C4) */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -revealDepth + 0.14]}>
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#F6E6C4"
            transparent
            opacity={0.98}
            toneMapped={false}
          />
        </mesh>

        {/* Warm Sunlit Threshold Floor Spill */}
        <mesh position={[0, -2.06, -revealDepth * 0.5 + 0.14]}>
          <boxGeometry args={[1.64, 0.04, revealDepth]} />
          <meshBasicMaterial color="#EEDBB5" toneMapped={false} />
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

      {/* Warm Walnut-Bronze Threshold Step */}
      <mesh position={[0, -2.02, -0.08]}>
        <boxGeometry args={[1.68, 0.05, revealDepth + 0.06]} />
        <meshBasicMaterial color="#5A4532" toneMapped={false} />
      </mesh>
    </group>
  );
};