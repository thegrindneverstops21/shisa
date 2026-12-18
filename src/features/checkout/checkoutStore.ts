import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Fulfilment = "delivery" | "collection" | "dine_in";
export type CheckoutOrderTotal = {
  subtotal_cents: number;
  delivery_cents: number;
  discount_cents: number;
  total_cents: number;
};

type CheckoutState = {
  fulfilment: Fulfilment;
  address: string;
  table: string;
  promoCode: string;
  paymentMethodId: string | null;
  attemptStarted: boolean;
  pendingOrderId: string | null;
  serverTotal: CheckoutOrderTotal | null;
  setFulfilment: (fulfilment: Fulfilment) => void;
  setAddress: (address: string) => void;
  setTable: (table: string) => void;
  setPromoCode: (promoCode: string) => void;
  setPaymentMethodId: (paymentMethodId: string | null) => void;
  setAttemptStarted: (attemptStarted: boolean) => void;
  setPendingOrderId: (orderId: string) => void;
  setServerTotal: (total: CheckoutOrderTotal) => void;
  clearPendingOrder: () => void;
  reset: () => void;
};

const initialCheckoutState = {
  fulfilment: "collection" as Fulfilment,
  address: "",
  table: "",
  promoCode: "",
  paymentMethodId: null,
  attemptStarted: false,
  pendingOrderId: null,
  serverTotal: null,
};

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set) => ({
      ...initialCheckoutState,
      setFulfilment: (fulfilment) => set({ fulfilment }),
      setAddress: (address) => set({ address }),
      setTable: (table) => set({ table }),
      setPromoCode: (promoCode) => set({ promoCode }),
      setPaymentMethodId: (paymentMethodId) => set({ paymentMethodId }),
      setAttemptStarted: (attemptStarted) => set({ attemptStarted }),
      setPendingOrderId: (pendingOrderId) => set({ pendingOrderId, attemptStarted: true }),
      setServerTotal: (serverTotal) => set({ serverTotal }),
      clearPendingOrder: () => set({ pendingOrderId: null, serverTotal: null, attemptStarted: false }),
      reset: () => set(initialCheckoutState),
    }),
    { name: "shisa-checkout-progress", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
