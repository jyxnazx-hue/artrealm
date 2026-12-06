import { create } from 'zustand';

export interface ArtworkItem {
  id: string;
  globalIndex: number;
  roomIndex: number;
  wallIndex: number;      // 0..11 within room
  globalWall: number;     // Continuous gallery coordinate: roomIndex * 13 + wallIndex
  slotInWall: 0 | 1 | 2;  // Left (0), Center (1), Right (2)
  title: string;
  artist: string;
  year: number;
  aspectRatio: number;
  toneHex: string;
  glowHex: string;
}

export interface RoomMeta {
  index: number;
  title: string;
  era: string;
}

const SEED_WORKS = [
  { title: 'Impression, Sunrise', artist: 'Claude Monet', year: 1872, aspectRatio: 1.31, toneHex: '#8A9AA3', glowHex: '#FFE4B5' },
  { title: 'Harbor at Le Havre', artist: 'Eugène Boudin', year: 1873, aspectRatio: 1.38, toneHex: '#9BA5A8', glowHex: '#FFF0D4' },
  { title: 'The Boat Studio', artist: 'Claude Monet', year: 1874, aspectRatio: 1.24, toneHex: '#7A8F82', glowHex: '#E8F2D8' },
  { title: 'The Seine at Port-Marly', artist: 'Alfred Sisley', year: 1875, aspectRatio: 1.34, toneHex: '#8D9CA6', glowHex: '#FFEBC4' },
  { title: 'Woman with a Parasol', artist: 'Claude Monet', year: 1875, aspectRatio: 0.84, toneHex: '#889EAB', glowHex: '#FFF3D6' },
  { title: 'Bal du moulin de la Galette', artist: 'Pierre-Auguste Renoir', year: 1876, aspectRatio: 1.32, toneHex: '#848A9C', glowHex: '#FFE2B0' },
  { title: 'The Saint-Lazare Station', artist: 'Claude Monet', year: 1877, aspectRatio: 1.36, toneHex: '#838F99', glowHex: '#F7E7C8' },
  { title: 'Paris Street; Rainy Day', artist: 'Gustave Caillebotte', year: 1877, aspectRatio: 1.28, toneHex: '#8A9094', glowHex: '#EFE6D5' },
  { title: 'The Cliff Walk at Pourville', artist: 'Claude Monet', year: 1882, aspectRatio: 1.25, toneHex: '#83998C', glowHex: '#FFF1D0' },
  { title: 'Morning Haze at Éragny', artist: 'Camille Pissarro', year: 1885, aspectRatio: 1.28, toneHex: '#B3988E', glowHex: '#FFE3C8' },
];

const ROOM_THEMES = [
  { title: 'Harbors & Morning Mist', era: '1872–1874' },
  { title: 'The Seine at Argenteuil', era: '1874–1876' },
  { title: 'Boulevards & Steam', era: '1877–1879' },
  { title: 'Normandy Cliffs & Sea', era: '1880–1883' },
  { title: 'Gardens & Shifting Light', era: '1884–1888' },
];

export const WORKS_PER_WALL = 3;
export const WALLS_PER_ROOM = 12;
export const ROOM_STRIDE = WALLS_PER_ROOM + 1; // 12 artwork walls + 1 doorway threshold bay
export const WORKS_PER_ROOM = WORKS_PER_WALL * WALLS_PER_ROOM; // 36 works
export const TOTAL_ROOMS = 14;
export const TOTAL_ARTWORKS = WORKS_PER_ROOM * TOTAL_ROOMS; // 504 works

export const ROOMS: RoomMeta[] = Array.from({ length: TOTAL_ROOMS }, (_, i) => {
  const theme = ROOM_THEMES[i % ROOM_THEMES.length];
  return {
    index: i,
    title: `Gallery ${String(i + 1).padStart(2, '0')} · ${theme.title}`,
    era: theme.era,
  };
});

export const ALL_ARTWORKS: ArtworkItem[] = Array.from({ length: TOTAL_ARTWORKS }, (_, i) => {
  const seed = SEED_WORKS[i % SEED_WORKS.length];
  const roomIndex = Math.floor(i / WORKS_PER_ROOM);
  const indexInRoom = i % WORKS_PER_ROOM;
  const wallIndex = Math.floor(indexInRoom / WORKS_PER_WALL);
  const globalWall = roomIndex * ROOM_STRIDE + wallIndex;
  const slotInWall = (indexInRoom % WORKS_PER_WALL) as 0 | 1 | 2;
  const cycle = Math.floor(i / SEED_WORKS.length);

  return {
    id: `art-${String(i + 1).padStart(3, '0')}`,
    globalIndex: i,
    roomIndex,
    wallIndex,
    globalWall,
    slotInWall,
    title: cycle === 0 ? seed.title : `${seed.title} (Study ${cycle + 1})`,
    artist: seed.artist,
    year: seed.year + (cycle % 4),
    aspectRatio: seed.aspectRatio,
    toneHex: seed.toneHex,
    glowHex: seed.glowHex,
  };
});

export function roomToGlobalWall(roomIndex: number, wallIndex = 0): number {
  return roomIndex * ROOM_STRIDE + wallIndex;
}

export function isDoorwayWall(globalWall: number): boolean {
  const mod = ((Math.round(globalWall) % ROOM_STRIDE) + ROOM_STRIDE) % ROOM_STRIDE;
  return mod === WALLS_PER_ROOM;
}

export interface MuseumState {
  roomIndex: number;
  targetGlobalWall: number; // Integer artwork wall index in global coordinates
  hoveredWork: ArtworkItem | null;
  isMoving: boolean;
  isHoldingInput: boolean;
  lastInputTimestamp: number;
  jumpFadeActive: boolean; // Used only for non-adjacent room jumps or reduced-motion snaps

