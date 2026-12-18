import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { CartLine } from "@/lib/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { validateCartLines } from "./cartValidationService";

export function useCartValidation(lines: CartLine[], active = true) {
  const signature = lines.map((line) => {
    const options = line.options.map((option) => `${option.id}:${option.price_cents}`).join(",");
    return `${line.key}:${line.quantity}:${line.item.price_cents}:${options}`;
  }).join("|");
  const query = useQuery({
    queryKey: ["cart-validation", signature],
    enabled: active && lines.length > 0 && isSupabaseConfigured,
    queryFn: () => validateCartLines(lines),
    staleTime: 0,
    refetchOnMount: "always",
  });
  useFocusEffect(useCallback(() => {
    if (!active || !lines.length || !isSupabaseConfigured) return;
    void query.refetch();
  }, [active, lines.length, query.refetch]));
  return query;
}
