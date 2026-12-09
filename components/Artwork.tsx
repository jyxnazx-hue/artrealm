import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';
import { createCanvasWeaveMaps } from './classicalMaterials';

interface ArtworkProps {
  work: ArtworkItem;
  springWallRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  wallRadius: number;
  wallBayArc: number;
  isWallActive: boolean;
  isHovered: boolean;
  isInspected: boolean;
  hasFocusedWork: boolean;
  labelsVisible: boolean;
  onHover: (hovered: boolean) => void;
  onClickArtwork: () => void;
}

const SLOT_OFFSETS: Record<0 | 1 | 2, number> = {
  0: -0.172,
  1: 0,
  2: 0.172,
};

const SERIF_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-500-normal.woff';

const CONTACT_SHADOW_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CONTACT_SHADOW_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform float uShadowOpacity;

  void main() {
    vec2 p = abs(vUv - 0.5) * 2.0;
    vec2 q = max(p - vec2(0.78, 0.78), 0.0);
    float dist = length(q) / 0.22;
    float alpha = exp(-dist * dist * 4.8) * uShadowOpacity;
    gl_FragColor = vec4(0.14, 0.10, 0.06, alpha);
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
  isInspected,
  hasFocusedWork,
  labelsVisible,
  onHover,
  onClickArtwork,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const canvasMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shadowMatRef = useRef<THREE.ShaderMaterial>(null);
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const canvasWeave = useMemo(() => createCanvasWeaveMaps(), []);

  useEffect(() => {
    return () => canvasWeave.dispose();
  }, [canvasWeave]);

  const scaleRef = useRef(1);
  const brightnessRef = useRef(1);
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
  const maxHeight = isCenterSlot ? 1.50 : 1.36;
  const maxWidth = isCenterSlot ? 1.90 : 1.72;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  // Clean frameless stretched canvas depth
  const canvasDepth = 0.028;

  const shadowUniforms = useMemo(
    () => ({
      uShadowOpacity: { value: 0.36 },
    }),
    []
  );

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const wallOffset = work.globalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc + SLOT_OFFSETS[work.slotInWall];

    if (isHovered || isInspected) {
      hoveredAngleRef.current = theta;
    }

    const liftZ = isInspected ? 0.15 : isHovered ? 0.09 : 0;
    const r = wallRadius - 0.12 - liftZ;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.54;
    group.rotation.y = -theta;

    const targetScale = isInspected ? 1.06 : isHovered ? 1.045 : isWallActive ? 1.0 : 0.95;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    const isHero = isHovered || isInspected;
    const targetBrightness = hasFocusedWork && !isHero ? 0.78 : 1.0;
    brightnessRef.current +=
      (targetBrightness - brightnessRef.current) * (1 - Math.exp(-dt * 10));
    if (canvasMatRef.current) {
      const b = brightnessRef.current;
      canvasMatRef.current.color.setRGB(b * 0.45, b * 0.45, b * 0.45);
      canvasMatRef.current.emissiveIntensity = b * 0.74;
    }

    if (shadowMatRef.current) {
      const targetShadow = isHero ? 0.54 : 0.34;
      shadowMatRef.current.uniforms.uShadowOpacity.value +=
        (targetShadow - shadowMatRef.current.uniforms.uShadowOpacity.value) *
        (1 - Math.exp(-dt * 10));
    }

    const showLabel = labelsVisible && !isInspected;
    const targetLabelOp = showLabel ? 1 : 0;
    const labelRate = showLabel ? 9 : 22;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op * 0.88;
  });

  const shortTitle =
    work.title.length > 36 ? `${work.title.slice(0, 34).trim()}…` : work.title;
  const labelY = -(height * 0.5 + 0.09);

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
        onClickArtwork();
      }}
    >
      {/* Soft feathered drop-shadow behind the stretched canvas */}
      <mesh position={[0, -0.016, -0.005]}>
        <planeGeometry args={[width * 1.15, height * 1.15]} />
        <shaderMaterial
          ref={shadowMatRef}
          uniforms={shadowUniforms}
          vertexShader={CONTACT_SHADOW_VERT}
          fragmentShader={CONTACT_SHADOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Stretched Gallery-Wrap Canvas Side Return (gives physical 2.8cm depth without a frame) */}
      <mesh position={[0, 0, canvasDepth * 0.48]}>
        <boxGeometry args={[width, height, canvasDepth * 0.96]} />
        <meshStandardMaterial color="#3B2E22" roughness={0.78} />
      </mesh>

      {/* Crisp Frameless Oil Painting Surface with Woven-Linen Sheen */}
      <mesh position={[0, 0, canvasDepth + 0.002]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshStandardMaterial
            ref={canvasMatRef}
            key={texture.uuid}
            map={texture}
            emissiveMap={texture}
            emissive="#FFFFFF"
            emissiveIntensity={0.74}
            normalMap={canvasWeave.normalMap}
            normalScale={new THREE.Vector2(0.16, 0.16)}
            roughness={0.58}
            metalness={0.03}
            toneMapped={false}
          />
        ) : (
          <meshStandardMaterial
            ref={canvasMatRef}
            color={work.toneHex}
            emissive={work.toneHex}
            emissiveIntensity={0.74}
            roughness={0.65}
            toneMapped={false}
          />
        )}
      </mesh>

      {/* Direct Etched Serif Wall Label */}
      <Text
        ref={titleTextRef}
        font={SERIF_FONT_URL}
        position={[0, labelY, 0.025]}
        fontSize={0.05}
        color={isHovered ? '#231A11' : '#33281D'}
        fillOpacity={labelsVisible ? 1 : 0}
        anchorX="center"
        anchorY="top"
        maxWidth={width + 0.16}
      >
        {shortTitle}
      </Text>

      <Text
        ref={metaTextRef}
        font={SERIF_FONT_URL}
        position={[0, labelY - 0.064, 0.025]}
        fontSize={0.042}
        color="#524333"
        fillOpacity={labelsVisible ? 0.88 : 0}
        anchorX="center"
        anchorY="top"
        maxWidth={width + 0.16}
      >
        {`${work.artist}, ${work.year}`}
      </Text>
    </group>
  );
};