  setHoveredWork: (work: ArtworkItem | null) => void;
  setIsMoving: (moving: boolean) => void;
  setHoldingInput: (holding: boolean) => void;
  syncRoomFromPosition: (currentGlobalWall: number) => void;
  stepWall: (delta: -1 | 1, reducedMotion?: boolean) => void;
  selectWall: (globalWall: number, reducedMotion?: boolean) => void;
  jumpToRoom: (targetRoom: number, reducedMotion?: boolean) => void;
}

const MAX_GLOBAL_WALL = (TOTAL_ROOMS - 1) * ROOM_STRIDE + (WALLS_PER_ROOM - 1);

function clampToArtworkWall(rawWall: number): number {
  const clamped = Math.max(0, Math.min(MAX_GLOBAL_WALL, Math.round(rawWall)));
  const room = Math.floor(clamped / ROOM_STRIDE);
  const local = clamped % ROOM_STRIDE;
  if (local === WALLS_PER_ROOM) {
    return Math.min(MAX_GLOBAL_WALL, room * ROOM_STRIDE + (WALLS_PER_ROOM - 1));
  }
  return clamped;
}

export const useMuseumStore = create<MuseumState>((set, get) => ({
  roomIndex: 0,
  targetGlobalWall: 0,
  hoveredWork: null,
  isMoving: false,
  isHoldingInput: false,
  lastInputTimestamp: 0,
  jumpFadeActive: false,

  setHoveredWork: (work) => set({ hoveredWork: work }),
  setIsMoving: (moving) => set({ isMoving: moving }),
  setHoldingInput: (holding) =>
    set({
      isHoldingInput: holding,
      lastInputTimestamp: holding ? performance.now() : get().lastInputTimestamp,
    }),

  syncRoomFromPosition: (currentGlobalWall) => {
    const derivedRoom = Math.max(
      0,
      Math.min(TOTAL_ROOMS - 1, Math.floor((currentGlobalWall + 0.5) / ROOM_STRIDE))
    );
    if (derivedRoom !== get().roomIndex) {
      set({ roomIndex: derivedRoom });
    }
  },

  stepWall: (delta, reducedMotion = false) => {
    const { targetGlobalWall } = get();
    const currentRoom = Math.floor(targetGlobalWall / ROOM_STRIDE);
    const localWall = targetGlobalWall % ROOM_STRIDE;

    let nextGlobal = targetGlobalWall + delta;

    // Crossing a doorway threshold advances 2 bay units (Wall 12 -> Doorway -> Next Room Wall 1)
    if (delta === 1 && localWall === WALLS_PER_ROOM - 1 && currentRoom < TOTAL_ROOMS - 1) {
      nextGlobal = (currentRoom + 1) * ROOM_STRIDE;
    } else if (delta === -1 && localWall === 0 && currentRoom > 0) {
      nextGlobal = (currentRoom - 1) * ROOM_STRIDE + (WALLS_PER_ROOM - 1);
    }

    nextGlobal = clampToArtworkWall(nextGlobal);
    if (nextGlobal === targetGlobalWall) return;

    if (reducedMotion) {
      set({ jumpFadeActive: true, isMoving: true, hoveredWork: null });
      window.setTimeout(() => {
        set({
          targetGlobalWall: nextGlobal,
          roomIndex: Math.floor(nextGlobal / ROOM_STRIDE),
        });
        window.setTimeout(() => {
          set({ jumpFadeActive: false, isMoving: false });
        }, 125);
      }, 125);
      return;
    }

    set({
      targetGlobalWall: nextGlobal,
      isMoving: true,
      hoveredWork: null,
      lastInputTimestamp: performance.now(),
    });
  },

  selectWall: (globalWall, reducedMotion = false) => {
    const nextGlobal = clampToArtworkWall(globalWall);
    if (nextGlobal === get().targetGlobalWall) return;

    if (reducedMotion) {
      set({ jumpFadeActive: true, isMoving: true, hoveredWork: null });
      window.setTimeout(() => {
        set({
          targetGlobalWall: nextGlobal,
          roomIndex: Math.floor(nextGlobal / ROOM_STRIDE),
        });
        window.setTimeout(() => {
          set({ jumpFadeActive: false, isMoving: false });
        }, 125);
      }, 125);
      return;
    }

    set({
      targetGlobalWall: nextGlobal,
      isMoving: true,
      hoveredWork: null,
      lastInputTimestamp: performance.now(),
    });
  },

  jumpToRoom: (targetRoom, reducedMotion = false) => {
    const { roomIndex } = get();
    if (targetRoom < 0 || targetRoom >= TOTAL_ROOMS || targetRoom === roomIndex) return;

    const destinationWall = roomToGlobalWall(targetRoom, 0);

    // Adjacent room uses the continuous 1.7s doorway walk-through
    if (!reducedMotion && Math.abs(targetRoom - roomIndex) === 1) {
      const entryWall =
        targetRoom > roomIndex
          ? roomToGlobalWall(targetRoom, 0)
          : roomToGlobalWall(targetRoom, WALLS_PER_ROOM - 1);
      set({
        targetGlobalWall: entryWall,
        isMoving: true,
        hoveredWork: null,
        lastInputTimestamp: performance.now(),
      });
      return;
    }

    // Distant room jump or reduced-motion: 250ms crossfade
    set({ jumpFadeActive: true, isMoving: true, hoveredWork: null });
    window.setTimeout(() => {
      set({
        roomIndex: targetRoom,
        targetGlobalWall: destinationWall,
      });
      window.setTimeout(() => {
        set({ jumpFadeActive: false, isMoving: false });
      }, 125);
    }, 125);
  },
}));