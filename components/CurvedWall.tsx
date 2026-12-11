import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPlasterGrainTexture, createPolishedOakFloorTexture } from './classicalMaterials';

export interface ActiveBayReflectionSlot {
  slotInWall: 0 | 1 | 2;
  width: number;
  height: number;
  toneHex: string;
}

interface CurvedWallProps {
  wallRadius: number;
  wallBayArc?: number;
  roomIndex?: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef?: React.MutableRefObject<number>;
  activeWallSlots?: ActiveBayReflectionSlot[];
  isDoorwayBay?: boolean;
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

  uniform sampler2D uGrainMap;
  uniform float uScrollPhase;
  uniform float uArcAngle;
  uniform float uBayArc;
  uniform float uHoverU;
  uniform float uHoverActive;
  uniform float uDoorwayShade;
  uniform float uIsDoorway;

  uniform vec3 uWallBase;      // #D8C9A9
  uniform vec3 uUpperWash;     // #E6DABD
  uniform vec3 uLowerShadow;   // #B9A583
  uniform vec3 uDadoColor;     // #BFA67F
  uniform vec3 uWalnutDark;    // #3A2A1E (0.18m skirting & thin picture rail)
  uniform vec3 uRailWarm;      // #4A3425
  uniform vec3 uSpotWarm;      // #FFE7B0

  float triDither(vec2 fragCoord) {
    float r1 = fract(sin(dot(fragCoord, vec2(12.9898, 78.233))) * 43758.5453);
    float r2 = fract(sin(dot(fragCoord + vec2(37.0, 17.0), vec2(12.9898, 78.233))) * 43758.5453);
    return (r1 + r2 - 1.0) / 255.0;
  }

