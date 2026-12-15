import { useQuery } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminAnalytics() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const analytics = useQuery({
    queryKey: ["analytics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("total_cents,status,placed_at")
        .not("status", "in", "(cancelled,rejected)")
        .neq("payment_status", "failed");
      if (error) throw error;
      const rows = data || [];
      return {
        revenue: rows.reduce((sum, row) => sum + row.total_cents, 0),
        count: rows.length,
      };
    },
  });

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Analytics</Text>
      {analytics.isLoading && <Text style={{ color: colors.textMuted }}>Loading real order data...</Text>}
      {analytics.isError && <Text style={{ color: colors.danger }}>Could not load analytics.</Text>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.lg }}>
        <View style={{ width: 220, backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xl }}>
          <Text style={{ color: colors.textMuted }}>Revenue</Text>
          <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 28 }}>{formatCents(analytics.data?.revenue || 0)}</Text>
        </View>
        <View style={{ width: 220, backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.xl }}>
          <Text style={{ color: colors.textMuted }}>Completed sales</Text>
          <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 28 }}>{analytics.data?.count || 0}</Text>
        </View>
      </View>
    </View>
  );
}
