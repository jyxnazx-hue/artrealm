import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { Leva, useControls } from 'leva';
import {
  ALL_ARTWORKS,
  ROOM_STRIDE,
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
  const targetGlobalWall = useMuseumStore((s) => s.targetGlobalWall);
  const hoveredWork = useMuseumStore((s) => s.hoveredWork);
  const isMoving = useMuseumStore((s) => s.isMoving);
  const jumpFadeActive = useMuseumStore((s) => s.jumpFadeActive);

  const setHoveredWork = useMuseumStore((s) => s.setHoveredWork);
  const setHoldingInput = useMuseumStore((s) => s.setHoldingInput);
  const stepWall = useMuseumStore((s) => s.stepWall);
  const selectWall = useMuseumStore((s) => s.selectWall);
  const jumpToRoom = useMuseumStore((s) => s.jumpToRoom);

  // Reduced motion preference
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Hide debug GUI outside debug mode (?debug or Shift+D)
  const [showDebug, setShowDebug] = useState(() =>
    typeof window !== 'undefined' && window.location.search.includes('debug')
  );
  useEffect(() => {
    const onToggleDebug = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        setShowDebug((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onToggleDebug);
    return () => window.removeEventListener('keydown', onToggleDebug);
  }, []);

  // Rule 5: Labels fade out when move starts; fade in 150ms after camera settles
  const [labelsVisible, setLabelsVisible] = useState(true);
  useEffect(() => {
    if (isMoving) {
      setLabelsVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setLabelsVisible(true);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isMoving]);

  const { wallRadius, wallBayArc, smoothTime, maxWallsPerSec } = useControls(
    'Gallery Motion & Curve',
    {
      wallRadius: { value: 15, min: 11, max: 24, step: 0.5 },
      wallBayArc: { value: 0.55, min: 0.44, max: 0.66, step: 0.01 },
      smoothTime: { value: 0.38, min: 0.25, max: 0.65, step: 0.01 },
      maxWallsPerSec: { value: 1.85, min: 1.0, max: 2.0, step: 0.05 },
    }
  );

  const springWallRef = useRef(targetGlobalWall);
  const hoveredAngleRef = useRef<number | null>(null);
  const doorwayLightDipRef = useRef(0);
  const wheelAccumRef = useRef(0);
  const wheelHoldTimerRef = useRef<number | null>(null);
  const heldKeyDirRef = useRef<-1 | 1 | null>(null);

  const localWallIndex = targetGlobalWall % ROOM_STRIDE;
  const roomMeta = ROOMS[roomIndex] ?? ROOMS[0];

  // Windowing across continuous globalWall coordinate (renders adjacent room's edge wall across doorway)
  const windowedWorks = useMemo(
    () => ALL_ARTWORKS.filter((w) => Math.abs(w.globalWall - targetGlobalWall) <= 2),
    [targetGlobalWall]
  );

  // Visible architectural pilasters (excluding the doorway opening where stone piers stand)
  const visiblePillars = useMemo(() => {
    const edges: number[] = [];
    const center = Math.round(targetGlobalWall);
    for (let w = center - 2; w <= center + 2; w++) {
      const leftEdge = w - 0.5;
      const rightEdge = w + 0.5;
      const mod = ((w % ROOM_STRIDE) + ROOM_STRIDE) % ROOM_STRIDE;
      // Skip edges directly adjacent to the doorway opening (mod === 12)
      if (mod !== WALLS_PER_ROOM && !edges.includes(leftEdge)) edges.push(leftEdge);
      if (mod !== WALLS_PER_ROOM - 1 && mod !== WALLS_PER_ROOM && !edges.includes(rightEdge)) {
        edges.push(rightEdge);
      }
    }
    return edges;
  }, [targetGlobalWall]);

  // Visible doorway portals near the current position
  const visibleDoorways = useMemo(() => {
    const portals: { doorwayGlobalWall: number; nextRoomIndex: number }[] = [];
    for (let r = 0; r < TOTAL_ROOMS - 1; r++) {
      const dWall = r * ROOM_STRIDE + WALLS_PER_ROOM;
      if (Math.abs(dWall - targetGlobalWall) <= 2.5) {
        portals.push({ doorwayGlobalWall: dWall, nextRoomIndex: r + 1 });
      }
    }
    return portals;
  }, [targetGlobalWall]);

  const activeWallWorks = useMemo(
    () => ALL_ARTWORKS.filter((w) => w.globalWall === targetGlobalWall),
    [targetGlobalWall]
  );
  const displayWork = hoveredWork ?? activeWallWorks[1] ?? activeWallWorks[0];

  // Continuous chained keyboard holding (ArrowLeft / ArrowRight)
  useEffect(() => {
    let holdInterval: number | null = null;

    const clearHold = () => {
      heldKeyDirRef.current = null;
      setHoldingInput(false);
      if (holdInterval !== null) {
        window.clearInterval(holdInterval);
        holdInterval = null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const dir: -1 | 1 = e.key === 'ArrowRight' ? 1 : -1;

      if (heldKeyDirRef.current === dir) return;
      clearHold();

      heldKeyDirRef.current = dir;
      setHoldingInput(true);
      stepWall(dir, reducedMotion);

      holdInterval = window.setInterval(() => {
        if (heldKeyDirRef.current !== null) {
          stepWall(heldKeyDirRef.current, reducedMotion);
        }
      }, 420);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        (e.key === 'ArrowLeft' && heldKeyDirRef.current === -1) ||
        (e.key === 'ArrowRight' && heldKeyDirRef.current === 1)
      ) {
        clearHold();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHold);
    return () => {
      clearHold();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHold);
    };
  }, [reducedMotion, setHoldingInput, stepWall]);

  // Trackpad & mouse wheel chained stepping
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      wheelAccumRef.current += delta;
      setHoldingInput(true);

      if (Math.abs(wheelAccumRef.current) >= 95) {
        const dir: -1 | 1 = wheelAccumRef.current > 0 ? 1 : -1;
        wheelAccumRef.current = 0;
        stepWall(dir, reducedMotion);
      }

      if (wheelHoldTimerRef.current) window.clearTimeout(wheelHoldTimerRef.current);
      wheelHoldTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
        setHoldingInput(false);
      }, 240);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (wheelHoldTimerRef.current) window.clearTimeout(wheelHoldTimerRef.current);
    };
  }, [reducedMotion, setHoldingInput, stepWall]);

  const hasNextRoom = roomIndex < TOTAL_ROOMS - 1;
  const hasPrevRoom = roomIndex > 0;
  const isAtRoomEnd = localWallIndex === WALLS_PER_ROOM - 1 && hasNextRoom;
  const isAtRoomStart = localWallIndex === 0 && hasPrevRoom;

  // Rule 4: Destination label before a room boundary ("Next room · 1874–1876 ->")
  const nextButtonLabel = isAtRoomEnd
    ? `Next room · ${ROOMS[roomIndex + 1].era} →`
    : 'Next wall →';

  const prevButtonLabel = isAtRoomStart
    ? `← Prev room · ${ROOMS[roomIndex - 1].era}`
    : '← Prev wall';

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100dvw',
        height: '100dvh',
        overflow: 'hidden',
        background: '#2D241C',
      }}
    >
      <Leva
        hidden={!showDebug}
        collapsed
        theme={{
          colors: {
            elevation1: '#362B20',
            elevation2: '#2D241C',
            elevation3: '#4A3B2C',
            accent1: '#C8B08A',
            accent2: '#DFC9A4',
            highlight1: '#F7F1E5',
            highlight2: '#DFD2BC',
            highlight3: '#B5A48B',
          },
        }}
      />

      <Canvas
        dpr={[0.75, 1]}
        camera={{ position: [0, 1.5, 6.4], fov: 41, near: 0.1, far: 60 }}
      >
        <color attach="background" args={['#2D241C']} />
        <hemisphereLight args={['#FFF6E5', '#5C4B38', 1.35]} />
        <directionalLight position={[0, 4.5, 4]} intensity={0.85} color="#FFF3DC" />

        <CameraRig
          springWallRef={springWallRef}
          doorwayLightDipRef={doorwayLightDipRef}
          smoothTime={smoothTime}
          maxWallsPerSec={maxWallsPerSec}
        />

        <CurvedWall
          wallRadius={wallRadius}
          springPosRef={springWallRef}
          hoveredAngleRef={hoveredAngleRef}
          doorwayLightDipRef={doorwayLightDipRef}
        />

        {visiblePillars.map((edge) => (
          <Pillar
            key={`pillar-${edge}`}
            globalBayEdge={edge}
            springWallRef={springWallRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
          />
        ))}

        {windowedWorks.map((work) => (
          <Artwork
            key={work.id}
            work={work}
            springWallRef={springWallRef}
            hoveredAngleRef={hoveredAngleRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
            isWallActive={work.globalWall === targetGlobalWall && !isMoving}
            isHovered={hoveredWork?.id === work.id && !isMoving}
            labelsVisible={labelsVisible}
            onHover={(h) => setHoveredWork(h ? work : null)}
            onSelectWall={() => selectWall(work.globalWall, reducedMotion)}
          />
        ))}

        {visibleDoorways.map(({ doorwayGlobalWall, nextRoomIndex }) => (
          <Archway
            key={`arch-${doorwayGlobalWall}`}
            doorwayGlobalWall={doorwayGlobalWall}
            springWallRef={springWallRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
            nextRoomTitle={ROOMS[nextRoomIndex].title}
            nextRoomEra={ROOMS[nextRoomIndex].era}
            labelsVisible={labelsVisible}
            onEnter={() => stepWall(1, reducedMotion)}
          />
        ))}

        <ContactShadows
          position={[0, -0.56, 1.5]}
          opacity={0.35}
          scale={20}
          blur={2.6}
          far={4}
          color="#1E1710"
        />
      </Canvas>

      {/* 250ms crossfade used only for reduced-motion or distant room jumps */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: '#2D241C',
          opacity: jumpFadeActive ? 0.92 : 0,
          pointerEvents: 'none',
          transition: 'opacity 125ms ease-out',
          zIndex: 8,
        }}
      />

      {/* Top Orientation Pill (original museum copy) */}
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
        <strong>{roomMeta.title}</strong> · {roomMeta.era} — Bay {localWallIndex + 1} of{' '}
        {WALLS_PER_ROOM} · {TOTAL_ARTWORKS} Works
      </div>

      {/* Bottom Navigation & Room Rail */}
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
              onClick={() => stepWall(-1, reducedMotion)}
              disabled={roomIndex === 0 && localWallIndex === 0}
              style={{
                background: 'none',
                border: '1px solid rgba(62,53,40,0.28)',
                padding: '4px 10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '12.5px',
              }}
            >
              {prevButtonLabel}
            </button>

            <div
              style={{
                textAlign: 'center',
                minWidth: '250px',
                opacity: labelsVisible ? 1 : 0,
                transition: `opacity ${labelsVisible ? 240 : 120}ms ease-out`,
              }}
            >
              <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{displayWork.title}</div>
              <div style={{ fontSize: '11.5px', fontStyle: 'italic', color: '#685B4A' }}>
                {displayWork.artist}, {displayWork.year} · Use ← → or scroll to walk
              </div>
            </div>

            <button
              type="button"
              onClick={() => stepWall(1, reducedMotion)}
              disabled={roomIndex === TOTAL_ROOMS - 1 && localWallIndex === WALLS_PER_ROOM - 1}
              style={{
                background: 'none',
                border: '1px solid rgba(62,53,40,0.28)',
                padding: '4px 10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '12.5px',
              }}
            >
              {nextButtonLabel}
            </button>
          </div>

          {/* 14-Gallery Selector Rail */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {ROOMS.map((r) => (
              <button
                key={r.index}
                type="button"
                onClick={() => jumpToRoom(r.index, reducedMotion)}
                title={`${r.title} (${r.era})`}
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