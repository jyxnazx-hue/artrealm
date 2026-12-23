import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { type ArtworkItem } from '../store/useMuseumStore';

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
  0: -0.142,
  1: 0,
  2: 0.142,
};

const SERIF_FONT_URL =
  'https://cdn.jsdelivr.net/fontsource/fonts/eb-garamond@latest/latin-500-normal.woff';

// Soft downward-weighted warm drop shadow matching overhead gallery lighting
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
    // Stronger cast directly beneath the frame than above
    float downwardWeight = mix(0.42, 1.0, smoothstep(0.92, 0.12, vUv.y));
    float alpha = exp(-dist * dist * 2.1) * uShadowOpacity * downwardWeight;
    gl_FragColor = vec4(56.0 / 255.0, 42.0 / 255.0, 26.0 / 255.0, alpha);
  }
`;

// Antique bronze-walnut stepped European museum frame shader modeled directly on image_ec6a71.png
const FRAME_VERT = `
  varying vec2 vUv;
  varying vec3 vObjNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vObjNormal = normalize(normal);
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAME_FRAG = `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vObjNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

  uniform vec2 uInnerHalf;
  uniform float uDim;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // vUv.x = distance along rail (meters); vUv.y = 0 (inner rabbet) -> 1 (outer wall return)
    float t = vUv.y;

    // Cross-section bronze & walnut patina stops matching image_ec6a71.png
    vec3 deepUmber   = vec3(0.24, 0.17, 0.10); // #3D2B1A recessed groove / dark underside
    vec3 warmWalnut  = vec3(0.45, 0.34, 0.21); // #735736 main antique wood-bronze body
    vec3 honeyBronze = vec3(0.67, 0.54, 0.37); // #AB8A5E satin lit crest & inner shelf
    vec3 giltAccent  = vec3(0.75, 0.62, 0.43); // #BF9E6E thin inner fillet & outer catchlight

    // Profile banding from inner canvas edge (t = 0) to outer wall return (t = 1)
    vec3 baseCol = warmWalnut;
    // Inner setback lip & gilt fillet
    float giltBand = smoothstep(0.06, 0.12, t) * (1.0 - smoothstep(0.15, 0.22, t));
    // Micro shadow groove separating slip from cove
    float groove1 = smoothstep(0.18, 0.23, t) * (1.0 - smoothstep(0.27, 0.33, t));
    // Raised inner astragal bead
    float bead = smoothstep(0.30, 0.36, t) * (1.0 - smoothstep(0.40, 0.45, t));
    // Scooped concave cove leading to broad outer crest
    float crest = smoothstep(0.55, 0.68, t) * (1.0 - smoothstep(0.84, 0.92, t));
    // Wall return shadow
    float outerReturn = smoothstep(0.86, 0.98, t);

    baseCol = mix(baseCol, giltAccent, giltBand * 0.72 + bead * 0.45);
    baseCol = mix(baseCol, deepUmber, groove1 * 0.68 + outerReturn * 0.52);
    baseCol = mix(baseCol, honeyBronze, crest * 0.78);

    // Fine brushed wood & antique bronze leaf grain running parallel to each rail
    float grain1 = sin(t * 78.0 + sin(vUv.x * 4.5) * 0.65) * 0.5 + 0.5;
    float grain2 = hash12(vec2(floor(vUv.x * 65.0), floor(t * 95.0)));
    float patina = 0.93 + grain1 * 0.08 + (grain2 - 0.5) * 0.06;
    baseCol *= patina;

    // Top-down directional museum light (overhead picture light + soft upper-left clerestory)
    vec3 L = normalize(vec3(-0.18, 0.88, 0.62));
    vec3 N = normalize(vObjNormal);
    float ndl = dot(N, L);

    // Crucially lights the upward-facing bottom inner shelf & top crest, softly shades downward faces
    float lightFactor = 0.58 + 0.56 * smoothstep(-0.65, 0.92, ndl);

    // Subtle satin bronze view-dependent sheen
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 22.0) * (0.14 + 0.16 * crest + 0.12 * giltBand);

    vec3 col = baseCol * lightFactor + vec3(0.95, 0.84, 0.65) * spec;

    // Crisp whisper-thin 45-degree corner miter join line at all 4 corners
    vec2 beyond = max(abs(vLocalPos.xy) - uInnerHalf, vec2(0.0));
    float miterDist = abs(beyond.x - beyond.y) * 0.7071;
    float inCorner = step(0.002, beyond.x) * step(0.002, beyond.y);
    float miterLine = (1.0 - smoothstep(0.0, 0.0032, miterDist)) * inCorner;
    col *= (1.0 - miterLine * 0.24);

    // Never crush to black
    col = max(col * uDim, vec3(0.20, 0.14, 0.08) * max(0.35, uDim));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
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
  const glintMeshRef = useRef<THREE.Mesh>(null);
  const glintMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardGroupRef = useRef<THREE.Group>(null);
  const cardShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardBgMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const cardBorderMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const titleTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);
  const metaTextRef = useRef<THREE.Mesh & { fillOpacity?: number }>(null);

  const [standardTex, setStandardTex] = useState<THREE.Texture | null>(null);
  const [hiResTex, setHiResTex] = useState<THREE.Texture | null>(null);
  const [useHiRes, setUseHiRes] = useState(false);

  const hiResUrlRef = useRef<string | null>(null);
  const hiResLoadingRef = useRef(false);
  const hoverGlintElapsedRef = useRef<number | null>(null);
  const prevHoveredRef = useRef(false);

  const liftRef = useRef(0);
  const labelLiftRef = useRef(0);
  const brightnessRef = useRef(1);
  const labelOpacityRef = useRef(labelsVisible ? 1 : 0);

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

  useEffect(() => {
    if (!isHovered) return;
    const timer = window.setTimeout(() => {
      triggerHiResPreload();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [isHovered, triggerHiResPreload]);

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
  const maxWidth = isCenterSlot ? 1.72 : 1.52;

  let artW = maxHeight * work.aspectRatio;
  let artH = maxHeight;
  if (artW > maxWidth) {
    artW = maxWidth;
    artH = artW / work.aspectRatio;
  }

  const hasMat = isWorkOnPaper(work.medium);
  const matPad = hasMat ? 0.052 : 0.0;
  const innerOpeningW = artW + matPad * 2;
  const innerOpeningH = artH + matPad * 2;

  // Classic stepped scoop profile matching image_ec6a71.png (0.094m wide, 0.060m deep, canvas at 0.036m)
  const railWidth = 0.094;
  const outerW = innerOpeningW + railWidth * 2;
  const outerH = innerOpeningH + railWidth * 2;

  const frameGeo = useMemo(() => {
    return createMiteredFrameGeometry(innerOpeningW, innerOpeningH, [
      [0.000, 0.034], // inner setback rabbet
      [0.000, 0.044], // inner lip face (upward on bottom rail catches overhead light!)
      [0.008, 0.044], // gilt inner slip
      [0.014, 0.038], // dark micro-groove
      [0.022, 0.048], // raised inner astragal bead
      [0.028, 0.048],
      [0.038, 0.040], // scooped concave hollow
      [0.052, 0.044],
      [0.068, 0.056], // broad rounded shoulder
      [0.082, 0.060], // crest
      [0.090, 0.056],
      [0.094, 0.048], // outer chamfer
      [0.094, 0.000], // solid wall return
    ]);
  }, [innerOpeningW, innerOpeningH]);

  useEffect(() => {
    return () => frameGeo.dispose();
  }, [frameGeo]);

  const frameUniforms = useMemo(
    () => ({
      uInnerHalf: { value: new THREE.Vector2(innerOpeningW * 0.5, innerOpeningH * 0.5) },
      uDim: { value: 1.0 },
    }),
    [innerOpeningW, innerOpeningH]
  );

  // Shared horizontal baseline across all 3 artworks in the bay (eliminates jagged staircase)
  const cardWidth = Math.min(Math.max(artW * 0.70, 0.84), 1.18);
  const cardHeight = 0.148;
  const baseCardY = -0.94;

  const shadowUniforms = useMemo(
    () => ({
      uShadowOpacity: { value: 0.42 },
      uHalfSize: { value: new THREE.Vector2(outerW * 0.5, outerH * 0.5) },
      uBlur: { value: 0.062 },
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

    if (isHovered && !prevHoveredRef.current) {
      hoverGlintElapsedRef.current = 0;
    }
    prevHoveredRef.current = isHovered;

    const targetLift = isHovered ? 0.015 : 0;
    const hoverAlpha = 1 - Math.exp(-dt * 18);
    liftRef.current += (targetLift - liftRef.current) * hoverAlpha;

    const r = wallRadius - liftRef.current;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.56;
    group.rotation.y = -theta;

    const targetLabelLift = isHovered ? 0.012 : 0;
    labelLiftRef.current += (targetLabelLift - labelLiftRef.current) * hoverAlpha;
    if (cardGroupRef.current) {
      cardGroupRef.current.position.y = baseCardY + labelLiftRef.current;
    }

    // Subtle gilt glint along the top inner slip shifting with camera & sweeping in 400ms on hover
    if (glintMatRef.current && glintMeshRef.current) {
      const halfSpan = innerOpeningW * 0.42;
      if (hoverGlintElapsedRef.current !== null) {
        hoverGlintElapsedRef.current += dt;
        const p = Math.min(1, hoverGlintElapsedRef.current / 0.4);
        const ease = p * p * (3 - 2 * p);
        glintMeshRef.current.position.x = -halfSpan + ease * (halfSpan * 2);
        glintMatRef.current.opacity = Math.sin(p * Math.PI) * 0.62;
        if (p >= 1) hoverGlintElapsedRef.current = null;
      } else {
        glintMeshRef.current.position.x = THREE.MathUtils.clamp(-theta * 1.4, -halfSpan, halfSpan);
        glintMatRef.current.opacity = 0.22;
      }
    }

    const targetBrightness =
      hasInspectedWork && !isInspected ? 0.35 : isHovered ? 1.04 : 1.0;
    const brightRate = hasInspectedWork ? 7.5 : 18;
    brightnessRef.current +=
      (targetBrightness - brightnessRef.current) * (1 - Math.exp(-dt * brightRate));
    if (canvasMatRef.current) {
      const b = brightnessRef.current;
      canvasMatRef.current.color.setRGB(b, b, b);
    }
    frameUniforms.uDim.value = hasInspectedWork && !isInspected ? 0.45 : 1.0;

    const showLabel = labelsVisible && !hasInspectedWork;
    const targetLabelOp = showLabel ? 1 : 0;
    labelOpacityRef.current +=
      (targetLabelOp - labelOpacityRef.current) * (1 - Math.exp(-dt * 16));

    const op = labelOpacityRef.current;
    if (cardShadowMatRef.current) cardShadowMatRef.current.opacity = op * 0.20;
    if (cardBgMatRef.current) cardBgMatRef.current.opacity = op * 0.96;
    if (cardBorderMatRef.current) cardBorderMatRef.current.opacity = op * 0.55;
    if (titleTextRef.current) titleTextRef.current.fillOpacity = op;
    if (metaTextRef.current) metaTextRef.current.fillOpacity = op * 0.88;
  });

  const activeTex = useHiRes && hiResTex ? hiResTex : standardTex;
  const shortTitle =
    work.title.length > 36 ? `${work.title.slice(0, 34).trim()}…` : work.title;
  const fallbackOilHex = useMemo(() => getSafeOilToneHex(work), [work]);

  const innerShadowBand = 0.014;
  const lampBarW = Math.min(outerW * 0.46, 0.64);
  const armOffsetX = lampBarW * 0.36;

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
      {/* Downward-weighted soft wall drop shadow */}
      <mesh position={[0.018, -0.055, 0.002]}>
        <planeGeometry args={[outerW + 0.25, outerH + 0.25]} />
        <shaderMaterial
          ref={shadowMatRef}
          uniforms={shadowUniforms}
          vertexShader={SHADOW_VERT}
          fragmentShader={SHADOW_FRAG}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Brushed-Bronze Picture Light with wall-mounted backplates & glowing underside diffuser */}
      <group position={[0, outerH * 0.5 + 0.052, 0.056]}>
        {/* Lamp shade bar */}
        <mesh rotation={[0, 0, Math.PI * 0.5]}>
          <cylinderGeometry args={[0.009, 0.009, lampBarW, 14]} />
          <meshBasicMaterial color="#9A7E56" toneMapped={false} />
        </mesh>
        {/* Warm lit underside diffuser facing down onto painting */}
        <mesh position={[0, -0.0085, 0.001]} rotation={[Math.PI * 0.5, 0, 0]}>
          <planeGeometry args={[lampBarW - 0.04, 0.012]} />
          <meshBasicMaterial color="#FFE9BE" toneMapped={false} />
        </mesh>
        {/* Slender mounting arms + wall escutcheon plates */}
        {([-1, 1] as const).map((side) => (
          <group key={`mount-${side}`} position={[side * armOffsetX, 0, 0]}>
            <mesh position={[0, -0.014, -0.028]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.0028, 0.0028, 0.06, 8]} />
              <meshBasicMaterial color="#7C6342" toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.026, -0.052]}>
              <cylinderGeometry args={[0.014, 0.014, 0.008, 12]} />
              <meshBasicMaterial color="#876C48" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Single continuous 45-degree mitered stepped antique bronze-walnut frame (image_ec6a71.png) */}
      <mesh geometry={frameGeo}>
        <shaderMaterial
          uniforms={frameUniforms}
          vertexShader={FRAME_VERT}
          fragmentShader={FRAME_FRAG}
          toneMapped={false}
        />
      </mesh>

      {/* Top-edge warm gilt glint shifting with camera & sweeping in 400ms on hover */}
      <mesh ref={glintMeshRef} position={[0, innerOpeningH * 0.5 + 0.005, 0.046]}>
        <planeGeometry args={[0.16, 0.005]} />
        <meshBasicMaterial
          ref={glintMatRef}
          color="#FFE6B5"
          transparent
          opacity={0.22}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Archival mat ONLY for works on paper */}
      {hasMat && (
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[innerOpeningW, innerOpeningH]} />
          <meshBasicMaterial color="#E5D8BE" toneMapped={false} />
        </mesh>
      )}

      {/* Canvas set back inside the stepped frame */}
      <mesh position={[0, 0, 0.036]}>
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

      {/* Crisp inner rabbet shadow along top & left edges confirming physical setback */}
      <mesh position={[0, innerOpeningH * 0.5 - innerShadowBand * 0.5, 0.037]}>
        <planeGeometry args={[innerOpeningW, innerShadowBand]} />
        <meshBasicMaterial color="#2B1D10" transparent opacity={0.68} depthWrite={false} />
      </mesh>
      <mesh position={[-innerOpeningW * 0.5 + innerShadowBand * 0.5, 0, 0.037]}>
        <planeGeometry args={[innerShadowBand, innerOpeningH]} />
        <meshBasicMaterial color="#2B1D10" transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Shared-baseline quiet warm parchment plaque (#D8CCB6) */}
      <group ref={cardGroupRef} position={[0, baseCardY, 0.012]}>
        <mesh position={[0.008, -0.01, -0.002]}>
          <planeGeometry args={[cardWidth + 0.016, cardHeight + 0.016]} />
          <meshBasicMaterial
            ref={cardShadowMatRef}
            color="#584836"
            transparent
            opacity={labelsVisible ? 0.20 : 0}
            depthWrite={false}
          />
        </mesh>

        {/* Subtle hairline border */}
        <mesh position={[0, 0, -0.0005]}>
          <planeGeometry args={[cardWidth + 0.008, cardHeight + 0.008]} />
          <meshBasicMaterial
            ref={cardBorderMatRef}
            color="#B0A088"
            transparent
            opacity={labelsVisible ? 0.55 : 0}
            depthWrite={false}
          />
        </mesh>

        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[cardWidth, cardHeight]} />
          <meshBasicMaterial
            ref={cardBgMatRef}
            color="#D8CCB6"
            transparent
            opacity={labelsVisible ? 0.96 : 0}
            depthWrite={false}
          />
        </mesh>

        <Text
          ref={titleTextRef}
          font={SERIF_FONT_URL}
          position={[0, 0.028, 0.003]}
          fontSize={0.044}
          color="#3A2E22"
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
          position={[0, -0.03, 0.003]}
          fontSize={0.037}
          color="#594937"
          fillOpacity={labelsVisible ? 0.88 : 0}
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