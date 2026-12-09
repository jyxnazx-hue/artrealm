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
  const [isGlidingHorizontally, setIsGlidingHorizontally] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    if (!mq.matches) return;

    const target = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    const current = { x: target.x, y: target.y };
    let lastX = target.x;
    let lastY = target.y;
    let glideTimeout = 0;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      const dx = Math.abs(e.clientX - lastX);
      const dy = Math.abs(e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;

      target.x = e.clientX;
      target.y = e.clientY;
      setVisible(true);

      const el = e.target as HTMLElement | null;
      setOverButton(Boolean(el?.closest('button, a, input')));

      // Trigger horizontal dash when gliding laterally across the gallery
      if (dx > 1.5 && dx >= dy * 0.9) {
        setIsGlidingHorizontally(true);
        window.clearTimeout(glideTimeout);
        glideTimeout = window.setTimeout(() => {
          setIsGlidingHorizontally(false);
        }, 160);
      }
    };

    const onDown = () => setIsPressed(true);
    const onUp = () => setIsPressed(false);
    const onLeave = () => setVisible(false);

    const tick = () => {
      current.x += (target.x - current.x) * 0.38;
      current.y += (target.y - current.y) * 0.38;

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
      window.clearTimeout(glideTimeout);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!visible || overButton) return null;

  // State 1: Circular Mirror Lens on Artwork Hover
  // State 2: Sleek Horizontal Dash when moving horizontally
  // State 3: Minimal Curatorial Point at rest
  const showDash = !isHoveringArtwork && !isHoveringPortal && (isMoving || isGlidingHorizontally);

  const width = isHoveringArtwork ? 68 : isHoveringPortal ? 44 : showDash ? 38 : 8;
  const height = isHoveringArtwork ? 68 : isHoveringPortal ? 44 : showDash ? 3 : 8;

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
          width: `${width}px`,
          height: `${height}px`,
          borderRadius: '999px',
          border: isHoveringArtwork
            ? '1.5px solid rgba(235, 206, 142, 0.92)'
            : isHoveringPortal
              ? '1.5px solid rgba(251, 244, 232, 0.88)'
              : showDash
                ? 'none'
                : '1px solid rgba(45, 34, 24, 0.55)',
          background: isHoveringArtwork
            ? 'radial-gradient(circle at 32% 28%, rgba(255, 253, 248, 0.34) 0%, rgba(255, 248, 232, 0.12) 48%, rgba(45, 33, 20, 0.16) 100%)'
            : isHoveringPortal
              ? 'rgba(255, 246, 226, 0.18)'
              : showDash
                ? 'linear-gradient(90deg, rgba(45, 34, 24, 0.15) 0%, #2D2218 22%, #C9A662 50%, #2D2218 78%, rgba(45, 34, 24, 0.15) 100%)'
                : '#FBF4E8',
          backdropFilter: isHoveringArtwork ? 'brightness(1.08) contrast(1.06)' : 'none',
          boxShadow: isHoveringArtwork
            ? '0 4px 18px rgba(24, 16, 10, 0.28), inset 0 1px 4px rgba(255, 255, 255, 0.45)'
            : showDash
              ? '0 1px 4px rgba(255, 250, 240, 0.65)'
              : '0 1px 4px rgba(24, 16, 10, 0.35)',
          overflow: 'hidden',
          transition:
            'width 200ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1), background 180ms ease, border 180ms ease',
        }}
      >
        {/* Subtle diagonal specular mirror reflection sheen inside the circular artwork cursor */}
        {isHoveringArtwork && (
          <div
            style={{
              position: 'absolute',
              inset: '-20%',
              background:
                'linear-gradient(135deg, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0.06) 36%, rgba(255, 255, 255, 0) 60%)',
              transform: isPressed ? 'scale(0.92)' : 'scale(1)',
              transition: 'transform 160ms ease',
            }}
          />
        )}
      </div>
    </div>
  );
};