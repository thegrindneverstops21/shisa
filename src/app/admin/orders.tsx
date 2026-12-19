import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

function nextStatuses(status: string, fulfilment: string) {
  if (status === "placed") return ["accepted", "rejected", "cancelled"];
  if (status === "accepted") return ["preparing", "cancelled"];
  if (status === "preparing") return ["ready", "cancelled"];
  if (status === "ready") return fulfilment === "delivery" ? ["out_for_delivery", "cancelled"] : ["completed", "cancelled"];
  if (status === "out_for_delivery") return ["completed", "cancelled"];
  return [];
}

export default function AdminOrders() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id,order_number,customer_id,customer_name,customer_phone,status,payment_status,fulfilment,total_cents,placed_at,special_instructions,order_items(item_name_snapshot,quantity,instructions_snapshot,order_item_options(option_name_snapshot))")
        .order("placed_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  const updateStatus = useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: string; reason: string }) => {
      const requiresReason = status === "cancelled" || status === "rejected";
      const { error } = await supabase.from("orders").update({
        status,
        cancellation_reason: requiresReason ? reason.trim() : null,
      }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
  });
  useEffect(() => {
    const channel = supabase.channel("admin-orders-live").on("postgres_changes", {
      event: "*", schema: "public", table: "orders",
    }, () => { void queryClient.invalidateQueries({ queryKey: ["admin-orders"] }); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);

  return (
    <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Orders</Text>
      {orders.isLoading && <Text style={{ color: colors.textMuted }}>Loading orders...</Text>}
      {orders.isError && <Text style={{ color: colors.danger }}>Could not load orders.</Text>}
      {updateStatus.isError && <Text style={{ color: colors.danger }}>Could not update the order. Check its next valid status and include a reason for cancellation or rejection.</Text>}
      {orders.data?.map((order) => (
        <View key={order.id} style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: colors.border, padding: theme.spacing.lg, gap: theme.spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}>{order.order_number}</Text>
            <Text style={{ color: colors.primary, fontFamily: "DMSans_600SemiBold" }}>{formatCents(order.total_cents)}</Text>
          </View>
          <Text style={{ color: colors.textMuted }}>{order.fulfilment} · {order.payment_status} · {order.status}</Text>
          <Text style={{ color: colors.text }}>{order.customer_name || "Customer"}{order.customer_phone ? ` · ${order.customer_phone}` : ""}</Text>
          <Text style={{ color: colors.textMuted }}>{new Date(order.placed_at).toLocaleString()}</Text>
          {order.special_instructions && <Text style={{ color: colors.textMuted }}>{order.special_instructions}</Text>}
          {order.order_items?.map((item, index) => (
            <View key={`${order.id}-item-${index}`}>
              <Text style={{ color: colors.text }}>{item.quantity} × {item.item_name_snapshot}</Text>
              {item.order_item_options?.map((option, optionIndex) => <Text key={optionIndex} style={{ color: colors.textMuted }}>• {option.option_name_snapshot}</Text>)}
              {item.instructions_snapshot && <Text style={{ color: colors.textMuted }}>{item.instructions_snapshot}</Text>}
            </View>
          ))}
          {nextStatuses(order.status, order.fulfilment).some((status) => status === "cancelled" || status === "rejected") && (
            <TextInput
              value={reasons[order.id] || ""}
              onChangeText={(reason) => setReasons((current) => ({ ...current, [order.id]: reason }))}
              placeholder="Reason to reject or cancel"
              placeholderTextColor={colors.textMuted}
              style={{ color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md }}
            />
          )}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
            {nextStatuses(order.status, order.fulfilment).map((status) => (
              <Pressable key={status} disabled={updateStatus.isPending || ((status === "cancelled" || status === "rejected") && !reasons[order.id]?.trim())} onPress={() => updateStatus.mutate({ id: order.id, status, reason: reasons[order.id] || "" })} style={{ borderRadius: theme.radius.pill, backgroundColor: colors.border, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, opacity: (status === "cancelled" || status === "rejected") && !reasons[order.id]?.trim() ? 0.5 : 1 }}>
                <Text style={{ color: colors.text }}>{status}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
