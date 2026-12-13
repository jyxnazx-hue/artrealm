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
  0: -0.160,
  1: 0,
  2: 0.160,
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
    vec2 boxP = abs(vUv - vec2(0.515, 0.48)) * 2.0;
    vec2 boxQ = max(boxP - vec2(0.71, 0.71), 0.0);
    float dist = length(boxQ) / 0.18;
    float underBias = 0.68 + 0.52 * smoothstep(0.30, 0.88, 1.0 - vUv.y);
    float alpha = exp(-dist * dist * 3.5) * uShadowOpacity * underBias;
    gl_FragColor = vec4(0.14, 0.09, 0.05, alpha);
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

/** Prevents blank white canvases when an Open Access image is loading or unavailable */
function getSafeOilToneHex(work: ArtworkItem): string {
  const palette = ['#6A5A46', '#566468', '#786248', '#4F5A4E', '#7A5B44', '#58606E'];
  const raw = (work.toneHex || '').trim().toUpperCase();
  if (!raw || raw.startsWith('#F') || raw.startsWith('#E') || raw === '#FFFFFF') {
    const hash = work.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return palette[hash % palette.length];
  }
  return raw;
}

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
  const goldMaps = useMemo(() => createRichGoldFrameMaps(), []);

  useEffect(() => {
    return () => goldMaps.dispose();
  }, [goldMaps]);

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
  const maxHeight = isCenterSlot ? 1.52 : 1.38;
  const maxWidth = isCenterSlot ? 1.92 : 1.74;

  let width = maxHeight * work.aspectRatio;
  let height = maxHeight;
  if (width > maxWidth) {
    width = maxWidth;
    height = width / work.aspectRatio;
  }

  // Stepped honey-gold & wood-grained museum frame matching image_0a98ef.jpg
  const rabbetGap = 0.008;
  const railWidth = 0.094;
  const outerW = width + (rabbetGap + railWidth) * 2;
  const outerH = height + (rabbetGap + railWidth) * 2;

  const { goldMoldingGeo, darkOuterGeo } = useMemo(() => {
    const inW = width + rabbetGap * 2;
    const inH = height + rabbetGap * 2;

    const goldGeo = createMiteredFrameGeometry(inW, inH, [
      [0.0, 0.036],
      [0.012, 0.048],
      [0.022, 0.042],
      [0.034, 0.052],
      [0.058, 0.068],
      [0.076, 0.062],
      [0.085, 0.054],
    ]);

    const outerGeo = createMiteredFrameGeometry(inW, inH, [
      [0.083, 0.056],
      [0.094, 0.066],
      [0.094, 0.0],
    ]);

    return { goldMoldingGeo: goldGeo, darkOuterGeo: outerGeo };
  }, [width, height]);

  useEffect(() => {
    return () => {
      goldMoldingGeo.dispose();
      darkOuterGeo.dispose();
    };
  }, [goldMoldingGeo, darkOuterGeo]);

  const cardWidth = Math.min(Math.max(width * 0.72, 0.88), 1.24);
  const cardHeight = 0.175;
  const cardY = -(outerH * 0.5 + 0.155);

  const shadowUniforms = useMemo(
    () => ({
      uShadowOpacity: { value: 0.48 },
    }),
    []
  );

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.05);
    const wallOffset = work.globalWall - springWallRef.current;
    const theta = wallOffset * wallBayArc + SLOT_OFFSETS[work.slotInWall];

    if (isHovered || isInspected) {
      hoveredAngleRef.current = theta;
    }

    const liftZ = isInspected ? 0.42 : isHovered ? 0.09 : 0;
    const r = wallRadius - 0.06 - liftZ;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = isInspected ? 1.56 : 1.54;
    group.rotation.y = -theta;

    let targetScale = isHovered ? 1.045 : isWallActive ? 1.0 : 0.94;
    if (isInspected) {
      const perspCam = camera as THREE.PerspectiveCamera;
      const distToCam = Math.max(2.0, perspCam.position.z - group.position.z);
      const visibleHeightAtArt =
        2 * distToCam * Math.tan(THREE.MathUtils.degToRad(perspCam.fov * 0.5));
      targetScale = (visibleHeightAtArt * 0.78) / outerH;
    }

    scaleRef.current += (targetScale - scaleRef.current) * (1 - Math.exp(-dt * 10));
    group.scale.set(scaleRef.current, scaleRef.current, 1);

    const isHero = isHovered || isInspected;
    const targetBrightness = hasFocusedWork && !isHero ? 0.55 : 1.0;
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
  const fallbackOilHex = useMemo(() => getSafeOilToneHex(work), [work]);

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
      {/* Directional drop-shadow cast onto the creamish boiserie wall */}
      <mesh position={[0.016, -0.02, -0.002]}>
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

      {/* Dark Walnut Outer Frame Shell & Deep Shadow Rabbet (image_0a98ef.jpg) */}
      {/* Warm Walnut-Bronze Outer Frame Shell & Deep Shadow Rabbet */}
   <mesh geometry={darkOuterGeo} castShadow>
     <meshStandardMaterial color="#6E4C28" roughness={0.44} metalness={0.28} />
   </mesh>
   <mesh position={[0, 0, 0.035]}>
     <planeGeometry args={[width + rabbetGap * 2, height + rabbetGap * 2]} />
     <meshBasicMaterial color="#24160A" toneMapped={false} />
   </mesh>

   {/* Lighter Luminous Honey-Gold Stepped Molding */}
   <mesh geometry={goldMoldingGeo} castShadow receiveShadow>
     <meshStandardMaterial
       map={goldMaps.albedoMap}
       normalMap={goldMaps.normalMap}
       normalScale={new THREE.Vector2(1.2, 1.2)}
       roughnessMap={goldMaps.roughnessMap}
       color="#FFF4D4"
       roughness={0.32}
       metalness={0.54}
     />
   </mesh>

      {/* Unlit True-Color Artwork Surface (never blank white) */}
      <mesh position={[0, 0, 0.039]}>
        <planeGeometry args={[width, height]} />
        {texture ? (
          <meshBasicMaterial
            ref={canvasMatRef}
            key={texture.uuid}
            map={texture}
            toneMapped={false}
          />
        ) : (
          <meshBasicMaterial ref={canvasMatRef} color={fallbackOilHex} toneMapped={false} />
        )}
      </mesh>

      {/* Cream Gallery Label Card (#F2E8D2) with #2E2118 Serif Text */}
      <group position={[0, cardY, 0.014]}>
        <mesh position={[0, -0.012, -0.002]}>
          <planeGeometry args={[cardWidth + 0.022, cardHeight + 0.022]} />
          <meshBasicMaterial
            ref={cardShadowMatRef}
            color="#24170C"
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