import { Canvas } from '@react-three/fiber';
import { Scene } from '../components/Scene';
import { useMuseumStore } from '../store/useMuseumStore';

function App() {
  const { roomIndex, activeIndex, isTransitioning } = useMuseumStore();

  return (
    <div style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', overflow: 'hidden', backgroundColor: '#000' }}>
      
      <Canvas camera={{ position: [0, 1.5, 5.4], fov: 38, near: 0.1, far: 100 }}>
        <Scene />
      </Canvas>

      {/* Debug HUD */}
      <div style={{
        position: 'absolute', top: 20, left: 20, color: '#F7F4ED', fontFamily: 'monospace', fontSize: '12px',
        backgroundColor: 'rgba(0,0,0,0.5)', padding: '10px', borderRadius: '4px', pointerEvents: 'none'
      }}>
        <div>ROOM: {roomIndex + 1}</div>
        <div>INDEX: {activeIndex.toFixed(2)}</div>
        <div>STATE: {isTransitioning ? 'TRANSITIONING...' : 'IDLE'}</div>
      </div>
    </div>
  );
}

export default App;