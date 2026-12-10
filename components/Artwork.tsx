import React, { useEffect, useRef, useState } from 'react';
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
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [texture, setTexture] = useState<THREE.Texture | null>(null);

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

  // Dark walnut/bronze museum frame + warm cream inner mat (from Screenshot 2026-12-07 095521)
  const frameBorder = 0.055;
  const matBorder = 0.036;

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
    const r = wallRadius - 0.11 - liftZ;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.54;
    group.rotation.y = -theta;

    const targetScale = isInspected ? 1.06 : isHovered ? 1.05 : isWallActive ? 1.0 : 0.94;
    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    const isHero = isHovered || isInspected;
    const targetBrightness = hasFocusedWork && !isHero ? 0.8 : 1.0;
    brightnessRef.current +=
      (targetBrightness - brightnessRef.current) * (1 - Math.exp(-dt * 10));
    if (canvasMatRef.current) {
      const b = brightnessRef.current;
      canvasMatRef.current.color.setRGB(b, b, b);
    }

    const showLabel = labelsVisible && !isInspected;
    const targetLabelOp = showLabel ? 1 : 0;
    const labelRate = showLabel ? 9 : 22;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * labelRate));

    const op = labelOpacityRef.current;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op * 0.9;
  });

  const shortTitle =
    work.title.length > 36 ? `${work.title.slice(0, 34).trim()}…` : work.title;
  const labelY = -(height * 0.5 + frameBorder + 0.11);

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
      {/* Dark walnut/bronze museum frame */}
      <mesh position={[0, 0, 0.02]} castShadow>
        <boxGeometry args={[width + frameBorder * 2, height + frameBorder * 2, 0.036]} />
        <meshStandardMaterial color="#362B20" roughness={0.55} metalness={0.15} />
      </mesh>

      {/* Warm cream archival mat */}
      <mesh position={[0, 0, 0.04]}>
        <planeGeometry args={[width + matBorder, height + matBorder]} />
        <meshBasicMaterial color="#F5EDE0" toneMapped={false} />
      </mesh>

      {/* Unlit crisp artwork surface */}
      <mesh position={[0, 0, 0.044]}>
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

      {/* Direct etched serif wall typography below frame */}
      <Text
        ref={titleTextRef}
        font={SERIF_FONT_URL}
        position={[0, labelY, 0.04]}
        fontSize={0.052}
        color={isHovered ? '#1A130C' : '#261D15'}
        fillOpacity={labelsVisible ? 1 : 0}
        anchorX="center"
        anchorY="top"
        maxWidth={width + 0.18}
      >
        {shortTitle}
      </Text>

      <Text
        ref={metaTextRef}
        font={SERIF_FONT_URL}
        position={[0, labelY - 0.068, 0.04]}
        fontSize={0.044}
        color="#3D3124"
        fillOpacity={labelsVisible ? 0.9 : 0}
        anchorX="center"
        anchorY="top"
        maxWidth={width + 0.18}
      >
        {`${work.artist}, ${work.year}`}
      </Text>
    </group>
  );
};
