// components/CameraRig.tsx
import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { useMuseumStore } from '../store/useMuseumStore';

export const CameraRig = () => {
  const { camera, pointer } = useThree();
  const activeFrame = useMuseumStore((state) => state.activeFrame);
  
  // The angles of the CENTER artwork of each frame group
  const frameAngles = [-0.3, 0, 0.3];
  const currentAngle = useRef(0);

  useFrame((_, delta) => {
    // 1. Dampen the angle smoothly towards the active frame
    const targetAngle = frameAngles[activeFrame];
    currentAngle.current = THREE.MathUtils.damp(currentAngle.current, targetAngle, 3, delta);

    // 2. Position camera on a 6m radius (6m away from the 12m wall)
    const radius = 6;
    const x = Math.sin(currentAngle.current) * radius;
    const z = Math.cos(currentAngle.current) * radius;

    // 3. Tiny mouse parallax
    const parallaxX = pointer.x * 0.1;
    const parallaxY = pointer.y * 0.1;

    camera.position.set(x + parallaxX, 1.5 + parallaxY, z);

    // 4. Look directly square-on at the wall
    const lookX = Math.sin(currentAngle.current) * 12;
    const lookZ = Math.cos(currentAngle.current) * 12;
    
    const dummyMatrix = new THREE.Matrix4();
    dummyMatrix.lookAt(camera.position, new THREE.Vector3(lookX, 1.5, lookZ), camera.up);
    const targetQuat = new THREE.Quaternion().setFromRotationMatrix(dummyMatrix);
    
    camera.quaternion.slerp(targetQuat, 1 - Math.exp(-delta / 0.3));
  });

  return null;
};