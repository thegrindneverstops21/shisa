import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type GuestFavoritesState = {
  ids: string[];
  hasHydrated: boolean;
  syncError: boolean;
  retryToken: number;
  toggle: (id: string) => void;
  removeSynced: (ids: string[]) => void;
  setHasHydrated: (hydrated: boolean) => void;
  setSyncError: (hasError: boolean) => void;
  retrySync: () => void;
};

export const useGuestFavoritesStore = create<GuestFavoritesState>()(
  persist(
    (set) => ({
      ids: [],
      hasHydrated: false,
      syncError: false,
      retryToken: 0,
      toggle: (id) => set((state) => ({
        ids: state.ids.includes(id)
          ? state.ids.filter((favoriteId) => favoriteId !== id)
          : [...state.ids, id],
      })),
      removeSynced: (ids) => set((state) => ({
        ids: state.ids.filter((id) => !ids.includes(id)),
      })),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
      setSyncError: (syncError) => set({ syncError }),
      retrySync: () => set((state) => ({ retryToken: state.retryToken + 1 })),
    }),
    {
      name: "shisa-guest-favorites",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ ids: state.ids }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);
