import { create } from 'zustand';

export interface ArtworkItem {
  id: string;
  globalIndex: number;
  roomIndex: number;
  wallIndex: number;   // 0..11 within each room
  slotInWall: 0 | 1 | 2; // Left (0), Center (1), Right (2)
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
  { title: 'Harbors & Morning Mist', era: '1872 – 1874' },
  { title: 'The Seine at Argenteuil', era: '1874 – 1876' },
  { title: 'Boulevards & Steam', era: '1877 – 1879' },
  { title: 'Normandy Cliffs & Sea', era: '1880 – 1883' },
  { title: 'Gardens & Shifting Light', era: '1884 – 1888' },
];

export const WORKS_PER_WALL = 3;
export const WALLS_PER_ROOM = 12;
export const WORKS_PER_ROOM = WORKS_PER_WALL * WALLS_PER_ROOM; // 36 works per room
export const TOTAL_ROOMS = 14;
export const TOTAL_ARTWORKS = WORKS_PER_ROOM * TOTAL_ROOMS; // 504 works

export const ROOMS: RoomMeta[] = Array.from({ length: TOTAL_ROOMS }, (_, i) => {
  const theme = ROOM_THEMES[i % ROOM_THEMES.length];
  return {
    index: i,
    title: `Room ${String(i + 1).padStart(2, '0')} · ${theme.title}`,
    era: theme.era,
  };
});

export const ALL_ARTWORKS: ArtworkItem[] = Array.from({ length: TOTAL_ARTWORKS }, (_, i) => {
  const seed = SEED_WORKS[i % SEED_WORKS.length];
  const roomIndex = Math.floor(i / WORKS_PER_ROOM);
  const indexInRoom = i % WORKS_PER_ROOM;
  const wallIndex = Math.floor(indexInRoom / WORKS_PER_WALL);
  const slotInWall = (indexInRoom % WORKS_PER_WALL) as 0 | 1 | 2;
  const cycle = Math.floor(i / SEED_WORKS.length);

  return {
    id: `art-${String(i + 1).padStart(3, '0')}`,
    globalIndex: i,
    roomIndex,
    wallIndex,
    slotInWall,
    title: cycle === 0 ? seed.title : `${seed.title} (Study ${cycle + 1})`,
    artist: seed.artist,
    year: seed.year + (cycle % 4),
    aspectRatio: seed.aspectRatio,
    toneHex: seed.toneHex,
    glowHex: seed.glowHex,
  };
});

export interface MuseumState {
  roomIndex: number;
  targetWall: number; // Wall index (0..11) within the current room
  hoveredWork: ArtworkItem | null;
  isTransitioning: boolean;
  transitionDirection: 1 | -1;

  setHoveredWork: (work: ArtworkItem | null) => void;
  setTargetWall: (wall: number) => void;
  nudgeWallScroll: (delta: number) => void;
  snapWallToNearest: () => void;
  stepWall: (delta: -1 | 1) => void;
  triggerRoomTransition: (direction: 1 | -1) => void;
  jumpToRoom: (targetRoom: number) => void;
}

export const useMuseumStore = create<MuseumState>((set, get) => ({
  roomIndex: 0,
  targetWall: 0,
  hoveredWork: null,
  isTransitioning: false,
  transitionDirection: 1,

  setHoveredWork: (work) => set({ hoveredWork: work }),

  setTargetWall: (wall) => {
    const clamped = Math.max(0, Math.min(WALLS_PER_ROOM - 1, wall));
    set({ targetWall: clamped });
  },

  nudgeWallScroll: (delta) => {
    const { roomIndex, targetWall, isTransitioning, triggerRoomTransition } = get();
    if (isTransitioning) return;

    const rawNext = targetWall + delta;

    // Crossing the threshold past Wall 12 or before Wall 1 enters the adjacent room
    if (rawNext > WALLS_PER_ROOM - 0.42 && roomIndex < TOTAL_ROOMS - 1) {
      triggerRoomTransition(1);
      return;
    }
    if (rawNext < -0.58 && roomIndex > 0) {
      triggerRoomTransition(-1);
      return;
    }

    const clamped = Math.max(0, Math.min(WALLS_PER_ROOM - 1, rawNext));
    set({ targetWall: clamped });
  },

  snapWallToNearest: () => {
    const { targetWall, isTransitioning } = get();
    if (isTransitioning) return;
    const snapped = Math.max(0, Math.min(WALLS_PER_ROOM - 1, Math.round(targetWall)));
    set({ targetWall: snapped });
  },

  stepWall: (delta) => {
    const { roomIndex, targetWall, isTransitioning, triggerRoomTransition } = get();
    if (isTransitioning) return;

    const currentRounded = Math.round(targetWall);
    const next = currentRounded + delta;

    if (next >= 0 && next < WALLS_PER_ROOM) {
      set({ targetWall: next });
    } else if (delta === 1 && roomIndex < TOTAL_ROOMS - 1) {
      triggerRoomTransition(1);
    } else if (delta === -1 && roomIndex > 0) {
      triggerRoomTransition(-1);
    }
  },

  // 1000ms Threshold Transition (Camera Z + FOV + Room swap at 500ms)
  triggerRoomTransition: (direction) => {
    const { roomIndex, isTransitioning } = get();
    const nextRoom = roomIndex + direction;
    if (isTransitioning || nextRoom < 0 || nextRoom >= TOTAL_ROOMS) return;

    set({
      isTransitioning: true,
      transitionDirection: direction,
      hoveredWork: null,
    });

    window.setTimeout(() => {
      set({
        roomIndex: nextRoom,
        targetWall: direction === 1 ? 0 : WALLS_PER_ROOM - 1,
      });

      window.setTimeout(() => {
        set({ isTransitioning: false });
      }, 500);
    }, 500);
  },

  jumpToRoom: (targetRoom) => {
    const { roomIndex, isTransitioning } = get();
    if (isTransitioning || targetRoom === roomIndex || targetRoom < 0 || targetRoom >= TOTAL_ROOMS) {
      return;
    }
    const direction: 1 | -1 = targetRoom > roomIndex ? 1 : -1;
    set({ isTransitioning: true, transitionDirection: direction, hoveredWork: null });

    window.setTimeout(() => {
      set({
        roomIndex: targetRoom,
        targetWall: 0,
      });
      window.setTimeout(() => {
        set({ isTransitioning: false });
      }, 500);
    }, 500);
  },
}));