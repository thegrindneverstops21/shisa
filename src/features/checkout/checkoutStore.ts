import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Fulfilment = "delivery" | "collection" | "dine_in";

type CheckoutState = {
  fulfilment: Fulfilment;
  address: string;
  table: string;
  setFulfilment: (fulfilment: Fulfilment) => void;
  setAddress: (address: string) => void;
  setTable: (table: string) => void;
  reset: () => void;
};

const initialCheckoutState = {
  fulfilment: "collection" as Fulfilment,
  address: "",
  table: "",
};

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set) => ({
      ...initialCheckoutState,
      setFulfilment: (fulfilment) => set({ fulfilment }),
      setAddress: (address) => set({ address }),
      setTable: (table) => set({ table }),
      reset: () => set(initialCheckoutState),
    }),
    { name: "shisa-checkout-progress", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
