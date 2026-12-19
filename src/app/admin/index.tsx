import { Link } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ScrollView, Text, View } from "react-native";
import { getAdminReport, reportRange, reportTotals } from "@/features/admin/reportingService";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminOverview() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const range = reportRange("today");
  const report = useQuery({ queryKey: ["admin-report", range], queryFn: () => getAdminReport(range), refetchInterval: 60000 });
  const live = useQuery({ queryKey: ["admin-live-orders"], queryFn: loadLiveOrders, refetchInterval: 15000 });
  const totals = reportTotals(report.data || []);
  return <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }}>Service overview</Text>
    <Text style={{ color: colors.textMuted }}>Today’s report</Text>
    {report.isLoading && <Text style={{ color: colors.textMuted }}>Loading report...</Text>}
    {report.isError && <Text style={{ color: colors.danger }}>Could not load today’s report.</Text>}
    {report.data && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
      <OverviewMetric label="Paid revenue" value={formatCents(totals.revenue)} />
      <OverviewMetric label="Orders" value={String(totals.orders)} />
      <OverviewMetric label="Completed" value={String(totals.completed)} />
    </View>}
    <View style={{ gap: theme.spacing.sm }}>
      <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Live orders</Text>
      {live.isLoading && <Text style={{ color: colors.textMuted }}>Loading live orders...</Text>}
      {live.isError && <Text style={{ color: colors.danger }}>Could not load live orders.</Text>}
      {live.data?.length === 0 && <Text style={{ color: colors.textMuted }}>No active orders.</Text>}
      {live.data?.map((order) => <View key={order.id} style={{ backgroundColor: colors.surface, borderRadius: theme.radius.md, padding: theme.spacing.md, gap: theme.spacing.xs }}>
        <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{order.order_number} · {order.status.replaceAll("_", " ")}</Text>
        <Text style={{ color: colors.textMuted }}>{order.fulfilment.replaceAll("_", " ")} · {formatCents(order.total_cents)}</Text>
      </View>)}
      <Link href="/admin/orders" style={{ color: colors.primary, fontFamily: theme.typography.heading }}>Manage orders</Link>
    </View>
  </ScrollView>;
}

function OverviewMetric({ label, value }: { label: string; value: string }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.xs }}>
    <Text style={{ color: colors.textMuted }}>{label}</Text>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>{value}</Text>
  </View>;
}

async function loadLiveOrders() {
  const { data, error } = await supabase.from("orders").select("id,order_number,status,fulfilment,total_cents")
    .in("status", ["placed", "accepted", "preparing", "ready", "out_for_delivery"]).order("placed_at", { ascending: false }).limit(10);
  if (error) throw new Error("Could not load live orders.");
  return data || [];
}
