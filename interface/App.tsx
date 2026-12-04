import { Canvas } from '@react-three/fiber';
import { Scene } from '../components/Scene';

function App() {
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', overflow: 'hidden', backgroundColor: '#6b635e' }}>
      <Canvas 
        camera={{ 
          position: [0, 0, 0], // Start at the center of the cylinder
          rotation: [0, Math.PI, 0], // Rotate 180 degrees to face the +z wall
          fov: 50, 
          near: 0.1, 
          far: 100 
        }}
      >
        <Scene />
      </Canvas>
    </div>
  );
}

export default App;