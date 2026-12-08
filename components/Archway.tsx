import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { createLimestoneMaps } from './classicalMaterials';

interface ArchwayProps {
  doorwayGlobalWall: number;
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
  nextRoomTitle: string;
  nextRoomEra: string;
  labelsVisible: boolean;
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
  onEnter,
}) => {
  const groupRef = useRef<THREE.Group>(null);

  const stoneMaps = useMemo(() => createLimestoneMaps(), []);
  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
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
      curveSegments: 64,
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
      curveSegments: 64,
    });

    const vestShape = new THREE.Shape();
    vestShape.moveTo(-innerR - 0.02, -2.76);
    vestShape.lineTo(-innerR - 0.02, 0);
    vestShape.absarc(0, 0, innerR + 0.02, Math.PI, 0, true);
    vestShape.lineTo(innerR + 0.02, -2.76);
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
      vestibuleGeo: vestibule,
    };
  }, [wallRadius, wallBayArc]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const wallOffset = doorwayGlobalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc;

    group.visible = Math.abs(wallOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.14;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.62, 1.04), 1.62);
  const plaqueHeight = 0.84;
  const wallPanelW = plaqueWidth + 0.16;
  const wallPanelH = 2.42;

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      {/* Outer Bay Boundary Travertine Pilasters */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, -0.02, 0.04]}>
            <boxGeometry args={[0.35, 3.52, 0.26]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.78} color="#F5ECDC" />
          </mesh>
          <mesh position={[0, 1.88, 0.065]}>
            <boxGeometry args={[0.45, 0.11, 0.34]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#FBF4E8" roughness={0.74} />
          </mesh>
          <mesh position={[0, -1.96, 0.075]}>
            <boxGeometry args={[0.48, 0.13, 0.36]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#D8C9B0" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Flanking Tone-on-Tone Travertine Wall Returns & Engraved Ivory-Bronze Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 3.92, 0.24]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              normalMap={stoneMaps.normalMap}
              normalScale={new THREE.Vector2(0.35, 0.35)}
              roughness={0.82}
              color="#F2E7D3"
            />
          </mesh>

          {/* Subtle recessed limestone boiserie panel (soft tone-on-tone, zero harsh dark box) */}
          <mesh position={[0, 0.04, 0.122]}>
            <boxGeometry args={[wallPanelW, wallPanelH, 0.008]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#E6D9C2" roughness={0.85} />
          </mesh>

          <mesh position={[0, 0.04 + wallPanelH * 0.5, 0.127]}>
            <boxGeometry args={[wallPanelW + 0.016, 0.014, 0.01]} />
            <meshStandardMaterial color="#C8B698" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.04 - wallPanelH * 0.5, 0.127]}>
            <boxGeometry args={[wallPanelW + 0.016, 0.014, 0.01]} />
            <meshStandardMaterial color="#C8B698" roughness={0.72} />
          </mesh>
          <mesh position={[-wallPanelW * 0.5, 0.04, 0.127]}>
            <boxGeometry args={[0.014, wallPanelH, 0.01]} />
            <meshStandardMaterial color="#C8B698" roughness={0.72} />
          </mesh>
          <mesh position={[wallPanelW * 0.5, 0.04, 0.127]}>
            <boxGeometry args={[0.014, wallPanelH, 0.01]} />
            <meshStandardMaterial color="#C8B698" roughness={0.72} />
          </mesh>

          {/* Engraved Warm-Parchment & Antique-Bronze Gallery Plaque on right-hand return */}
          {side === 1 && (
            <group position={[0, 0.05, 0.136]}>
              {/* Burnished bronze-walnut outer frame */}
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.1, plaqueHeight + 0.1, 0.022]} />
                <meshStandardMaterial color="#5A452E" roughness={0.52} metalness={0.28} />
              </mesh>

              {/* Warm ivory-parchment plaque face */}
              <mesh position={[0, 0, 0.013]}>
                <planeGeometry args={[plaqueWidth, plaqueHeight]} />
                <meshBasicMaterial color="#FAF3E6" toneMapped={false} />
              </mesh>

              {/* Antique-gold inner border rule */}
              <mesh position={[0, plaqueHeight * 0.5 - 0.036, 0.016]}>
                <planeGeometry args={[plaqueWidth - 0.06, 0.006]} />
                <meshBasicMaterial color="#B5965C" toneMapped={false} />
              </mesh>
              <mesh position={[0, -plaqueHeight * 0.5 + 0.036, 0.016]}>
                <planeGeometry args={[plaqueWidth - 0.06, 0.006]} />
                <meshBasicMaterial color="#B5965C" toneMapped={false} />
              </mesh>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.23, 0.02]}
                fontSize={0.042}
                letterSpacing={0.14}
                color="#786348"
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.02, 0.02]}
                fontSize={0.068}
                color="#241A11"
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.16}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, -0.23, 0.02]}
                fontSize={0.05}
                color="#5C4B38"
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Left & Right Travertine Archway Piers with Champagne-Gilt Astragal */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, 0.06]}>
          <mesh position={[0, -0.62, 0]}>
            <boxGeometry args={[0.4, 2.68, 0.52]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.78} color="#F5ECDC" />
          </mesh>
          <mesh position={[0, 0.72, 0.015]}>
            <boxGeometry args={[0.48, 0.095, 0.58]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#FBF4E8" roughness={0.74} />
          </mesh>
          <mesh position={[0, 0.665, 0.015]}>
            <boxGeometry args={[0.44, 0.022, 0.54]} />
            <meshStandardMaterial color="#B89860" roughness={0.45} metalness={0.38} />
          </mesh>
          <mesh position={[0, -1.96, 0.015]}>
            <boxGeometry args={[0.50, 0.15, 0.60]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#D8C9B0" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Travertine Arch Spandrel, Molded Archivolt & Keystone */}
      <group position={[0, 0.76, -0.14]}>
        <mesh geometry={spandrelGeo}>
          <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.8} color="#F3E8D4" />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.74} color="#FBF4E8" />
        </mesh>

        <mesh position={[0, 0.87, 0.23]}>
          <boxGeometry args={[0.19, 0.24, 0.50]} />
          <meshStandardMaterial map={stoneMaps.albedoMap} color="#FFF9EE" roughness={0.72} />
        </mesh>

        <mesh position={[0, 1.07, 0.21]}>
          <boxGeometry args={[2.46, 0.022, 0.52]} />
          <meshStandardMaterial color="#B89860" roughness={0.45} metalness={0.38} />
        </mesh>
        <mesh position={[0, 1.13, 0.22]}>
          <boxGeometry args={[2.52, 0.095, 0.56]} />
          <meshStandardMaterial map={stoneMaps.albedoMap} color="#FBF4E8" roughness={0.74} />
        </mesh>

        {/* Deep Architectural Jamb Shadow & Sunlit Adjoining Gallery Corridor */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial color="#6B5844" />
        </mesh>
        <mesh position={[0, -0.82, -0.015]}>
          <planeGeometry args={[1.28, 2.15]} />
          <meshBasicMaterial color="#DFD0B6" />
        </mesh>
        <mesh position={[0, -0.22, -0.01]}>
          <planeGeometry args={[1.18, 1.25]} />
          <meshBasicMaterial color="#FFF7E8" transparent opacity={0.62} depthWrite={false} />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.13, 0.51]}
          fontSize={0.05}
          color="#261C14"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Honed Travertine & Bronze Threshold Step */}
      <mesh position={[0, -1.99, 0.06]}>
        <boxGeometry args={[1.64, 0.045, 0.50]} />
        <meshStandardMaterial color="#8A7254" roughness={0.76} />
      </mesh>
    </group>
  );
};