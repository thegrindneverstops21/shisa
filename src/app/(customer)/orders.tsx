import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  fulfilment: string;
  total_cents: number;
  placed_at: string;
};

export default function OrdersScreen() {
  const { session } = useAuth();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const orders = useQuery({
    queryKey: ["orders", session?.user.id],
    enabled: Boolean(session && isSupabaseConfigured),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id,order_number,status,payment_status,fulfilment,total_cents,placed_at",
        )
        .eq("customer_id", session?.user.id)
        .order("placed_at", { ascending: false });
      if (error) throw error;
      return data as Order[];
    },
  });

  useEffect(() => {
    if (!session || !isSupabaseConfigured) return;
    const channel = supabase
      .channel(`customer-orders-${session.user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `customer_id=eq.${session.user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["orders", session.user.id],
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, session]);

  if (!session) {
    return (
      <Screen>
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_700Bold",
            fontSize: 30,
          }}
        >
          Order history
        </Text>
        <Text style={{ color: colors.textMuted }}>
          Sign in to view your orders.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 30,
        }}
      >
        Order history
      </Text>
      {orders.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading orders...</Text>
      )}
      {orders.isError && (
        <Text style={{ color: colors.danger }}>Could not load orders.</Text>
      )}
      {!orders.isLoading && orders.data?.length === 0 && (
        <Text style={{ color: colors.textMuted }}>
          No orders yet. Your first flame is waiting.
        </Text>
      )}
      {orders.data?.map((order) => (
        <View
          key={order.id}
          style={{
            backgroundColor: colors.surface,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.lg,
            gap: theme.spacing.sm,
          }}
        >
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text
              style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}
            >
              {order.order_number}
            </Text>
            <Text
              style={{
                color: colors.primary,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              {formatCents(order.total_cents)}
            </Text>
          </View>
          <Text style={{ color: colors.textMuted }}>
            {order.status} · {order.fulfilment} · payment {order.payment_status}
          </Text>
        </View>
      ))}
    </Screen>
  );
}
