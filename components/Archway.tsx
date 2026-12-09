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

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
    innerArchRingGeo,
    vestibuleGeo,
  } = useMemo(() => {
    const r = wallRadius - 0.14;
    const halfArc = wallBayArc * 0.5;
    const edgeX = Math.sin(halfArc) * r;
    const edgeZ = r - Math.cos(halfArc) * r;

    const pierOuterX = 1.18;
    const pierZ = 0.06;
    const dx = edgeX - pierOuterX;
    const dz = edgeZ - pierZ;
    const returnLen = Math.hypot(dx, dz);
    const returnMidX = (pierOuterX + edgeX) * 0.5;
    const returnMidZ = (pierZ + edgeZ) * 0.5;
    const returnYaw = -Math.atan2(dz, dx);

    const innerR = 0.78;
    const outerArchR = 0.94;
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
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 2,
      curveSegments: 48,
    });

    const archivoltShape = new THREE.Shape();
    archivoltShape.moveTo(innerR, 0);
    archivoltShape.lineTo(outerArchR, 0);
    archivoltShape.absarc(0, 0, outerArchR, 0, Math.PI, false);
    archivoltShape.lineTo(-innerR, 0);
    archivoltShape.absarc(0, 0, innerR, Math.PI, 0, true);

    const archivolt = new THREE.ExtrudeGeometry(archivoltShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 2,
      curveSegments: 48,
    });

    const innerRingShape = new THREE.Shape();
    innerRingShape.moveTo(innerR * 0.78, 0);
    innerRingShape.lineTo(innerR, 0);
    innerRingShape.absarc(0, 0, innerR, 0, Math.PI, false);
    innerRingShape.lineTo(-innerR * 0.78, 0);
    innerRingShape.absarc(0, 0, innerR * 0.78, Math.PI, 0, true);

    const innerArchRing = new THREE.ExtrudeGeometry(innerRingShape, {
      depth: 0.16,
      curveSegments: 40,
    });

    const vestShape = new THREE.Shape();
    vestShape.moveTo(-innerR - 0.02, -2.76);
    vestShape.lineTo(-innerR - 0.02, 0);
    vestShape.absarc(0, 0, innerR + 0.02, Math.PI, 0, true);
    vestShape.lineTo(innerR + 0.02, -2.76);
    vestShape.closePath();

    const vestibule = new THREE.ShapeGeometry(vestShape, 48);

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
      innerArchRingGeo: innerArchRing,
      vestibuleGeo: vestibule,
    };
  }, [wallRadius, wallBayArc]);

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
      const targetOp = hovered ? 0.75 : 0.45;
      portalGlowMatRef.current.opacity +=
        (targetOp - portalGlowMatRef.current.opacity) * (1 - Math.exp(-dt * 10));
    }
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.65, 1.05), 1.62);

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
      {/* Symmetric Outer Bay Boundary Travertine Pilasters */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.32, 3.56, 0.24]} />
            <meshStandardMaterial color="#BFA988" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.98, 0.075]}>
            <boxGeometry args={[0.48, 0.11, 0.35]} />
            <meshStandardMaterial color="#D5C4A6" roughness={0.72} />
          </mesh>
          <mesh position={[0, -1.99, 0.08]}>
            <boxGeometry args={[0.50, 0.12, 0.36]} />
            <meshStandardMaterial color="#917B5B" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Flanking Travertine Masonry Wall Returns & Engraved Gallery Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 3.92, 0.24]} />
            <meshStandardMaterial color="#C6B394" roughness={0.84} />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.04, 0.132]}>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.14, 0.92, 0.028]} />
                <meshStandardMaterial color="#D8C8AC" roughness={0.76} />
              </mesh>
              <mesh position={[0, 0, 0.017]}>
                <planeGeometry args={[plaqueWidth, 0.78]} />
                <meshStandardMaterial color="#2D2218" roughness={0.62} />
              </mesh>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.21, 0.022]}
                fontSize={0.042}
                letterSpacing={0.12}
                color="#D4C09C"
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.01, 0.022]}
                fontSize={0.068}
                color="#F7EDE0"
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.16}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, -0.21, 0.022]}
                fontSize={0.048}
                color="#E4D2B0"
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Left & Right Travertine Archway Piers */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, 0.06]}>
          <mesh position={[0, -0.62, 0]}>
            <boxGeometry args={[0.4, 2.68, 0.44]} />
            <meshStandardMaterial color="#C6B394" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.74, 0.02]}>
            <boxGeometry args={[0.48, 0.11, 0.52]} />
            <meshStandardMaterial color="#D8C8AC" roughness={0.74} />
          </mesh>
          <mesh position={[0, -1.96, 0.02]}>
            <boxGeometry args={[0.5, 0.16, 0.54]} />
            <meshStandardMaterial color="#917B5B" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Stone Arch Spandrel, Archivolt & Recessed Portal */}
      <group position={[0, 0.76, -0.12]}>
        <mesh geometry={spandrelGeo}>
          <meshStandardMaterial color="#C6B394" roughness={0.82} />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshStandardMaterial color="#D8C8AC" roughness={0.75} />
        </mesh>

        <mesh position={[0, 0.87, 0.21]}>
          <boxGeometry args={[0.19, 0.24, 0.48]} />
          <meshStandardMaterial color="#E2D3B8" roughness={0.72} />
        </mesh>

        <mesh position={[0, 1.12, 0.20]}>
          <boxGeometry args={[2.46, 0.1, 0.52]} />
          <meshStandardMaterial color="#D8C8AC" roughness={0.74} />
        </mesh>

        {/* Recessed 3D Perspective Portal */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial color="#6B5A46" />
        </mesh>
        <mesh geometry={innerArchRingGeo} position={[0, 0, -0.015]}>
          <meshStandardMaterial color="#8A765E" roughness={0.8} />
        </mesh>
        <mesh position={[0, -0.92, -0.01]}>
          <planeGeometry args={[1.18, 2.1]} />
          <meshBasicMaterial color="#C9B799" />
        </mesh>
        <mesh position={[0, -0.35, -0.005]}>
          <planeGeometry args={[1.12, 1.45]} />
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#FFF5E0"
            transparent
            opacity={0.45}
            depthWrite={false}
          />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.12, 0.47]}
          fontSize={0.05}
          color="#241B13"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      <mesh position={[0, -1.99, 0.08]}>
        <boxGeometry args={[1.64, 0.05, 0.46]} />
        <meshStandardMaterial color="#D8C8AC" roughness={0.78} />
      </mesh>
    </group>
  );
};