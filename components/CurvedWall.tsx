import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CurvedWallProps {
  wallRadius: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
}

const WALL_VERT = `
  varying vec2 vUv;
  varying vec3 vLocalPos;
  void main() {
    vUv = uv;
    vLocalPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAG = `
  precision mediump float;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  uniform float uScrollPhase;
  uniform float uHoverU;       // 0..1 along the wall arc
  uniform float uHoverActive;  // 0..1 smooth intensity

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

    // 1. Image 2 palette: warm illuminated cream-parchment center -> rich warm umber edges
    vec3 centerCream = vec3(0.91, 0.85, 0.74);   // #E8D9BD warm lit plaster
    vec3 midBronze   = vec3(0.62, 0.53, 0.41);   // #9E8769 warm mid-wall
    vec3 edgeUmber   = vec3(0.24, 0.19, 0.14);   // #3D3024 deep gallery shadow

    vec2 centered = (uv - 0.5) * vec2(1.65, 1.85);
    float radial = length(centered);

    vec3 col = mix(centerCream, midBronze, smoothstep(0.08, 0.68, radial));
    col = mix(col, edgeUmber, smoothstep(0.55, 1.25, radial));

    // 2. Subtle plaster texture & horizontal gallery scroll movement
    float worldU = uv.x * 14.0 + uScrollPhase;
    float plaster = noise(vec2(worldU * 3.5, uv.y * 8.0)) * 0.6
                  + noise(vec2(worldU * 9.0, uv.y * 18.0)) * 0.4;
    col += (plaster - 0.5) * 0.035;

    // 3. Architectural wall-bay vertical pilaster seams every 3 works (gives physical wall rhythm)
    float bayCoord = fract(worldU / 3.0);
    float pilaster = exp(-pow((bayCoord - 0.5) * 34.0, 2.0));
    col = mix(col, col * 0.86, pilaster * 0.45);
    float pilasterHighlight = exp(-pow((bayCoord - 0.508) * 48.0, 2.0));
    col += vec3(0.05) * pilasterHighlight;

    // 4. Top cornice & bottom wainscoting molding lines
    float topMolding = exp(-pow((uv.y - 0.94) * 90.0, 2.0));
    float bottomDado = exp(-pow((uv.y - 0.12) * 90.0, 2.0));
    col -= vec3(0.08) * (topMolding + bottomDado);

    // 5. Reactive warm spotlight glow on the wall behind the hovered artwork
    float dx = (uv.x - uHoverU) * 3.8;
    float dy = (uv.y - 0.52) * 2.1;
    float spotDist = length(vec2(dx, dy));
    float hoverGlow = exp(-spotDist * spotDist * 3.4) * uHoverActive;
    col += vec3(0.22, 0.18, 0.12) * hoverGlow;

    // Fine archival grain
    float grain = (hash(gl_FragCoord.xy) - 0.5) * 0.015;
    gl_FragColor = vec4(col + grain, 1.0);
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  springPosRef,
  hoveredAngleRef,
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
    // Flip inward so camera inside sees the concave wall
    geo.scale(-1, 1, 1);
    return geo;
  }, [wallRadius, wallHeight, arcAngle]);

  const uniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
    }),
    []
  );

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const dt = Math.min(delta, 0.05);

    mat.uniforms.uScrollPhase.value = springPosRef.current;

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU =
      hoverTheta !== null
        ? 0.5 + hoverTheta / arcAngle
        : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    mat.uniforms.uHoverActive.value += (targetActive - mat.uniforms.uHoverActive.value) * alpha;
    mat.uniforms.uHoverU.value += (targetU - mat.uniforms.uHoverU.value) * alpha;
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main concave plaster wall with Image 2 warm umber/cream spotlight shader */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Dark warm umber ceiling band (matches top curve in Figma & Image 2) */}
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

      {/* Dark warm umber gallery floor band (matches bottom curve in Figma & Image 2) */}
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