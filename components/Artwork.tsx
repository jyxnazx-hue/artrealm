import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';

interface ArtworkProps {
  work: ArtworkItem;
  springWallRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  wallRadius: number;
  wallBayArc: number;
  isWallActive: boolean;
  isHovered: boolean;
  labelsVisible: boolean;
  onHover: (hovered: boolean) => void;
  onSelectWall: () => void;
}

const SLOT_OFFSETS: Record<0 | 1 | 2, number> = {
  0: -0.168,
  1: 0,
  2: 0.168,
};

const RADIAL_GLOW_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RADIAL_GLOW_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uOpacity;

  void main() {
    vec2 d = (vUv - 0.5) * 2.0;
    float r = length(d);
    float falloff = pow(clamp(1.0 - r, 0.0, 1.0), 2.8);
    gl_FragColor = vec4(uColor, falloff * uOpacity);
  }
`;

export const Artwork: React.FC<ArtworkProps> = ({
  work,
  springWallRef,
  hoveredAngleRef,
  wallRadius,
  wallBayArc,
  isWallActive,
  isHovered,
  labelsVisible,
  onHover,
  onSelectWall,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const glowMatRef = useRef<THREE.ShaderMaterial>(null);
  const textRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const scaleRef = useRef(1);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  const isCenterSlot = work.slotInWall === 1;
  const height = isCenterSlot ? 1.44 : 1.30;
  const width = height * work.aspectRatio;
  const frameBorder = 0.065;

  const glowUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(work.glowHex) },
      uOpacity: { value: 0.16 },
    }),
    [work.glowHex]
  );

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const wallOffset = work.globalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc + SLOT_OFFSETS[work.slotInWall];

    if (isHovered) {
      hoveredAngleRef.current = theta;
    }

    const r = wallRadius - 0.11 - (isHovered ? 0.09 : 0);
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.56;
    group.rotation.y = -theta;

    const targetScale = isHovered ? 1.06 : isWallActive ? 1.0 : 0.95;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    if (glowMatRef.current) {
      const targetGlow = isHovered ? 0.52 : isWallActive ? 0.18 : 0.05;
      glowMatRef.current.uniforms.uOpacity.value +=
        (targetGlow - glowMatRef.current.uniforms.uOpacity.value) * (1 - Math.exp(-dt * 10));
    }

    // Mutate Troika Text fillOpacity directly in useFrame so post-settle fade-in always renders
    const targetLabelOp = labelsVisible ? 1 : 0;
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    if (textRef.current) {
      textRef.current.fillOpacity = labelOpacityRef.current;
    }
  });

  return (
    <group
      ref={groupRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (isHovered) hoveredAngleRef.current = null;
        onHover(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectWall();
      }}
    >
      {/* Soft radial glow with zero hard edges */}
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[width + 1.15, height + 1.15]} />
        <shaderMaterial
          ref={glowMatRef}
          uniforms={glowUniforms}
          vertexShader={RADIAL_GLOW_VERT}
          fragmentShader={RADIAL_GLOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Dark walnut/bronze museum frame */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[width + frameBorder * 2, height + frameBorder * 2, 0.04]} />
        <meshStandardMaterial color="#362B20" roughness={0.55} metalness={0.15} />
      </mesh>

      {/* Warm cream archival mat */}
      <mesh position={[0, 0, 0.042]}>
        <planeGeometry args={[width + 0.045, height + 0.045]} />
        <meshBasicMaterial color="#F5EDE0" />
      </mesh>

      {/* Unlit crisp artwork surface */}
      <mesh position={[0, 0, 0.046]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color={work.toneHex} />
      </mesh>

      {/* Wall placard caption (hidden mid-move, fades in 150ms after camera settles) */}
      <Text
        ref={textRef}
        position={[0, -(height * 0.5 + 0.15), 0.04]}
        fontSize={0.054}
        color={isHovered ? '#1B140E' : '#2E241B'}
        fillOpacity={labelsVisible ? 1 : 0}
        anchorX="center"
        anchorY="top"
        maxWidth={width + 0.2}
      >
        {`${work.title}\n${work.artist}, ${work.year}`}
      </Text>
    </group>
  );
};