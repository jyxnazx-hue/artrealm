import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CurvedWallProps {
  wallRadius: number;
  roomIndex?: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef?: React.MutableRefObject<number>;
}

const WALL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAG = `
  precision mediump float;
  varying vec2 vUv;

  uniform float uScrollPhase;
  uniform float uHoverU;
  uniform float uHoverActive;
  uniform float uDoorwayShade;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 uv = vUv;

    // Warm illuminated cream-parchment center -> rich warm umber edges
    vec3 centerCream = vec3(0.91, 0.85, 0.74);   // #E8D9BD warm lit plaster
    vec3 midBronze   = vec3(0.62, 0.53, 0.41);   // #9E8769 warm mid-wall
    vec3 edgeUmber   = vec3(0.24, 0.19, 0.14);   // #3D3024 deep gallery shadow

    vec2 centered = (uv - 0.5) * vec2(1.65, 1.85);
    float radial = length(centered);

    vec3 col = mix(centerCream, midBronze, smoothstep(0.08, 0.68, radial));
    col = mix(col, edgeUmber, smoothstep(0.55, 1.25, radial));

    // Subtle organic plaster texture drifting smoothly as you walk
    float worldU = uv.x * 14.0 + uScrollPhase;
    float plaster = noise(vec2(worldU * 3.2, uv.y * 7.5)) * 0.6
                  + noise(vec2(worldU * 8.5, uv.y * 16.0)) * 0.4;
    col += (plaster - 0.5) * 0.028;

    // Subtle upper cornice & lower dado architectural shadow lines
    float topMolding = exp(-pow((uv.y - 0.94) * 90.0, 2.0));
    float bottomDado = exp(-pow((uv.y - 0.12) * 90.0, 2.0));
    col -= vec3(0.07) * (topMolding + bottomDado);

    // Reactive warm spotlight glow behind hovered artwork
    float dx = (uv.x - uHoverU) * 3.8;
    float dy = (uv.y - 0.52) * 2.1;
    float spotDist = length(vec2(dx, dy));
    float hoverGlow = exp(-spotDist * spotDist * 3.4) * uHoverActive;
    col += vec3(0.20, 0.16, 0.11) * hoverGlow;

    col *= uDoorwayShade;

    // Fine archival micro-grain
    float grain = (hash(gl_FragCoord.xy) - 0.5) * 0.012;
    gl_FragColor = vec4(col + grain, 1.0);
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.56;

  const cylinderGeo = useMemo(() => {
    const thetaStart = Math.PI - arcAngle * 0.5;
    const geo = new THREE.CylinderGeometry(
      wallRadius,
      wallRadius,
      wallHeight,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    geo.scale(-1, 1, 1);
    return geo;
  }, [wallRadius, wallHeight, arcAngle]);

  const uniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayShade: { value: 1 },
    }),
    []
  );

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const dt = Math.min(delta, 0.05);

    mat.uniforms.uScrollPhase.value = springPosRef.current;

    const dip = doorwayLightDipRef?.current ?? 0;
    mat.uniforms.uDoorwayShade.value = 1 - Math.min(0.18, Math.max(0, dip));

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU = hoverTheta !== null ? 0.5 + hoverTheta / arcAngle : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    mat.uniforms.uHoverActive.value += (targetActive - mat.uniforms.uHoverActive.value) * alpha;
    mat.uniforms.uHoverU.value += (targetU - mat.uniforms.uHoverU.value) * alpha;
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main concave cream-parchment & warm-umber spotlight wall */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Dark warm umber ceiling band */}
      <mesh position={[0, wallHeight * 0.5 + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[
            Math.max(1, wallRadius - 9),
            wallRadius + 0.6,
            72,
            1,
            Math.PI * 0.5 - arcAngle * 0.65,
            arcAngle * 1.3,
          ]}
        />
        <meshBasicMaterial color="#2D241C" side={THREE.DoubleSide} />
      </mesh>

      {/* Dark warm umber gallery floor band */}
      <mesh position={[0, -wallHeight * 0.5 - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[
            Math.max(1, wallRadius - 9),
            wallRadius + 0.6,
            72,
            1,
            Math.PI * 0.5 - arcAngle * 0.65,
            arcAngle * 1.3,
          ]}
        />
        <meshBasicMaterial color="#352B22" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};