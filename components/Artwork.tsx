import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';
import { createAntiqueGoldFrameMaps } from './classicalMaterials';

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

/** Tight, feathered dark wall drop-shadow directly behind the thick gold frame (zero white box) */
const CONTACT_SHADOW_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform float uShadowOpacity;

  void main() {
    vec2 p = abs(vUv - 0.5) * 2.0;
    vec2 q = max(p - vec2(0.76, 0.76), 0.0);
    float dist = length(q) / 0.24;
    float alpha = exp(-dist * dist * 4.5) * uShadowOpacity;
    gl_FragColor = vec4(0.11, 0.08, 0.05, alpha);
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
  const canvasMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const shadowMatRef = useRef<THREE.ShaderMaterial>(null);
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  const frameMaps = useMemo(() => createAntiqueGoldFrameMaps(), []);
  useEffect(() => {
    return () => frameMaps.dispose();
  }, [frameMaps]);

  // Sculpted curved Baroque corner flourish & center crest geometries
  const { cornerFlourishGeo, centerCrestGeo } = useMemo(() => {
    // Organic curved Baroque corner acanthus scroll (pointing toward top-left [-1, +1])
    const cornerShape = new THREE.Shape();
    cornerShape.moveTo(-0.08, -0.08);
    cornerShape.lineTo(0.10, -0.055);
    cornerShape.quadraticCurveTo(0.06, 0.02, 0.015, 0.035);
    cornerShape.bezierCurveTo(-0.015, 0.085, -0.075, 0.095, -0.095, 0.065);
    cornerShape.bezierCurveTo(-0.115, 0.035, -0.095, -0.02, -0.055, -0.045);
    cornerShape.quadraticCurveTo(-0.02, -0.06, 0.055, -0.10);
    cornerShape.lineTo(-0.08, -0.08);

    const cornerGeo = new THREE.ExtrudeGeometry(cornerShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 24,
    });

    // Symmetrical Rococo shell & scroll crest for top & bottom frame centers
    const crestShape = new THREE.Shape();
    crestShape.moveTo(-0.14, -0.03);
    crestShape.quadraticCurveTo(-0.08, 0.035, -0.035, 0.03);
    crestShape.quadraticCurveTo(0, 0.075, 0.035, 0.03);
    crestShape.quadraticCurveTo(0.08, 0.035, 0.14, -0.03);
    crestShape.quadraticCurveTo(0.06, -0.05, 0, -0.042);
    crestShape.quadraticCurveTo(-0.06, -0.05, -0.14, -0.03);

    const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 24,
    });

    return { cornerFlourishGeo: cornerGeo, centerCrestGeo: crestGeo };
  }, []);

  useEffect(() => {
    return () => {
      cornerFlourishGeo.dispose();
      centerCrestGeo.dispose();
    };
  }, [cornerFlourishGeo, centerCrestGeo]);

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
  const maxHeight = isCenterSlot ? 1.44 : 1.30;
  const maxWidth = isCenterSlot ? 1.82 : 1.64;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  // Thick, rich antique-gold museum frame proportions
  const innerLiner = 0.022;
  const railWidth = 0.112;
  const frameDepth = 0.068;
  const innerW = width + innerLiner * 2;
  const innerH = height + innerLiner * 2;
  const outerW = innerW + railWidth * 2;
  const outerH = innerH + railWidth * 2;

  const shadowUniforms = useMemo(
    () => ({
      uShadowOpacity: { value: 0.42 },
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

    const liftZ = isInspected ? 0.14 : isHovered ? 0.09 : 0;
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
      canvasMatRef.current.color.setRGB(b, b, b);
    }

    if (shadowMatRef.current) {
      const targetShadow = isHero ? 0.56 : 0.38;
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
  const labelY = -(outerH * 0.5 + 0.11);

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
      {/* Feathered Dark Wall Drop-Shadow directly behind the frame (no white box) */}
      <mesh position={[0, -0.018, -0.005]}>
        <planeGeometry args={[outerW * 1.18, outerH * 1.18]} />
        <shaderMaterial
          ref={shadowMatRef}
          uniforms={shadowUniforms}
          vertexShader={CONTACT_SHADOW_VERT}
          fragmentShader={CONTACT_SHADOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Patinated Antique-Bronze Frame Backing (strictly behind painting) */}
      <mesh position={[0, 0, frameDepth * 0.24]} castShadow>
        <boxGeometry args={[outerW, outerH, frameDepth * 0.48]} />
        <meshStandardMaterial color="#4D3715" roughness={0.48} metalness={0.55} />
      </mesh>

      {/* 4 Thick Carved Antique-Gold Frame Rails */}
      {/* Top Rail */}
      <mesh position={[0, (innerH + railWidth) * 0.5, frameDepth * 0.5]}>
        <boxGeometry args={[outerW, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.4, 1.4)}
          roughnessMap={frameMaps.roughnessMap}
          color="#F5DC9C"
          roughness={0.34}
          metalness={0.72}
        />
      </mesh>

      {/* Bottom Rail */}
      <mesh
        position={[0, -(innerH + railWidth) * 0.5, frameDepth * 0.5]}
        rotation={[0, 0, Math.PI]}
      >
        <boxGeometry args={[outerW, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.4, 1.4)}
          roughnessMap={frameMaps.roughnessMap}
          color="#F5DC9C"
          roughness={0.34}
          metalness={0.72}
        />
      </mesh>

      {/* Left Rail */}
      <mesh
        position={[-(innerW + railWidth) * 0.5, 0, frameDepth * 0.5]}
        rotation={[0, 0, Math.PI * 0.5]}
      >
        <boxGeometry args={[innerH, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.4, 1.4)}
          roughnessMap={frameMaps.roughnessMap}
          color="#F5DC9C"
          roughness={0.34}
          metalness={0.72}
        />
      </mesh>

      {/* Right Rail */}
      <mesh
        position={[(innerW + railWidth) * 0.5, 0, frameDepth * 0.5]}
        rotation={[0, 0, -Math.PI * 0.5]}
      >
        <boxGeometry args={[innerH, railWidth, frameDepth]} />
        <meshStandardMaterial
          map={frameMaps.albedoMap}
          normalMap={frameMaps.normalMap}
          normalScale={new THREE.Vector2(1.4, 1.4)}
          roughnessMap={frameMaps.roughnessMap}
          color="#F5DC9C"
          roughness={0.34}
          metalness={0.72}
        />
      </mesh>

      {/* 4 Sculpted Baroque Corner Acanthus Flourishes */}
      {(
        [
          [-1, 1, 0],
          [1, 1, -Math.PI * 0.5],
          [1, -1, Math.PI],
          [-1, -1, Math.PI * 0.5],
        ] as const
      ).map(([sx, sy, rotZ], idx) => (
        <mesh
          key={`corner-flourish-${idx}`}
          geometry={cornerFlourishGeo}
          position={[
            sx * (innerW * 0.5 + railWidth * 0.48),
            sy * (innerH * 0.5 + railWidth * 0.48),
            frameDepth - 0.002,
          ]}
          rotation={[0, 0, rotZ]}
        >
          <meshStandardMaterial
            map={frameMaps.albedoMap}
            normalMap={frameMaps.normalMap}
            color="#F7E2A6"
            roughness={0.32}
            metalness={0.74}
          />
        </mesh>
      ))}

      {/* Top & Bottom Center Carved Rococo Shell Crests */}
      {(
        [
          [1, 0],
          [-1, Math.PI],
        ] as const
      ).map(([sy, rotZ], idx) => (
        <mesh
          key={`center-crest-${idx}`}
          geometry={centerCrestGeo}
          position={[0, sy * (innerH * 0.5 + railWidth * 0.72), frameDepth - 0.002]}
          rotation={[0, 0, rotZ]}
        >
          <meshStandardMaterial
            map={frameMaps.albedoMap}
            normalMap={frameMaps.normalMap}
            color="#F7E2A6"
            roughness={0.32}
            metalness={0.74}
          />
        </mesh>
      ))}

      {/* Stepped Inner Antique-Gold Liner & Shadow Rabbet */}
      <mesh position={[0, 0, frameDepth * 0.74]}>
        <planeGeometry args={[innerW, innerH]} />
        <meshStandardMaterial color="#DFBE74" roughness={0.36} metalness={0.68} />
      </mesh>
      <mesh position={[0, 0, frameDepth * 0.78]}>
        <planeGeometry args={[width + 0.01, height + 0.01]} />
        <meshBasicMaterial color="#24180A" toneMapped={false} />
      </mesh>

      {/* Crisp Artwork Canvas */}
      <mesh position={[0, 0, frameDepth * 0.82]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshBasicMaterial
            ref={canvasMatRef}
            key={texture.uuid}
            map={texture}
            toneMapped={false}
          />
        ) : (
          <meshBasicMaterial ref={canvasMatRef} color={work.toneHex} toneMapped={false} />
        )}
      </mesh>

      {/* Direct Etched Serif Wall Label */}
      <Text
        ref={titleTextRef}
        font={SERIF_FONT_URL}
        position={[0, labelY, 0.025]}
        fontSize={0.052}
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
        position={[0, labelY - 0.068, 0.025]}
        fontSize={0.044}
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