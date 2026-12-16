import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine, CustomizationOption, MenuItem } from "@/lib/types";

export const MAX_CART_LINE_QUANTITY = 20;

type RemovedCartLine = {
  line: CartLine;
  index: number;
};

type CartState = {
  lines: CartLine[];
  checkoutKey: string | null;
  lastRemoved: RemovedCartLine | null;
  add: (item: MenuItem, options?: CustomizationOption[], instructions?: string) => boolean;
  updateLine: (key: string, options: CustomizationOption[], instructions: string) => boolean;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  undoRemove: () => boolean;
  getCheckoutKey: () => string;
  clear: () => void;
};

function createCheckoutKey() {
  return `order-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function lineKey(itemId: string, optionIds: string[], instructions: string) {
  return `${itemId}:${[...optionIds].sort().join(",")}:${instructions.trim().toLowerCase()}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      checkoutKey: null,
      lastRemoved: null,
      add: (item, options = [], instructions = "") => {
        const optionIds = options.map((option) => option.id);
        const key = lineKey(item.id, optionIds, instructions);
        const existing = get().lines.find((line) => line.key === key);
        if (existing && existing.quantity >= MAX_CART_LINE_QUANTITY) return false;
        const lines = existing
          ? get().lines.map((line) => line.key === key ? { ...line, quantity: line.quantity + 1 } : line)
          : [...get().lines, { key, item, quantity: 1, optionIds, options, instructions }];
        set({ lines, checkoutKey: null });
        return true;
      },
      updateLine: (key, options, instructions) => {
        const lines = get().lines;
        const line = lines.find((candidate) => candidate.key === key);
        if (!line) return false;
        const optionIds = options.map((option) => option.id);
        const nextKey = lineKey(line.item.id, optionIds, instructions);
        const duplicate = lines.find((candidate) => candidate.key !== key && candidate.key === nextKey);
        const quantity = line.quantity + (duplicate?.quantity || 0);
        if (quantity > MAX_CART_LINE_QUANTITY) return false;
        const updated = { ...line, key: nextKey, quantity, optionIds, options, instructions };
        const nextLines = lines.filter((candidate) => candidate.key !== key && candidate.key !== duplicate?.key);
        set({ lines: [...nextLines, updated], checkoutKey: null });
        return true;
      },
      setQuantity: (key, quantity) => {
        if (quantity < 1) {
          const lines = get().lines;
          const index = lines.findIndex((line) => line.key === key);
          if (index < 0) return;
          set({
            lines: lines.filter((line) => line.key !== key),
            lastRemoved: { line: lines[index], index },
            checkoutKey: null,
          });
          return;
        }
        const boundedQuantity = Math.min(Math.floor(quantity), MAX_CART_LINE_QUANTITY);
        set({ lines: get().lines.map((line) => line.key === key ? { ...line, quantity: boundedQuantity } : line), checkoutKey: null });
      },
      remove: (key) => {
        const lines = get().lines;
        const index = lines.findIndex((line) => line.key === key);
        if (index < 0) return;
        set({ lines: lines.filter((line) => line.key !== key), lastRemoved: { line: lines[index], index }, checkoutKey: null });
      },
      undoRemove: () => {
        const { lines, lastRemoved } = get();
        if (!lastRemoved) return false;
        const existing = lines.find((line) => line.key === lastRemoved.line.key);
        if (existing && existing.quantity + lastRemoved.line.quantity > MAX_CART_LINE_QUANTITY) return false;
        set({ lines: restoreRemovedLine(lines, lastRemoved), lastRemoved: null, checkoutKey: null });
        return true;
      },
      getCheckoutKey: () => {
        const checkoutKey = get().checkoutKey ?? createCheckoutKey();
        set({ checkoutKey });
        return checkoutKey;
      },
      clear: () => set({ lines: [], lastRemoved: null, checkoutKey: null }),
    }),
    { name: "shisa-cart", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

function restoreRemovedLine(lines: CartLine[], removed: RemovedCartLine) {
  const existingIndex = lines.findIndex((line) => line.key === removed.line.key);
  if (existingIndex >= 0) {
    return lines.map((line, index) => index === existingIndex
      ? { ...line, quantity: line.quantity + removed.line.quantity }
      : line);
  }
  const restored = [...lines];
  restored.splice(Math.min(removed.index, restored.length), 0, removed.line);
  return restored;
}
