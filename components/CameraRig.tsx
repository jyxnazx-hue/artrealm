import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

export const CameraRig = () => {
  const { camera, pointer } = useThree();
  const targetPosition = useRef(new THREE.Vector3(0, 1.5, 6));
  const targetLookAt = useRef(new THREE.Vector3(0, 0.5, -10));

  useFrame((_, delta) => { // Replaced 'state' with '_' to fix the warning
    const parallaxX = pointer.x * 0.15;
    const parallaxY = pointer.y * 0.1;

    targetPosition.current.set(0 + parallaxX, 1.5 + parallaxY, 6);

    const smoothTime = 0.4;
    camera.position.lerp(targetPosition.current, 1 - Math.exp(-delta / smoothTime));

    targetLookAt.current.set(parallaxX * 0.5, 0.5 + parallaxY * 0.5, -10);
    
    const dummyMatrix = new THREE.Matrix4();
    dummyMatrix.lookAt(camera.position, targetLookAt.current, camera.up);
    const targetQuat = new THREE.Quaternion().setFromRotationMatrix(dummyMatrix);
    camera.quaternion.slerp(targetQuat, 1 - Math.exp(-delta / smoothTime));
  });

  return null;
};