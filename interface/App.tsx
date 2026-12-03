import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { Scene } from '../components/Scene'; 

function App() {
  return (
    <div style={{ width: '100vw', height: '100vh', backgroundColor: '#1e1510' }}>
      <Canvas
        shadows
        dpr={[1, 1.5]} // Cap pixel ratio for performance
        camera={{ position: [0, 1.5, 6], fov: 40 }}
        gl={{ antialias: true, alpha: false }}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
    </div>
  );
}

export default App;