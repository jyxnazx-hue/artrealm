import { create } from 'zustand';

interface MuseumState {
  cameraX: number;
  targetX: number;
  visibleCount: number;
  setCameraX: (x: number) => void;
  setTargetX: (x: number) => void;
  setVisibleCount: (count: number) => void;
}

export const useMuseumStore = create<MuseumState>((set) => ({
  cameraX: 0,
  targetX: 0,
  visibleCount: 0,
  setCameraX: (x) => set({ cameraX: x }),
  setTargetX: (x) => set({ targetX: x }),
  setVisibleCount: (count) => set({ visibleCount: count }),
}));