import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartLine, CustomizationOption, MenuItem } from "@/lib/types";

export const MAX_CART_LINE_QUANTITY = 20;

type RemovedCartLine = {
  line: CartLine;
  index: number;
};

type AddCartLineInput = { item: MenuItem; options: CustomizationOption[]; instructions: string; quantity: number };
type UpdateCartLineInput = { key: string; options: CustomizationOption[]; instructions: string; quantity: number };

type CartState = {
  lines: CartLine[];
  checkoutKey: string | null;
  locked: boolean;
  lastRemoved: RemovedCartLine | null;
  add: (item: MenuItem, options?: CustomizationOption[], instructions?: string) => boolean;
  addQuantity: (input: AddCartLineInput) => boolean;
  updateLine: (input: UpdateCartLineInput) => boolean;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  undoRemove: () => boolean;
  getCheckoutKey: () => string;
  clear: (resetCheckoutKey?: boolean) => void;
  setLocked: (locked: boolean) => void;
};

function createCheckoutKey() {
  return `order-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function lineKey(itemId: string, optionIds: string[], instructions: string) {
  return `${itemId}:${[...optionIds].sort().join(",")}:${instructions.trim().toLowerCase()}`;
}

function addCartLine(lines: CartLine[], input: AddCartLineInput) {
  if (input.quantity < 1 || input.quantity > MAX_CART_LINE_QUANTITY) return null;
  const optionIds = input.options.map((option) => option.id);
  const key = lineKey(input.item.id, optionIds, input.instructions);
  const existing = lines.find((line) => line.key === key);
  if ((existing?.quantity || 0) + input.quantity > MAX_CART_LINE_QUANTITY) return null;
  if (!existing) return [...lines, { ...input, key, optionIds }];
  return lines.map((line) => line.key === key ? { ...line, quantity: line.quantity + input.quantity } : line);
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      checkoutKey: null,
      locked: false,
      lastRemoved: null,
      add: (item, options = [], instructions = "") => {
        return get().addQuantity({ item, options, instructions, quantity: 1 });
      },
      addQuantity: (input) => {
        if (get().locked) return false;
        const lines = addCartLine(get().lines, input);
        if (!lines) return false;
        set({ lines });
        return true;
      },
      updateLine: ({ key, options, instructions, quantity }) => {
        if (get().locked) return false;
        const lines = get().lines;
        const line = lines.find((candidate) => candidate.key === key);
        if (!line) return false;
        if (quantity < 1 || quantity > MAX_CART_LINE_QUANTITY) return false;
        const optionIds = options.map((option) => option.id);
        const nextKey = lineKey(line.item.id, optionIds, instructions);
        const duplicate = lines.find((candidate) => candidate.key !== key && candidate.key === nextKey);
        const nextQuantity = quantity + (duplicate?.quantity || 0);
        if (nextQuantity > MAX_CART_LINE_QUANTITY) return false;
        const updated = { ...line, key: nextKey, quantity: nextQuantity, optionIds, options, instructions };
        const nextLines = lines.filter((candidate) => candidate.key !== key && candidate.key !== duplicate?.key);
        set({ lines: [...nextLines, updated] });
        return true;
      },
      setQuantity: (key, quantity) => {
        if (get().locked) return;
        if (quantity < 1) {
          const lines = get().lines;
          const index = lines.findIndex((line) => line.key === key);
          if (index < 0) return;
          set({
            lines: lines.filter((line) => line.key !== key),
            lastRemoved: { line: lines[index], index },
          });
          return;
        }
        const boundedQuantity = Math.min(Math.floor(quantity), MAX_CART_LINE_QUANTITY);
        set({ lines: get().lines.map((line) => line.key === key ? { ...line, quantity: boundedQuantity } : line) });
      },
      remove: (key) => {
        if (get().locked) return;
        const lines = get().lines;
        const index = lines.findIndex((line) => line.key === key);
        if (index < 0) return;
        set({ lines: lines.filter((line) => line.key !== key), lastRemoved: { line: lines[index], index } });
      },
      undoRemove: () => {
        if (get().locked) return false;
        const { lines, lastRemoved } = get();
        if (!lastRemoved) return false;
        const existing = lines.find((line) => line.key === lastRemoved.line.key);
        if (existing && existing.quantity + lastRemoved.line.quantity > MAX_CART_LINE_QUANTITY) return false;
        set({ lines: restoreRemovedLine(lines, lastRemoved), lastRemoved: null });
        return true;
      },
      getCheckoutKey: () => {
        const checkoutKey = get().checkoutKey ?? createCheckoutKey();
        set({ checkoutKey });
        return checkoutKey;
      },
      clear: (resetCheckoutKey = false) => set((state) => ({
        lines: [], lastRemoved: null, locked: false,
        checkoutKey: resetCheckoutKey ? null : state.checkoutKey,
      })),
      setLocked: (locked) => set({ locked }),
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
