// store/useMuseumStore.ts
import { create } from 'zustand';

interface MuseumState {
  activeFrame: number; // 0 = left group, 1 = center, 2 = right
  setActiveFrame: (frame: number) => void;
}

export const useMuseumStore = create<MuseumState>((set) => ({
  activeFrame: 1,
  setActiveFrame: (frame) => set({ activeFrame: Math.max(0, Math.min(2, frame)) }),
}));