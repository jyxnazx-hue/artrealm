import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';
import { createOrnateFrameMaps } from './classicalMaterials';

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

const SHADOW_GLOW_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform vec3 uGlowColor;
  uniform float uGlowOpacity;

  void main() {
    vec2 p = abs(vUv - 0.5) * 2.0;
    vec2 q = max(p - vec2(0.54, 0.54), 0.0);
    float boxDist = length(q);
    float shadow = exp(-boxDist * boxDist * 26.0) * 0.44;

    float radial = length((vUv - 0.5) * 2.0);
    float halo = pow(clamp(1.0 - radial, 0.0, 1.0), 2.4) * uGlowOpacity;

    vec3 col = mix(vec3(0.16, 0.11, 0.07), uGlowColor, clamp(halo * 2.2, 0.0, 1.0));
    float alpha = clamp(shadow + halo, 0.0, 0.74);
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

  const frameMaps = useMemo(() => createOrnateFrameMaps(), []);
  useEffect(() => {
    return () => frameMaps.dispose();
  }, [frameMaps]);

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
  const maxHeight = isCenterSlot ? 1.44 : 1.30;
  const maxWidth = isCenterSlot ? 1.84 : 1.66;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  const matMargin = 0.048;
  const railWidth = 0.078;
  const frameDepth = 0.056;
  const innerW = width + matMargin * 2;
  const innerH = height + matMargin * 2;
  const outerW = innerW + railWidth * 2;
  const outerH = innerH + railWidth * 2;

  const cardWidth = Math.min(Math.max(width * 0.82, 0.98), 1.38);
  const cardHeight = 0.20;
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

    const r = wallRadius - 0.13 - (isHovered ? 0.10 : 0);
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.54;
    group.rotation.y = -theta;

    const targetScale = isHovered ? 1.055 : isWallActive ? 1.0 : 0.95;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 11));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    if (glowMatRef.current) {
      const targetGlow = isHovered ? 0.48 : isWallActive ? 0.18 : 0.05;
      glowMatRef.current.uniforms.uGlowOpacity.value +=
        (targetGlow - glowMatRef.current.uniforms.uGlowOpacity.value) * (1 - Math.exp(-dt * 10));
    }

    const targetLabelOp = labelsVisible ? 1 : 0;
    const labelRate = labelsVisible ? 9 : 22;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (cardBgMatRef.current) cardBgMatRef.current.opacity = op * 0.95;
    if (cardBorderMatRef.current) cardBorderMatRef.current.opacity = op * 0.68;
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
      {/* Ambient architectural drop-shadow + warm spotlight halo on plaster */}
      <mesh position={[0, -0.02, -0.006]}>
        <planeGeometry args={[outerW * 1.44, outerH * 1.44]} />
        <shaderMaterial
          ref={glowMatRef}
          uniforms={glowUniforms}
          vertexShader={SHADOW_GLOW_VERT}
          fragmentShader={SHADOW_GLOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Thin Dark Bronze Frame Backing (front face at z = 0.50 * frameDepth, strictly behind painting) */}
      <mesh position={[0, 0, frameDepth * 0.25]} castShadow>
        <boxGeometry args={[outerW, outerH, frameDepth * 0.5]} />
        <meshStandardMaterial color="#4A371E" roughness={0.54} metalness={0.35} />
      </mesh>

      {/* 4 Sculpted Carved Antique-Gold Frame Rails */}
      <mesh position={[0, (innerH + railWidth) * 0.5, frameDepth * 0.5]}>
        <boxGeometry args={[outerW, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={frameMaps.roughnessMap}
          roughness={0.44}
          metalness={0.58}
        />
      </mesh>

      <mesh
        position={[0, -(innerH + railWidth) * 0.5, frameDepth * 0.5]}
        rotation={[0, 0, Math.PI]}
      >
        <boxGeometry args={[outerW, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={frameMaps.roughnessMap}
          roughness={0.44}
          metalness={0.58}
        />
      </mesh>

      <mesh
        position={[-(innerW + railWidth) * 0.5, 0, frameDepth * 0.5]}
        rotation={[0, 0, Math.PI * 0.5]}
      >
        <boxGeometry args={[innerH, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={frameMaps.roughnessMap}
          roughness={0.44}
          metalness={0.58}
        />
      </mesh>

      <mesh
        position={[(innerW + railWidth) * 0.5, 0, frameDepth * 0.5]}
        rotation={[0, 0, -Math.PI * 0.5]}
      >
        <boxGeometry args={[innerH, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.1, 1.1)}
          roughnessMap={frameMaps.roughnessMap}
          roughness={0.44}
          metalness={0.58}
        />
      </mesh>

      {/* 4 Sculpted Corner Acanthus Cartouche Bosses */}
      {(
        [
          [-1, 1],
          [1, 1],
          [-1, -1],
          [1, -1],
        ] as const
      ).map(([sx, sy], idx) => (
        <group
          key={`corner-cartouche-${idx}`}
          position={[
            sx * (innerW * 0.5 + railWidth * 0.52),
            sy * (innerH * 0.5 + railWidth * 0.52),
            frameDepth + 0.005,
          ]}
        >
          <mesh>
            <boxGeometry args={[railWidth * 1.24, railWidth * 1.24, 0.014]} />
            <meshStandardMaterial
              map={frameMaps.albedoMap}
              normalMap={frameMaps.normalMap}
              color="#D4B778"
              roughness={0.4}
              metalness={0.62}
            />
          </mesh>
          <mesh position={[sx * 0.01, sy * 0.01, 0.008]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshStandardMaterial color="#DFC486" roughness={0.36} metalness={0.68} />
          </mesh>
        </group>
      ))}

      {/* Top & Bottom Center Crest Cartouche Ornaments */}
      {([1, -1] as const).map((sy, idx) => (
        <group
          key={`center-crest-${idx}`}
          position={[0, sy * (innerH * 0.5 + railWidth * 0.56), frameDepth + 0.006]}
        >
          <mesh>
            <boxGeometry args={[0.16, railWidth * 1.22, 0.014]} />
            <meshStandardMaterial
              map={frameMaps.albedoMap}
              normalMap={frameMaps.normalMap}
              color="#D4B778"
              roughness={0.4}
              metalness={0.62}
            />
          </mesh>
          <mesh position={[0, sy * 0.006, 0.008]}>
            <sphereGeometry args={[0.02, 12, 12]} />
            <meshStandardMaterial color="#E5CA8C" roughness={0.35} metalness={0.68} />
          </mesh>
        </group>
      ))}

      {/* Recessed Dark Shadow Rabbet (z = 0.72 * frameDepth) */}
      <mesh position={[0, 0, frameDepth * 0.72]}>
        <planeGeometry args={[innerW + 0.01, innerH + 0.01]} />
        <meshBasicMaterial color="#24190F" toneMapped={false} />
      </mesh>

      {/* Warm Cream Archival Linen Mat (z = 0.76 * frameDepth) */}
      <mesh position={[0, 0, frameDepth * 0.76]}>
        <planeGeometry args={[innerW, innerH]} />
        <meshBasicMaterial color="#F6EFE2" toneMapped={false} />
      </mesh>

      {/* Unlit Crisp Oil Painting Canvas (z = 0.81 * frameDepth — completely unobstructed) */}
      <mesh position={[0, 0, frameDepth * 0.81]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshBasicMaterial key={texture.uuid} map={texture} toneMapped={false} />
        ) : (
          <meshBasicMaterial color={work.toneHex} toneMapped={false} />
        )}
      </mesh>

      {/* Cream Wall Label Card with Espresso Border & Serif Typography */}
      <group position={[0, cardY, 0.02]}>
        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[cardWidth + 0.016, cardHeight + 0.016]} />
          <meshBasicMaterial
            ref={cardBorderMatRef}
            color="#5C4834"
            transparent
            opacity={labelsVisible ? 0.68 : 0}
            depthWrite={false}
          />
        </mesh>

        <mesh position={[0, 0, 0.002]}>
          <planeGeometry args={[cardWidth, cardHeight]} />
          <meshBasicMaterial
            ref={cardBgMatRef}
            color="#FAF3E6"
            transparent
            opacity={labelsVisible ? 0.95 : 0}
            depthWrite={false}
          />
        </mesh>

        <Text
          ref={titleTextRef}
          font={SERIF_FONT_URL}
          position={[0, 0.036, 0.006]}
          fontSize={0.052}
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
          fontSize={0.044}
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