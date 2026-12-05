import * as THREE from 'three';

export const applyCurvature = (material: THREE.Material, k: number = 0.025) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCamX = { value: 0 };
    shader.uniforms.uK = { value: k };
    (material as any).userData.shader = shader;

    shader.vertexShader = `
      uniform float uCamX;
      uniform float uK;
      ${shader.vertexShader}
    `;

    shader.vertexShader = shader.vertexShader.replace(
      `#include <project_vertex>`,
      `
      vec4 worldPosition = modelMatrix * vec4( transformed, 1.0 );
      
      // THE FIX: Changed -= to += to pull the edges TOWARDS the camera
      float dist = worldPosition.x - uCamX;
      worldPosition.z += uK * dist * dist; 
      
      vec4 mvPosition = viewMatrix * worldPosition;
      gl_Position = projectionMatrix * mvPosition;
      `
    );
  };
  
  material.customProgramCacheKey = () => 'curved';
  return material;
};