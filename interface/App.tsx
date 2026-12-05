import { Canvas } from '@react-three/fiber';
import { Leva } from 'leva';
import { Scene } from '../components/Scene';
import { useEffect, useState } from 'react';
import { useMuseumStore } from '../store/useMuseumStore';

function App() {
  const { cameraX, visibleCount } = useMuseumStore();
  const [fps, setFps] = useState(60);

  // FPS Calculator
  useEffect(() => {
    let lastTime = performance.now();
    let frames = 0;
    let raf: number;
    
    const loop = () => {
      frames++;
      const now = performance.now();
      if (now - lastTime >= 1000) {
        setFps(frames);
        frames = 0;
        lastTime = now;
      }
      raf = requestAnimationFrame(loop);
    };
    
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div style={{ 
      position: 'fixed', 
      top: 0, 
      left: 0, 
      width: '100vw', 
      height: '100vh', 
      overflow: 'hidden', 
      backgroundColor: '#6B635E' 
    }}>
      {/* Leva Debug Panel */}
      <Leva collapsed />
      
      {/* 3D Canvas */}
      <Canvas 
        camera={{ 
          position: [0, 1.5, 5.4], 
          fov: 38, 
          near: 0.1, 
          far: 1000 // Extended far plane for the 1000m long walls
        }}
      >
        <Scene />
      </Canvas>

      {/* --- DOM OVERLAYS --- */}

      {/* 1. Debug HUD */}
      <div style={{
        position: 'absolute', 
        top: 20, 
        left: 20, 
        color: '#F7F4ED', 
        fontFamily: 'monospace', 
        fontSize: '12px',
        backgroundColor: 'rgba(0,0,0,0.6)', 
        padding: '12px', 
        borderRadius: '4px', 
        pointerEvents: 'none',
        lineHeight: '1.5'
      }}>
        <div>FPS: {fps}</div>
        <div>STOP INDEX: {Math.round(cameraX / 5.2)}</div>
        <div>CAM X: {cameraX.toFixed(2)}</div>
        <div>ALIVE WORKS: {visibleCount}</div>
      </div>

      {/* 2. UI Text Overlay (Similar to Shutabug) */}
      <div style={{
        position: 'absolute', 
        bottom: '10%', 
        left: '50%', 
        transform: 'translateX(-50%)',
        textAlign: 'center', 
        color: '#F7F4ED', 
        fontFamily: 'sans-serif', 
        pointerEvents: 'none',
        textShadow: '0 2px 10px rgba(0,0,0,0.2)'
      }}>
        <p style={{ 
          fontSize: '0.75rem', 
          letterSpacing: '3px', 
          opacity: 0.8, 
          marginBottom: '8px' 
        }}>
          YOU ARE WALKING PAST
        </p>
        <h1 style={{ 
          fontSize: '2.5rem', 
          fontWeight: 800, 
          margin: 0, 
          letterSpacing: '1px' 
        }}>
          THE COLLECTION
        </h1>
        <p style={{ 
          fontSize: '0.75rem', 
          letterSpacing: '3px', 
          opacity: 0.8, 
          marginTop: '12px' 
        }}>
          SCROLL OR DRAG TO WALK ROUND
        </p>
      </div>

    </div>
  );
}

export default App;