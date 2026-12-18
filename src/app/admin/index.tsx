import { useQuery } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminOverview() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const summary = useQuery({
    queryKey: ["admin-summary"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("total_cents,status,payment_status,placed_at")
        .neq("status", "cancelled")
        .neq("status", "rejected");
      if (error) throw error;
      const rows = data || [];
      return {
        revenue: rows.reduce((sum, row) => sum + (row.payment_status === "paid" ? row.total_cents : 0), 0),
        count: rows.length,
        needsAcceptance: rows.filter((row) => row.status === "placed").length,
        inKitchen: rows.filter((row) => ["accepted", "preparing", "ready", "out_for_delivery"].includes(row.status)).length,
      };
    },
  });

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 32,
        }}
      >
        Good service starts here.
      </Text>
      {summary.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading overview...</Text>
      )}
      {summary.isError && (
        <Text style={{ color: colors.danger }}>
          Could not load real order data.
        </Text>
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: theme.spacing.lg,
        }}
      >
        <Metric
          label="Revenue"
          value={formatCents(summary.data?.revenue || 0)}
        />
        <Metric label="Orders" value={String(summary.data?.count || 0)} />
        <Metric label="Awaiting acceptance" value={String(summary.data?.needsAcceptance || 0)} />
        <Metric label="In progress" value={String(summary.data?.inKitchen || 0)} />
      </View>
    </View>
  );

  function Metric({ label, value }: { label: string; value: string }) {
    return (
      <View
        style={{
          width: 220,
          backgroundColor: colors.surface,
          borderRadius: theme.radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding: theme.spacing.xl,
          gap: theme.spacing.sm,
        }}
      >
        <Text
          style={{ color: colors.textMuted, fontFamily: "DMSans_600SemiBold" }}
        >
          {label}
        </Text>
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_700Bold",
            fontSize: 28,
          }}
        >
          {value}
        </Text>
      </View>
    );
  }
}
