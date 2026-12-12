import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';
import { useGalleryGlbParts } from './galleryGlb';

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

const SHADOW_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHADOW_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  uniform float uShadowOpacity;

  void main() {
    vec2 boxP = abs(vUv - vec2(0.51, 0.482)) * 2.0;
    vec2 boxQ = max(boxP - vec2(0.72, 0.72), 0.0);
    float dist = length(boxQ) / 0.18;
    float underBias = 0.70 + 0.50 * smoothstep(0.32, 0.88, 1.0 - vUv.y);
    float alpha = exp(-dist * dist * 3.6) * uShadowOpacity * underBias;
    gl_FragColor = vec4(0.11, 0.08, 0.05, alpha);
  }
`;

const iiifUrlCache = new Map<string, string>();

async function resolveOpenAccessArtworkUrl(work: ArtworkItem): Promise<string | null> {
  const cacheKey = `${work.title}::${work.artist}`;
  const cached = iiifUrlCache.get(cacheKey);
  if (cached) return cached;

  try {
    const query = `${work.title} ${work.artist}`;
    const url = `https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(
      query
    )}&query[term][is_public_domain]=true&fields=id,title,image_id&limit=3`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const hit = Array.isArray(data?.data)
      ? data.data.find((d: { image_id?: string }) => d.image_id)
      : null;
    if (!hit?.image_id) return null;

    const iiifUrl = `https://www.artic.edu/iiif/2/${hit.image_id}/full/843,/0/default.jpg`;
    iiifUrlCache.set(cacheKey, iiifUrl);
    return iiifUrl;
  } catch {
    return null;
  }
}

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
  const cardShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardBgMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const glbParts = useGalleryGlbParts();

  const scaleRef = useRef(1);
  const brightnessRef = useRef(1);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  useEffect(() => {
    let cancelled = false;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const loadUrl = (url: string, onFail?: () => void) => {
      loader.load(
        url,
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
          if (!cancelled && onFail) onFail();
        }
      );
    };

    const fallbackToApi = async () => {
      const apiUrl = await resolveOpenAccessArtworkUrl(work);
      if (!cancelled && apiUrl) {
        loadUrl(apiUrl);
      }
    };

    if (work.imageUrl) {
      loadUrl(work.imageUrl, () => {
        void fallbackToApi();
      });
    } else {
      void fallbackToApi();
    }

    return () => {
      cancelled = true;
      if (loadedTex) loadedTex.dispose();
    };
  }, [work]);

  const isCenterSlot = work.slotInWall === 1;
  const maxHeight = isCenterSlot ? 1.46 : 1.32;
  const maxWidth = isCenterSlot ? 1.86 : 1.68;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  const railThickness = 0.095;
  const outerW = width + railThickness * 2;
  const outerH = height + railThickness * 2;

  // Clone Blender SteppedGoldFrameKit rails & corner rosette bosses
  const framePieces = useMemo(() => {
    const kit = glbParts?.steppedGoldFrameKit;
    if (!kit) return null;

    const createRail = () => {
      const g = new THREE.Group();
      for (const name of [
        'FrameRailH_Outer',
        'FrameRailH_GoldCove',
        'FrameRailH_InnerGilt',
        'FrameRailH_Rabbet',
      ]) {
        const part = kit.getObjectByName(name);
        if (part) g.add(part.clone(true));
      }
      return g;
    };

    const createCorner = () => {
      const g = new THREE.Group();
      for (const name of [
        'FrameCorner_Outer',
        'FrameCorner_GoldBoss',
        'FrameCorner_CenterLeaf',
      ]) {
        const part = kit.getObjectByName(name);
        if (part) g.add(part.clone(true));
      }
      return g;
    };

    return {
      topRail: createRail(),
      bottomRail: createRail(),
      leftRail: createRail(),
      rightRail: createRail(),
      corners: [createCorner(), createCorner(), createCorner(), createCorner()],
    };
  }, [glbParts]);

  const cardWidth = Math.min(Math.max(width * 0.72, 0.88), 1.24);
  const cardHeight = 0.175;
  const cardY = -(outerH * 0.5 + 0.155);

  const shadowUniforms = useMemo(
    () => ({
      uShadowOpacity: { value: 0.48 },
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
    const r = wallRadius - 0.03 - liftZ;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.54;
    group.rotation.y = -theta;

    const targetScale = isInspected ? 1.06 : isHovered ? 1.045 : isWallActive ? 1.0 : 0.94;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    const isHero = isHovered || isInspected;
    const targetBrightness = hasFocusedWork && !isHero ? 0.82 : 1.0;
    brightnessRef.current +=
      (targetBrightness - brightnessRef.current) * (1 - Math.exp(-dt * 10));
    if (canvasMatRef.current) {
      const b = brightnessRef.current;
      canvasMatRef.current.color.setRGB(b, b, b);
    }

    if (shadowMatRef.current) {
      const targetShadow = isHero ? 0.58 : 0.46;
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
    if (cardShadowMatRef.current) cardShadowMatRef.current.opacity = op * 0.28;
    if (cardBgMatRef.current) cardBgMatRef.current.opacity = op * 0.96;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op * 0.9;
  });

  const shortTitle =
    work.title.length > 36 ? `${work.title.slice(0, 34).trim()}…` : work.title;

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
      {/* Directional wall drop-shadow behind the stepped frame */}
      <mesh position={[0.015, -0.018, 0.002]}>
        <planeGeometry args={[outerW * 1.28, outerH * 1.28]} />
        <shaderMaterial
          ref={shadowMatRef}
          uniforms={shadowUniforms}
          vertexShader={SHADOW_VERT}
          fragmentShader={SHADOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Subtle Twin Brass Hanging Rods rising toward upper picture rail (image_48fe6b.jpg) */}
      {[-width * 0.34, width * 0.34].map((rx, idx) => (
        <mesh key={`hanging-rod-${idx}`} position={[rx, outerH * 0.5 + 0.68, 0.012]}>
          <cylinderGeometry args={[0.004, 0.004, 1.36, 8]} />
          <meshStandardMaterial color="#8A7248" roughness={0.42} metalness={0.72} />
        </mesh>
      ))}

      {/* Blender Stepped Antique-Gold Museum Frame (or matching fallback) */}
      {framePieces ? (
        <group>
          <primitive
            object={framePieces.topRail}
            position={[0, (height + railThickness) * 0.5, 0]}
            scale={[outerW, 1, 1]}
          />
          <primitive
            object={framePieces.bottomRail}
            position={[0, -(height + railThickness) * 0.5, 0]}
            rotation={[0, 0, Math.PI]}
            scale={[outerW, 1, 1]}
          />
          <primitive
            object={framePieces.leftRail}
            position={[-(width + railThickness) * 0.5, 0, 0]}
            rotation={[0, 0, Math.PI * 0.5]}
            scale={[height, 1, 1]}
          />
          <primitive
            object={framePieces.rightRail}
            position={[(width + railThickness) * 0.5, 0, 0]}
            rotation={[0, 0, -Math.PI * 0.5]}
            scale={[height, 1, 1]}
          />
          {(
            [
              [-1, 1],
              [1, 1],
              [1, -1],
              [-1, -1],
            ] as const
          ).map(([sx, sy], idx) => (
            <primitive
              key={`frame-corner-${idx}`}
              object={framePieces.corners[idx]}
              position={[
                sx * (width + railThickness) * 0.5,
                sy * (height + railThickness) * 0.5,
                0,
              ]}
            />
          ))}
        </group>
      ) : (
        <mesh position={[0, 0, 0.03]} castShadow>
          <boxGeometry args={[outerW, outerH, 0.06]} />
          <meshStandardMaterial color="#8C6E3B" roughness={0.38} metalness={0.75} />
        </mesh>
      )}

      {/* Unlit True-Color Artwork Canvas recessed inside the stepped gold frame */}
      <mesh position={[0, 0, 0.046]}>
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

      {/* Cream Gallery Label Card (#F2E8D2) with #2E2118 Serif Text */}
      <group position={[0, cardY, 0.016]}>
        <mesh position={[0, -0.012, -0.002]}>
          <planeGeometry args={[cardWidth + 0.022, cardHeight + 0.022]} />
          <meshBasicMaterial
            ref={cardShadowMatRef}
            color="#1A120B"
            transparent
            opacity={labelsVisible ? 0.28 : 0}
            depthWrite={false}
          />
        </mesh>

        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[cardWidth, cardHeight]} />
          <meshBasicMaterial
            ref={cardBgMatRef}
            color="#F2E8D2"
            transparent
            opacity={labelsVisible ? 0.96 : 0}
            depthWrite={false}
          />
        </mesh>

        <Text
          ref={titleTextRef}
          font={SERIF_FONT_URL}
          position={[0, 0.032, 0.004]}
          fontSize={0.048}
          color="#2E2118"
          fillOpacity={labelsVisible ? 1 : 0}
          anchorX="center"
          anchorY="middle"
          maxWidth={cardWidth - 0.08}
        >
          {shortTitle}
        </Text>

        <Text
          ref={metaTextRef}
          font={SERIF_FONT_URL}
          position={[0, -0.034, 0.004]}
          fontSize={0.04}
          color="#4A3828"
          fillOpacity={labelsVisible ? 0.9 : 0}
          anchorX="center"
          anchorY="middle"
          maxWidth={cardWidth - 0.08}
        >
          {`${work.artist}, ${work.year}`}
        </Text>
      </group>
    </group>
  );
};