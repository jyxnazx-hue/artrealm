import React, { useEffect, useMemo, useRef, useState } from 'react';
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

const SERIF_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-500-normal.woff';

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
  const cardBgMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardBorderMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  const scaleRef = useRef(1);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  // Load local museum artwork texture safely
  useEffect(() => {
    if (!work.imageUrl) {
      setTexture(null);
      return;
    }

    let cancelled = false;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();

    loader.load(
      work.imageUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        loadedTex = tex;
        setTexture(tex);
      },
      undefined,
      () => {
        if (!cancelled) setTexture(null);
      }
    );

    return () => {
      cancelled = true;
      if (loadedTex) loadedTex.dispose();
    };
  }, [work.imageUrl]);

  // Fit true painting aspect ratio cleanly inside the bay without colliding with neighbors
  const isCenterSlot = work.slotInWall === 1;
  const maxHeight = isCenterSlot ? 1.48 : 1.34;
  const maxWidth = isCenterSlot ? 1.92 : 1.76;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  const matMargin = 0.055;
  const frameBorder = 0.034;
  const outerW = width + (matMargin + frameBorder) * 2;
  const outerH = height + (matMargin + frameBorder) * 2;

  const cardWidth = Math.min(Math.max(width * 0.82, 1.02), 1.44);
  const cardHeight = 0.21;
  const cardY = -(outerH * 0.5 + 0.19);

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

    const r = wallRadius - 0.1 - (isHovered ? 0.085 : 0);
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.54;
    group.rotation.y = -theta;

    const targetScale = isHovered ? 1.055 : isWallActive ? 1.0 : 0.95;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    if (glowMatRef.current) {
      const targetGlow = isHovered ? 0.52 : isWallActive ? 0.18 : 0.05;
      glowMatRef.current.uniforms.uOpacity.value +=
        (targetGlow - glowMatRef.current.uniforms.uOpacity.value) * (1 - Math.exp(-dt * 10));
    }

    const targetLabelOp = labelsVisible ? 1 : 0;
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (cardBgMatRef.current) cardBgMatRef.current.opacity = op * 0.94;
    if (cardBorderMatRef.current) cardBorderMatRef.current.opacity = op * 0.55;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op;
  });

  // Truncate very long museum titles cleanly on the wall card
  const shortTitle =
    work.title.length > 34 ? `${work.title.slice(0, 32).trim()}…` : work.title;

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
      {/* Soft radial plaster glow */}
      <mesh position={[0, 0, -0.015]}>
        <planeGeometry args={[outerW + 1.1, outerH + 1.1]} />
        <shaderMaterial
          ref={glowMatRef}
          uniforms={glowUniforms}
          vertexShader={RADIAL_GLOW_VERT}
          fragmentShader={RADIAL_GLOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Slim muted French bronze-walnut frame */}
      <mesh position={[0, 0, 0.016]}>
        <boxGeometry args={[outerW, outerH, 0.03]} />
        <meshStandardMaterial color="#5E4F40" roughness={0.55} metalness={0.14} />
      </mesh>

      {/* Delicate antique champagne-gilt inner fillet */}
      <mesh position={[0, 0, 0.033]}>
        <planeGeometry args={[width + matMargin * 2 + 0.014, height + matMargin * 2 + 0.014]} />
        <meshBasicMaterial color="#C4AE82" toneMapped={false} />
      </mesh>

      {/* Soft ivory linen archival mat */}
      <mesh position={[0, 0, 0.036]}>
        <planeGeometry args={[width + matMargin * 2, height + matMargin * 2]} />
        <meshBasicMaterial color="#F7F2E7" toneMapped={false} />
      </mesh>

      {/* Unlit crisp artwork surface (toneMapped=false preserves true museum colors) */}
      <mesh position={[0, 0, 0.04]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshBasicMaterial key={texture.uuid} map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial color={work.toneHex} toneMapped={false} />
        )}
      </mesh>

      {/* Cream wall label card with serif typography beneath the frame */}
      <group position={[0, cardY, 0.012]}>
        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[cardWidth + 0.014, cardHeight + 0.014]} />
          <meshBasicMaterial
            ref={cardBorderMatRef}
            color="#9C8768"
            transparent
            opacity={labelsVisible ? 0.55 : 0}
            depthWrite={false}
          />
        </mesh>

        <mesh position={[0, 0, 0.002]}>
          <planeGeometry args={[cardWidth, cardHeight]} />
          <meshBasicMaterial
            ref={cardBgMatRef}
            color="#F6EFE2"
            transparent
            opacity={labelsVisible ? 0.94 : 0}
            depthWrite={false}
          />
        </mesh>

        <Text
          ref={titleTextRef}
          font={SERIF_FONT_URL}
          position={[0, 0.036, 0.006]}
          fontSize={0.054}
          color="#221911"
          fillOpacity={labelsVisible ? 1 : 0}
          anchorX="center"
          anchorY="middle"
          maxWidth={cardWidth - 0.1}
        >
          {shortTitle}
        </Text>

        <Text
          ref={metaTextRef}
          font={SERIF_FONT_URL}
          position={[0, -0.038, 0.006]}
          fontSize={0.045}
          color="#5E4E3D"
          fillOpacity={labelsVisible ? 1 : 0}
          anchorX="center"
          anchorY="middle"
          maxWidth={cardWidth - 0.1}
        >
          {`${work.artist}, ${work.year}`}
        </Text>
      </group>
    </group>
  );
};