import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createWallPlasterMaps } from './classicalMaterials';

interface PillarProps {
  globalBayEdge: number;
  roomIndex?: number;
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const PILASTER_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normalize(normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Smooth European stone shader with left-to-right shading, recessed framed panel,
// crevice shadows, subtle stone micro-grain, and wall vignette matching CurvedWall.tsx
const PILASTER_FRAG = `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vNormal;

  uniform sampler2D uStoneGrain;
  uniform vec3 uBaseLight;
  uniform vec3 uBaseMid;
  uniform vec3 uBaseShade;
  uniform vec3 uInsetColor;
  uniform vec3 uVignetteColor;
  uniform float uEdgeShadeAmt;
  uniform float uIsShaft;

  void main() {
    vec2 gUv = vec2(vUv.x * 1.4, vUv.y * 5.2);
    float grain = texture2D(uStoneGrain, gUv).r;
    float grainMod = 1.0 + clamp((grain - 0.216) * 0.45, -0.045, 0.045);

    // Smooth grazing light across face from upper-left clerestory
    float gradX = mix(1.0, 0.0, smoothstep(0.0, 1.0, vUv.x));
    vec3 faceCol = mix(uBaseShade, uBaseLight, gradX * 0.72 + 0.14);

    // Subtle directional tilt shading for beveled / flared 3D faces
    float upLight = vNormal.y * 0.14;
    float sideLight = -vNormal.x * 0.10;
    faceCol *= (1.0 + upLight + sideLight);

    if (uIsShaft > 0.5 && vNormal.z > 0.5) {
      // Quiet European recessed-panel inset (margins: 24% left/right, 5.5% top/bottom)
      float px = vUv.x;
      float py = vUv.y;
      float inX = step(0.24, px) * step(px, 0.76);
      float inY = step(0.055, py) * step(py, 0.945);
      float inPanel = inX * inY;

      // Subtle inner inset shading (top & left shadowed, bottom & right gently lit)
      if (inPanel > 0.5) {
        faceCol = mix(uInsetColor, faceCol, 0.18);
        float topShadow = exp(-max(0.0, 0.945 - py) * 70.0) * 0.20;
        float leftShadow = exp(-max(0.0, px - 0.24) * 32.0) * 0.18;
        float botHighlight = exp(-max(0.0, py - 0.055) * 85.0) * 0.11;
        float rightHighlight = exp(-max(0.0, 0.76 - px) * 36.0) * 0.09;
        faceCol *= (1.0 - topShadow - leftShadow + botHighlight + rightHighlight);
      }

      // Thin outer mitered framing bevel along the recessed edge
      float edgeX = min(abs(px - 0.24), abs(px - 0.76));
      float edgeY = min(abs(py - 0.055), abs(py - 0.945));
      float onFrameLineX = step(edgeX, 0.022) * step(0.048, py) * step(py, 0.952);
      float onFrameLineY = step(edgeY, 0.008) * step(0.22, px) * step(px, 0.78);
      float lineMask = max(onFrameLineX, onFrameLineY);
      faceCol = mix(faceCol, uBaseMid * 1.07, lineMask * 0.35);

      // Soft ambient occlusion right under capital and above dado collar
      float topAO = exp(-max(0.0, 1.0 - py) * 38.0) * 0.20;
      float botAO = exp(-max(0.0, py) * 42.0) * 0.16;
      faceCol *= (1.0 - topAO - botAO);
    }

    vec3 col = faceCol * grainMod;
    col = mix(col, uVignetteColor, uEdgeShadeAmt);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const Pillar: React.FC<PillarProps> = ({
  globalBayEdge,
  springWallRef,
  wallRadius,
  wallBayArc,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const stoneMaps = useMemo(() => createWallPlasterMaps(), []);

  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  const { shaftUniforms, trimUniforms } = useMemo(() => {
    const shared = {
      uStoneGrain: { value: stoneMaps.albedoMap },
      uBaseLight: { value: new THREE.Color('#B9AA93') },
      uBaseMid: { value: new THREE.Color('#A69680') },
      uBaseShade: { value: new THREE.Color('#847663') },
      uInsetColor: { value: new THREE.Color('#958671') },
      uVignetteColor: { value: new THREE.Color('#7B6E5B') },
      uEdgeShadeAmt: { value: 0 },
    };
    return {
      shaftUniforms: { ...shared, uIsShaft: { value: 1.0 } },
      trimUniforms: { ...shared, uIsShaft: { value: 0.0 } },
    };
  }, [stoneMaps.albedoMap]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const bayOffset = globalBayEdge - springWallRef.current;
    const theta = bayOffset * wallBayArc;

    group.visible = Math.abs(bayOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.04;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.48;
    group.rotation.y = -theta;

    // Match CurvedWall edge vignette so flanking pilasters sit naturally inside the room
    const halfVisibleTheta = Math.max(0.24, wallBayArc * 0.62);
    const edgeFalloff = smoothstep(0.35, 1.05, Math.abs(theta) / halfVisibleTheta);
    const shadeAmt = edgeFalloff * 0.34;
    shaftUniforms.uEdgeShadeAmt.value = shadeAmt;
    trimUniforms.uEdgeShadeAmt.value = shadeAmt;
  });

  // Fits flush inside wallHeight = 3.92 (halfH = 1.96)
  const shaftW = 0.22;
  const shaftH = 3.33;
  const shaftD = 0.09;
  const shaftCenterY = 0.072;

  return (
    <group ref={groupRef}>
      {/* Soft directional shadow cast slightly right onto the sandstone wall */}
      <mesh position={[0.04, 0, 0.002]}>
        <planeGeometry args={[0.31, 3.88]} />
        <meshBasicMaterial color="#594C3C" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh position={[0.015, 0, 0.003]}>
        <planeGeometry args={[0.25, 3.88]} />
        <meshBasicMaterial color="#4E4234" transparent opacity={0.16} depthWrite={false} />
      </mesh>

      {/* Main Recessed-Panel European Limestone Pilaster Shaft */}
      <mesh position={[0, shaftCenterY, 0.045]}>
        <boxGeometry args={[shaftW, shaftH, shaftD]} />
        <shaderMaterial
          uniforms={shaftUniforms}
          vertexShader={PILASTER_VERT}
          fragmentShader={PILASTER_FRAG}
          toneMapped={false}
        />
      </mesh>

      {/* Subtle Brushed Bronze Necking Astragal (+1.748) */}
      <mesh position={[0, 1.748, 0.05]}>
        <boxGeometry args={[0.25, 0.02, 0.11]} />
        <meshBasicMaterial color="#9E8768" toneMapped={false} />
      </mesh>

      {/* Flared Tapered Capital Echinus (widens smoothly into crown abacus) */}
      <mesh
        position={[0, 1.795, 0.056]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1, 1, 0.56]}
      >
        <cylinderGeometry args={[0.194, 0.156, 0.074, 4]} />
        <shaderMaterial
          uniforms={trimUniforms}
          vertexShader={PILASTER_VERT}
          fragmentShader={PILASTER_FRAG}
          toneMapped={false}
        />
      </mesh>

      {/* Overhang shadow tucked under capital crown */}
      <mesh position={[0, 1.825, 0.098]}>
        <planeGeometry args={[0.28, 0.014]} />
        <meshBasicMaterial color="#5C4E3E" transparent opacity={0.42} depthWrite={false} />
      </mesh>

      {/* Projecting Abacus Crown Ledge aligned to cornice (+1.835 .. +1.96) */}
      <mesh position={[0, 1.8975, 0.064]}>
        <boxGeometry args={[0.31, 0.125, 0.13]} />
        <shaderMaterial
          uniforms={trimUniforms}
          vertexShader={PILASTER_VERT}
          fragmentShader={PILASTER_FRAG}
          toneMapped={false}
        />
      </mesh>

      {/* Base Collar & Tapered Flare aligned to Dado Rail (-1.615) */}
      <mesh position={[0, -1.615, 0.055]}>
        <boxGeometry args={[0.26, 0.044, 0.115]} />
        <shaderMaterial
          uniforms={trimUniforms}
          vertexShader={PILASTER_VERT}
          fragmentShader={PILASTER_FRAG}
          toneMapped={false}
        />
      </mesh>
      <mesh
        position={[0, -1.655, 0.055]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1, 1, 0.56]}
      >
        <cylinderGeometry args={[0.156, 0.184, 0.04, 4]} />
        <shaderMaterial
          uniforms={trimUniforms}
          vertexShader={PILASTER_VERT}
          fragmentShader={PILASTER_FRAG}
          toneMapped={false}
        />
      </mesh>

      {/* Dado Pedestal Block (-1.85 .. -1.675) & Grounded Skirting Plinth (-1.96 .. -1.85) */}
      <mesh position={[0, -1.76, 0.058]}>
        <boxGeometry args={[0.265, 0.175, 0.12]} />
        <meshBasicMaterial color="#7C6E5B" toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.905, 0.065]}>
        <boxGeometry args={[0.30, 0.11, 0.135]} />
        <meshBasicMaterial color="#594B3B" toneMapped={false} />
      </mesh>
    </group>
  );
};