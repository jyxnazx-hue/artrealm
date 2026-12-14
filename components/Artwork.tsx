import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';
import { createRichGoldFrameMaps } from './classicalMaterials';

interface ArtworkProps {
  work: ArtworkItem;
  springWallRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  inspectedAngleRef?: React.MutableRefObject<number | null>;
  wallRadius: number;
  wallBayArc: number;
  isWallActive: boolean;
  isHovered: boolean;
  isInspected: boolean;
  hasFocusedWork: boolean;
  hasInspectedWork: boolean;
  labelsVisible: boolean;
  onHoverIntentStart: () => void;
  onHoverEnd: () => void;
  onClickArtwork: () => void;
}

const SLOT_OFFSETS: Record<0 | 1 | 2, number> = {
  0: -0.160,
  1: 0,
  2: 0.160,
};

const SERIF_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-500-normal.woff';

// Wall drop shadow: rgba(40, 26, 14, 0.35), offset 0.04 m, blur 0.05 m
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
  uniform vec2 uHalfSize;
  uniform float uBlur;

  void main() {
    vec2 p = abs((vUv - 0.5) * (uHalfSize * 2.0 + uBlur * 4.0));
    vec2 q = max(p - uHalfSize, 0.0);
    float dist = length(q) / max(0.005, uBlur);
    float alpha = exp(-dist * dist * 2.2) * uShadowOpacity;
    gl_FragColor = vec4(40.0 / 255.0, 26.0 / 255.0, 14.0 / 255.0, alpha);
  }
`;

function createMiteredFrameGeometry(
  innerW: number,
  innerH: number,
  steps: [number, number][]
): THREE.BufferGeometry {
  const hw = innerW * 0.5;
  const hh = innerH * 0.5;

  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number]
  ) => {
    positions.push(...p0, ...p1, ...p2);
    uvs.push(...uv0, ...uv1, ...uv2);
  };

  for (let k = 0; k < steps.length - 1; k++) {
    const [d0, z0] = steps[k];
    const [d1, z1] = steps[k + 1];

    const v0 = k / (steps.length - 1);
    const v1 = (k + 1) / (steps.length - 1);

    const inCorners: [number, number, number][] = [
      [-hw - d0, -hh - d0, z0],
      [hw + d0, -hh - d0, z0],
      [hw + d0, hh + d0, z0],
      [-hw - d0, hh + d0, z0],
    ];

    const outCorners: [number, number, number][] = [
      [-hw - d1, -hh - d1, z1],
      [hw + d1, -hh - d1, z1],
      [hw + d1, hh + d1, z1],
      [-hw - d1, hh + d1, z1],
    ];

    for (let s = 0; s < 4; s++) {
      const n = (s + 1) % 4;
      const a = inCorners[s];
      const b = inCorners[n];
      const c = outCorners[n];
      const d = outCorners[s];

      const sideLen = s % 2 === 0 ? innerW + d1 * 2 : innerH + d1 * 2;
      pushTri(a, d, c, [0, v0], [0, v1], [sideLen, v1]);
      pushTri(a, c, b, [0, v0], [sideLen, v1], [sideLen, v0]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function isWorkOnPaper(medium: string): boolean {
  return /paper|watercolor|pastel|chalk|charcoal|gouache|drawing|print|etching|lithograph|graphite|ink/i.test(
    medium || ''
  );
}

function getSafeOilToneHex(work: ArtworkItem): string {
  const palette = ['#6A5A46', '#566468', '#786248', '#4F5A4E', '#7A5B44', '#58606E'];
  const raw = (work.toneHex || '').trim().toUpperCase();
  if (!raw || raw.startsWith('#F') || raw.startsWith('#E') || raw === '#FFFFFF') {
    const hash = work.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return palette[hash % palette.length];
  }
  return raw;
}

const iiifUrlCache = new Map<string, { standard: string; hiRes: string }>();

async function resolveOpenAccessArtworkUrls(
  work: ArtworkItem
): Promise<{ standard: string; hiRes: string } | null> {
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

    const urls = {
      standard: `https://www.artic.edu/iiif/2/${hit.image_id}/full/843,/0/default.jpg`,
      hiRes: `https://www.artic.edu/iiif/2/${hit.image_id}/full/1686,/0/default.jpg`,
    };
    iiifUrlCache.set(cacheKey, urls);
    return urls;
  } catch {
    return null;
  }
}

