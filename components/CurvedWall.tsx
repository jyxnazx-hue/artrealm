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

const WALL_FRAG = `
  precision highp float;
  varying vec2 vWallUv;

  uniform sampler2D uPlasterMap;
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

    // Discard wall inside doorway opening
    float d1 = abs(globalBay - uDoorway1);
    float d2 = abs(globalBay - uDoorway2);
    float nearestDoorDist = min(d1, d2);
    if (nearestDoorDist < 0.22 && v < 0.72) {
      discard;
    }

    // Subtle 1-2px mineral plaster grain (keeps eyedropper right on #B09070)
    vec2 grainUv = vec2(globalBay * 6.0, v * 6.0);
    float grainSample = texture2D(uPlasterMap, grainUv).r;
    float grainMod = 1.0 + (grainSample - 0.5) * 0.045;

    // Exact specified WALL palette:
    // Base #B09070, lit pool #C8A980 fading to base, edge vignette #7E6045
    vec3 wallBase   = vec3(0.6902, 0.5647, 0.4392); // #B09070
    vec3 litPoolCol = vec3(0.7843, 0.6627, 0.5020); // #C8A980
    vec3 edgeVigCol = vec3(0.4941, 0.3765, 0.2706); // #7E6045

    // Click lowers wall ambient by -25%
    float ambientScale = 1.0 - 0.25 * uInspectActive;
    vec3 col = wallBase * ambientScale * grainMod;

    // Soft picture-light cone around each of the 3 works per bay
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slots[3];
    slots[0] = -0.160;
    slots[1] = 0.0;
    slots[2] = 0.160;

    float coneTotal = 0.0;
    if (nearestDoorDist > 0.48) {
      for (int i = 0; i < 3; i++) {
        float halfW = (i == 1) ? 0.118 : 0.105;
        float ex = (localBayTheta - slots[i]) / halfW;
        float taper = mix(0.66, 1.15, smoothstep(0.86, 0.30, v));
        float ey = (v - 0.54) / 0.31;
        float d = length(vec2(ex / taper, ey));
        float baseCone = exp(-d * d * 2.15);

        // Compute world angular distance from this slot to hovered / inspected work
        float bayIndex = floor((theta + uScrollPhase * uBayArc + uBayArc * 0.5) / uBayArc);
        float slotWorldTheta = bayIndex * uBayArc + slots[i] - uScrollPhase * uBayArc;

        float distToHover = abs(slotWorldTheta - uHoverTheta);
        float isHoveredSlot = 1.0 - smoothstep(0.02, 0.08, distToHover);

        float distToInspect = abs(slotWorldTheta - uInspectTheta);
        float isInspectedSlot = 1.0 - smoothstep(0.02, 0.08, distToInspect);

        // Hover: hovered cone +25%, neighbors -15%. Click: inspected cone +40%
        float hoverMult = mix(1.0 - 0.15 * uHoverActive, 1.0 + 0.25 * uHoverActive, isHoveredSlot);
        float inspectMult = mix(1.0 - 0.40 * uInspectActive, 1.0 + 0.40 * uInspectActive, isInspectedSlot);

        coneTotal = max(coneTotal, baseCone * hoverMult * inspectMult);
      }
    }

    col = mix(col, litPoolCol * grainMod, clamp(coneTotal, 0.0, 1.0));

    // Edge vignette (#7E6045)
    float edgeDist = abs(u - 0.5) * 2.0;
    float edgeFalloff = smoothstep(0.55, 1.06, edgeDist);
    col = mix(col, edgeVigCol * ambientScale, edgeFalloff * 0.55);

    // Lower Wainscot Dado (#8A6A4C), Rail (#6B4C35) & Skirting (#5C3A24)
    float dadoTopV = 0.205;
    float skirtTopV = 0.042;

    if (v < dadoTopV) {
      float subPanel = fract(globalBay * 3.0);
      float inX = smoothstep(0.08, 0.11, subPanel) * smoothstep(0.92, 0.89, subPanel);
      float inY = smoothstep(0.060, 0.075, v) * smoothstep(0.184, 0.170, v);
      float panelInset = inX * inY;

      vec3 dadoCol = vec3(0.5412, 0.4157, 0.2980);      // #8A6A4C
      vec3 dadoPanelCol = vec3(0.5804, 0.4510, 0.3294); // subtle recessed panel sheen
      col = mix(dadoCol, dadoPanelCol, panelInset) * ambientScale * grainMod;
      col = mix(col, edgeVigCol * 0.85, edgeFalloff * 0.35);
    }

    // Skirting board (#5C3A24)
    float onSkirt = smoothstep(skirtTopV + 0.003, skirtTopV - 0.003, v);
    col = mix(col, vec3(0.3608, 0.2275, 0.1412) * ambientScale, onSkirt);

    // Enforce darkest allowed floor (#3B2716 = vec3(0.2314, 0.1529, 0.0863))
    col = max(col, vec3(0.2314, 0.1529, 0.0863));

    gl_FragColor = vec4(col * uDoorwayShade, 1.0);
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

/**
 * FLOOR: #845B38 base, #5C3A24 edges, #B07A45 reflection tint with 8% mirrored fade.
 */
const FLOOR_FRAG = `
  precision highp float;
  varying vec3 vLocalPos;

  uniform sampler2D uFloorMap;
  uniform float uScrollPhase;
  uniform float uWallRadius;
  uniform float uBayArc;

  void main() {
    vec2 uv = vec2(vLocalPos.x * 0.42 + uScrollPhase * 1.1, vLocalPos.y * 0.42);
    vec3 texSample = texture2D(uFloorMap, uv).rgb;

    vec3 floorBase  = vec3(0.5176, 0.3569, 0.2196); // #845B38
    vec3 floorEdges = vec3(0.3608, 0.2275, 0.1412); // #5C3A24
    vec3 reflTint   = vec3(0.6902, 0.4784, 0.2706); // #B07A45

    vec3 col = mix(floorBase, texSample, 0.45);

    float radialDist = length(vLocalPos.xy);
    float distFromWall = max(0.0, uWallRadius - radialDist);
    float theta = atan(vLocalPos.x, -vLocalPos.y);

    // 8% mirrored reflection tint (#B07A45) fading softly away from the wall & paintings
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slots[3];
    slots[0] = -0.160;
    slots[1] = 0.0;
    slots[2] = 0.160;

    float mirrorBand = 0.0;
    for (int i = 0; i < 3; i++) {
      float halfW = (i == 1) ? 0.085 : 0.075;
      float dx = (localBayTheta - slots[i]) / halfW;
      mirrorBand = max(mirrorBand, exp(-dx * dx * 1.8));
    }
    float mirrorFade = exp(-distFromWall * 2.2) * (0.45 + 0.55 * mirrorBand);
    col = mix(col, reflTint, 0.08 * mirrorFade);

    // Edges (#5C3A24) along skirting seam and foreground edge
    float edgeBand = (1.0 - smoothstep(0.0, 0.14, distFromWall)) + smoothstep(0.55, 1.45, distFromWall);
    col = mix(col, floorEdges, clamp(edgeBand * 0.72, 0.0, 0.85));

    // Enforce darkest allowed (#3B2716)
    col = max(col, vec3(0.2314, 0.1529, 0.0863));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.50,
  springPosRef,
  hoveredAngleRef,
  inspectedAngleRef,
  doorwayLightDipRef,
  doorwayGlobalWalls = [4, 9],
}) => {
  const ceilingGroupRef = useRef<THREE.Group>(null);

  // Calibrated to camera z = 6.25, fov = 38° -> ~4% visible ceiling at top, ~7% visible floor at bottom
  const wallHeight = 3.84;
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
      uScrollPhase: { value: 0 },
      uArcAngle: { value: arcAngle },
      uBayArc: { value: wallBayArc },
      uHoverTheta: { value: 0 },
      uHoverActive: { value: 0 },
      uInspectTheta: { value: 0 },
      uInspectActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uDoorway1: { value: doorwayGlobalWalls[0] ?? 4 },
      uDoorway2: { value: doorwayGlobalWalls[1] ?? 9 },
    }),
    [plasterMaps.albedoMap, arcAngle, wallBayArc, doorwayGlobalWalls]
  );

  const floorUniforms = useMemo(
    () => ({
      uFloorMap: { value: parquetMaps.albedoMap },
      uScrollPhase: { value: 0 },
      uWallRadius: { value: wallRadius },
      uBayArc: { value: wallBayArc },
    }),
    [parquetMaps.albedoMap, wallRadius, wallBayArc]
  );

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

    // Crown cornice (#6B4C35)
    const crownCornice = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH],
      [0.11, halfH],
      [0.11, halfH - 0.04],
      [0.075, halfH - 0.06],
      [0.075, halfH - 0.095],
      [0.0, halfH - 0.115],
    ]);

    // Warm cove light line (#FFE2A8) along upper wall-ceiling cove
    const coveGlowLine = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.004, halfH - 0.125],
      [0.022, halfH - 0.132],
      [0.004, halfH - 0.140],
    ]);

    // Dado chair rail (#6B4C35)
    const dadoY = -halfH + wallHeight * 0.205;
    const chairRail = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, dadoY + 0.026],
      [0.042, dadoY + 0.020],
      [0.052, dadoY],
      [0.042, dadoY - 0.020],
      [0.0, dadoY - 0.026],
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

  // Ceiling coffers (#8B5E3C) and ribs (#4D3321)
  const { cofferRibs, cofferPanels } = useMemo(() => {
    const ribs: { theta: number }[] = [];
    const panels: { theta: number; radiusMid: number; arcW: number; radialD: number }[] = [];
    const ribStep = wallBayArc / 3;

    for (let i = -8; i <= 8; i++) {
      ribs.push({ theta: i * ribStep });
      if (i < 8) {
        const midTheta = (i + 0.5) * ribStep;
        panels.push({
          theta: midTheta,
          radiusMid: wallRadius - 0.85,
          arcW: ribStep * (wallRadius - 0.85) - 0.16,
          radialD: 1.25,
        });
      }
    }

    return { cofferRibs: ribs, cofferPanels: panels };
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

    // Smooth 180ms hover cone transition (+25% hovered, -15% neighbors)
    const hoverTheta = hoveredAngleRef.current;
    const hoverAlpha = 1 - Math.exp(-dt * 18); // ~180ms settle
    if (hoverTheta !== null) {
      wallUniforms.uHoverTheta.value = hoverTheta;
      wallUniforms.uHoverActive.value += (1 - wallUniforms.uHoverActive.value) * hoverAlpha;
    } else {
      wallUniforms.uHoverActive.value += (0 - wallUniforms.uHoverActive.value) * hoverAlpha;
    }

    // Smooth click inspect cone (+40%) & wall ambient (-25%) transition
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

  // Positioned at y = 1.56 so top ceiling is ~4% of screen height and bottom floor is ~7%
  return (
    <group position={[0, 1.56, wallRadius]}>
      {/* WALL: #B09070 base, #C8A980 pools, #7E6045 vignette, #8A6A4C dado, #5C3A24 skirting */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          uniforms={wallUniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Crown Cornice (#6B4C35), Warm Cove Line (#FFE2A8) & Dado Chair Rail (#6B4C35) */}
      <mesh geometry={crownCorniceGeo}>
        <meshBasicMaterial color="#6B4C35" toneMapped={false} />
      </mesh>
      <mesh geometry={coveGlowLineGeo}>
        <meshBasicMaterial color="#FFE2A8" toneMapped={false} />
      </mesh>
      <mesh geometry={chairRailGeo}>
        <meshBasicMaterial color="#6B4C35" toneMapped={false} />
      </mesh>

      {/* CEILING (~4% screen height): #6B4A32 base, #8B5E3C coffers, #4D3321 ribs */}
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
              <meshBasicMaterial color="#4D3321" toneMapped={false} />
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
            <meshBasicMaterial color="#8B5E3C" toneMapped={false} />
          </mesh>
        ))}
      </group>

      <mesh position={[0, halfH + 0.005, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <primitive object={ceilingBaseGeo} attach="geometry" />
        <meshBasicMaterial color="#6B4A32" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* FLOOR (~7% screen height): #845B38 base, #5C3A24 edges, #B07A45 8% mirrored fade */}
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