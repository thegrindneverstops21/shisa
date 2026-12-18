import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Screen } from "@/components/ui/Screen";
import { AnimatedSection } from "@/components/ui/AnimatedSection";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { getCustomerOrderDetail, reorder } from "@/features/orders/customerOrderService";
import { formatCents } from "@/lib/format";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const [notice, setNotice] = useState("");
  const detail = useQuery({ queryKey: ["order-detail", id], enabled: Boolean(id && session && isSupabaseConfigured), queryFn: () => getCustomerOrderDetail(id), refetchInterval: 20_000 });
  const repeat = useMutation({ mutationFn: () => reorder(id), onSuccess: (result) => {
    const notes = [`${result.added} line${result.added === 1 ? "" : "s"} added using current prices.`];
    if (result.changed) notes.push(`${result.changed} line${result.changed === 1 ? " has" : "s have"} a changed price.`);
    if (result.skipped) notes.push(`${result.skipped} unavailable or changed line${result.skipped === 1 ? " was" : "s were"} skipped.`);
    if (result.issues.length) notes.push("Review the cart for customization or availability changes.");
    setNotice(notes.join(" "));
    void queryClient.invalidateQueries({ queryKey: ["cart-validation"] });
  }, onError: () => setNotice("Could not reorder this order. Check your connection and try again.") });

  useEffect(() => {
    if (!id || !session || !isSupabaseConfigured) return;
    const channel = supabase.channel(`customer-order-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `id=eq.${id}` }, () => { void queryClient.invalidateQueries({ queryKey: ["order-detail", id] }); void queryClient.invalidateQueries({ queryKey: ["orders", session.user.id] }); })
      .on("postgres_changes", { event: "*", schema: "public", table: "order_status_history", filter: `order_id=eq.${id}` }, () => { void queryClient.invalidateQueries({ queryKey: ["order-detail", id] }); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, queryClient, session]);

  if (!session) return <Screen><Text style={titleStyle(theme, colors.text)}>Order details</Text><Text style={{ color: colors.textMuted }}>Sign in to view this order.</Text><PrimaryButton label="Sign in" onPress={() => router.push("/auth")} /></Screen>;
  if (detail.isLoading) return <Screen><Text style={titleStyle(theme, colors.text)}>Order details</Text><Text style={{ color: colors.textMuted }}>Loading order…</Text></Screen>;
  if (detail.isError || !detail.data) return <Screen><Text style={titleStyle(theme, colors.text)}>Order details</Text><Text style={{ color: colors.danger }}>Could not load this order.</Text><PrimaryButton label="Retry" onPress={() => detail.refetch()} /></Screen>;

  const { order, items, history } = detail.data;
  return <Screen>
    <Pressable onPress={() => router.back()}><Text style={{ color: colors.primary }}>← Back to orders</Text></Pressable>
    <Text style={titleStyle(theme, colors.text)}>{order.order_number}</Text>
    <Text style={{ color: colors.textMuted }}>{formatDate(order.placed_at)} · {label(order.fulfilment)}</Text>
    <Text style={{ color: colors.text }}>{label(order.status)} · payment {label(order.payment_status)}</Text>
    {order.delivery_address ? <Text style={{ color: colors.textMuted }}>Delivery to {order.delivery_address}</Text> : null}
    {order.table_number ? <Text style={{ color: colors.textMuted }}>Table {order.table_number}</Text> : null}
    <Text style={sectionStyle(theme, colors.text)}>Items</Text>
    {items.map((item) => <View key={item.id} style={cardStyle(theme, colors.surface, colors.border)}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: theme.spacing.sm }}><Text style={{ color: colors.text, fontFamily: theme.typography.heading, flex: 1 }}>{item.quantity} × {item.item_name_snapshot}</Text><Text style={{ color: colors.text }}>{formatCents((item.unit_price_cents + (item.order_item_options || []).reduce((sum, option) => sum + option.price_cents_snapshot, 0)) * item.quantity)}</Text></View>
      {(item.order_item_options || []).map((option, index) => <Text key={`${item.id}-option-${index}`} style={{ color: colors.textMuted }}>+ {option.option_name_snapshot} · {formatCents(option.price_cents_snapshot)}</Text>)}
      {item.instructions_snapshot ? <Text style={{ color: colors.textMuted }}>Note: {item.instructions_snapshot}</Text> : null}
    </View>)}
    <Text style={rowTotalStyle(theme, colors.text)}>Total · {formatCents(order.total_cents)}</Text>
    <Text style={sectionStyle(theme, colors.text)}>Status timeline</Text>
    {history.map((entry) => <AnimatedSection key={entry.id} expressive><View style={cardStyle(theme, colors.surface, colors.border)}><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{label(entry.to_status)}</Text><Text style={{ color: colors.textMuted }}>{formatDate(entry.changed_at)}{entry.from_status ? ` · from ${label(entry.from_status)}` : ""}</Text>{entry.reason ? <Text style={{ color: colors.textMuted }}>Reason: {entry.reason}</Text> : null}</View></AnimatedSection>)}
    {notice ? <Text style={{ color: colors.textMuted }}>{notice}</Text> : null}
    <PrimaryButton label={repeat.isPending ? "Checking menu…" : "Reorder"} onPress={() => repeat.mutate()} disabled={repeat.isPending} />
    <PrimaryButton label="View cart" onPress={() => router.push("/cart")} />
  </Screen>;
}

function label(value: string) { return value.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase()); }
function formatDate(value: string) { return new Date(value).toLocaleString(); }
function titleStyle(theme: ReturnType<typeof useTheme>["theme"], color: string) { return { color, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }; }
function sectionStyle(theme: ReturnType<typeof useTheme>["theme"], color: string) { return { color, fontFamily: theme.typography.heading, fontSize: theme.spacing.xl, marginTop: theme.spacing.sm }; }
function cardStyle(theme: ReturnType<typeof useTheme>["theme"], backgroundColor: string, borderColor: string) { return { backgroundColor, borderColor, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.sm }; }
function rowTotalStyle(theme: ReturnType<typeof useTheme>["theme"], color: string) { return { color, fontFamily: theme.typography.heading, fontSize: theme.spacing.lg, textAlign: "right" as const }; }
