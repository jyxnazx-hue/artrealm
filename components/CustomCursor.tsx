import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  isHoveringArtwork: boolean;
  isHoveringPortal: boolean;
  isMoving: boolean;
}

export const CustomCursor: React.FC<CustomCursorProps> = ({
  isHoveringArtwork,
  isHoveringPortal,
  isMoving,
}) => {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [overButton, setOverButton] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    if (!mq.matches) return;

    const target = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    const current = { x: target.x, y: target.y };
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
      setVisible(true);
      const el = e.target as HTMLElement | null;
      setOverButton(Boolean(el?.closest('button, a, input')));
    };

    const onDown = () => setIsPressed(true);
    const onUp = () => setIsPressed(false);
    const onLeave = () => setVisible(false);

    const tick = () => {
      current.x += (target.x - current.x) * 0.36;
      current.y += (target.y - current.y) * 0.36;

      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) translate(-50%, -50%)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!visible || overButton) return null;

  const isActive = isHoveringArtwork || isHoveringPortal;
  const size = isHoveringArtwork ? 54 : isHoveringPortal ? 48 : 38;
  const bracketOffset = isHoveringArtwork ? 0 : 6;
  const wingOffset = isMoving && !isActive ? 4 : 0;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        ref={cursorRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: `${size}px`,
          height: `${size}px`,
          transition:
            'width 200ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox="-28 -28 56 56"
          style={{
            overflow: 'visible',
            transform: `scale(${isPressed ? 0.86 : 1}) rotate(${isHoveringArtwork ? 45 : 0}deg)`,
            transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
            filter: 'drop-shadow(0 1px 4px rgba(24, 16, 10, 0.55))',
          }}
        >
          {/* Warm luminous halo on artwork or portal focus */}
          <circle
            cx="0"
            cy="0"
            r={isActive ? 16 : 0}
            fill={
              isHoveringPortal
                ? 'rgba(255, 244, 214, 0.22)'
                : 'rgba(223, 196, 134, 0.16)'
            }
            style={{ transition: 'r 220ms ease' }}
          />

          {/* Outer Astrolabe Hairline Ring */}
          <circle
            cx="0"
            cy="0"
            r={isActive ? 15 : 11}
            fill="none"
            stroke={isActive ? '#E5CA8C' : 'rgba(251, 244, 232, 0.82)'}
            strokeWidth={isActive ? 1.3 : 1.0}
            strokeDasharray={isActive ? 'none' : '2 3'}
            style={{ transition: 'all 220ms ease' }}
          />

          {/* Four Carved Corner Filigree Brackets (unfurl when hovering an artwork) */}
          <g
            style={{
              opacity: isHoveringArtwork ? 1 : 0,
              transition: 'opacity 180ms ease',
            }}
          >
            <path
              d={`M ${-19 - bracketOffset} ${-11 - bracketOffset} L ${-19 - bracketOffset} ${-19 - bracketOffset} L ${-11 - bracketOffset} ${-19 - bracketOffset}`}
              fill="none"
              stroke="#E5CA8C"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d={`M ${11 + bracketOffset} ${-19 - bracketOffset} L ${19 + bracketOffset} ${-19 - bracketOffset} L ${19 + bracketOffset} ${-11 - bracketOffset}`}
              fill="none"
              stroke="#E5CA8C"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d={`M ${19 + bracketOffset} ${11 + bracketOffset} L ${19 + bracketOffset} ${19 + bracketOffset} L ${11 + bracketOffset} ${19 + bracketOffset}`}
              fill="none"
              stroke="#E5CA8C"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d={`M ${-11 - bracketOffset} ${19 + bracketOffset} L ${-19 - bracketOffset} ${19 + bracketOffset} L ${-19 - bracketOffset} ${11 + bracketOffset}`}
              fill="none"
              stroke="#E5CA8C"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>

          {/* Doorway Portal Archway Threshold Icon (appears when hovering the gallery entrance) */}
          <g
            style={{
              opacity: isHoveringPortal ? 1 : 0,
              transition: 'opacity 180ms ease',
            }}
          >
            <path
              d="M -6 7 L -6 -2 A 6 6 0 0 1 6 -2 L 6 7"
              fill="none"
              stroke="#FBF4E8"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M -2 1 L 2 1 M 0 -1 L 2 1 L 0 3"
              fill="none"
              stroke="#E5CA8C"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Lateral Glide Chevrons */}
          <path
            d={`M ${-15 - wingOffset} -3 L ${-18 - wingOffset} 0 L ${-15 - wingOffset} 3`}
            fill="none"
            stroke="rgba(251, 244, 232, 0.85)"
            strokeWidth="1.15"
            strokeLinecap="round"
            style={{ opacity: isActive ? 0 : 1, transition: 'opacity 150ms ease' }}
          />
          <path
            d={`M ${15 + wingOffset} -3 L ${18 + wingOffset} 0 L ${15 + wingOffset} 3`}
            fill="none"
            stroke="rgba(251, 244, 232, 0.85)"
            strokeWidth="1.15"
            strokeLinecap="round"
            style={{ opacity: isActive ? 0 : 1, transition: 'opacity 150ms ease' }}
          />

          {/* Central Brass Compass-Rose Diamond Nib */}
          {!isHoveringPortal && (
            <>
              <polygon
                points="0,-5.5 2,-2 5.5,0 2,2 0,5.5 -2,2 -5.5,0 -2,-2"
                fill={isHoveringArtwork ? '#E5CA8C' : '#FBF4E8'}
                stroke="#2D2116"
                strokeWidth="0.65"
              />
              <circle cx="0" cy="0" r="1.3" fill="#2D2116" />
            </>
          )}
        </svg>
      </div>
    </div>
  );
};