import { Canvas, useThree } from '@react-three/fiber';
import { Leva } from 'leva';
import { Scene } from '../components/Scene';
import { useEffect } from 'react';

const CameraSetup = () => {
  const { camera } = useThree();
  useEffect(() => {
    camera.lookAt(0, 1.5, 0);
  }, [camera]);
  return null;
};

function App() {
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', overflow: 'hidden', backgroundColor: '#6B635E' }}>
      <Leva collapsed />
      <Canvas 
        camera={{ 
          position: [0, 1.5, 5.4], 
          fov: 38,                
          near: 0.1, 
          far: 100 
        }}
      >
        <CameraSetup />
        <Scene />
      </Canvas>
    </div>
  );
}

export default App;