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
  0: -0.172,
  1: 0,
  2: 0.172,
};

const SERIF_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-500-normal.woff';

const SHADOW_GLOW_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Soft ambient wall drop-shadow + warm gallery spotlight halo so frames pop off the plaster */
const SHADOW_GLOW_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform vec3 uGlowColor;
  uniform float uGlowOpacity;

  void main() {
    vec2 p = abs(vUv - 0.5) * 2.0;
    // Soft rounded-box shadow directly behind the frame
    vec2 q = max(p - vec2(0.56, 0.56), 0.0);
    float boxDist = length(q);
    float shadow = exp(-boxDist * boxDist * 28.0) * 0.42;

    // Warm gallery spotlight halo around active/hovered painting
    float radial = length((vUv - 0.5) * 2.0);
    float halo = pow(clamp(1.0 - radial, 0.0, 1.0), 2.4) * uGlowOpacity;

    vec3 col = mix(vec3(0.14, 0.10, 0.07), uGlowColor, clamp(halo * 2.2, 0.0, 1.0));
    float alpha = clamp(shadow + halo, 0.0, 0.72);
    gl_FragColor = vec4(col, alpha);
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

  const isCenterSlot = work.slotInWall === 1;
  const maxHeight = isCenterSlot ? 1.54 : 1.38;
  const maxWidth = isCenterSlot ? 1.96 : 1.78;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  // Sculpted 3D stepped museum frame proportions
  const matMargin = 0.052;
  const giltLip = 0.018;
  const frameBorder = 0.044;
  const innerW = width + matMargin * 2;
  const innerH = height + matMargin * 2;
  const giltW = innerW + giltLip * 2;
  const giltH = innerH + giltLip * 2;
  const outerW = giltW + frameBorder * 2;
  const outerH = giltH + frameBorder * 2;

  const cardWidth = Math.min(Math.max(width * 0.84, 1.04), 1.46);
  const cardHeight = 0.21;
  const cardY = -(outerH * 0.5 + 0.19);

  const glowUniforms = useMemo(
    () => ({
      uGlowColor: { value: new THREE.Color(work.glowHex) },
      uGlowOpacity: { value: 0.16 },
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

    // Protrudes off the wall with crisp hover lift toward viewer
    const r = wallRadius - 0.13 - (isHovered ? 0.11 : 0);
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.54;
    group.rotation.y = -theta;

    const targetScale = isHovered ? 1.06 : isWallActive ? 1.01 : 0.96;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 11));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    if (glowMatRef.current) {
      const targetGlow = isHovered ? 0.48 : isWallActive ? 0.18 : 0.04;
      glowMatRef.current.uniforms.uGlowOpacity.value +=
        (targetGlow - glowMatRef.current.uniforms.uGlowOpacity.value) * (1 - Math.exp(-dt * 10));
    }

    const targetLabelOp = labelsVisible ? 1 : 0;
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (cardBgMatRef.current) cardBgMatRef.current.opacity = op * 0.96;
    if (cardBorderMatRef.current) cardBorderMatRef.current.opacity = op * 0.72;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op;
  });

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
      {/* Ambient architectural drop-shadow + warm spotlight glow on plaster behind frame */}
      <mesh position={[0, -0.02, -0.006]}>
        <planeGeometry args={[outerW * 1.42, outerH * 1.42]} />
        <shaderMaterial
          ref={glowMatRef}
          uniforms={glowUniforms}
          vertexShader={SHADOW_GLOW_VERT}
          fragmentShader={SHADOW_GLOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Outer Sculpted Espresso-Walnut 3D Molding Box (protrudes forward from wall) */}
      <mesh position={[0, 0, 0.024]} castShadow>
        <boxGeometry args={[outerW, outerH, 0.048]} />
        <meshStandardMaterial color="#382719" roughness={0.44} metalness={0.14} />
      </mesh>

      {/* Stepped Antique Champagne-Gold Inner Molding */}
      <mesh position={[0, 0, 0.046]}>
        <boxGeometry args={[giltW, giltH, 0.014]} />
        <meshStandardMaterial color="#C6A972" roughness={0.38} metalness={0.42} />
      </mesh>

      {/* Recessed Shadow Rabbet between gold lip and archival mat */}
      <mesh position={[0, 0, 0.054]}>
        <planeGeometry args={[innerW + 0.008, innerH + 0.008]} />
        <meshBasicMaterial color="#2A1E14" toneMapped={false} />
      </mesh>

      {/* Warm Cream Archival Linen Mat */}
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={[innerW, innerH]} />
        <meshBasicMaterial color="#F7F1E5" toneMapped={false} />
      </mesh>

      {/* Unlit Crisp Oil Painting Canvas (toneMapped=false preserves true museum pigments) */}
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshBasicMaterial key={texture.uuid} map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial color={work.toneHex} toneMapped={false} />
        )}
      </mesh>

      {/* Cream Wall Label Card with Espresso Border & Serif Typography */}
      <group position={[0, cardY, 0.022]}>
        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[cardWidth + 0.016, cardHeight + 0.016]} />
          <meshBasicMaterial
            ref={cardBorderMatRef}
            color="#5C4834"
            transparent
            opacity={labelsVisible ? 0.72 : 0}
            depthWrite={false}
          />
        </mesh>

        <mesh position={[0, 0, 0.002]}>
          <planeGeometry args={[cardWidth, cardHeight]} />
          <meshBasicMaterial
            ref={cardBgMatRef}
            color="#FBF5EA"
            transparent
            opacity={labelsVisible ? 0.96 : 0}
            depthWrite={false}
          />
        </mesh>

        <Text
          ref={titleTextRef}
          font={SERIF_FONT_URL}
          position={[0, 0.036, 0.006]}
          fontSize={0.054}
          color="#20170F"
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
          color="#5A4A39"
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