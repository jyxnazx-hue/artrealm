import { ContactShadows } from '@react-three/drei';
import { CurvedWall } from './CurvedWall';
import { Archway } from './Archway';
import { CameraRig } from './CameraRig';

export const Scene = () => {
  return (
    <>
      <color attach="background" args={['#EFE7D6']} />
      <ambientLight intensity={0.6} color="#F6ECD8" />
      <directionalLight position={[-3, 5, 4]} intensity={1.5} color="#FFF6E5" />
      <CurvedWall />
      <Archway />
      <ContactShadows 
        position={[0, -2.4, 0]} 
        opacity={0.4} 
        scale={20} 
        blur={2} 
        far={4} 
      />
      <CameraRig />
    </>
  );
};