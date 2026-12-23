import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPolishedParquetMaps, createWallPlasterMaps } from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  wallBayArc?: number;
  roomIndex?: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  inspectedAngleRef?: React.MutableRefObject<number | null>;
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

// All color uniforms are THREE.Color (auto-converted sRGB -> linear),
// encoded back to sRGB exactly once by #include <colorspace_fragment>.
const WALL_FRAG = `
  precision highp float;
  varying vec2 vWallUv;

  uniform sampler2D uPlasterMap;
  uniform vec3 uWallBase;
  uniform vec3 uLitPool;
  uniform vec3 uLampCore;
  uniform vec3 uEdgeShadow;
  uniform vec3 uDadoBase;
  uniform vec3 uDadoPanel;
  uniform vec3 uSkirtColor;
  uniform vec3 uDarkestClamp;

  uniform float uScrollPhase;
  uniform float uArcAngle;
  uniform float uBayArc;
  uniform float uHoverTheta;
  uniform float uHoverActive;
  uniform float uInspectTheta;
  uniform float uInspectActive;
  uniform float uDoorwayShade;
  uniform float uDoorway1;
  uniform float uDoorway2;

  void main() {
    float u = vWallUv.x;
    float v = vWallUv.y;

    float theta = (u - 0.5) * uArcAngle;
    float globalBay = (theta / uBayArc) + uScrollPhase;

    // Keep doorway opening clear
    float d1 = abs(globalBay - uDoorway1);
    float d2 = abs(globalBay - uDoorway2);
    float nearestDoorDist = min(d1, d2);
    if (nearestDoorDist < 0.22 && v < 0.72) {
      discard;
    }

    // Fine isotropic mineral limestone grain (centered around linear #808080 ~ 0.216)
    vec2 grainUv = vec2(globalBay * 4.8, v * 5.2);
    float grainSample = texture2D(uPlasterMap, grainUv).r;
    float grainMod = 1.0 + clamp((grainSample - 0.216) * 0.42, -0.045, 0.045);

    // Click lowers wall ambient by -25%
    float ambientScale = 1.0 - 0.25 * uInspectActive;
    vec3 col = uWallBase * ambientScale * grainMod;

    // Gentle upper shadow meeting the crown cornice
    float upperArchShadow = smoothstep(0.76, 0.99, v);
    col = mix(col, uEdgeShadow * ambientScale, upperArchShadow * 0.46);

    // Warm overhead light pools + crisp lamp scallops directly beneath each brass picture light
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slotOffset = uBayArc * 0.323;
    float slots[3];
    slots[0] = -slotOffset;
    slots[1] = 0.0;
    slots[2] = slotOffset;

    float coneTotal = 0.0;
    float scallopTotal = 0.0;
    if (nearestDoorDist > 0.48) {
      float bayIndex = floor((theta + uScrollPhase * uBayArc + uBayArc * 0.5) / uBayArc);
      for (int i = 0; i < 3; i++) {
        float halfW = (i == 1) ? uBayArc * 0.22 : uBayArc * 0.195;
        float ex = (localBayTheta - slots[i]) / halfW;
        // Teardrop widening downward from the fixture at v ~ 0.72
        float taper = mix(0.54, 1.22, smoothstep(0.78, 0.24, v));
        float ey = (v - 0.52) / 0.29;
        float d = length(vec2(ex / taper, ey));
        float baseCone = exp(-d * d * 2.1);

        // Tighter incandescent scallop pouring straight out beneath each picture light bar
        float lampTopV = (i == 1) ? 0.730 : 0.712;
        float dyLamp = lampTopV - v;
        float sx = (localBayTheta - slots[i]) / ((i == 1) ? uBayArc * 0.088 : uBayArc * 0.076);
        float spread = mix(0.65, 1.65, clamp(dyLamp / 0.16, 0.0, 1.0));
        float lampMask = smoothstep(-0.008, 0.014, dyLamp) * exp(-max(0.0, dyLamp) * 9.5);
        float scallop = exp(-(sx / spread) * (sx / spread) * 2.2) * lampMask;

        float slotWorldTheta = bayIndex * uBayArc + slots[i] - uScrollPhase * uBayArc;
        float isHovered = 1.0 - smoothstep(0.02, 0.075, abs(slotWorldTheta - uHoverTheta));
        float isInspected = 1.0 - smoothstep(0.02, 0.075, abs(slotWorldTheta - uInspectTheta));

        float hoverMult = mix(1.0 - 0.15 * uHoverActive, 1.0 + 0.25 * uHoverActive, isHovered);
        float inspectMult = mix(1.0 - 0.40 * uInspectActive, 1.0 + 0.40 * uInspectActive, isInspected);

        coneTotal = max(coneTotal, baseCone * hoverMult * inspectMult);
        scallopTotal = max(scallopTotal, scallop * hoverMult * inspectMult);
      }
    }

    col = mix(col, uLitPool * grainMod, clamp(coneTotal * 0.78, 0.0, 1.0));
    col = mix(col, uLampCore * grainMod, clamp(scallopTotal * 0.56, 0.0, 0.72));

    // Soft side vignette calibrated to visible gallery bay width
    float halfVisibleTheta = max(0.24, uBayArc * 0.62);
    float edgeDist = abs(theta) / halfVisibleTheta;
    float edgeFalloff = smoothstep(0.35, 1.05, edgeDist);
    col = mix(col, uEdgeShadow * ambientScale, edgeFalloff * 0.44);

    // Subtle crevice shadow cast along either side of each bay boundary pilaster
    float edgeLocal = abs(localBayTheta);
    float distToPillar = max(0.0, uBayArc * 0.5 - edgeLocal);
    float pillarAO = exp(-distToPillar * 68.0) * 0.20;
    col *= (1.0 - pillarAO);

    // Compact low European dado (v < 0.088 ~ 0.345m)
    float dadoTopV = 0.088;
    float skirtTopV = 0.028;

    if (v < dadoTopV) {
      float subPanel = fract(globalBay * 3.0);
      float inX = smoothstep(0.08, 0.11, subPanel) * smoothstep(0.92, 0.89, subPanel);
      float inY = smoothstep(0.036, 0.044, v) * smoothstep(0.078, 0.070, v);
      float panelInset = inX * inY;

      col = mix(uDadoBase, uDadoPanel, panelInset) * ambientScale * grainMod;
      float railAo = exp(-max(0.0, dadoTopV - v) * 165.0) * 0.22;
      col *= (1.0 - railAo);
      col = mix(col, uEdgeShadow * ambientScale, edgeFalloff * 0.30);
    }

    // Sandstone-umber skirting baseboard
    float onSkirt = smoothstep(skirtTopV + 0.002, skirtTopV - 0.002, v);
    col = mix(col, uSkirtColor * ambientScale, onSkirt);

    // Crevice shadow directly beneath crown cornice
    float corniceAo = exp(-max(0.0, 0.955 - v) * 125.0) * step(v, 0.955) * 0.24;
    col *= (1.0 - corniceAo);

    // Subtle darkening right under the dado rail shadow on the wall
    float dadoTopShadow = exp(-max(0.0, v - dadoTopV) * 140.0) * step(dadoTopV, v) * 0.08;
    col *= (1.0 - dadoTopShadow);

    col = max(col * uDoorwayShade, uDarkestClamp);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const FLOOR_VERT = `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Calm warm oak-sandstone floor (#6E5B46 base, #584836 edges, soft #A9957B mirrored fade)
const FLOOR_FRAG = `
  precision highp float;
  varying vec3 vLocalPos;

  uniform sampler2D uFloorMap;
  uniform vec3 uFloorBase;
  uniform vec3 uFloorEdge;
  uniform vec3 uReflTint;
  uniform vec3 uDarkestClamp;
  uniform float uScrollPhase;
  uniform float uWallRadius;
  uniform float uBayArc;

  void main() {
    vec2 uv = vec2(vLocalPos.x * 0.42 + uScrollPhase * 1.1, vLocalPos.y * 0.42);
    vec3 texSample = texture2D(uFloorMap, uv).rgb;
    float lum = dot(texSample, vec3(0.2126, 0.7152, 0.0722));
    float plankMod = clamp(lum / 0.127, 0.86, 1.14);

    vec3 col = uFloorBase * plankMod;

    float radialDist = length(vLocalPos.xy);
    float distFromWall = max(0.0, uWallRadius - radialDist);
    float theta = atan(vLocalPos.x, vLocalPos.y);

    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slotOffset = uBayArc * 0.323;
    float slots[3];
    slots[0] = -slotOffset;
    slots[1] = 0.0;
    slots[2] = slotOffset;

    float reflBand = 0.0;
    for (int i = 0; i < 3; i++) {
      float halfW = (i == 1) ? uBayArc * 0.135 : uBayArc * 0.115;
      float dx = (localBayTheta - slots[i]) / halfW;
      reflBand = max(reflBand, exp(-dx * dx * 1.9));
    }

    float mirrorFade = smoothstep(0.04, 0.22, distFromWall) * exp(-max(0.0, distFromWall - 0.22) * 1.65);
    col = mix(col, uReflTint, 0.24 * reflBand * mirrorFade);

    float wallContact = 1.0 - smoothstep(0.0, 0.16, distFromWall);
    float foreFade = smoothstep(0.55, 2.0, distFromWall);
    col = mix(col, uFloorEdge, clamp(wallContact * 0.55 + foreFade * 0.52, 0.0, 0.76));

    col = max(col, uDarkestClamp);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.44,
  springPosRef,
  hoveredAngleRef,
  inspectedAngleRef,
  doorwayLightDipRef,
  doorwayGlobalWalls = [],
}) => {
  const ceilingGroupRef = useRef<THREE.Group>(null);

  const wallHeight = 3.92;
  const arcAngle = Math.PI * 0.68;
  const halfH = wallHeight * 0.5;

  const plasterMaps = useMemo(() => createWallPlasterMaps(), []);
  const parquetMaps = useMemo(() => createPolishedParquetMaps(), []);

  useEffect(() => {
    return () => {
      plasterMaps.dispose();
      parquetMaps.dispose();
    };
  }, [plasterMaps, parquetMaps]);

  const wallUniforms = useMemo(
    () => ({
      uPlasterMap: { value: plasterMaps.albedoMap },
      uWallBase: { value: new THREE.Color('#A3947E') },
      uLitPool: { value: new THREE.Color('#C2B299') },
      uLampCore: { value: new THREE.Color('#E3CFA9') },
      uEdgeShadow: { value: new THREE.Color('#80725E') },
      uDadoBase: { value: new THREE.Color('#8E7F6A') },
      uDadoPanel: { value: new THREE.Color('#978872') },
      uSkirtColor: { value: new THREE.Color('#615342') },
      uDarkestClamp: { value: new THREE.Color('#473B2D') },
      uScrollPhase: { value: 0 },
      uArcAngle: { value: arcAngle },
      uBayArc: { value: wallBayArc },
      uHoverTheta: { value: 0 },
      uHoverActive: { value: 0 },
      uInspectTheta: { value: 0 },
      uInspectActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uDoorway1: { value: -999 },
      uDoorway2: { value: -999 },
    }),
    [plasterMaps.albedoMap, arcAngle, wallBayArc]
  );

  const floorUniforms = useMemo(
    () => ({
      uFloorMap: { value: parquetMaps.albedoMap },
      uFloorBase: { value: new THREE.Color('#6E5B46') },
      uFloorEdge: { value: new THREE.Color('#584836') },
      uReflTint: { value: new THREE.Color('#A9957B') },
      uDarkestClamp: { value: new THREE.Color('#473B2D') },
      uScrollPhase: { value: 0 },
      uWallRadius: { value: wallRadius },
      uBayArc: { value: wallBayArc },
    }),
    [parquetMaps.albedoMap, wallRadius, wallBayArc]
  );

  useEffect(() => {
    wallUniforms.uDoorway1.value = doorwayGlobalWalls[0] ?? -999;
    wallUniforms.uDoorway2.value = doorwayGlobalWalls[1] ?? -999;
  }, [doorwayGlobalWalls, wallUniforms]);

  const {
    cylinderGeo,
    crownCorniceGeo,
    coveGlowLineGeo,
    chairRailGeo,
    ceilingBaseGeo,
    floorBaseGeo,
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

    const crownCornice = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH],
      [0.12, halfH],
      [0.12, halfH - 0.045],
      [0.08, halfH - 0.065],
      [0.08, halfH - 0.105],
      [0.0, halfH - 0.125],
    ]);

    const coveGlowLine = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.004, halfH - 0.132],
      [0.020, halfH - 0.139],
      [0.004, halfH - 0.146],
    ]);

    const dadoY = -halfH + wallHeight * 0.088;
    const chairRail = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, dadoY + 0.022],
      [0.036, dadoY + 0.017],
      [0.044, dadoY],
      [0.036, dadoY - 0.017],
      [0.0, dadoY - 0.022],
    ]);

    const innerR = Math.max(1, wallRadius - 7.5);
    const ceilingBase = new THREE.RingGeometry(
      innerR,
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    const floorBase = new THREE.RingGeometry(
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
      coveGlowLineGeo: coveGlowLine,
      chairRailGeo: chairRail,
      ceilingBaseGeo: ceilingBase,
      floorBaseGeo: floorBase,
    };
  }, [wallRadius, wallHeight, arcAngle, halfH]);

  const { cofferRibs, cofferPanels, pinLights } = useMemo(() => {
    const ribs: { theta: number }[] = [];
    const panels: { theta: number; radiusMid: number; arcW: number; radialD: number }[] = [];
    const lights: { x: number; z: number }[] = [];
    const ribStep = wallBayArc / 3;

    for (let i = -8; i <= 8; i++) {
      ribs.push({ theta: i * ribStep });
      if (i < 8) {
        const midTheta = (i + 0.5) * ribStep;
        panels.push({
          theta: midTheta,
          radiusMid: wallRadius - 0.9,
          arcW: ribStep * (wallRadius - 0.9) - 0.14,
          radialD: 1.35,
        });
        const lr = wallRadius - 0.72;
        lights.push({
          x: Math.sin(midTheta) * lr,
          z: -Math.cos(midTheta) * lr,
        });
      }
    }

    return { cofferRibs: ribs, cofferPanels: panels, pinLights: lights };
  }, [wallBayArc, wallRadius]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    wallUniforms.uScrollPhase.value = springPosRef.current;
    wallUniforms.uBayArc.value = wallBayArc;
    floorUniforms.uScrollPhase.value = springPosRef.current;
    floorUniforms.uBayArc.value = wallBayArc;

    if (ceilingGroupRef.current) {
      const fractional = springPosRef.current - Math.round(springPosRef.current);
      ceilingGroupRef.current.rotation.y = fractional * wallBayArc;
    }

    const dip = doorwayLightDipRef?.current ?? 0;
    wallUniforms.uDoorwayShade.value = 1 - Math.min(0.14, Math.max(0, dip));

    const hoverTheta = hoveredAngleRef.current;
    const hoverAlpha = 1 - Math.exp(-dt * 18);
    if (hoverTheta !== null) {
      wallUniforms.uHoverTheta.value = hoverTheta;
      wallUniforms.uHoverActive.value += (1 - wallUniforms.uHoverActive.value) * hoverAlpha;
    } else {
      wallUniforms.uHoverActive.value += (0 - wallUniforms.uHoverActive.value) * hoverAlpha;
    }

    const inspectTheta = inspectedAngleRef?.current ?? null;
    const inspectAlpha = 1 - Math.exp(-dt * 6.5);
    if (inspectTheta !== null) {
      wallUniforms.uInspectTheta.value = inspectTheta;
      wallUniforms.uInspectActive.value +=
        (1 - wallUniforms.uInspectActive.value) * inspectAlpha;
    } else {
      wallUniforms.uInspectActive.value +=
        (0 - wallUniforms.uInspectActive.value) * inspectAlpha;
    }
  });

  return (
    <group position={[0, 1.48, wallRadius]}>
      {/* Main Mid-Light Sandstone Wall */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          uniforms={wallUniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Sandstone Crown Cornice (#B2A38C), Soft Cove Line (#E6CFA8) & Dado Rail (#B2A38C) */}
      <mesh geometry={crownCorniceGeo}>
        <meshBasicMaterial color="#B2A38C" toneMapped={false} />
      </mesh>
      <mesh geometry={coveGlowLineGeo}>
        <meshBasicMaterial color="#E6CFA8" toneMapped={false} />
      </mesh>
      <mesh geometry={chairRailGeo}>
        <meshBasicMaterial color="#B2A38C" toneMapped={false} />
      </mesh>

      {/* Calm Sandstone Coffered Ceiling (#786956 base, #8A7A65 coffers, #5E5040 ribs) */}
      <group ref={ceilingGroupRef}>
        {cofferRibs.map(({ theta }, idx) => {
          const midR = wallRadius - 2.2;
          return (
            <mesh
              key={`coffer-rib-${idx}`}
              position={[Math.sin(theta) * midR, halfH - 0.02, -Math.cos(theta) * midR]}
              rotation={[0, -theta, 0]}
            >
              <boxGeometry args={[0.14, 0.045, 4.4]} />
              <meshBasicMaterial color="#5E5040" toneMapped={false} />
            </mesh>
          );
        })}

        {cofferPanels.map((p, idx) => (
          <mesh
            key={`coffer-panel-${idx}`}
            position={[
              Math.sin(p.theta) * p.radiusMid,
              halfH + 0.001,
              -Math.cos(p.theta) * p.radiusMid,
            ]}
            rotation={[Math.PI / 2, 0, p.theta]}
          >
            <planeGeometry args={[p.arcW, p.radialD]} />
            <meshBasicMaterial color="#8A7A65" toneMapped={false} />
          </mesh>
        ))}

        {pinLights.map((pt, idx) => (
          <mesh
            key={`pin-light-${idx}`}
            position={[pt.x, halfH + 0.003, pt.z]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[0.024, 18]} />
            <meshBasicMaterial color="#E6CFA8" toneMapped={false} />
          </mesh>
        ))}
      </group>

      <mesh position={[0, halfH + 0.006, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <primitive object={ceilingBaseGeo} attach="geometry" />
        <meshBasicMaterial color="#786956" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Restrained Warm Oak-Sandstone Floor (#6E5B46 base, #584836 edges) */}
      <mesh position={[0, -halfH - 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <primitive object={floorBaseGeo} attach="geometry" />
        <shaderMaterial
          uniforms={floorUniforms}
          vertexShader={FLOOR_VERT}
          fragmentShader={FLOOR_FRAG}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};