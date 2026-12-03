import React, { useEffect, useMemo, useState } from 'react';
import { ArtGlyph } from '../../components/ArtGlyph';
import { CurvedWallScene } from '../../components/CurvedWallScene';
import { IMPRESSIONISM_WORKS, type ImpressionistWork } from './impressionismData';
import './exploration.css';

type GalleryStatus = 'ready' | 'loading' | 'empty' | 'error';

interface ExplorationStageProps {
  onSelectArtwork?: (work: ImpressionistWork) => void;
}

export const ExplorationStage: React.FC<ExplorationStageProps> = ({
  onSelectArtwork,
}) => {
  const [centerIndex, setCenterIndex] = useState(1);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [status, setStatus] = useState<GalleryStatus>('ready');
  const [reducedMotion, setReducedMotion] = useState(false);

  // Detect OS prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (status !== 'ready') return;
      if (e.key === 'ArrowLeft') setCenterIndex((i) => Math.max(0, i - 1));
      if (e.key === 'ArrowRight')
        setCenterIndex((i) => Math.min(IMPRESSIONISM_WORKS.length - 1, i + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status]);

  // Visible window of up to 5 works so edge wings curve smoothly into view
  const slots = useMemo(() => {
    const offsets = [-2, -1, 0, 1, 2];
    return offsets
      .map((offset) => {
        const idx = centerIndex + offset;
        const work = IMPRESSIONISM_WORKS[idx];
        return work ? { work, offset, index: idx } : null;
      })
      .filter((item): item is { work: ImpressionistWork; offset: number; index: number } => item !== null);
  }, [centerIndex]);

  const activeWork =
    (hoveredSlot !== null && slots.find((s) => s.offset + 1 === hoveredSlot)?.work) ||
    IMPRESSIONISM_WORKS[centerIndex] ||
    IMPRESSIONISM_WORKS[0];

  // Compute curved carousel 3D transform (square-on at center, bending 10–12° toward screen edges)
  const getCarouselTransform = (offset: number) => {
    if (reducedMotion) {
      const flatX = offset * 340;
      const scale = offset === 0 ? 1 : 0.86;
      return `translate3d(${flatX}px, 0px, 0px) scale(${scale})`;
    }

    if (offset === 0) {
      return 'translate3d(0px, -6px, 0px) rotateY(0deg) scale(1)';
    }
    const sign = Math.sign(offset);
    const abs = Math.abs(offset);
    // Curve inward along the edges like Image 2
    const x = sign * (abs === 1 ? 355 : 640);
    const z = abs === 1 ? -55 : -165;
    const rotateY = -sign * (abs === 1 ? 10 : 18);
    const scale = abs === 1 ? 0.86 : 0.72;
    return `translate3d(${x}px, 4px, ${z}px) rotateY(${rotateY}deg) scale(${scale})`;
  };

  return (
    <main className="stage04-shell">
      {/* Three.js Curved Wall with Visible Rococo Relief & Hover Light Pool */}
      <CurvedWallScene
        hoveredIndex={hoveredSlot}
        activeShiftIndex={centerIndex}
        tintHex={activeWork.wallPigments[0]}
        reducedMotion={reducedMotion}
      />

      {/* Top Chrome (<= 80% opacity at rest, solid text cards) */}
      <header className="stage04-top stage04-chrome">
        <div className="stage04-solid-pill">
          Curved Gallery Wall · Rococo Relief & Light Study
        </div>

        {/* State Preview Switcher so all 8 states can be verified */}
        <div className="stage04-state-strip" role="group" aria-label="Preview states">
          {(['ready', 'loading', 'empty', 'error'] as const).map((s) => (
            <button
              key={s}
              type="button"
              className={`stage04-mini-btn ${status === s ? 'is-active' : ''}`}
              onClick={() => setStatus(s)}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </header>

      {/* Center Curved Carousel Stage */}
      <section className="stage04-carousel-stage" aria-label="Curved Artwork Carousel">
        {status === 'loading' && (
          <div className="stage04-status-card" role="status">
            <div className="stage04-label-title">Preparing gallery plaster & works…</div>
            <div className="stage04-label-meta">Aligning eye-level lighting</div>
          </div>
        )}

        {status === 'empty' && (
          <div className="stage04-status-card">
            <div className="stage04-label-title">No works hung in this bay</div>
            <div className="stage04-label-meta">Reset the wall to restore the collection</div>
            <button
              type="button"
              className="stage04-mini-btn"
              style={{ marginTop: 10 }}
              onClick={() => setStatus('ready')}
            >
              Restore works
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="stage04-status-card" role="alert">
            <div className="stage04-label-title">Unable to load gallery plates</div>
            <div className="stage04-label-meta">Check local asset connection and try again</div>
            <button
              type="button"
              className="stage04-mini-btn"
              style={{ marginTop: 10 }}
              onClick={() => setStatus('ready')}
            >
              Retry
            </button>
          </div>
        )}

        {status === 'ready' && (
          <>
            <button
              type="button"
              className="stage04-edge-btn is-left stage04-chrome"
              disabled={centerIndex === 0}
              onClick={() => setCenterIndex((i) => Math.max(0, i - 1))}
              aria-label="Previous artwork"
            >
              <ArtGlyph name="chevron-left" size={15} />
            </button>

            <div className="stage04-carousel-track">
              {slots.map(({ work, offset, index }) => {
                const isCenter = offset === 0;
                const height = isCenter ? 280 : 250;
                const width = Math.round(height * work.aspectRatio);
                const opacity = Math.abs(offset) === 2 ? 0.55 : isCenter ? 1 : 0.88;

                return (
                  <article
                    key={work.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`${work.title} by ${work.artist}, ${work.year}`}
                    className="stage04-carousel-item"
                    style={{
                      transform: getCarouselTransform(offset),
                      opacity,
                      zIndex: 10 - Math.abs(offset),
                    }}
                    onMouseEnter={() => setHoveredSlot(offset + 1)}
                    onMouseLeave={() => setHoveredSlot(null)}
                    onFocus={() => setHoveredSlot(offset + 1)}
                    onBlur={() => setHoveredSlot(null)}
                    onClick={() => {
                      if (!isCenter) {
                        setCenterIndex(index);
                      } else {
                        onSelectArtwork?.(work);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!isCenter) setCenterIndex(index);
                        else onSelectArtwork?.(work);
                      }
                    }}
                  >
                    <div
                      className="stage04-artwork-plate"
                      style={{
                        width: `${width}px`,
                        height: `${height}px`,
                        backgroundColor: work.placeholderTone,
                      }}
                    >
                      <div className="stage04-hover-sheen" />
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '11px',
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: '#FBF6EC',
                        }}
                      >
                        <span>{work.location}</span>
                        <span>{work.year}</span>
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: '#FBF6EC',
                        }}
                      >
                        {work.subject}
                      </div>
                    </div>

                    {/* Solid Card Label (never directly on tinted wall) */}
                    <div
                      className="stage04-label-card"
                      style={{ width: `${Math.min(width, 290)}px` }}
                    >
                      <div className="stage04-label-title">{work.title}</div>
                      <div className="stage04-label-meta">
                        {work.artist} · {work.year}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <button
              type="button"
              className="stage04-edge-btn is-right stage04-chrome"
              disabled={centerIndex >= IMPRESSIONISM_WORKS.length - 1}
              onClick={() =>
                setCenterIndex((i) => Math.min(IMPRESSIONISM_WORKS.length - 1, i + 1))
              }
              aria-label="Next artwork"
            >
              <ArtGlyph name="chevron-right" size={15} />
            </button>
          </>
        )}
      </section>

      {/* Bottom Carousel Position Indicator (<= 80% opacity at rest) */}
      <footer className="stage04-bottom stage04-chrome">
        {IMPRESSIONISM_WORKS.map((w, idx) => (
          <button
            key={w.id}
            type="button"
            className={`stage04-dot ${idx === centerIndex ? 'is-active' : ''}`}
            onClick={() => setCenterIndex(idx)}
            aria-label={`Focus ${w.title}`}
          />
        ))}
      </footer>
    </main>
  );
};