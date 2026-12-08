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
  labelsVisible,
  onEnter,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const lintelTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const plaqueEyebrowRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const plaqueTitleRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const plaqueEraRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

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

    const targetOp = labelsVisible ? 1 : 0;
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (lintelTextRef.current) lintelTextRef.current.fillOpacity = op;
    if (plaqueEyebrowRef.current) plaqueEyebrowRef.current.fillOpacity = op * 0.88;
    if (plaqueTitleRef.current) plaqueTitleRef.current.fillOpacity = op;
    if (plaqueEraRef.current) plaqueEraRef.current.fillOpacity = op * 0.92;
  });

  const [galleryCode, gallerySubtitle] = nextRoomTitle.includes('·')
    ? nextRoomTitle.split('·').map((s) => s.trim())
    : ['Next Gallery', nextRoomTitle];

  const plaqueWidth = Math.min(Math.max(bayLayout.returnLen - 0.58, 1.08), 1.66);
  const plaqueHeight = 0.86;
  const wallPanelW = plaqueWidth + 0.18;
  const wallPanelH = 2.48;

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onEnter();
      }}
    >
      {/* Outer Bay Boundary Pilasters */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, -0.02, 0.04]}>
            <boxGeometry args={[0.34, 3.52, 0.26]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              roughness={0.82}
              color="#E6DBC8"
            />
          </mesh>
          <mesh position={[0, 1.88, 0.065]}>
            <boxGeometry args={[0.44, 0.11, 0.34]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#EFE6D6" roughness={0.78} />
          </mesh>
          <mesh position={[0, -1.96, 0.075]}>
            <boxGeometry args={[0.48, 0.13, 0.36]} />
            <meshStandardMaterial color="#3E2E20" roughness={0.72} />
          </mesh>
        </group>
      ))}

      {/* Flanking Cream-Limestone Wall Returns with 3D Beveled Boiserie & Espresso-Bronze Plaque */}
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
              normalScale={new THREE.Vector2(0.3, 0.3)}
              roughness={0.85}
              color="#E4D8C4"
            />
          </mesh>

          <mesh position={[0, 0.04, 0.123]}>
            <boxGeometry args={[wallPanelW, wallPanelH, 0.008]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#D6C7B0" roughness={0.88} />
          </mesh>

          <mesh position={[0, 0.04 + wallPanelH * 0.5, 0.129]}>
            <boxGeometry args={[wallPanelW + 0.02, 0.018, 0.014]} />
            <meshStandardMaterial color="#54402E" roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.04 - wallPanelH * 0.5, 0.129]}>
            <boxGeometry args={[wallPanelW + 0.02, 0.018, 0.014]} />
            <meshStandardMaterial color="#54402E" roughness={0.62} />
          </mesh>
          <mesh position={[-wallPanelW * 0.5, 0.04, 0.129]}>
            <boxGeometry args={[0.018, wallPanelH, 0.014]} />
            <meshStandardMaterial color="#54402E" roughness={0.62} />
          </mesh>
          <mesh position={[wallPanelW * 0.5, 0.04, 0.129]}>
            <boxGeometry args={[0.018, wallPanelH, 0.014]} />
            <meshStandardMaterial color="#54402E" roughness={0.62} />
          </mesh>

          {side === 1 && (
            <group position={[0, 0.05, 0.138]}>
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.14, plaqueHeight + 0.14, 0.028]} />
                <meshStandardMaterial map={stoneMaps.albedoMap} color="#EFE6D6" roughness={0.76} />
              </mesh>

              <mesh position={[0, 0, 0.016]}>
                <boxGeometry args={[plaqueWidth, plaqueHeight, 0.01]} />
                <meshStandardMaterial color="#2C2016" roughness={0.55} metalness={0.14} />
              </mesh>

              <mesh position={[0, plaqueHeight * 0.5 - 0.035, 0.023]}>
                <boxGeometry args={[plaqueWidth - 0.06, 0.008, 0.006]} />
                <meshBasicMaterial color="#C8AE7E" />
              </mesh>
              <mesh position={[0, -plaqueHeight * 0.5 + 0.035, 0.023]}>
                <boxGeometry args={[plaqueWidth - 0.06, 0.008, 0.006]} />
                <meshBasicMaterial color="#C8AE7E" />
              </mesh>
              <mesh position={[-(plaqueWidth * 0.5 - 0.035), 0, 0.023]}>
                <boxGeometry args={[0.008, plaqueHeight - 0.06, 0.006]} />
                <meshBasicMaterial color="#C8AE7E" />
              </mesh>
              <mesh position={[plaqueWidth * 0.5 - 0.035, 0, 0.023]}>
                <boxGeometry args={[0.008, plaqueHeight - 0.06, 0.006]} />
                <meshBasicMaterial color="#C8AE7E" />
              </mesh>

              <Text
                ref={plaqueEyebrowRef}
                font={SERIF_FONT_URL}
                position={[0, 0.23, 0.028]}
                fontSize={0.044}
                letterSpacing={0.14}
                color="#D6BF96"
                fillOpacity={labelsVisible ? 0.88 : 0}
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                ref={plaqueTitleRef}
                font={SERIF_FONT_URL}
                position={[0, 0.02, 0.028]}
                fontSize={0.072}
                color="#FBF4E8"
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
                position={[0, -0.23, 0.028]}
                fontSize={0.052}
                color="#E5D1AE"
                fillOpacity={labelsVisible ? 0.92 : 0}
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          )}
        </group>
      ))}

      {/* Left & Right Monumental Archway Piers */}
      {([-1, 1] as const).map((side) => (
        <group key={`arch-pier-${side}`} position={[side * 0.98, 0, 0.06]}>
          <mesh position={[0, -0.62, 0]}>
            <boxGeometry args={[0.4, 2.68, 0.52]} />
            <meshStandardMaterial
              map={stoneMaps.albedoMap}
              roughness={0.8}
              color="#E7DCC8"
            />
          </mesh>
          <mesh position={[0, 0.72, 0.015]}>
            <boxGeometry args={[0.48, 0.095, 0.58]} />
            <meshStandardMaterial map={stoneMaps.albedoMap} color="#F2E9D8" roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.665, 0.015]}>
            <boxGeometry args={[0.44, 0.024, 0.54]} />
            <meshStandardMaterial color="#3E2E20" roughness={0.58} />
          </mesh>
          <mesh position={[0, -1.96, 0.015]}>
            <boxGeometry args={[0.50, 0.15, 0.60]} />
            <meshStandardMaterial color="#3E2E20" roughness={0.72} />
          </mesh>
        </group>
      ))}

      {/* Semicircular Limestone Arch Spandrel, Molded Archivolt & Keystone */}
      <group position={[0, 0.76, -0.14]}>
        <mesh geometry={spandrelGeo}>
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            roughness={0.82}
            color="#E4D8C4"
          />
        </mesh>

        <mesh geometry={archivoltGeo} position={[0, 0, -0.02]}>
          <meshStandardMaterial
            map={stoneMaps.albedoMap}
            roughness={0.76}
            color="#F1E8D6"
          />
        </mesh>

        <mesh position={[0, 0.87, 0.23]}>
          <boxGeometry args={[0.19, 0.24, 0.50]} />
          <meshStandardMaterial map={stoneMaps.albedoMap} color="#F6EFE2" roughness={0.74} />
        </mesh>

        <mesh position={[0, 1.07, 0.21]}>
          <boxGeometry args={[2.46, 0.026, 0.52]} />
          <meshStandardMaterial color="#3E2E20" roughness={0.58} />
        </mesh>
        <mesh position={[0, 1.13, 0.22]}>
          <boxGeometry args={[2.52, 0.095, 0.56]} />
          <meshStandardMaterial map={stoneMaps.albedoMap} color="#F2E9D8" roughness={0.75} />
        </mesh>

        <mesh geometry={vestibuleGeo} position={[0, 0, -0.02]}>
          <meshBasicMaterial color="#544434" />
        </mesh>
        <mesh position={[0, -0.78, -0.015]}>
          <planeGeometry args={[1.32, 2.2]} />
          <meshBasicMaterial color="#D8C8AE" />
        </mesh>
        <mesh position={[0, -0.25, -0.01]}>
          <planeGeometry args={[1.24, 1.3]} />
          <meshBasicMaterial color="#F7EFE0" transparent opacity={0.55} depthWrite={false} />
        </mesh>

        <Text
          ref={lintelTextRef}
          font={SERIF_FONT_URL}
          position={[0, 1.13, 0.51]}
          fontSize={0.052}
          color="#261C14"
          fillOpacity={labelsVisible ? 1 : 0}
          anchorX="center"
          anchorY="middle"
        >
          {`${nextRoomTitle} · ${nextRoomEra}`}
        </Text>
      </group>

      <mesh position={[0, -1.99, 0.06]}>
        <boxGeometry args={[1.64, 0.045, 0.50]} />
        <meshStandardMaterial color="#3E2E20" roughness={0.76} />
      </mesh>
    </group>
  );
};