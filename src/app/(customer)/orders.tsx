import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { getCustomerOrders } from "@/features/orders/customerOrderService";
import { formatCents } from "@/lib/format";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const inactiveStatuses = new Set(["completed", "cancelled", "rejected"]);

export default function OrdersScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const userId = session?.user.id;
  const orders = useQuery({ queryKey: ["orders", userId], enabled: Boolean(userId && isSupabaseConfigured), queryFn: () => getCustomerOrders(userId || ""), refetchInterval: 20_000 });

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    const channel = supabase.channel(`customer-orders-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `customer_id=eq.${userId}` }, () => { void queryClient.invalidateQueries({ queryKey: ["orders", userId] }); })
      .on("postgres_changes", { event: "*", schema: "public", table: "order_status_history" }, () => { void queryClient.invalidateQueries({ queryKey: ["orders", userId] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [queryClient, userId]);

  if (!session) return <Screen><Text style={titleStyle(theme, colors.text)}>Your orders</Text><Text style={{ color: colors.textMuted }}>Sign in to view your order history.</Text><PrimaryButton label="Sign in" onPress={() => router.push("/auth")} /></Screen>;

  const active = orders.data?.filter((order) => !inactiveStatuses.has(order.status)) || [];
  const history = orders.data?.filter((order) => inactiveStatuses.has(order.status)) || [];
  return <Screen>
    <Text style={titleStyle(theme, colors.text)}>Your orders</Text>
    {!isSupabaseConfigured && <Text style={{ color: colors.danger }}>Connect Supabase to load your orders.</Text>}
    {orders.isLoading && <Text style={{ color: colors.textMuted }}>Loading orders…</Text>}
    {orders.isError && <><Text style={{ color: colors.danger }}>Could not load orders. Check your connection.</Text><PrimaryButton label="Retry" onPress={() => orders.refetch()} /></>}
    {orders.data?.length === 0 && <Text style={{ color: colors.textMuted }}>No orders yet. Your first flame is waiting.</Text>}
    {active.length > 0 && <><Text style={sectionStyle(theme, colors.text)}>Active</Text>{active.map((order) => <OrderCard key={order.id} order={order} onPress={() => router.push(`/order/${order.id}`)} />)}</>}
    {history.length > 0 && <><Text style={sectionStyle(theme, colors.text)}>History</Text>{history.map((order) => <OrderCard key={order.id} order={order} onPress={() => router.push(`/order/${order.id}`)} />)}</>}
  </Screen>;
}

function OrderCard({ order, onPress }: { order: { id: string; order_number: string; status: string; payment_status: string; fulfilment: string; total_cents: number; placed_at: string }; onPress: () => void }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <Pressable onPress={onPress} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: theme.spacing.sm }}><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{order.order_number}</Text><Text style={{ color: colors.primary, fontFamily: theme.typography.heading }}>{formatCents(order.total_cents)}</Text></View>
    <Text style={{ color: colors.textMuted }}>{formatDate(order.placed_at)} · {label(order.fulfilment)}</Text>
    <Text style={{ color: colors.text }}>{label(order.status)} · payment {label(order.payment_status)}</Text>
    <Text style={{ color: colors.primary, fontFamily: theme.typography.heading }}>View order details →</Text>
  </Pressable>;
}

function formatDate(value: string) { return new Date(value).toLocaleString(); }
function label(value: string) { return value.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase()); }
function titleStyle(theme: ReturnType<typeof useTheme>["theme"], color: string) { return { color, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }; }
function sectionStyle(theme: ReturnType<typeof useTheme>["theme"], color: string) { return { color, fontFamily: theme.typography.heading, fontSize: theme.spacing.xl, marginTop: theme.spacing.sm }; }
