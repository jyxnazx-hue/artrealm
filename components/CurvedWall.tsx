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

  vec3 srgbToLinear(vec3 c) {
    return pow(max(c, vec3(0.0)), vec3(2.2));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float softNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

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

    // Subtle Venetian limewash plaster clouding + fine mineral texture (Ref 1 & 2)
    vec2 motifUv = vec2(globalBay * 2.8, v * 3.2);
    float motif = texture2D(uPlasterMap, motifUv).r;
    float cloud = softNoise(vec2(globalBay * 3.4, v * 4.2)) * 0.65
                + softNoise(vec2(globalBay * 8.5, v * 9.5)) * 0.35;
    float texMod = 0.93 + (motif - 0.5) * 0.08 + (cloud - 0.5) * 0.08;

    // Exact Reference 1-3 mineral greige-taupe plaster palette (in sRGB, converted to linear below)
    vec3 plasterShadow = vec3(0.471, 0.435, 0.388); // #786F63
    vec3 plasterBase   = vec3(0.541, 0.502, 0.451); // #8A8073
    vec3 plasterLight  = vec3(0.608, 0.569, 0.514); // #9B9183
    vec3 coveGlowTint  = vec3(0.845, 0.785, 0.690); // #D7C8B0 warm 3000K cove wash

    vec3 col = mix(plasterShadow, plasterBase, smoothstep(0.18, 0.78, cloud)) * texMod;

    // Architectural ceiling cove wash grazing down from top of wall (Ref 1)
    float coveWash = pow(smoothstep(0.68, 0.995, v), 1.6);
    col = mix(col, coveGlowTint * texMod, coveWash * 0.48);

    // Focused 3000K museum spotlight pools centered on each of the 3 artworks (Ref 1 & 2)
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slots[3];
    slots[0] = -0.172;
    slots[1] = 0.0;
    slots[2] = 0.172;

    float spotPool = 0.0;
    if (nearestDoorDist > 0.48) {
      for (int i = 0; i < 3; i++) {
        float halfW = (i == 1) ? 0.118 : 0.105;
        float ex = (localBayTheta - slots[i]) / halfW;
        float taper = mix(0.68, 1.12, smoothstep(0.86, 0.32, v));
        float ey = (v - 0.55) / 0.31;
        float d = length(vec2(ex / taper, ey));
        spotPool = max(spotPool, exp(-d * d * 2.35));
      }
    }

    float hoverTheta = (uHoverU - 0.5) * uArcAngle;
    float hEx = (theta - hoverTheta) / 0.11;
    float hEy = (v - 0.54) / 0.28;
    float hoverPool = exp(-(hEx * hEx + hEy * hEy) * 2.4) * uHoverActive;

    vec3 warmSpotTint = vec3(0.765, 0.706, 0.616); // #C3B49D
    col = mix(col, warmSpotTint * texMod, clamp(spotPool * 0.52 + hoverPool * 0.24, 0.0, 0.68));

    // Architectural depth vignette toward left/right peripheral bays (Ref 2)
    float edgeDist = abs(u - 0.5) * 2.0;
    float edgeFalloff = smoothstep(0.46, 1.04, edgeDist);
    col = mix(col, vec3(0.325, 0.294, 0.255), edgeFalloff * 0.56); // #534B41

    // Subtle lower architectural wainscot shadow line & dark espresso baseboard (Ref 1)
    float dadoLineV = 0.165;
    float dadoShadow = exp(-abs(v - dadoLineV) * 240.0) * 0.14;
    col *= (1.0 - dadoShadow);

    // Dark espresso-walnut baseboard trim (#241B14)
    float skirtTopV = 0.044;
    float onSkirt = smoothstep(skirtTopV + 0.003, skirtTopV - 0.003, v);
    vec3 baseboardCol = vec3(0.141, 0.106, 0.078); // #241B14
    col = mix(col, baseboardCol, onSkirt);

    // Subtle shadow just under upper cove reveal
    float topShadow = smoothstep(0.965, 1.0, v) * 0.28;
    col *= (1.0 - topShadow);

    // Convert calibrated sRGB palette to linear before Three.js <colorspace_fragment>
    vec3 linearCol = srgbToLinear(col * uDoorwayShade);
    gl_FragColor = vec4(linearCol, 1.0);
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

  uniform float uScrollPhase;
  uniform float uBayArc;
  uniform float uWallRadius;

  vec3 srgbToLinear(vec3 c) {
    return pow(max(c, vec3(0.0)), vec3(2.2));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    return fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    // vLocalPos is in plane coordinates before -PI/2 X rotation:
    // worldX = vLocalPos.x, worldZ = -vLocalPos.y + wallRadius
    vec2 worldXZ = vec2(vLocalPos.x, -vLocalPos.y);
    float distFromCenter = length(worldXZ);
    float angle = atan(worldXZ.x, -worldXZ.y); // 0 at front center wall

    // Subtle honed limestone / microcement mineral variation (#9C9284 / #867C6F / #B0A698)
    vec2 slabCoord = vec2((angle + uScrollPhase * uBayArc) * uWallRadius * 0.55, distFromCenter * 0.55);
    float mineral = noise(slabCoord * 1.4) * 0.65 + noise(slabCoord * 3.8) * 0.35;

    vec3 stoneDark  = vec3(0.460, 0.422, 0.372); // #756C5F
    vec3 stoneBase  = vec3(0.565, 0.525, 0.470); // #908678
    vec3 stoneLight = vec3(0.655, 0.612, 0.552); // #A79C8D

    vec3 col = mix(stoneDark, stoneBase, smoothstep(0.2, 0.75, mineral));

    // Subtle architectural stone slab grid joints
    vec2 grid = abs(fract(slabCoord) - 0.5);
    float joint = 1.0 - smoothstep(0.482, 0.498, max(grid.x, grid.y));
    col *= (0.93 + 0.07 * joint);

    // Warm gallery light pool near the hero wall & center floor (Ref 1 & 2)
    float radialLight = exp(-pow((distFromCenter - (uWallRadius - 2.4)) * 0.24, 2.0));
    float centerGlow = exp(-pow(worldXZ.x * 0.16, 2.0));
    col = mix(col, stoneLight, clamp(radialLight * 0.55 + centerGlow * 0.22, 0.0, 0.72));

    // Soft falloff into peripheral shadow
    float outerFade = smoothstep(uWallRadius * 0.45, uWallRadius * 1.15, distFromCenter);
    col = mix(col, vec3(0.26, 0.23, 0.20), outerFade * 0.65);

    gl_FragColor = vec4(srgbToLinear(col), 1.0);
    #include <colorspace_fragment>
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.55,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
  doorwayGlobalWalls = [4, 9],
}) => {
  const wallHeight = 4.25;
  const arcAngle = Math.PI * 0.72;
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

  const floorUniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uBayArc: { value: wallBayArc },
      uWallRadius: { value: wallRadius },
    }),
    [wallBayArc, wallRadius]
  );

  const {
    cylinderGeo,
    baseboardGeo,
    coveLipGeo,
    ceilingDeckGeo,
    ceilingSoffitGeo,
    cofferSlats,
    floorDiscGeo,
  } = useMemo(() => {
    const thetaStart = Math.PI - arcAngle * 0.5;
    const ringStart = Math.PI * 0.5 - arcAngle * 0.6;

    const mainWall = new THREE.CylinderGeometry(
      wallRadius,
      wallRadius,
      wallHeight,
      112,
      1,
      true,
      thetaStart,
      arcAngle
    );
    mainWall.scale(-1, 1, 1);

    // Stepped Dark Walnut Baseboard Moulding (#241B14)
    const baseboard = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, -halfH],
      [0.045, -halfH],
      [0.045, -halfH + 0.14],
      [0.028, -halfH + 0.17],
      [0.0, -halfH + 0.185],
    ]);

    // Recessed Upper Cove Shadow Lip (separating wall top from dark charcoal ceiling soffit)
    const coveLip = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH],
      [0.24, halfH],
      [0.24, halfH + 0.08],
      [0.0, halfH + 0.08],
    ]);

    // Full Matte Charcoal Ceiling Deck (#171513)
    const ceilingDeck = new THREE.CircleGeometry(wallRadius + 1.2, 96);

    // Perimeter Dropped Charcoal Soffit Ring framing the central walnut coffer bay (Ref 1)
    const soffitInnerR = Math.max(3.5, wallRadius - 4.4);
    const ceilingSoffit = new THREE.RingGeometry(
      soffitInnerR,
      wallRadius - 0.22,
      96,
      1,
      ringStart,
      arcAngle * 1.2
    );

    // Warm Walnut Coffered Ceiling Beams / Slats (#4B3625) across the gallery bay (Ref 1 & 2)
    const slats: { x: number; z: number; width: number }[] = [];
    const slatCount = 14;
    const zStart = -wallRadius + 1.3;
    const zEnd = -wallRadius + 6.4;
    for (let i = 0; i < slatCount; i++) {
      const t = i / (slatCount - 1);
      const z = zStart + t * (zEnd - zStart);
      const maxHalfChord = Math.sqrt(Math.max(1, (wallRadius - 0.6) ** 2 - z * z));
      slats.push({
        x: 0,
        z,
        width: Math.min(13.5, maxHalfChord * 1.65),
      });
    }

    // Full Honed Limestone Gallery Floor
    const floorDisc = new THREE.CircleGeometry(wallRadius + 1.2, 96);

    return {
      cylinderGeo: mainWall,
      baseboardGeo: baseboard,
      coveLipGeo: coveLip,
      ceilingDeckGeo: ceilingDeck,
      ceilingSoffitGeo: ceilingSoffit,
      cofferSlats: slats,
      floorDiscGeo: floorDisc,
    };
  }, [wallRadius, wallHeight, arcAngle, halfH]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    wallUniforms.uScrollPhase.value = springPosRef.current;
    wallUniforms.uBayArc.value = wallBayArc;
    floorUniforms.uScrollPhase.value = springPosRef.current;
    floorUniforms.uBayArc.value = wallBayArc;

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
      {/* 1. Warm Mineral Greige-Taupe Venetian Plaster Wall */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          uniforms={wallUniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Stepped Dark Walnut Baseboard (#241B14) */}
      <mesh geometry={baseboardGeo}>
        <meshStandardMaterial color="#241B14" roughness={0.44} metalness={0.05} />
      </mesh>

      {/* Recessed Cove Reveal Lip */}
      <mesh geometry={coveLipGeo}>
        <meshStandardMaterial color="#171513" roughness={0.92} metalness={0.02} />
      </mesh>

      {/* 2. Dark Matte Charcoal Ceiling + Warm Walnut Coffered Slats (Ref 1 & 2) */}
      <group position={[0, halfH + 0.08, 0]}>
        {/* Upper matte charcoal deck */}
        <mesh geometry={ceilingDeckGeo} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <meshStandardMaterial color="#171513" roughness={0.92} metalness={0.02} />
        </mesh>

        {/* Perimeter dropped charcoal soffit */}
        <mesh geometry={ceilingSoffitGeo} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <meshStandardMaterial
            color="#1C1917"
            roughness={0.9}
            metalness={0.02}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Warm walnut coffer beams spanning overhead */}
        {cofferSlats.map((slat, idx) => (
          <mesh key={`slat-${idx}`} position={[slat.x, 0.01, slat.z]}>
            <boxGeometry args={[slat.width, 0.11, 0.13]} />
            <meshStandardMaterial color="#4B3625" roughness={0.62} metalness={0.04} />
          </mesh>
        ))}
      </group>

      {/* 3. Full Honed Warm Limestone Floor */}
      <mesh
        geometry={floorDiscGeo}
        position={[0, -halfH - 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <shaderMaterial
          uniforms={floorUniforms}
          vertexShader={FLOOR_VERT}
          fragmentShader={FLOOR_FRAG}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};