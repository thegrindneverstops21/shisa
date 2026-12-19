import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ReportChart } from "@/components/admin/ReportChart";
import { customReportRange, getAdminReport, getBestSellers, reportRange, reportTotals, type ReportPeriod } from "@/features/admin/reportingService";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

const periods: { id: ReportPeriod; label: string }[] = [
  { id: "today", label: "Today" }, { id: "week", label: "7 days" },
  { id: "month", label: "30 days" }, { id: "custom", label: "Custom" },
];

export default function AdminAnalytics() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const [period, setPeriod] = useState<ReportPeriod>("week");
  const [from, setFrom] = useState("");
  const [through, setThrough] = useState("");
  const range = period === "custom" ? customReportRange(from, through) : reportRange(period);
  const report = useQuery({ queryKey: ["admin-report", range], enabled: Boolean(range), queryFn: () => getAdminReport(range!) });
  const sellers = useQuery({ queryKey: ["admin-best-sellers", range], enabled: Boolean(range), queryFn: () => getBestSellers(range!) });
  const totals = reportTotals(report.data || []);

  return <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }}>Analytics</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
      {periods.map((option) => <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: period === option.id }} onPress={() => setPeriod(option.id)} style={{ backgroundColor: period === option.id ? colors.primary : colors.surface, borderRadius: theme.radius.pill, padding: theme.spacing.md }}>
        <Text style={{ color: period === option.id ? colors.primaryText : colors.text }}>{option.label}</Text>
      </Pressable>)}
    </View>
    {period === "custom" && <View style={{ gap: theme.spacing.sm }}>
      <TextInput value={from} onChangeText={setFrom} placeholder="Start date YYYY-MM-DD" placeholderTextColor={colors.textMuted} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
      <TextInput value={through} onChangeText={setThrough} placeholder="End date YYYY-MM-DD" placeholderTextColor={colors.textMuted} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
      {!range && <Text style={{ color: colors.textMuted }}>Enter a valid inclusive date range in SAST.</Text>}
    </View>}
    {report.isLoading && range && <Text style={{ color: colors.textMuted }}>Loading report...</Text>}
    {report.isError && <Text style={{ color: colors.danger }}>Could not load the report.</Text>}
    {report.data && range && <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.lg }}>
        <Metric label="Paid revenue" value={formatCents(totals.revenue)} />
        <Metric label="Completed orders" value={String(totals.completed)} />
        <Metric label="Orders" value={String(totals.orders)} />
      </View>
      <ReportChart days={report.data} />
    </>}
    {range && <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>
      <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Best sellers</Text>
      {sellers.isLoading && <Text style={{ color: colors.textMuted }}>Loading best sellers...</Text>}
      {sellers.isError && <Text style={{ color: colors.danger }}>Could not load best sellers.</Text>}
      {sellers.data?.length === 0 && <Text style={{ color: colors.textMuted }}>No paid completed sales in this range.</Text>}
      {sellers.data?.map((item, index) => <Text key={`${item.name}-${index}`} style={{ color: colors.text }}>{item.name} · {item.quantity} sold</Text>)}
    </View>}
  </ScrollView>;
}

function Metric({ label, value }: { label: string; value: string }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.xs }}>
    <Text style={{ color: colors.textMuted }}>{label}</Text>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>{value}</Text>
  </View>;
}
