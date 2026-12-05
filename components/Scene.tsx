import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { Leva, useControls } from 'leva';
import {
  ALL_ARTWORKS,
  ROOMS,
  TOTAL_ARTWORKS,
  TOTAL_ROOMS,
  useMuseumStore,
  WALLS_PER_ROOM,
} from '../store/useMuseumStore';
import { Archway } from './Archway';
import { Artwork } from './Artwork';
import { CameraRig } from './CameraRig';
import { CurvedWall } from './CurvedWall';
import { Pillar } from './Pillar';

export const Scene: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const roomIndex = useMuseumStore((s) => s.roomIndex);
  const targetWall = useMuseumStore((s) => s.targetWall);
  const hoveredWork = useMuseumStore((s) => s.hoveredWork);
  const isTransitioning = useMuseumStore((s) => s.isTransitioning);

  const setHoveredWork = useMuseumStore((s) => s.setHoveredWork);
  const setTargetWall = useMuseumStore((s) => s.setTargetWall);
  const nudgeWallScroll = useMuseumStore((s) => s.nudgeWallScroll);
  const snapWallToNearest = useMuseumStore((s) => s.snapWallToNearest);
  const stepWall = useMuseumStore((s) => s.stepWall);
  const triggerRoomTransition = useMuseumStore((s) => s.triggerRoomTransition);
  const jumpToRoom = useMuseumStore((s) => s.jumpToRoom);

  const { wallRadius, wallBayArc, stiffness, damping, mass } = useControls(
    'Gallery Walls & Physics',
    {
      wallRadius: { value: 15, min: 10, max: 24, step: 0.5 },
      wallBayArc: { value: 0.55, min: 0.42, max: 0.68, step: 0.01 },
      stiffness: { value: 170, min: 60, max: 320, step: 5 },
      damping: { value: 26, min: 10, max: 50, step: 1 },
      mass: { value: 1, min: 0.5, max: 3, step: 0.1 },
    }
  );

  const springWallRef = useRef(targetWall);
  const hoveredAngleRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const dragState = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });

  const activeWallIndex = Math.round(targetWall);
  const roomMeta = ROOMS[roomIndex] ?? ROOMS[0];
  const roomWorks = useMemo(
    () => ALL_ARTWORKS.filter((w) => w.roomIndex === roomIndex),
    [roomIndex]
  );

  // Windowing: only mount the active wall and immediate adjacent walls (±1 wall = max 9 works)
  const windowedWorks = useMemo(
    () => roomWorks.filter((w) => Math.abs(w.wallIndex - activeWallIndex) <= 1),
    [roomWorks, activeWallIndex]
  );

  // Pillar indices bounding the visible walls
  const visiblePillars = useMemo(() => {
    const indices: number[] = [];
    for (let p = activeWallIndex - 1; p <= activeWallIndex + 2; p++) {
      if (p >= 0 && p <= WALLS_PER_ROOM) indices.push(p);
    }
    return indices;
  }, [activeWallIndex]);

  const activeWallWorks = useMemo(
    () => roomWorks.filter((w) => w.wallIndex === activeWallIndex),
    [roomWorks, activeWallIndex]
  );
  const displayWork = hoveredWork ?? activeWallWorks[1] ?? activeWallWorks[0];

  // Trackpad two-finger swipe + mouse wheel + keyboard navigation
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scheduleSnap = () => {
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = window.setTimeout(() => {
        snapWallToNearest();
      }, 240);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dominantDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      nudgeWallScroll(dominantDelta * 0.0016);
      scheduleSnap();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') stepWall(-1);
      if (e.key === 'ArrowRight') stepWall(1);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    };
  }, [nudgeWallScroll, snapWallToNearest, stepWall]);

  const handlePointerDown = (e: React.PointerEvent) => {
    dragState.current = { active: true, lastX: e.clientX };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState.current.active) return;
    const dx = e.clientX - dragState.current.lastX;
    dragState.current.lastX = e.clientX;
    nudgeWallScroll(-dx * 0.0022);
  };

  const handlePointerUp = () => {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    snapWallToNearest();
  };

  const hasNextRoom = roomIndex < TOTAL_ROOMS - 1;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100dvw',
        height: '100dvh',
        overflow: 'hidden',
        background: '#2D241C',
        cursor: 'grab',
      }}
    >
      <Leva collapsed />

      <Canvas
        dpr={[0.75, 1]}
        camera={{ position: [0, 1.5, 6.4], fov: 41, near: 0.1, far: 60 }}
      >
        <color attach="background" args={['#2D241C']} />
        <hemisphereLight args={['#FFF6E5', '#5C4B38', 1.35]} />
        <directionalLight position={[0, 4.5, 4]} intensity={0.85} color="#FFF3DC" />

        <CameraRig
          springWallRef={springWallRef}
          stiffness={stiffness}
          damping={damping}
          mass={mass}
        />

        <CurvedWall
          wallRadius={wallRadius}
          springPosRef={springWallRef}
          hoveredAngleRef={hoveredAngleRef}
        />

        {/* 3D Architectural Pillars separating each 3-artwork wall */}
        {visiblePillars.map((pillarIdx) => (
          <Pillar
            key={`pillar-${roomIndex}-${pillarIdx}`}
            pillarIndex={pillarIdx}
            springWallRef={springWallRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
          />
        ))}

        {/* 3 Artworks per Wall with generous spacing & pillar framing */}
        {windowedWorks.map((work) => (
          <Artwork
            key={work.id}
            work={work}
            springWallRef={springWallRef}
            hoveredAngleRef={hoveredAngleRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
            isWallActive={work.wallIndex === activeWallIndex}
            isHovered={hoveredWork?.id === work.id}
            onHover={(h) => setHoveredWork(h ? work : null)}
            onSelectWall={() => setTargetWall(work.wallIndex)}
          />
        ))}

        {/* End-of-room archway beyond Wall 12 */}
        {hasNextRoom && (
          <Archway
            wallSlot={WALLS_PER_ROOM}
            springWallRef={springWallRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
            nextRoomTitle={ROOMS[roomIndex + 1].title}
            onEnter={() => triggerRoomTransition(1)}
          />
        )}

        <ContactShadows
          position={[0, -0.56, 1.5]}
          opacity={0.35}
          scale={20}
          blur={2.6}
          far={4}
          color="#1E1710"
        />
      </Canvas>

      {/* 1000ms Threshold Transition warm light veil */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: '#EFE2C8',
          opacity: isTransitioning ? 0.9 : 0,
          pointerEvents: 'none',
          transition: 'opacity 450ms cubic-bezier(0.2, 0.7, 0.2, 1)',
          zIndex: 8,
        }}
      />

      {/* Top Left Room & Wall Orientation Pill */}
      <div
        style={{
          position: 'fixed',
          top: 18,
          left: 22,
          zIndex: 10,
          background: '#F7F1E5',
          border: '1px solid rgba(62, 53, 40, 0.24)',
          padding: '7px 14px',
          fontFamily: 'Georgia, serif',
          fontSize: '12.5px',
          color: '#2D251B',
          opacity: 0.85,
        }}
      >
        <strong>{roomMeta.title}</strong> · {roomMeta.era} — Wall {activeWallIndex + 1} of{' '}
        {WALLS_PER_ROOM} · {TOTAL_ARTWORKS} Works
      </div>

      {/* Bottom Wall & Room Navigation Card */}
      {displayWork && (
        <div
          style={{
            position: 'fixed',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
            background: '#F7F1E5',
            border: '1px solid rgba(62, 53, 40, 0.24)',
            padding: '9px 18px',
            fontFamily: 'Georgia, serif',
            color: '#2D251B',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              type="button"
              onClick={() => stepWall(-1)}
              disabled={roomIndex === 0 && activeWallIndex === 0}
              style={{
                background: 'none',
                border: '1px solid rgba(62,53,40,0.28)',
                padding: '4px 10px',
                cursor: 'pointer',
              }}
            >
              ← Prev Wall
            </button>

            <div style={{ textAlign: 'center', minWidth: '250px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{displayWork.title}</div>
              <div style={{ fontSize: '11.5px', fontStyle: 'italic', color: '#685B4A' }}>
                {displayWork.artist}, {displayWork.year} · Wall {activeWallIndex + 1} (3 works)
              </div>
            </div>

            <button
              type="button"
              onClick={() => stepWall(1)}
              disabled={roomIndex === TOTAL_ROOMS - 1 && activeWallIndex === WALLS_PER_ROOM - 1}
              style={{
                background: 'none',
                border: '1px solid rgba(62,53,40,0.28)',
                padding: '4px 10px',
                cursor: 'pointer',
              }}
            >
              {activeWallIndex === WALLS_PER_ROOM - 1 && hasNextRoom
                ? 'Cross Threshold →'
                : 'Next Wall →'}
            </button>
          </div>

          {/* 14-Room Selector Rail */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {ROOMS.map((r) => (
              <button
                key={r.index}
                type="button"
                onClick={() => jumpToRoom(r.index)}
                title={r.title}
                style={{
                  width: r.index === roomIndex ? '20px' : '10px',
                  height: '5px',
                  border: 'none',
                  background: r.index === roomIndex ? '#2D251B' : 'rgba(45, 37, 27, 0.25)',
                  cursor: 'pointer',
                  padding: 0,
                  transition: 'width 200ms ease',
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};