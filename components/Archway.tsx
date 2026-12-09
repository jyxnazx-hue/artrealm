import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { createMarblePilasterMaps } from './classicalMaterials';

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

  const marbleMaps = useMemo(() => createMarblePilasterMaps(), []);
  useEffect(() => {
    return () => marbleMaps.dispose();
  }, [marbleMaps]);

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
      depth: 0.38,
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
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.016,
      bevelSegments: 2,
      curveSegments: 64,
    });

    const innerRingShape = new THREE.Shape();
    innerRingShape.moveTo(innerR * 0.78, 0);
    innerRingShape.lineTo(innerR, 0);
    innerRingShape.absarc(0, 0, innerR, 0, Math.PI, false);
    innerRingShape.lineTo(-innerR * 0.78, 0);
    innerRingShape.absarc(0, 0, innerR * 0.78, Math.PI, 0, true);

    const innerArchRing = new THREE.ExtrudeGeometry(innerRingShape, {
      depth: 0.16,
      curveSegments: 48,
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
      const targetOp = hovered ? 0.82 : 0.52;
      portalGlowMatRef.current.opacity +=
        (targetOp - portalGlowMatRef.current.opacity) * (1 - Math.exp(-dt * 10));
    }
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.64, 1.04), 1.58);
  const plaqueHeight = 0.82;
  const panelW = bayLayout.returnLen - 0.24;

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
      {/* Symmetric Fluted Cream-Veined Marble Pilasters (identical to Pillar.tsx) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, -0.02, 0.04]}>
            <boxGeometry args={[0.32, 3.48, 0.22]} />
            <meshStandardMaterial
              map={marbleMaps.albedoMap}
              normalMap={marbleMaps.normalMap}
              normalScale={new THREE.Vector2(0.4, 0.4)}
              roughness={0.74}
              color="#F3ECE0"
            />
          </mesh>
          {[-0.09, -0.03, 0.03, 0.09].map((fx, i) => (
            <mesh key={i} position={[fx, -0.02, 0.153]}>
              <boxGeometry args={[0.024, 3.08, 0.008]} />
              <meshStandardMaterial map={marbleMaps.albedoMap} color="#D4C5AE" roughness={0.82} />
            </mesh>
          ))}
          <mesh position={[0, 1.73, 0.05]}>
            <boxGeometry args={[0.36, 0.026, 0.25]} />
            <meshStandardMaterial color="#C8A662" roughness={0.38} metalness={0.62} />
          </mesh>
          <mesh position={[0, 1.81, 0.06]}>
            <boxGeometry args={[0.42, 0.11, 0.29]} />
            <meshStandardMaterial color="#DFC078" roughness={0.36} metalness={0.65} />
          </mesh>
          <mesh position={[0, 1.92, 0.07]}>
            <boxGeometry args={[0.48, 0.10, 0.34]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#F7F0E4" roughness={0.72} />
          </mesh>
          <mesh position={[0, -1.78, 0.05]}>
            <boxGeometry args={[0.37, 0.07, 0.26]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#EAE0CE" roughness={0.76} />
          </mesh>
          <mesh position={[0, -1.87, 0.06]}>
            <boxGeometry args={[0.43, 0.10, 0.30]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#D8C2A2" roughness={0.8} />
          </mesh>
          <mesh position={[0, -1.97, 0.07]}>
            <boxGeometry args={[0.49, 0.11, 0.34]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#CBB494" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Flanking Mottled Cream-Plaster Wall Returns & Rose-Marble Dado (matches image_dfd024.jpg) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 3.92, 0.24]} />
            <meshStandardMaterial
              map={marbleMaps.albedoMap}
              normalMap={marbleMaps.normalMap}
              normalScale={new THREE.Vector2(0.35, 0.35)}
              roughness={0.82}
              color="#EDE3D2"
            />
          </mesh>

          {/* Cream & Rose-Sienna Marble Wainscoting Dado matching main gallery walls */}
          <mesh position={[0, -1.68, 0.123]}>
            <boxGeometry args={[bayLayout.returnLen + 0.04, 0.48, 0.01]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#E5D9C4" roughness={0.78} />
          </mesh>
          <mesh position={[0, -1.68, 0.13]}>
            <planeGeometry args={[panelW, 0.34]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#DEC8AB" roughness={0.76} />
          </mesh>

          {/* Engraved Ivory-Parchment & Antique-Gold Gallery Plaque on right return */}
          {side === 1 && (
            <group position={[0, 0.20, 0.136]}>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.08, plaqueHeight + 0.08, 0.018]} />
                <meshStandardMaterial color="#C8A662" roughness={0.42} metalness={0.48} />
              </mesh>

              <mesh position={[0, 0, 0.011]}>
                <planeGeometry args={[plaqueWidth, plaqueHeight]} />
                <meshBasicMaterial color="#FBF4E8" toneMapped={false} />
              </mesh>

              <mesh position={[0, plaqueHeight * 0.5 - 0.036, 0.014]}>
                <planeGeometry args={[plaqueWidth - 0.06, 0.005]} />
                <meshBasicMaterial color="#C8A662" toneMapped={false} />
              </mesh>
              <mesh position={[0, -plaqueHeight * 0.5 + 0.036, 0.014]}>
                <planeGeometry args={[plaqueWidth - 0.06, 0.005]} />
                <meshBasicMaterial color="#C8A662" toneMapped={false} />
              </mesh>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.22, 0.018]}
                fontSize={0.04}
                letterSpacing={0.14}
                color="#786348"
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, 0.01, 0.018]}
                fontSize={0.064}
                color="#241A11"
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.14}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                font={SERIF_FONT_URL}
                position={[0, -0.22, 0.018]}
                fontSize={0.046}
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

      {/* Left & Right Cream-Veined Marble Archway Piers with Antique-Gold Capitals */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, 0.05]}>
          <mesh position={[0, -0.62, 0]}>
            <boxGeometry args={[0.4, 2.68, 0.52]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} roughness={0.74} color="#F1EAE0" />
          </mesh>
          <mesh position={[0, 0.72, 0.015]}>
            <boxGeometry args={[0.48, 0.09, 0.58]} />
            <meshStandardMaterial color="#DFC078" roughness={0.36} metalness={0.62} />
          </mesh>
          <mesh position={[0, -1.92, 0.015]}>
            <boxGeometry args={[0.48, 0.18, 0.58]} />
            <meshStandardMaterial map={marbleMaps.albedoMap} color="#D8C2A2" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Marble Arch Spandrel, Carved Keystone & Sunlit Portal */}
      <group position={[0, 0.76, -0.15]}>
        <mesh geometry={spandrelGeo}>
          <meshStandardMaterial map={marbleMaps.albedoMap} roughness={0.78} color="#EDE3D2" />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshStandardMaterial map={marbleMaps.albedoMap} roughness={0.74} color="#F7F0E4" />
        </mesh>

        {/* Burnished Gold Keystone */}
        <mesh position={[0, 0.87, 0.23]}>
          <boxGeometry args={[0.18, 0.22, 0.50]} />
          <meshStandardMaterial color="#DFC078" roughness={0.36} metalness={0.62} />
        </mesh>

        {/* Carved Cream-Limestone Entablature Header */}
        <mesh position={[0, 1.13, 0.22]}>
          <boxGeometry args={[2.52, 0.12, 0.54]} />
          <meshStandardMaterial map={marbleMaps.albedoMap} color="#EFE6D6" roughness={0.74} />
        </mesh>

        {/* Recessed 3D Perspective Portal */}
        <mesh geometry={vestibuleGeo} position={[0, 0, 0.01]}>
          <meshBasicMaterial color="#4A3B2C" />
        </mesh>
        <mesh geometry={innerArchRingGeo} position={[0, 0, 0.02]}>
          <meshStandardMaterial color="#8A765E" roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.92, 0.03]}>
          <planeGeometry args={[1.18, 2.1]} />
          <meshBasicMaterial color="#DFD3BE" />
        </mesh>
        <mesh position={[0, -0.35, 0.035]}>
          <planeGeometry args={[1.12, 1.45]} />
          <meshBasicMaterial
            ref={portalGlowMatRef}
            color="#FFF7E6"
            transparent
            opacity={0.52}
            depthWrite={false}
          />
        </mesh>

        <Text
          font={SERIF_FONT_URL}
          position={[0, 1.13, 0.51]}
          fontSize={0.048}
          color="#261C14"
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Veined Marble Threshold Step */}
      <mesh position={[0, -1.99, 0.06]}>
        <boxGeometry args={[1.64, 0.045, 0.52]} />
        <meshStandardMaterial map={marbleMaps.albedoMap} color="#DFD0B5" roughness={0.78} />
      </mesh>
    </group>
  );
};