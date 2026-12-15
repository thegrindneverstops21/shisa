import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, ScrollView, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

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
          "id,order_number,fulfilment,status,placed_at,special_instructions",
        )
        .in("status", ["placed", "accepted", "preparing", "ready"])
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
          <Pressable
            onPress={() =>
              updateStatus.mutate({
                id: order.id,
                status: order.status === "placed" ? "accepted" : "preparing",
              })
            }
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
              Advance ticket
            </Text>
          </Pressable>
          <Pressable
            onPress={() =>
              updateStatus.mutate({ id: order.id, status: "ready" })
            }
            style={{
              backgroundColor: colors.accent,
              borderRadius: theme.radius.md,
              alignItems: "center",
              padding: theme.spacing.md,
            }}
          >
            <Text
              style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
            >
              Mark ready
            </Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}
