import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, ScrollView, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminOrders() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id,order_number,customer_id,status,payment_status,fulfilment,total_cents,placed_at")
        .order("placed_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
  });

  return (
    <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Orders</Text>
      {orders.isLoading && <Text style={{ color: colors.textMuted }}>Loading orders...</Text>}
      {orders.isError && <Text style={{ color: colors.danger }}>Could not load orders.</Text>}
      {orders.data?.map((order) => (
        <View key={order.id} style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: colors.border, padding: theme.spacing.lg, gap: theme.spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}>{order.order_number}</Text>
            <Text style={{ color: colors.primary, fontFamily: "DMSans_600SemiBold" }}>{formatCents(order.total_cents)}</Text>
          </View>
          <Text style={{ color: colors.textMuted }}>{order.fulfilment} · {order.payment_status} · {order.status}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
            {["accepted", "preparing", "ready", "completed", "cancelled"].map((status) => (
              <Pressable key={status} onPress={() => updateStatus.mutate({ id: order.id, status })} style={{ borderRadius: theme.radius.pill, backgroundColor: colors.border, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm }}>
                <Text style={{ color: colors.text }}>{status}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
