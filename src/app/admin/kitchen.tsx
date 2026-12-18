import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

function nextKitchenStatus(status: string, fulfilment: string) {
  if (status === "placed") return "accepted";
  if (status === "accepted") return "preparing";
  if (status === "preparing") return "ready";
  if (status === "ready") return fulfilment === "delivery" ? "out_for_delivery" : "completed";
  if (status === "out_for_delivery") return "completed";
  return null;
}

export default function KitchenDisplay() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["kitchen-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id,order_number,fulfilment,status,placed_at,special_instructions,order_items(item_name_snapshot,quantity,instructions_snapshot,order_item_options(option_name_snapshot))",
        )
        .in("status", ["placed", "accepted", "preparing", "ready", "out_for_delivery"])
        .order("placed_at");
      if (error) throw error;
      return data || [];
    },
  });
  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("orders")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["kitchen-orders"] }),
  });
  useEffect(() => {
    const channel = supabase.channel("admin-kitchen-live").on("postgres_changes", {
      event: "*", schema: "public", table: "orders",
    }, () => { void queryClient.invalidateQueries({ queryKey: ["kitchen-orders"] }); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient]);

  return (
    <ScrollView
      contentContainerStyle={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: theme.spacing.lg,
      }}
    >
      <View style={{ width: "100%" }}>
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_700Bold",
            fontSize: 32,
          }}
        >
          Kitchen
        </Text>
        {orders.isLoading && (
          <Text style={{ color: colors.textMuted }}>Loading tickets...</Text>
        )}
        {orders.isError && (
          <Text style={{ color: colors.danger }}>
            Could not load kitchen tickets.
          </Text>
        )}
        {updateStatus.isError && <Text style={{ color: colors.danger }}>Could not advance this ticket.</Text>}
      </View>
      {orders.data?.map((order) => (
        <View
          key={order.id}
          style={{
            width: 280,
            backgroundColor: colors.surface,
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            padding: theme.spacing.lg,
            gap: theme.spacing.md,
          }}
        >
          <Text
            style={{
              color: colors.text,
              fontFamily: "Archivo_700Bold",
              fontSize: 22,
            }}
          >
            {order.order_number}
          </Text>
          <Text style={{ color: colors.textMuted }}>
            {order.fulfilment} · {order.status}
          </Text>
          {order.special_instructions ? (
            <Text style={{ color: colors.danger }}>
              {order.special_instructions}
            </Text>
          ) : null}
          {order.order_items?.map((item, index) => (
            <View key={`${order.id}-item-${index}`} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: theme.spacing.sm, gap: theme.spacing.xs }}>
              <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>{item.quantity} × {item.item_name_snapshot}</Text>
              {item.order_item_options?.map((option, optionIndex) => <Text key={`${order.id}-option-${index}-${optionIndex}`} style={{ color: colors.textMuted }}>+ {option.option_name_snapshot}</Text>)}
              {item.instructions_snapshot ? <Text style={{ color: colors.danger }}>{item.instructions_snapshot}</Text> : null}
            </View>
          ))}
          {nextKitchenStatus(order.status, order.fulfilment) && <Pressable
            disabled={updateStatus.isPending}
            onPress={() => {
              const status = nextKitchenStatus(order.status, order.fulfilment);
              if (status) updateStatus.mutate({ id: order.id, status });
            }}
            style={{
              backgroundColor: colors.primary,
              borderRadius: theme.radius.md,
              alignItems: "center",
              padding: theme.spacing.md,
            }}
          >
            <Text
              style={{
                color: colors.primaryText,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              {order.status === "ready" ? "Send for delivery / complete" : order.status === "out_for_delivery" ? "Mark completed" : "Advance ticket"}
            </Text>
          </Pressable>}
        </View>
      ))}
    </ScrollView>
  );
}
