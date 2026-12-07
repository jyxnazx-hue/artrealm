import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { createTravertineStoneMaps } from './classicalMaterials';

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
  labelsVisible,
  onEnter,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const lintelTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const plaqueEyebrowRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const plaqueTitleRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const plaqueEraRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  const stoneMaps = useMemo(() => createTravertineStoneMaps(), []);
  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  const {
    bayLayout,
    spandrelGeo,
    archivoltGeo,
    vestibuleGeo,
  } = useMemo(() => {
    const r = wallRadius - 0.12;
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
      depth: 0.3,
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
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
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

    const targetOp = labelsVisible ? 1 : 0;
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (lintelTextRef.current) lintelTextRef.current.fillOpacity = op;
    if (plaqueEyebrowRef.current) plaqueEyebrowRef.current.fillOpacity = op * 0.85;
    if (plaqueTitleRef.current) plaqueTitleRef.current.fillOpacity = op;
    if (plaqueEraRef.current) plaqueEraRef.current.fillOpacity = op * 0.9;
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.65, 1.05), 1.65);

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      {/* Symmetric Outer Bay Boundary Pale Limestone Pilasters */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, -0.02, 0.04]}>
            <boxGeometry args={[0.31, 3.52, 0.2]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              normalMap={stoneMaps.normalMap}
              normalScale={new THREE.Vector2(0.35, 0.35)}
              roughness={0.82}
              color="#EAE3D5"
            />
          </mesh>
          <mesh position={[0, 1.88, 0.06]}>
            <boxGeometry args={[0.42, 0.11, 0.28]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#F2ECE0"
              roughness={0.78}
            />
          </mesh>
          <mesh position={[0, -1.95, 0.065]}>
            <boxGeometry args={[0.45, 0.13, 0.30]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#D4CBB9"
              roughness={0.85}
            />
          </mesh>
        </group>
      ))}

      {/* Flanking Parisian Boiserie Wall Returns & Ivory-Champagne Gallery Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          {/* Pale plaster wall return */}
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 3.92, 0.2]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              normalMap={stoneMaps.normalMap}
              normalScale={new THREE.Vector2(0.32, 0.32)}
              roughness={0.85}
              color="#EAE2D3"
            />
          </mesh>

          {/* Subtle French salon boiserie panel molding on both returns */}
          <mesh position={[0, 0.04, 0.104]}>
            <planeGeometry args={[plaqueWidth + 0.16, 2.5]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              normalMap={stoneMaps.normalMap}
              normalScale={new THREE.Vector2(0.3, 0.3)}
              roughness={0.86}
              color="#E1D8C8"
            />
          </mesh>
          <mesh position={[0, 0.04, 0.106]}>
            <planeGeometry args={[plaqueWidth + 0.12, 2.44]} />
            <meshBasicMaterial color="#C8B48A" wireframe />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.04, 0.115]}>
              {/* Carved limestone outer frame */}
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.12, 0.94, 0.024]} />
                <meshStandardMaterial
                  map={stoneMaps.albedoMap}
                  color="#F2ECE0"
                  roughness={0.78}
                />
              </mesh>

              {/* Soft warm-ivory gallery plaque face (airy Salon aesthetic) */}
              <mesh position={[0, 0, 0.015]}>
                <planeGeometry args={[plaqueWidth, 0.80]} />
                <meshStandardMaterial color="#F8F3E8" roughness={0.72} />
              </mesh>

              {/* Delicate antique champagne-gilt inner rule */}
              <mesh position={[0, 0, 0.018]}>
                <planeGeometry args={[plaqueWidth - 0.08, 0.72]} />
                <meshBasicMaterial color="#C2AB7E" wireframe />
              </mesh>

              <Text
                ref={plaqueEyebrowRef}
                font={SERIF_FONT_URL}
                position={[0, 0.21, 0.022]}
                fontSize={0.042}
                letterSpacing={0.14}
                color="#7D6C55"
                fillOpacity={labelsVisible ? 0.85 : 0}
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                ref={plaqueTitleRef}
                font={SERIF_FONT_URL}
                position={[0, 0.02, 0.022]}
                fontSize={0.070}
                color="#2B2219"
                fillOpacity={labelsVisible ? 1 : 0}
                anchorX="center"
                anchorY="middle"
                maxWidth={plaqueWidth - 0.16}
                textAlign="center"
              >
                {gallerySubtitle}
              </Text>

              <Text
                ref={plaqueEraRef}
                font={SERIF_FONT_URL}
                position={[0, -0.21, 0.022]}
                fontSize={0.050}
                color="#685844"
                fillOpacity={labelsVisible ? 0.9 : 0}
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Left & Right Pale Limestone Archway Piers with Champagne-Gilt Impost Trim */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, 0.07]}>
          <mesh position={[0, -0.62, 0]}>
            <boxGeometry args={[0.38, 2.68, 0.38]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              normalMap={stoneMaps.normalMap}
              normalScale={new THREE.Vector2(0.35, 0.35)}
              roughness={0.82}
              color="#ECE5D7"
            />
          </mesh>
          <mesh position={[0, 0.72, 0.015]}>
            <boxGeometry args={[0.45, 0.09, 0.45]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#F3EDE1"
              roughness={0.78}
            />
          </mesh>
          <mesh position={[0, 0.67, 0.015]}>
            <boxGeometry args={[0.42, 0.02, 0.42]} />
            <meshStandardMaterial color="#C8B48A" roughness={0.48} metalness={0.35} />
          </mesh>
          <mesh position={[0, -1.96, 0.015]}>
            <boxGeometry args={[0.47, 0.15, 0.47]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              color="#D4CBB9"
              roughness={0.85}
            />
          </mesh>
        </group>
      ))}

      {/* Semicircular Pale Limestone Arch Spandrel, Molded Archivolt & Rococo Keystone */}
      <group position={[0, 0.76, -0.08]}>
        <mesh geometry={spandrelGeo}>
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            normalMap={stoneMaps.normalMap}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            roughness={0.82}
            color="#E8E1D3"
          />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            normalMap={stoneMaps.normalMap}
            normalScale={new THREE.Vector2(0.3, 0.3)}
            roughness={0.78}
            color="#F2ECE0"
          />
        </mesh>

        {/* Sculpted Rococo Cartouche Keystone */}
        <mesh position={[0, 0.86, 0.18]}>
          <boxGeometry args={[0.17, 0.22, 0.42]} />
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            color="#F5EFE4"
            roughness={0.76}
          />
        </mesh>

        {/* Upper Entablature Cornice capping the Archway */}
        <mesh position={[0, 1.10, 0.17]}>
          <boxGeometry args={[2.44, 0.09, 0.46]} />
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            color="#F2ECE0"
            roughness={0.78}
          />
        </mesh>

        {/* Sunlit adjoining Salon vestibule reveal inside the semicircular arch */}
        <mesh geometry={vestibuleGeo} position={[0, 0, -0.03]}>
          <meshBasicMaterial color="#DCD3C3" />
        </mesh>
        <mesh geometry={vestibuleGeo} position={[0, 0, -0.025]}>
          <meshBasicMaterial color="#F7F1E5" transparent opacity={0.45} depthWrite={false} />
        </mesh>

        <Text
          ref={lintelTextRef}
          font={SERIF_FONT_URL}
          position={[0, 1.10, 0.41]}
          fontSize={0.050}
          color="#2B2219"
          fillOpacity={labelsVisible ? 1 : 0}
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      {/* Pale limestone threshold step */}
      <mesh position={[0, -1.99, 0.06]}>
        <boxGeometry args={[1.64, 0.04, 0.40]} />
        <meshStandardMaterial map={stoneMaps.albedoMap} color="#EFE9DD" roughness={0.8} />
      </mesh>
    </group>
  );
};