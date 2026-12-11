import React, { useMemo, useRef, useState } from 'react';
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

  const revealDepth = 0.4; // True 0.4m architectural reveal depth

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

    const pierOuterX = 1.16;
    const pierZ = 0.04;
    const dx = edgeX - pierOuterX;
    const dz = edgeZ - pierZ;
    const returnLen = Math.hypot(dx, dz);
    const returnMidX = (pierOuterX + edgeX) * 0.5;
    const returnMidZ = (pierZ + edgeZ) * 0.5;
    const returnYaw = -Math.atan2(dz, dx);

    const innerR = 0.80;
    const outerArchR = 0.96;
    const spandrelTop = 1.06;

    const spandrelShape = new THREE.Shape();
    spandrelShape.moveTo(-pierOuterX, 0);
    spandrelShape.lineTo(-pierOuterX, spandrelTop);
    spandrelShape.lineTo(pierOuterX, spandrelTop);
    spandrelShape.lineTo(pierOuterX, 0);
    spandrelShape.lineTo(innerR, 0);
    spandrelShape.absarc(0, 0, innerR, 0, Math.PI, false);
    spandrelShape.lineTo(-pierOuterX, 0);

    const spandrel = new THREE.ExtrudeGeometry(spandrelShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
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
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 64,
    });

    // 0.4m deep curved semicircular barrel arch reveal soffit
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

    // Warm light beyond (#F0E3C4) at the back of the 0.4m reveal
    const vestShape = new THREE.Shape();
    vestShape.moveTo(-innerR - 0.01, -2.78);
    vestShape.lineTo(-innerR - 0.01, 0);
    vestShape.absarc(0, 0, innerR + 0.01, Math.PI, 0, true);
    vestShape.lineTo(innerR + 0.01, -2.78);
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

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.72, 0.96), 1.44);
  const plaqueHeight = 0.72;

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
      {/* Slim Dark Walnut Bay Boundary Pillars (#3A2A1E + #6B5240 1px rim) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0, 0.03]}>
            <boxGeometry args={[0.28, 3.74, 0.17]} />
            <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
          </mesh>
          <mesh position={[-0.14 + 0.003, 0, 0.031]}>
            <boxGeometry args={[0.006, 3.74, 0.172]} />
            <meshBasicMaterial color="#6B5240" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.93, 0.042]}>
            <boxGeometry args={[0.34, 0.12, 0.21]} />
            <meshBasicMaterial color="#443224" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.94, 0.042]}>
            <boxGeometry args={[0.34, 0.14, 0.21]} />
            <meshBasicMaterial color="#322419" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Light Cream Plaster Wall Returns (#D8C9A9) + Skirting (#3A2A1E) + Picture Rail */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 4.15, 0.16]} />
            <meshBasicMaterial color="#D8C9A9" toneMapped={false} />
          </mesh>

          <mesh position={[0, 1.56, 0.081]}>
            <planeGeometry args={[bayLayout.returnLen + 0.06, 0.98]} />
            <meshBasicMaterial color="#E6DABD" toneMapped={false} />
          </mesh>

          <mesh position={[0, 1.66, 0.082]}>
            <planeGeometry args={[bayLayout.returnLen + 0.06, 0.028]} />
            <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
          </mesh>

          <mesh position={[0, -1.62, 0.081]}>
            <planeGeometry args={[bayLayout.returnLen + 0.06, 0.90]} />
            <meshBasicMaterial color="#BFA67F" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.17, 0.082]}>
            <planeGeometry args={[bayLayout.returnLen + 0.06, 0.028]} />
            <meshBasicMaterial color="#4A3425" toneMapped={false} />
          </mesh>

          {/* Dark walnut skirting board (#3A2A1E, 0.18m) */}
          <mesh position={[0, -1.985, 0.082]}>
            <planeGeometry args={[bayLayout.returnLen + 0.06, 0.18]} />
            <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
          </mesh>

          {/* Cream Plaque (#F2E8D2) with Thin Walnut Frame (#3A2A1E) — NO black plaque */}
          {side === 1 && (
            <group position={[0, 0.22, 0.094]}>
              <mesh position={[0, -0.014, -0.002]}>
                <planeGeometry args={[plaqueWidth + 0.05, plaqueHeight + 0.05]} />
                <meshBasicMaterial
                  color="#3A2A1E"
                  transparent
                  opacity={0.22}
                  depthWrite={false}
                />
              </mesh>

              {/* Thin dark walnut frame (#3A2A1E) */}
              <mesh position={[0, 0, 0]}>
                <planeGeometry args={[plaqueWidth + 0.026, plaqueHeight + 0.026]} />
                <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
              </mesh>

              {/* Cream plaque face (#F2E8D2) */}
              <mesh position={[0, 0, 0.002]}>
                <planeGeometry args={[plaqueWidth, plaqueHeight]} />
                <meshBasicMaterial color="#F2E8D2" toneMapped={false} />
              </mesh>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.19, 0.006]}
                fontSize={0.038}
                letterSpacing={0.14}
                color="#6B5240"
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.01, 0.006]}
                fontSize={0.058}
                color="#3A2A1E"
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.14}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, -0.19, 0.006]}
                fontSize={0.042}
                color="#4A3425"
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Left & Right Dark Walnut Archway Piers (#3A2A1E) with 0.4m Deep Reveal Jambs */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, -0.06]}>
          <mesh position={[0, -0.66, 0]}>
            <boxGeometry args={[0.36, 2.82, revealDepth]} />
            <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
          </mesh>
          <mesh
            position={[-side * 0.181, -0.66, 0]}
            rotation={[0, side * Math.PI * 0.5, 0]}
          >
            <planeGeometry args={[revealDepth, 2.82]} />
            <meshBasicMaterial color="#2C2017" toneMapped={false} />
          </mesh>
          <mesh position={[-side * 0.18 + 0.003, -0.66, 0.002]}>
            <boxGeometry args={[0.006, 2.82, revealDepth + 0.002]} />
            <meshBasicMaterial color="#6B5240" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.74, 0.01]}>
            <boxGeometry args={[0.42, 0.08, revealDepth + 0.04]} />
            <meshBasicMaterial color="#4A3425" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.98, 0.01]}>
            <boxGeometry args={[0.42, 0.18, revealDepth + 0.04]} />
            <meshBasicMaterial color="#2E2118" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Dark Walnut Arch Surround (#3A2A1E) + 0.4m Deep Barrel Reveal + Warm Light Beyond (#F0E3C4) */}
      <group position={[0, 0.76, 0.02]}>
        <mesh geometry={spandrelGeo} position={[0, 0, 0]}>
          <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, 0.01]}>
          <meshBasicMaterial color="#4A3425" toneMapped={false} />
        </mesh>

        <mesh position={[0, 0.88, 0.09]}>
          <boxGeometry args={[0.16, 0.20, 0.18]} />
          <meshBasicMaterial color="#6B5240" toneMapped={false} />
        </mesh>

        <mesh position={[0, 1.13, 0.02]}>
          <boxGeometry args={[2.44, 0.11, 0.24]} />
          <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
        </mesh>

        {/* 0.4m Deep Curved Barrel Arch Reveal Soffit */}
        <mesh geometry={barrelSoffitGeo} position={[0, 0, -revealDepth * 0.5 + 0.08]}>
          <meshBasicMaterial color="#2C2017" side={THREE.BackSide} toneMapped={false} />
        </mesh>

        {/* Warm Lit Next Room Beyond (#F0E3C4) at back of 0.4m reveal — NO vertical light strip */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -revealDepth + 0.08]}>
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#F0E3C4"
            transparent
            opacity={0.96}
            toneMapped={false}
          />
        </mesh>

        <mesh position={[0, -2.05, -revealDepth * 0.5 + 0.08]}>
          <boxGeometry args={[1.60, 0.04, revealDepth]} />
          <meshBasicMaterial color="#DFCDAE" toneMapped={false} />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.13, 0.15]}
          fontSize={0.046}
          color="#F2E8D2"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Dark Walnut Threshold Step */}
      <mesh position={[0, -2.02, 0.02]}>
        <boxGeometry args={[1.64, 0.05, revealDepth + 0.04]} />
        <meshBasicMaterial color="#3A2A1E" toneMapped={false} />
      </mesh>
    </group>
  );
};