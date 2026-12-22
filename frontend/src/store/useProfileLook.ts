import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_LOOK, sanitizeLook } from '../data/profileLooks';
import type { ProfileLook } from '../types';

interface ProfileLookState {
  look: ProfileLook;
  setLook: (look: ProfileLook) => void;
  resetLook: () => void;
}

export const useProfileLook = create<ProfileLookState>()(
  persist(
    (set) => ({
      look: DEFAULT_LOOK,
      setLook: (look) => set({ look: sanitizeLook(look) }),
      resetLook: () => set({ look: DEFAULT_LOOK }),
    }),
    {
      name: 'chessyfy-look-v1',
      version: 1,
      partialize: (state) => ({ look: state.look }),
      merge: (persisted, current) => {
        const saved = (persisted as { look?: unknown } | undefined)?.look;
        return { ...current, look: sanitizeLook(saved, DEFAULT_LOOK) };
      },
    },
  ),
);