export const Artwork: React.FC<ArtworkProps> = ({
  work,
  springWallRef,
  hoveredAngleRef,
  inspectedAngleRef,
  wallRadius,
  wallBayArc,
  isHovered,
  isInspected,
  hasInspectedWork,
  labelsVisible,
  onHoverIntentStart,
  onHoverEnd,
  onClickArtwork,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const canvasMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const shadowMatRef = useRef<THREE.ShaderMaterial>(null);
  const glintMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardGroupRef = useRef<THREE.Group>(null);
  const cardShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardBgMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [standardTex, setStandardTex] = useState<THREE.Texture | null>(null);
  const [hiResTex, setHiResTex] = useState<THREE.Texture | null>(null);
  const [useHiRes, setUseHiRes] = useState(false);

  const hiResUrlRef = useRef<string | null>(null);
  const hiResLoadingRef = useRef(false);
  const hoverGlintElapsedRef = useRef<number | null>(null);
  const prevHoveredRef = useRef(false);

  const goldMaps = useMemo(() => createRichGoldFrameMaps(), []);
  useEffect(() => {
    return () => goldMaps.dispose();
  }, [goldMaps]);

  const liftRef = useRef(0);
  const labelLiftRef = useRef(0);
  const brightnessRef = useRef(1);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

  // Load standard-res texture on mount
  useEffect(() => {
    let cancelled = false;
    let loadedTex: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    const loadStandard = (url: string, onFail?: () => void) => {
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
          setStandardTex(tex);
        },
        undefined,
        () => {
          if (!cancelled && onFail) onFail();
        }
      );
    };

    const resolveAndLoad = async () => {
      const resolved = await resolveOpenAccessArtworkUrls(work);
      if (!cancelled && resolved) {
        hiResUrlRef.current = resolved.hiRes;
        loadStandard(resolved.standard);
      }
    };

    if (work.imageUrl) {
      hiResUrlRef.current = work.imageUrl;
      loadStandard(work.imageUrl, () => {
        void resolveAndLoad();
      });
    } else {
      void resolveAndLoad();
    }

    return () => {
      cancelled = true;
      if (loadedTex) loadedTex.dispose();
    };
  }, [work]);

  const triggerHiResPreload = useMemo(
    () => () => {
      if (hiResTex || hiResLoadingRef.current || !hiResUrlRef.current) return;
      hiResLoadingRef.current = true;
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        hiResUrlRef.current,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 8;
          tex.needsUpdate = true;
          setHiResTex(tex);
          hiResLoadingRef.current = false;
        },
        undefined,
        () => {
          hiResLoadingRef.current = false;
        }
      );
    },
    [hiResTex]
  );

  // Preload hi-res after 250ms of sustained hover
  useEffect(() => {
    if (!isHovered) return;
    const timer = window.setTimeout(() => {
      triggerHiResPreload();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [isHovered, triggerHiResPreload]);

  // On click (1000ms dolly), preload immediately and swap to hi-res at 40% (400ms) of the move
  useEffect(() => {
    if (!isInspected) {
      setUseHiRes(false);
      return;
    }
    triggerHiResPreload();
    const swapTimer = window.setTimeout(() => {
      setUseHiRes(true);
    }, 400);
    return () => window.clearTimeout(swapTimer);
  }, [isInspected, triggerHiResPreload]);

  useEffect(() => {
    return () => {
      if (hiResTex) hiResTex.dispose();
    };
  }, [hiResTex]);

  const isCenterSlot = work.slotInWall === 1;
  const maxHeight = isCenterSlot ? 1.38 : 1.24;
  const maxWidth = isCenterSlot ? 1.78 : 1.58;

  let artW = maxHeight * work.aspectRatio;
  let artH = maxHeight;
  if (artW > maxWidth) {
    artW = maxWidth;
    artH = artW / work.aspectRatio;
  }

  // No mat on oil paintings; works on paper get mat #EFE3C8
  const hasMat = isWorkOnPaper(work.medium);
  const matPad = hasMat ? 0.052 : 0.0;
  const innerOpeningW = artW + matPad * 2;
  const innerOpeningH = artH + matPad * 2;

  // 3D stepped profile standing 0.06 m off the wall; canvas set back 0.02 m (at z = 0.04 m)
  const railWidth = 0.082;
  const outerW = innerOpeningW + railWidth * 2;
  const outerH = innerOpeningH + railWidth * 2;

  const { giltSlipGeo, darkCoveGeo, outerWalnutGeo } = useMemo(() => {
    // 1. Gilt slip (#C49C72) hugging the recessed canvas opening
    const giltGeo = createMiteredFrameGeometry(innerOpeningW, innerOpeningH, [
      [0.0, 0.040],
      [0.0, 0.048],
      [0.016, 0.052],
    ]);

    // 2. Dark stepped cove (#3B2716)
    const coveGeo = createMiteredFrameGeometry(innerOpeningW, innerOpeningH, [
      [0.016, 0.052],
      [0.024, 0.044],
      [0.042, 0.046],
    ]);

    // 3. Outer walnut rail (#5A361B) standing 0.06 m proud of wall
    const outerGeo = createMiteredFrameGeometry(innerOpeningW, innerOpeningH, [
      [0.042, 0.046],
      [0.050, 0.060],
      [0.082, 0.060],
      [0.082, 0.0],
    ]);

    return { giltSlipGeo: giltGeo, darkCoveGeo: coveGeo, outerWalnutGeo: outerGeo };
  }, [innerOpeningW, innerOpeningH]);

  useEffect(() => {
    return () => {
      giltSlipGeo.dispose();
      darkCoveGeo.dispose();
      outerWalnutGeo.dispose();
    };
  }, [giltSlipGeo, darkCoveGeo, outerWalnutGeo]);

  const cardWidth = Math.min(Math.max(artW * 0.72, 0.88), 1.24);
  const cardHeight = 0.168;
  const baseCardY = -(outerH * 0.5 + 0.145);

  const shadowUniforms = useMemo(
    () => ({
      uShadowOpacity: { value: 0.35 },
      uHalfSize: { value: new THREE.Vector2(outerW * 0.5, outerH * 0.5) },
      uBlur: { value: 0.05 },
    }),
    [outerW, outerH]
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
    if (isInspected && inspectedAngleRef) {
      inspectedAngleRef.current = theta;
    }

    // Trigger 400ms top-edge gilt glint travel when hover starts
    if (isHovered && !prevHoveredRef.current) {
      hoverGlintElapsedRef.current = 0;
    }
    prevHoveredRef.current = isHovered;

    // 180ms frame lift of 0.015 m on hover
    const targetLift = isHovered ? 0.015 : 0;
    const hoverAlpha = 1 - Math.exp(-dt * 18);
    liftRef.current += (targetLift - liftRef.current) * hoverAlpha;

    const r = wallRadius - liftRef.current;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.56;
    group.rotation.y = -theta;

    // 180ms label lift of 4 px (~0.012 m) on hover
    const targetLabelLift = isHovered ? 0.012 : 0;
    labelLiftRef.current += (targetLabelLift - labelLiftRef.current) * hoverAlpha;
    if (cardGroupRef.current) {
      cardGroupRef.current.position.y = baseCardY + labelLiftRef.current;
    }

    // Faint gilt glint shifting with camera angle + traveling across top edge in 400ms on hover
    if (glintMatRef.current) {
      const halfSpan = innerOpeningW * 0.44;
      if (hoverGlintElapsedRef.current !== null) {
        hoverGlintElapsedRef.current += dt;
        const p = Math.min(1, hoverGlintElapsedRef.current / 0.4); // 400ms sweep
        const ease = p * p * (3 - 2 * p);
        glintMatRef.current.userData.x = -halfSpan + ease * (halfSpan * 2);
        glintMatRef.current.opacity = Math.sin(p * Math.PI) * 0.65;
        if (p >= 1) hoverGlintElapsedRef.current = null;
      } else {
        // Faint camera-angle shift at rest
        glintMatRef.current.userData.x = THREE.MathUtils.clamp(-theta * 1.4, -halfSpan, halfSpan);
        glintMatRef.current.opacity = 0.24;
      }
      const mesh = glintMatRef.current.userData.mesh as THREE.Mesh | undefined;
      if (mesh) {
        mesh.position.x = glintMatRef.current.userData.x;
      }
    }

    // Painting brightness: +4% only (1.04) on hover; neighbors fade to 35% on click
    const targetBrightness =
      hasInspectedWork && !isInspected ? 0.35 : isHovered ? 1.04 : 1.0;
    const brightRate = hasInspectedWork ? 7.5 : 18;
    brightnessRef.current +=
      (targetBrightness - brightnessRef.current) * (1 - Math.exp(-dt * brightRate));
    if (canvasMatRef.current) {
      const b = brightnessRef.current;
      canvasMatRef.current.color.setRGB(b, b, b);
    }

    // Labels fade out in 200ms on click or when moving
    const showLabel = labelsVisible && !hasInspectedWork;
    const targetLabelOp = showLabel ? 1 : 0;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * 16));

    const op = labelOpacityRef.current;
    if (cardShadowMatRef.current) cardShadowMatRef.current.opacity = op * 0.22;
    if (cardBgMatRef.current) cardBgMatRef.current.opacity = op * 0.96;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op * 0.9;
  });

  const activeTex = useHiRes && hiResTex ? hiResTex : standardTex;
  const shortTitle =
    work.title.length > 36 ? `${work.title.slice(0, 34).trim()}…` : work.title;
  const fallbackOilHex = useMemo(() => getSafeOilToneHex(work), [work]);

  // 6-10px inner rabbet shadow along top and left edges (#2B1A0D)
  const innerShadowBand = 0.016;

  return (
    <group
      ref={groupRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverIntentStart();
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (isHovered) hoveredAngleRef.current = null;
        onHoverEnd();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClickArtwork();
      }}
    >
      {/* Wall drop-shadow: rgba(40, 26, 14, 0.35), offset 0.04 m, blur 0.05 m */}
      <mesh position={[0.04, -0.04, 0.002]}>
        <planeGeometry args={[outerW + 0.2, outerH + 0.2]} />
        <shaderMaterial
          ref={shadowMatRef}
          uniforms={shadowUniforms}
          vertexShader={SHADOW_VERT}
          fragmentShader={SHADOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* One slim picture light per work (#B8935A slender brass tube, no boxy fixtures) */}
      <group position={[0, outerH * 0.5 + 0.052, 0.048]}>
        <mesh rotation={[0, 0, Math.PI * 0.5]}>
          <cylinderGeometry args={[0.008, 0.008, Math.min(outerW * 0.44, 0.62), 14]} />
          <meshStandardMaterial color="#B8935A" roughness={0.34} metalness={0.78} />
        </mesh>
        {([-1, 1] as const).map((side) => (
          <mesh
            key={`arm-${side}`}
            position={[side * Math.min(outerW * 0.16, 0.22), -0.014, -0.024]}
            rotation={[0.45, 0, 0]}
          >
            <cylinderGeometry args={[0.0028, 0.0028, 0.052, 8]} />
            <meshStandardMaterial color="#9E7B46" roughness={0.4} metalness={0.72} />
          </mesh>
        ))}
      </group>

      {/* 3D Stepped Museum Frame standing 0.06 m off wall:
          Outer rail #5A361B, dark cove #3B2716, gilt slip #C49C72 */}
      <mesh geometry={outerWalnutGeo}>
        <meshStandardMaterial
          map={goldMaps.albedoMap}
          normalMap={goldMaps.normalMap}
          color="#5A361B"
          roughness={0.46}
          metalness={0.18}
        />
      </mesh>

      {/* Top edge lit #8C673E along outer rail */}
      <mesh position={[0, outerH * 0.5 - 0.004, 0.0605]}>
        <planeGeometry args={[outerW - 0.01, 0.009]} />
        <meshBasicMaterial color="#8C673E" toneMapped={false} />
      </mesh>

      {/* Dark stepped cove (#3B2716) */}
      <mesh geometry={darkCoveGeo}>
        <meshBasicMaterial color="#3B2716" toneMapped={false} />
      </mesh>

      {/* Inner gilt slip (#C49C72) */}
      <mesh geometry={giltSlipGeo}>
        <meshStandardMaterial
          color="#C49C72"
          roughness={0.32}
          metalness={0.68}
        />
      </mesh>

      {/* Faint gilt glint shifting with camera & traveling top edge in 400ms on hover */}
      <mesh
        position={[0, innerOpeningH * 0.5 + 0.007, 0.0525]}
        ref={(m) => {
          if (m && glintMatRef.current) glintMatRef.current.userData.mesh = m;
        }}
      >
        <planeGeometry args={[0.16, 0.006]} />
        <meshBasicMaterial
          ref={glintMatRef}
          color="#FFE2A8"
          transparent
          opacity={0.24}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Optional archival mat (#EFE3C8) ONLY for works on paper; oil paintings have no mat */}
      {hasMat && (
        <mesh position={[0, 0, 0.039]}>
          <planeGeometry args={[innerOpeningW, innerOpeningH]} />
          <meshBasicMaterial color="#EFE3C8" toneMapped={false} />
        </mesh>
      )}

      {/* Canvas set back 0.02 m (at z = 0.040 m inside 0.060 m frame) */}
      <mesh position={[0, 0, 0.040]}>
        <planeGeometry args={[artW, artH]} />
        {activeTex ? (
          <meshBasicMaterial
            ref={canvasMatRef}
            key={activeTex.uuid}
            map={activeTex}
            toneMapped={false}
          />
        ) : (
          <meshBasicMaterial ref={canvasMatRef} color={fallbackOilHex} toneMapped={false} />
        )}
      </mesh>

      {/* Inner rabbet shadow #2B1A0D (6-10 px top & left) proving 0.02 m canvas setback */}
      <mesh position={[0, innerOpeningH * 0.5 - innerShadowBand * 0.5, 0.0408]}>
        <planeGeometry args={[innerOpeningW, innerShadowBand]} />
        <meshBasicMaterial color="#2B1A0D" transparent opacity={0.78} depthWrite={false} />
      </mesh>
      <mesh position={[-innerOpeningW * 0.5 + innerShadowBand * 0.5, 0, 0.0408]}>
        <planeGeometry args={[innerShadowBand, innerOpeningH]} />
        <meshBasicMaterial color="#2B1A0D" transparent opacity={0.78} depthWrite={false} />
      </mesh>

      {/* LABELS: Card #EFE3CC, text #3A2A1E, 13-14 px serif, lifts 4 px on hover */}
      <group ref={cardGroupRef} position={[0, baseCardY, 0.012]}>
        <mesh position={[0.006, -0.008, -0.001]}>
          <planeGeometry args={[cardWidth + 0.016, cardHeight + 0.016]} />
          <meshBasicMaterial
            ref={cardShadowMatRef}
            color="#3B2716"
            transparent
            opacity={labelsVisible ? 0.22 : 0}
            depthWrite={false}
          />
        </mesh>

        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[cardWidth, cardHeight]} />
          <meshBasicMaterial
            ref={cardBgMatRef}
            color="#EFE3CC"
            transparent
            opacity={labelsVisible ? 0.96 : 0}
            depthWrite={false}
          />
        </mesh>

        <Text
          ref={titleTextRef}
          font={SERIF_FONT_URL}
          position={[0, 0.030, 0.003]}
          fontSize={0.046}
          color="#3A2A1E"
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
          position={[0, -0.032, 0.003]}
          fontSize={0.039}
          color="#3A2A1E"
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