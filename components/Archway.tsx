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

  const revealDepth = 0.65;
  const wallHeight = 3.92;

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
    barrelSoffitGeo,
    vestibuleGeo,
  } = useMemo(() => {
    const r = wallRadius - 0.045;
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
    const spandrelTop = 1.16;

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
    vestShape.moveTo(-innerR - 0.01, -2.74);
    vestShape.lineTo(-innerR - 0.01, 0);
    vestShape.absarc(0, 0, innerR + 0.01, Math.PI, 0, true);
    vestShape.lineTo(innerR + 0.01, -2.74);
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

    const r = wallRadius - 0.045;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.48;
    group.rotation.y = -theta;

    if (portalGlowMatRef.current) {
      const targetOp = hovered ? 1.0 : 0.94;
      portalGlowMatRef.current.opacity +=
        (targetOp - portalGlowMatRef.current.opacity) * (1 - Math.exp(-dt * 10));
    }
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.56, 0.88), 1.32);
  const plaqueHeight = 0.62;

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
      {/* Boundary Pillars matching Pillar.tsx */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0.07, 0.045]}>
            <boxGeometry args={[0.20, 3.34, 0.09]} />
            <meshBasicMaterial color="#725F48" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.750, 0.052]}>
            <boxGeometry args={[0.23, 0.022, 0.11]} />
            <meshBasicMaterial color="#927A5C" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.792, 0.056]}>
            <boxGeometry args={[0.25, 0.060, 0.12]} />
            <meshBasicMaterial color="#806B51" toneMapped={false} />
          </mesh>
          <mesh position={[0, 1.8975, 0.062]}>
            <boxGeometry args={[0.29, 0.125, 0.14]} />
            <meshBasicMaterial color="#63523E" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.615, 0.054]}>
            <boxGeometry args={[0.24, 0.044, 0.115]} />
            <meshBasicMaterial color="#806B51" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.743, 0.056]}>
            <boxGeometry args={[0.26, 0.214, 0.12]} />
            <meshBasicMaterial color="#4C3E2D" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.905, 0.062]}>
            <boxGeometry args={[0.30, 0.110, 0.14]} />
            <meshBasicMaterial color="#3D3224" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Flanking Wall Returns (#5A4B38 / #725F48 monotone family) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`} position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]} rotation={[0, side * bayLayout.returnYaw, 0]} > <mesh position={[0, 0, -0.04]}> <boxGeometry args={[bayLayout.returnLen + 0.12, wallHeight, 0.16]} /> <meshBasicMaterial color="#5A4B38" toneMapped={false} /> </mesh> <mesh position={[0, 1.8975, 0.048]}> <boxGeometry args={[bayLayout.returnLen + 0.12, 0.125, 0.05]} /> <meshBasicMaterial color="#806B51" toneMapped={false} /> </mesh> <mesh position={[0, 1.821, 0.050]}> <boxGeometry args={[bayLayout.returnLen + 0.12, 0.014, 0.03]} /> <meshBasicMaterial color="#C6AC89" toneMapped={false} /> </mesh>  <mesh position={[0, -1.7875, 0.042]}> <planeGeometry args={[bayLayout.returnLen + 0.08, 0.345]} /> <meshBasicMaterial color="#5A4B38" toneMapped={false} /> </mesh> <mesh position={[0, -1.615, 0.046]}> <boxGeometry args={[bayLayout.returnLen + 0.08, 0.044, 0.03]} /> <meshBasicMaterial color="#725F48" toneMapped={false} /> </mesh> <mesh position={[0, -1.905, 0.044]}> <planeGeometry args={[bayLayout.returnLen + 0.08, 0.110]} /> <meshBasicMaterial color="#3D3224" toneMapped={false} /> </mesh>  {side === 1 && ( <group position={[0, 0.2, 0.056]}> <mesh position={[0.01, -0.012, -0.002]}> <planeGeometry args={[plaqueWidth + 0.04, plaqueHeight + 0.04]} /> <meshBasicMaterial color="#3D3224" transparent opacity={0.28} depthWrite={false} /> </mesh> <mesh position={[0, 0, 0]}> <boxGeometry args={[plaqueWidth + 0.032, plaqueHeight + 0.032, 0.016]} /> <meshBasicMaterial color="#4C3E2D" toneMapped={false} /> </mesh> <mesh position={[0, 0, 0.009]}> <planeGeometry args={[plaqueWidth + 0.01, plaqueHeight + 0.01]} /> <meshBasicMaterial color="#927A5C" toneMapped={false} /> </mesh> <mesh position={[0, 0, 0.011]}> <planeGeometry args={[plaqueWidth, plaqueHeight]} /> <meshBasicMaterial color="#EFE3CC" toneMapped={false} /> </mesh>  <Text font={SERIF_FONT_URL} position={[0, 0.155, 0.015]} fontSize={0.034} letterSpacing={0.14} color="#725F48" anchorX="center" anchorY="middle" > {galleryCode.toUpperCase()} </Text> <Text font={SERIF_FONT_URL} position={[0, 0.0, 0.015]} fontSize={0.05} color="#3D3224" anchorX="center" anchorY="middle" maxWidth={plaqueWidth - 0.12} textAlign="center" > {gallerySubtitle} </Text> <Text font={SERIF_FONT_URL} position={[0, -0.155, 0.015]} fontSize={0.036} color="#5A4B38" anchorX="center" anchorY="middle" > {nextRoomEra} </Text> </group> )} </group> ))}  {/* Archway Piers */} {([-1, 1] as const).map((side) => ( <group key={`arch-pier-${side}`} position={[side * 0.98, 0, -0.14]}>
          <mesh position={[0, -0.60, 0]}>
            <boxGeometry args={[0.38, 2.72, revealDepth]} />
            <meshBasicMaterial color="#725F48" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.44, 0.09, revealDepth + 0.05]} />
            <meshBasicMaterial color="#806B51" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.89, 0]}>
            <boxGeometry args={[0.44, 0.14, revealDepth + 0.05]} />
            <meshBasicMaterial color="#3D3224" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Arch Surround & Warm Sunlit Next Room */}
      <group position={[0, 0.78, 0.02]}>
        <mesh geometry={spandrelGeo}>
          <meshBasicMaterial color="#725F48" toneMapped={false} />
        </mesh>
        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial color="#806B51" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.86, 0.10]}>
          <boxGeometry args={[0.16, 0.20, 0.24]} />
          <meshBasicMaterial color="#927A5C" toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.14, 0.04]}>
          <boxGeometry args={[2.44, 0.12, 0.30]} />
          <meshBasicMaterial color="#806B51" toneMapped={false} />
        </mesh>
        <mesh geometry={barrelSoffitGeo} position={[0, 0, -revealDepth * 0.5 + 0.14]}>
          <meshBasicMaterial color="#5A4B38" side={THREE.BackSide} toneMapped={false} />
        </mesh>
        <mesh geometry={vestibuleGeo} position={[0, 0, -revealDepth + 0.14]}>
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#C6AC89"
            transparent
            opacity={0.94}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -2.72, -revealDepth * 0.5 + 0.14]}>
          <boxGeometry args={[1.56, 0.04, revealDepth]} />
          <meshBasicMaterial color="#927A5C" toneMapped={false} />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.14, 0.20]}
          fontSize={0.042}
          color="#EFE3CC"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} ·${nextRoomEra}`}
        </Text>
      </group>

      {/* Threshold Step */}
      <mesh position={[0, -1.94, -0.08]}>
        <boxGeometry args={[1.60, 0.05, revealDepth + 0.05]} />
        <meshBasicMaterial color="#63523E" toneMapped={false} />
      </mesh>
    </group>
  );
};
