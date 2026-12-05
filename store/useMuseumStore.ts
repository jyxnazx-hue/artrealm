import { create } from 'zustand';

interface MuseumState {
  cameraX: number;
  targetX: number;
  roomName: string;
  isDissolving: boolean;
  setCameraX: (x: number) => void;
  setTargetX: (x: number) => void;
  setRoomName: (name: string) => void;
  setIsDissolving: (val: boolean) => void;
}

export const useMuseumStore = create<MuseumState>((set) => ({
  cameraX: 0,
  targetX: 0,
  roomName: 'Impressionism',
  isDissolving: false,
  setCameraX: (x) => set({ cameraX: x }),
  setTargetX: (x) => set({ targetX: x }),
  setRoomName: (name) => set({ roomName: name }),
  setIsDissolving: (val) => set({ isDissolving: val }),
}));