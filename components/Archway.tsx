import React, { useMemo, useRef } from 'react';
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

  const bayLayout = useMemo(() => {
    const r = wallRadius - 0.12;
    const halfArc = wallBayArc * 0.5;
    const edgeX = Math.sin(halfArc) * r;
    const edgeZ = r - Math.cos(halfArc) * r;

    const pierOuterX = 1.24;
    const pierZ = 0.06;
    const dx = edgeX - pierOuterX;
    const dz = edgeZ - pierZ;
    const returnLen = Math.hypot(dx, dz);
    const returnMidX = (pierOuterX + edgeX) * 0.5;
    const returnMidZ = (pierZ + edgeZ) * 0.5;
    const returnYaw = -Math.atan2(dz, dx);

    return {
      halfArc,
      edgeX,
      edgeZ,
      returnLen,
      returnMidX,
      returnMidZ,
      returnYaw,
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

  // Split "Gallery 02 · The Seine at Argenteuil" cleanly for the engraved pier plaque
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
      {/* Symmetric Outer Bay Boundary Pilasters */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`edge-pilaster-${side}`}
          position={[side * bayLayout.edgeX, 0, bayLayout.edgeZ]}
          rotation={[0, -side * bayLayout.halfArc, 0]}
        >
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.32, 3.56, 0.24]} />
            <meshStandardMaterial color="#BFA988" roughness={0.8} metalness={0.05} />
          </mesh>
          <mesh position={[0, 1.88, 0.065]}>
            <boxGeometry args={[0.42, 0.12, 0.31]} />
            <meshStandardMaterial color="#CCB99A" roughness={0.75} />
          </mesh>
          <mesh position={[0, -1.94, 0.07]}>
            <boxGeometry args={[0.44, 0.14, 0.32]} />
            <meshStandardMaterial color="#968060" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Flanking Limestone Wall Returns with Ashlar Joints & Engraved Bronze Gallery Plaque */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`wall-return-${side}`}
          position={[side * bayLayout.returnMidX, 0, bayLayout.returnMidZ]}
          rotation={[0, side * bayLayout.returnYaw, 0]}
        >
          {/* Base limestone masonry wall */}
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[bayLayout.returnLen + 0.08, 3.92, 0.22]} />
            <meshStandardMaterial color="#B59F7E" roughness={0.84} />
          </mesh>

          {/* Horizontal ashlar stone course seams for architectural surface detail */}
          {[-1.25, -0.55, 0.85, 1.45].map((courseY, idx) => (
            <mesh key={idx} position={[0, courseY, 0.112]}>
              <planeGeometry args={[bayLayout.returnLen - 0.18, 0.014]} />
              <meshStandardMaterial color="#947F5F" roughness={0.9} />
            </mesh>
          ))}

          {/* Framed Architectural Plaque (mounted prominently on the right-hand return pier) */}
          {side === 1 ? (
            <group position={[0, 0.06, 0.125]}>
              {/* Carved limestone outer frame */}
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[plaqueWidth + 0.14, 0.96, 0.03]} />
                <meshStandardMaterial color="#D1C0A2" roughness={0.74} />
              </mesh>

              {/* Recessed deep espresso-bronze plaque face */}
              <mesh position={[0, 0, 0.018]}>
                <planeGeometry args={[plaqueWidth, 0.82]} />
                <meshStandardMaterial color="#2D2218" roughness={0.62} metalness={0.18} />
              </mesh>

              {/* Fine warm gilt inner rule */}
              <mesh position={[0, 0, 0.02]}>
                <planeGeometry args={[plaqueWidth - 0.08, 0.74]} />
                <meshBasicMaterial color="#9C8156" wireframe />
              </mesh>

              {/* Engraved cream serif inscription */}
              <Text
                ref={plaqueEyebrowRef}
                font={SERIF_FONT_URL}
                position={[0, 0.22, 0.025]}
                fontSize={0.044}
                letterSpacing={0.12}
                color="#CBB692"
                fillOpacity={labelsVisible ? 0.85 : 0}
                anchorX="center"
                anchorY="middle"
              >
                {galleryCode.toUpperCase()}
              </Text>

              <Text
                ref={plaqueTitleRef}
                font={SERIF_FONT_URL}
                position={[0, 0.02, 0.025]}
                fontSize={0.072}
                color="#F5EAD6"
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
                position={[0, -0.22, 0.025]}
                fontSize={0.052}
                color="#DECBA8"
                fillOpacity={labelsVisible ? 0.9 : 0}
                anchorX="center"
                anchorY="middle"
              >
                {nextRoomEra}
              </Text>
            </group>
          ) : (
            /* Left-hand return recessed stone wainscoting panel */
            <mesh position={[0, 0.06, 0.114]}>
              <planeGeometry args={[plaqueWidth, 2.35]} />
              <meshStandardMaterial color="#A79170" roughness={0.87} />
            </mesh>
          )}
        </group>
      ))}

      {/* Left & Right Monumental Doorway Piers */}
      {([-1, 1] as const).map((side) => (
        <group key={`door-pier-${side}`} position={[side * 1.04, 0, 0.1]}>
          <mesh position={[0, -0.32, 0]}>
            <boxGeometry args={[0.42, 3.24, 0.48]} />
            <meshStandardMaterial color="#C1AC8B" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.34, 0.02]}>
            <boxGeometry args={[0.52, 0.13, 0.56]} />
            <meshStandardMaterial color="#D1C0A2" roughness={0.74} />
          </mesh>
          <mesh position={[0, -1.95, 0.02]}>
            <boxGeometry args={[0.52, 0.18, 0.56]} />
            <meshStandardMaterial color="#957F5F" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Molded Stone Lintel & Entablature */}
      <mesh position={[0, 1.52, 0.12]}>
        <boxGeometry args={[2.56, 0.24, 0.56]} />
        <meshStandardMaterial color="#C9B696" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.68, 0.14]}>
        <boxGeometry args={[2.68, 0.1, 0.62]} />
        <meshStandardMaterial color="#D6C6A8" roughness={0.72} />
      </mesh>

      {/* Warm-lit adjoining gallery vestibule reveal */}
      <mesh position={[0, -0.32, -0.14]}>
        <planeGeometry args={[1.66, 3.36]} />
        <meshBasicMaterial color="#9E896C" />
      </mesh>
      <mesh position={[0, 0.35, -0.135]}>
        <planeGeometry args={[1.58, 1.8]} />
        <meshBasicMaterial color="#D9C8AA" transparent opacity={0.42} depthWrite={false} />
      </mesh>

      {/* Warm threshold floor stone */}
      <mesh position={[0, -1.98, 0.1]}>
        <planeGeometry args={[1.66, 0.08]} />
        <meshBasicMaterial color="#E6D6BA" transparent opacity={0.6} />
      </mesh>

      {/* Lintel destination plaque */}
      <Text
        ref={lintelTextRef}
        font={SERIF_FONT_URL}
        position={[0, 1.52, 0.41]}
        fontSize={0.058}
        color="#241B13"
        fillOpacity={labelsVisible ? 1 : 0}
        anchorX="center"
        anchorY="middle"
      >
        {`${nextRoomTitle} · ${nextRoomEra}`}
      </Text>
    </group>
  );
};