import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine, CustomizationOption, MenuItem } from "@/lib/types";

type CartState = {
  lines: CartLine[];
  add: (item: MenuItem, options?: CustomizationOption[], instructions?: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

function lineKey(itemId: string, optionIds: string[], instructions: string) {
  return `${itemId}:${[...optionIds].sort().join(",")}:${instructions.trim().toLowerCase()}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      add: (item, options = [], instructions = "") => {
        const optionIds = options.map((option) => option.id);
        const key = lineKey(item.id, optionIds, instructions);
        const existing = get().lines.find((line) => line.key === key);
        const lines = existing
          ? get().lines.map((line) => line.key === key ? { ...line, quantity: line.quantity + 1 } : line)
          : [...get().lines, { key, item, quantity: 1, optionIds, options, instructions }];
        set({ lines });
      },
      setQuantity: (key, quantity) => {
        if (quantity < 1) {
          set({ lines: get().lines.filter((line) => line.key !== key) });
          return;
        }
        set({ lines: get().lines.map((line) => line.key === key ? { ...line, quantity } : line) });
      },
      remove: (key) => set({ lines: get().lines.filter((line) => line.key !== key) }),
      clear: () => set({ lines: [] }),
    }),
    { name: "shisa-cart", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
