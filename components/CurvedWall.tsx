import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createWallPlasterMaps } from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  wallBayArc?: number;
  roomIndex?: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef?: React.MutableRefObject<number>;
  doorwayGlobalWalls?: number[];
}

function buildSweptMouldingGeometry(
  wallRadius: number,
  arcAngle: number,
  profile: [number, number][],
  radialSegments = 96
): THREE.BufferGeometry {
  const thetaStart = Math.PI - arcAngle * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringCount = radialSegments + 1;
  const profCount = profile.length;

  for (let i = 0; i < ringCount; i++) {
    const u = i / radialSegments;
    const theta = thetaStart + u * arcAngle;
    const sinT = -Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let j = 0; j < profCount; j++) {
      const [inset, py] = profile[j];
      const r = wallRadius - inset;
      positions.push(sinT * r, py, cosT * r);
      uvs.push(u * 8, j / Math.max(1, profCount - 1));
    }
  }

  for (let i = 0; i < radialSegments; i++) {
    for (let j = 0; j < profCount - 1; j++) {
      const a = i * profCount + j;
      const b = (i + 1) * profCount + j;
      const c = (i + 1) * profCount + (j + 1);
      const d = i * profCount + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const WALL_VERT = `
  varying vec2 vWallUv;
  void main() {
    vWallUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAG = `
  precision highp float;
  varying vec2 vWallUv;

  uniform sampler2D uPlasterMap;
  uniform float uScrollPhase;
  uniform float uArcAngle;
  uniform float uBayArc;
  uniform float uHoverU;
  uniform float uHoverActive;
  uniform float uDoorwayShade;
  uniform float uDoorway1;
  uniform float uDoorway2;

  void main() {
    float u = vWallUv.x;
    float v = vWallUv.y;

    float theta = (u - 0.5) * uArcAngle;
    float globalBay = (theta / uBayArc) + uScrollPhase;

    // Keep archway opening clear
    float d1 = abs(globalBay - uDoorway1);
    float d2 = abs(globalBay - uDoorway2);
    float nearestDoorDist = min(d1, d2);
    if (nearestDoorDist < 0.22 && v < 0.72) {
      discard;
    }

    // Fine tactile limestone plaster & whisper-faint damask texture
    vec2 motifUv = vec2(globalBay * 3.0, v * 3.6);
    float motif = texture2D(uPlasterMap, motifUv).r;
    float texMod = 0.96 + (motif - 0.5) * 0.08;

    // Mid-tone warm sandstone & brown palette calibrated to image_e1bb26.jpg
    vec3 midSandstone = vec3(0.690, 0.624, 0.525); // #B09F86
    vec3 upperLit     = vec3(0.775, 0.710, 0.608); // #C6B59B
    vec3 edgeBrown    = vec3(0.529, 0.463, 0.373); // #87765F

    float topWash = smoothstep(0.42, 0.94, v);
    vec3 col = mix(midSandstone, upperLit, topWash * 0.42) * texMod;

    // Soft warm overhead spotlight pools above each of the 3 artworks
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slots[3];
    slots[0] = -0.172;
    slots[1] = 0.0;
    slots[2] = 0.172;

    float spotPool = 0.0;
    if (nearestDoorDist > 0.48) {
      for (int i = 0; i < 3; i++) {
        float halfW = (i == 1) ? 0.125 : 0.112;
        float ex = (localBayTheta - slots[i]) / halfW;
        float taper = mix(0.72, 1.15, smoothstep(0.88, 0.34, v));
        float ey = (v - 0.56) / 0.34;
        float d = length(vec2(ex / taper, ey));
        spotPool = max(spotPool, exp(-d * d * 2.0));
      }
    }

    float hoverTheta = (uHoverU - 0.5) * uArcAngle;
    float hEx = (theta - hoverTheta) / 0.12;
    float hEy = (v - 0.54) / 0.30;
    float hoverPool = exp(-(hEx * hEx + hEy * hEy) * 2.2) * uHoverActive;

    vec3 warmCreamSpot = vec3(0.835, 0.769, 0.659); // #D5C4A8
    col = mix(col, warmCreamSpot * texMod, clamp(spotPool * 0.44 + hoverPool * 0.24, 0.0, 0.65));

    // Gentle warm brown vignette toward left & right edges (mid-tones, never black)
    float edgeDist = abs(u - 0.5) * 2.0;
    float edgeFalloff = smoothstep(0.52, 1.06, edgeDist);
    col = mix(col, edgeBrown, edgeFalloff * 0.48);

    // Lower Wainscot Dado Band (0.86m = v 0.202) + Recessed Panels + Warm Brown Skirting
    float dadoTopV = 0.202;
    float skirtTopV = 0.038;

    if (v < dadoTopV) {
      float subPanel = fract(globalBay * 3.0);
      float inX = smoothstep(0.08, 0.11, subPanel) * smoothstep(0.92, 0.89, subPanel);
      float inY = smoothstep(0.056, 0.072, v) * smoothstep(0.180, 0.164, v);
      float panelInset = inX * inY;

      vec3 dadoBase = vec3(0.580, 0.510, 0.412);   // #948269
      vec3 dadoRecess = vec3(0.522, 0.455, 0.365); // #85745D
      float railAo = exp(-max(0.0, dadoTopV - v) * 130.0) * 0.14;
      col = mix(dadoBase, dadoRecess, panelInset) * (1.0 - railAo) * (1.0 - edgeFalloff * 0.25);
    }

    // Warm mid-dark brown skirting board (#594836)
    float onSkirt = smoothstep(skirtTopV + 0.003, skirtTopV - 0.003, v);
    col = mix(col, vec3(0.349, 0.282, 0.212), onSkirt);

    // Subtle crevice shadow under upper crown cornice
    float corniceAo = exp(-max(0.0, 0.93 - v) * 90.0) * step(v, 0.93) * 0.12;
    col *= (1.0 - corniceAo);

    gl_FragColor = vec4(col * uDoorwayShade, 1.0);
    #include <colorspace_fragment>
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.51,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
  doorwayGlobalWalls = [4, 9],
}) => {
  const wallHeight = 4.25;
  const arcAngle = Math.PI * 0.62;
  const halfH = wallHeight * 0.5;

  const plasterMaps = useMemo(() => createWallPlasterMaps(), []);

  useEffect(() => {
    return () => plasterMaps.dispose();
  }, [plasterMaps]);

  const wallUniforms = useMemo(
    () => ({
      uPlasterMap: { value: plasterMaps.albedoMap },
      uScrollPhase: { value: 0 },
      uArcAngle: { value: arcAngle },
      uBayArc: { value: wallBayArc },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uDoorway1: { value: doorwayGlobalWalls[0] ?? 4 },
      uDoorway2: { value: doorwayGlobalWalls[1] ?? 9 },
    }),
    [plasterMaps.albedoMap, arcAngle, wallBayArc, doorwayGlobalWalls]
  );

  const {
    cylinderGeo,
    crownCorniceGeo,
    giltAstragalGeo,
    chairRailGeo,
    ceilingBandGeo,
    floorBandGeo,
  } = useMemo(() => {
    const thetaStart = Math.PI - arcAngle * 0.5;
    const ringStart = Math.PI * 0.5 - arcAngle * 0.65;

    const mainWall = new THREE.CylinderGeometry(
      wallRadius,
      wallRadius,
      wallHeight,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    mainWall.scale(-1, 1, 1);

    // Subtle carved sandstone crown cornice at top of wall
    const crownCornice = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH],
      [0.13, halfH],
      [0.13, halfH - 0.045],
      [0.095, halfH - 0.065],
      [0.095, halfH - 0.11],
      [0.05, halfH - 0.14],
      [0.0, halfH - 0.16],
    ]);

    // Delicate warm bronze-gold astragal line below cornice
    const giltAstragal = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH - 0.22],
      [0.028, halfH - 0.228],
      [0.034, halfH - 0.24],
      [0.028, halfH - 0.252],
      [0.0, halfH - 0.26],
    ]);

    // Warm brown dado chair rail
    const dadoY = -halfH + 0.86;
    const chairRail = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, dadoY + 0.03],
      [0.046, dadoY + 0.022],
      [0.056, dadoY],
      [0.046, dadoY - 0.022],
      [0.0, dadoY - 0.03],
    ]);

    const innerR = Math.max(1, wallRadius - 7.5);
    const ceilingBand = new THREE.RingGeometry(
      innerR,
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    const floorBand = new THREE.RingGeometry(
      innerR,
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    return {
      cylinderGeo: mainWall,
      crownCorniceGeo: crownCornice,
      giltAstragalGeo: giltAstragal,
      chairRailGeo: chairRail,
      ceilingBandGeo: ceilingBand,
      floorBandGeo: floorBand,
    };
  }, [wallRadius, wallHeight, arcAngle, halfH]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    wallUniforms.uScrollPhase.value = springPosRef.current;
    wallUniforms.uBayArc.value = wallBayArc;

    const dip = doorwayLightDipRef?.current ?? 0;
    wallUniforms.uDoorwayShade.value = 1 - Math.min(0.14, Math.max(0, dip));

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU = hoverTheta !== null ? 0.5 + hoverTheta / arcAngle : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    wallUniforms.uHoverActive.value +=
      (targetActive - wallUniforms.uHoverActive.value) * alpha;
    wallUniforms.uHoverU.value += (targetU - wallUniforms.uHoverU.value) * alpha;
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main Warm Sandstone-Taupe Plaster Wall (mid-tones from image_e1bb26.jpg) */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          uniforms={wallUniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Subtle Sandstone Crown Cornice, Warm Gilt Astragal & Dado Chair Rail */}
      <mesh geometry={crownCorniceGeo}>
        <meshBasicMaterial color="#C7B59A" toneMapped={false} />
      </mesh>
      <mesh geometry={giltAstragalGeo}>
        <meshBasicMaterial color="#B89B66" toneMapped={false} />
      </mesh>
      <mesh geometry={chairRailGeo}>
        <meshBasicMaterial color="#7E6B53" toneMapped={false} />
      </mesh>

      {/* Subtle Quiet Warm-Brown Ceiling Trim (minimal top footprint) */}
      <mesh position={[0, halfH + 0.005, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <primitive object={ceilingBandGeo} attach="geometry" />
        <meshBasicMaterial color="#5A4937" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Subtle Warm Oak-Brown Floor Trim (minimal bottom footprint) */}
      <mesh position={[0, -halfH - 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <primitive object={floorBandGeo} attach="geometry" />
        <meshBasicMaterial color="#6B543D" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};