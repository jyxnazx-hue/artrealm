import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ImpressionistWallCanvasProps {
  pigmentA: string;
  pigmentB: string;
  panOffset?: number; // Subtle horizontal drift linked to wall transitions
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 vUv;

  uniform float uTime;
  uniform float uPan;
  uniform vec3 uBasePlaster;
  uniform vec3 uPigmentA;
  uniform vec3 uPigmentB;
  uniform vec2 uResolution;

  // Hash & value noise for soft plaster texture and dappled Impressionist light
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p *= 2.02;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2(uv.x * aspect, uv.y);

    // Slow, meditative Impressionist atmospheric drift
    float t = uTime * 0.045;
    vec2 driftA = vec2(p.x * 1.15 + uPan * 0.12 + t, p.y * 1.15 - t * 0.6);
    vec2 driftB = vec2(p.x * 1.65 - uPan * 0.08 - t * 0.7, p.y * 1.4 + t * 0.5);

    float washA = fbm(driftA);
    float washB = fbm(driftB + vec2(4.2, 1.7));

    // Fine mineral plaster / cold-press rag grain
    float fineGrain = (hash(gl_FragCoord.xy) - 0.5) * 0.022;

    // Blend 6%–10% low-chroma pigment washes into warm gallery plaster
    vec3 color = uBasePlaster;
    color = mix(color, uPigmentA, smoothstep(0.32, 0.78, washA) * 0.085);
    color = mix(color, uPigmentB, smoothstep(0.38, 0.82, washB) * 0.075);

    // Subtle gallery skylight wash around the 145cm eye-level sightline (y ~ 0.55)
    float sightlineGlow = exp(-pow((uv.y - 0.56) * 2.6, 2.0)) * 0.028;
    color += vec3(sightlineGlow);

    // Gentle optical edge vignette
    vec2 centered = uv - 0.5;
    float vignette = 1.0 - dot(centered, centered) * 0.16;
    color *= vignette;

    color += fineGrain;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export const ImpressionistWallCanvas: React.FC<ImpressionistWallCanvasProps> = ({
  pigmentA,
  pigmentB,
  panOffset = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const targetColorA = useRef(new THREE.Color(pigmentA));
  const targetColorB = useRef(new THREE.Color(pigmentB));
  const targetPan = useRef(panOffset);

  useEffect(() => {
    targetColorA.current.set(pigmentA);
    targetColorB.current.set(pigmentB);
  }, [pigmentA, pigmentB]);

  useEffect(() => {
    targetPan.current = panOffset;
  }, [panOffset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const uniforms = {
      uTime: { value: 0 },
      uPan: { value: 0 },
      uBasePlaster: { value: new THREE.Color('#F7F1E3') },
      uPigmentA: { value: new THREE.Color(pigmentA) },
      uPigmentB: { value: new THREE.Color(pigmentB) },
      uResolution: {
        value: new THREE.Vector2(container.clientWidth, container.clientHeight),
      },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthWrite: false,
      depthTest: false,
    });
    materialRef.current = material;

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(quad);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      uniforms.uTime.value = clock.getElapsedTime();
      uniforms.uPigmentA.value.lerp(targetColorA.current, 0.04);
      uniforms.uPigmentB.value.lerp(targetColorB.current, 0.04);
      uniforms.uPan.value += (targetPan.current - uniforms.uPan.value) * 0.06;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      quad.geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
};