  void main() {
    float u = vWallUv.x;
    float v = vWallUv.y; // 0 = floor (0m), 1 = ceiling (4.15m)

    // 1. Clean Warm Cream Plaster Gradient (zero mottled patterns)
    float upperT = smoothstep(0.45, 0.95, v);
    float lowerT = smoothstep(0.45, 0.22, v);
    vec3 col = mix(uWallBase, uUpperWash, upperT);
    col = mix(col, uLowerShadow, lowerT * 0.85);

    // 2. Soft Elliptical Light Pools from Ceiling Spots above Each Work
    // Width ~1.6x the work, 8-12% opacity (0.10), warm #FFE7B0, soft falloff
    float theta = (u - 0.5) * uArcAngle;
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;

    float spotPool = 0.0;
    if (uIsDoorway < 0.5) {
      float slots[3];
      slots[0] = -0.172;
      slots[1] = 0.0;
      slots[2] = 0.172;

      for (int i = 0; i < 3; i++) {
        float halfSpotW = (i == 1) ? 0.120 : 0.108;
        float ex = (localBayTheta - slots[i]) / halfSpotW;
        float ey = (v - 0.62) / 0.34;
        float eDist = length(vec2(ex, ey));
        float cone = exp(-eDist * eDist * 2.05);
        spotPool = max(spotPool, cone);
      }
    }

    float hoverTheta = (uHoverU - 0.5) * uArcAngle;
    float hEx = (theta - hoverTheta) / 0.12;
    float hEy = (v - 0.56) / 0.30;
    float hoverSpot = exp(-(hEx * hEx + hEy * hEy) * 2.2) * uHoverActive;

    col = mix(col, uSpotWarm, clamp(spotPool * 0.10 + hoverSpot * 0.06, 0.0, 0.16));

    // Gentle peripheral edge falloff
    float edgeDist = abs(u - 0.5) * 2.0;
    float edgeFalloff = smoothstep(0.56, 1.08, edgeDist);
    col *= (1.0 - edgeFalloff * 0.13);

    // 3. Lower Dado Band (0.90m = v 0.217) + Dado Rail (#4A3425)
    float dadoTopV = 0.217;
    if (v < dadoTopV) {
      float railAo = exp(-max(0.0, dadoTopV - v) * 140.0) * 0.12;
      col = uDadoColor * (1.0 - railAo) * (1.0 - edgeFalloff * 0.12);
    }

    float onDadoRail = smoothstep(dadoTopV - 0.004, dadoTopV - 0.0015, v)
                     * smoothstep(dadoTopV + 0.004, dadoTopV + 0.0015, v);
    col = mix(col, uRailWarm, onDadoRail);

    // 4. Dark Walnut Skirting Board (#3A2A1E, 0.18m = v 0.0434)
    float skirtingTopV = 0.0434;
    float onSkirting = smoothstep(skirtingTopV + 0.0025, skirtingTopV - 0.0025, v);
    vec3 skirtingShade = mix(
      uWalnutDark,
      vec3(0.32, 0.23, 0.16),
      smoothstep(skirtingTopV - 0.008, skirtingTopV, v) * 0.5
    );
    col = mix(col, skirtingShade, onSkirting);

    // 5. Thin Dark Walnut Picture Rail (#3A2A1E, 3cm at y = 3.74m -> v = 0.901)
    float picRailV = 0.901;
    float onPicRail = smoothstep(picRailV - 0.0045, picRailV - 0.0015, v)
                    * smoothstep(picRailV + 0.0045, picRailV + 0.0015, v);
    float picRailAo = exp(-max(0.0, picRailV - v) * 160.0) * 0.11;
    col *= (1.0 - picRailAo);
    col = mix(col, uWalnutDark, onPicRail);

    // Subtle upper cove glow
    float coveLine = smoothstep(0.992, 0.998, v) * 0.45;
    col = mix(col, uSpotWarm, coveLine);

    // 6. Fine Plaster Grain at 3% (no mottled patterns)
    vec2 grainUv = vec2(u * 28.0 + uScrollPhase * 4.8, v * 12.0);
    float grainSample = texture2D(uGrainMap, grainUv).r;
    col *= grainSample;

    // 7. Threshold light dip (15% on Enter) + dither
    col *= uDoorwayShade;
    col += triDither(gl_FragCoord.xy);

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

const FLOOR_FRAG = `
  precision highp float;
  varying vec3 vLocalPos;

  uniform sampler2D uOakMap;
  uniform float uScrollPhase;
  uniform float uWallRadius;
  uniform float uBayArc;
  uniform float uIsDoorway;

  uniform vec3 uSkirtingCol; // #3A2A1E
  uniform vec3 uDadoCol;     // #BFA67F
  uniform vec3 uFrameCol;    // #2E2118
  uniform vec3 uShadowBrown; // #241911

  uniform vec3 uWorkCol0;
  uniform vec3 uWorkCol1;
  uniform vec3 uWorkCol2;
  uniform vec2 uWorkHalfDim0;
  uniform vec2 uWorkHalfDim1;
  uniform vec2 uWorkHalfDim2;

  void main() {
    vec2 oakUv = vec2(vLocalPos.x * 0.42 + uScrollPhase * 1.15, vLocalPos.y * 0.42);
    vec3 oakCol = texture2D(uOakMap, oakUv).rgb;

    float radialDist = length(vLocalPos.xy);
    float distFromWall = max(0.0, uWallRadius - radialDist);
    float theta = atan(vLocalPos.x, -vLocalPos.y);

    // Soft contact shadow where skirting meets polished floor
    float wallContactAo = smoothstep(0.0, 0.22, distFromWall);
    oakCol *= (0.76 + 0.24 * wallContactAo);

    // Mirrored fade of wall base and works at 8-10% (0.09), fading over ~40px (0.58m)
    float fade40px = exp(-distFromWall * 4.6) * smoothstep(0.68, 0.0, distFromWall);

    float inSkirtingMirror = 1.0 - smoothstep(0.11, 0.17, distFromWall);
    vec3 mirroredWall = mix(uDadoCol, uSkirtingCol, inSkirtingMirror);

    if (uIsDoorway < 0.5 && distFromWall > 0.12 && distFromWall < 0.66) {
      float localTheta = theta + fract(uScrollPhase + 0.5) * uBayArc - uBayArc * 0.5;

      float slots[3];
      slots[0] = -0.172;
      slots[1] = 0.0;
      slots[2] = 0.172;

      vec3 workCols[3];
      workCols[0] = uWorkCol0;
      workCols[1] = uWorkCol1;
      workCols[2] = uWorkCol2;

      vec2 workDims[3];
      workDims[0] = uWorkHalfDim0;
      workDims[1] = uWorkHalfDim1;
      workDims[2] = uWorkHalfDim2;

      for (int i = 0; i < 3; i++) {
        float dTheta = abs(localTheta - slots[i]);
        float halfAngW = workDims[i].x;
        float frameAngW = halfAngW + 0.008;

        float vBand = smoothstep(0.14, 0.21, distFromWall) * smoothstep(0.64, 0.44, distFromWall);
        float hCanvas = 1.0 - smoothstep(halfAngW * 0.85, halfAngW * 1.05, dTheta);
        float hFrame = 1.0 - smoothstep(frameAngW * 0.92, frameAngW * 1.12, dTheta);

        if (hFrame * vBand > 0.001) {
          vec3 artReflect = mix(uFrameCol, workCols[i], hCanvas);
          mirroredWall = mix(mirroredWall, artReflect, hFrame * vBand * 0.88);
        }
      }
    }

    oakCol = mix(oakCol, mirroredWall, fade40px * 0.09);

    // Subtle polished oak sheen
    float polishSheen = exp(-pow((distFromWall - 0.85) * 0.85, 2.0)) * exp(-pow(vLocalPos.x * 0.28, 2.0));
    oakCol += vec3(0.032, 0.026, 0.018) * polishSheen;

    // Perspective fade into dark warm brown toward viewer
    float farFade = smoothstep(2.0, 7.0, distFromWall);
    oakCol = mix(oakCol, uShadowBrown, farFade * 0.72);

    gl_FragColor = vec4(oakCol, 1.0);
    #include <colorspace_fragment>
  }
`;

const CEILING_VERT = `
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CEILING_FRAG = `
  precision highp float;
  varying vec3 vLocalPos;

  uniform float uScrollPhase;
  uniform float uWallRadius;
  uniform vec3 uCeilingBase; // #8A7660
  uniform vec3 uCoveGlow;    // #FFE7B0

  void main() {
    float radialDist = length(vLocalPos.xy);
    float distFromWall = max(0.0, uWallRadius - radialDist);

    float cofferX = sin((vLocalPos.x + uScrollPhase * 2.8) * 2.2);
    float cofferR = sin(distFromWall * 3.4);
    float cofferPanel = smoothstep(-0.2, 0.2, cofferX * cofferR);
    vec3 col = uCeilingBase * (0.94 + cofferPanel * 0.06);

    float coveSpill = exp(-distFromWall * 6.5) * 0.22;
    col = mix(col, uCoveGlow, coveSpill);

    float farFade = smoothstep(2.0, 7.2, distFromWall);
    col *= (1.0 - farFade * 0.28);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.55,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
  activeWallSlots = [],
  isDoorwayBay = false,
}) => {
  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.56;

  const grainMap = useMemo(() => createPlasterGrainTexture(), []);
  const oakMap = useMemo(() => createPolishedOakFloorTexture(), []);

  useEffect(() => {
    return () => {
      grainMap.dispose();
      oakMap.dispose();
    };
  }, [grainMap, oakMap]);

  const wallUniforms = useMemo(
    () => ({
      uGrainMap: { value: grainMap },
      uScrollPhase: { value: 0 },
      uArcAngle: { value: arcAngle },
      uBayArc: { value: wallBayArc },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uIsDoorway: { value: 0 },
      uWallBase: { value: new THREE.Color('#D8C9A9') },
      uUpperWash: { value: new THREE.Color('#E6DABD') },
      uLowerShadow: { value: new THREE.Color('#B9A583') },
      uDadoColor: { value: new THREE.Color('#BFA67F') },
      uWalnutDark: { value: new THREE.Color('#3A2A1E') },
      uRailWarm: { value: new THREE.Color('#4A3425') },
      uSpotWarm: { value: new THREE.Color('#FFE7B0') },
    }),
    [grainMap, arcAngle, wallBayArc]
  );

  const floorUniforms = useMemo(
    () => ({
      uOakMap: { value: oakMap },
      uScrollPhase: { value: 0 },
      uWallRadius: { value: wallRadius },
      uBayArc: { value: wallBayArc },
      uIsDoorway: { value: 0 },
      uSkirtingCol: { value: new THREE.Color('#3A2A1E') },
      uDadoCol: { value: new THREE.Color('#BFA67F') },
      uFrameCol: { value: new THREE.Color('#2E2118') },
      uShadowBrown: { value: new THREE.Color('#241911') },
      uWorkCol0: { value: new THREE.Color('#8E9AA4') },
      uWorkCol1: { value: new THREE.Color('#889098') },
      uWorkCol2: { value: new THREE.Color('#7A9688') },
      uWorkHalfDim0: { value: new THREE.Vector2(0.055, 0.68) },
      uWorkHalfDim1: { value: new THREE.Vector2(0.062, 0.75) },
      uWorkHalfDim2: { value: new THREE.Vector2(0.055, 0.68) },
    }),
    [oakMap, wallRadius, wallBayArc]
  );

  const ceilingUniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uWallRadius: { value: wallRadius },
      uCeilingBase: { value: new THREE.Color('#8A7660') },
      uCoveGlow: { value: new THREE.Color('#FFE7B0') },
    }),
    [wallRadius]
  );

  useEffect(() => {
    wallUniforms.uIsDoorway.value = isDoorwayBay ? 1 : 0;
    floorUniforms.uIsDoorway.value = isDoorwayBay ? 1 : 0;

    for (const slot of activeWallSlots) {
      const halfAngW = (slot.width * 0.5) / Math.max(1, wallRadius);
      const halfH = slot.height * 0.5;
      if (slot.slotInWall === 0) {
        floorUniforms.uWorkCol0.value.set(slot.toneHex);
        floorUniforms.uWorkHalfDim0.value.set(halfAngW, halfH);
      } else if (slot.slotInWall === 1) {
        floorUniforms.uWorkCol1.value.set(slot.toneHex);
        floorUniforms.uWorkHalfDim1.value.set(halfAngW, halfH);
      } else if (slot.slotInWall === 2) {
        floorUniforms.uWorkCol2.value.set(slot.toneHex);
        floorUniforms.uWorkHalfDim2.value.set(halfAngW, halfH);
      }
    }
  }, [activeWallSlots, isDoorwayBay, wallRadius, wallUniforms, floorUniforms]);

  const { cylinderGeo, ringGeo } = useMemo(() => {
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

    const ring = new THREE.RingGeometry(
      Math.max(1, wallRadius - 8.5),
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    return {
      cylinderGeo: mainWall,
      ringGeo: ring,
    };
  }, [wallRadius, wallHeight, arcAngle]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    wallUniforms.uScrollPhase.value = springPosRef.current;
    wallUniforms.uBayArc.value = wallBayArc;
    floorUniforms.uScrollPhase.value = springPosRef.current;
    floorUniforms.uBayArc.value = wallBayArc;
    ceilingUniforms.uScrollPhase.value = springPosRef.current;

    const dip = doorwayLightDipRef?.current ?? 0;
    wallUniforms.uDoorwayShade.value = 1 - Math.min(0.2, Math.max(0, dip));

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
      {/* Warm Cream Wall with Elliptical Ceiling Spot Pools, Skirting & Picture Rail */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          uniforms={wallUniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Mid-Brown Ceiling (#8A7660) */}
      <mesh position={[0, wallHeight * 0.5 + 0.006, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <primitive object={ringGeo} attach="geometry" />
        <shaderMaterial
          uniforms={ceilingUniforms}
          vertexShader={CEILING_VERT}
          fragmentShader={CEILING_FRAG}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Polished Warm Oak Floor (#5A402B) with Mirrored Wall Base & Artwork Reflection */}
      <mesh position={[0, -wallHeight * 0.5 - 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <primitive object={ringGeo} attach="geometry" />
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